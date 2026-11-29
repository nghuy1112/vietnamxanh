import { NextResponse } from 'next/server';
import { runLiveWebsiteScan } from '@/lib/services/scan-orchestrator';
import { maskPhoneNumber } from '@/lib/utils/cn';
import { validateUrlInput } from '@/lib/validators/scan-validators';
import { MessageAnalysisResult } from '@/types/scan';

function extractEntitiesFromText(text: string): {
  urls: string[];
  phones: string[];
  banks: string[];
} {
  const urlMatches = text.match(/https?:\/\/[^\s<>"{}|\\^`[\]]+/gi) ?? [];
  const urls = Array.from(new Set(urlMatches)).slice(0, 5);

  const phoneMatches =
    text.match(/(?:\+84|84|0)(?:3|5|7|8|9)\d{8}\b/g) ?? [];
  const phones = Array.from(
    new Set(phoneMatches.map((p) => maskPhoneNumber(p)))
  ).slice(0, 5);

  const bankMatches = text.match(/\b\d{9,16}\b/g) ?? [];
  const banks = Array.from(
    new Set(
      bankMatches.filter(
        (num) => !phoneMatches.some((p) => p.replace(/\D/g, '') === num)
      )
    )
  )
    .map((n) => `${n.slice(0, 4)}***${n.slice(-4)}`)
    .slice(0, 5);

  return { urls, phones, banks };
}

function detectStaticPatterns(text: string): string[] {
  const lower = text.toLowerCase();
  const patterns: string[] = [];

  if (/(khẩn|gấp|trong \d+ (giờ|phút)|khóa tài khoản|phong tỏa)/i.test(lower)) {
    patterns.push('Tạo áp lực thời gian hoặc đe dọa khóa tài khoản nhằm thúc giục thao tác vội vàng.');
  }
  if (/(otp|mã xác thực|mật khẩu|pin|cvv|sinh trắc)/i.test(lower)) {
    patterns.push('Đề cập tới mã OTP, mật khẩu hoặc thông tin xác thực nhạy cảm.');
  }
  if (/(đặt cọc|chuyển khoản|phí kích hoạt|làm nhiệm vụ|việc nhẹ|hoa hồng)/i.test(lower)) {
    patterns.push('Chứa từ khóa đặc trưng của kịch bản tuyển dụng nhiệm vụ hoặc yêu cầu chuyển tiền cọc.');
  }
  if (/(trúng thưởng|quà tặng miễn phí|nhận thưởng|airdrop)/i.test(lower)) {
    patterns.push('Hứa hẹn phần thưởng hoặc lợi ích tài chính bất thường.');
  }
  return patterns;
}

async function analyzeWithGeminiIfConfigured(
  text: string,
  imageBase64?: string,
  imageMimeType?: string
): Promise<{ patterns: string[]; riskHint: string; explanation: string } | null> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;

  try {
    const parts: Array<Record<string, unknown>> = [
      {
        text: `Phân tích tin nhắn/hình ảnh sau để tìm dấu hiệu lừa đảo trực tuyến tại Việt Nam. Không suy đoán quá mức nếu thiếu bằng chứng. Trả về JSON gồm: patterns (string[]), riskHint (string), explanation (string).\n\nNội dung văn bản: ${text.slice(0, 2000)}`,
      },
    ];
    if (imageBase64 && imageMimeType) {
      parts.push({
        inlineData: {
          mimeType: imageMimeType,
          data: imageBase64,
        },
      });
    }

    const models = Array.from(
      new Set([
        process.env.AI_MODEL?.trim() || 'gemini-3.5-flash-lite',
        'gemini-3.5-flash-lite',
        'gemini-3.5-flash',
        'gemini-3.1-flash-lite',
      ])
    );

    for (const model of models) {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          signal: AbortSignal.timeout(14000),
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts }],
            generationConfig: {
              responseMimeType: 'application/json',
              thinkingConfig: {
                thinkingLevel: 'minimal',
              },
            },
          }),
        }
      );
      if (!res.ok) continue;
      const data = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const raw = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!raw) continue;
      const parsed = JSON.parse(raw) as {
        patterns?: string[];
        riskHint?: string;
        explanation?: string;
      };
      return {
        patterns: Array.isArray(parsed.patterns) ? parsed.patterns : [],
        riskHint: parsed.riskHint ?? 'Đánh giá từ Google Gemini AI',
        explanation: parsed.explanation ?? '',
      };
    }
    return null;
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      content?: string;
      imageBase64?: string;
      imageMimeType?: string;
    };
    const content = (body.content ?? '').trim();
    const hasImage = Boolean(body.imageBase64 && body.imageMimeType);

    if (!content && !hasImage) {
      return NextResponse.json(
        { error: 'Vui lòng nhập nội dung tin nhắn hoặc tải lên ảnh chụp màn hình.' },
        { status: 400 }
      );
    }

    const entities = extractEntitiesFromText(content);
    const staticPatterns = detectStaticPatterns(content);
    const geminiResult = await analyzeWithGeminiIfConfigured(
      content,
      body.imageBase64,
      body.imageMimeType
    );

    // Cross-scan up to 2 valid public URLs found in the message for real threat intel
    const urlScanPreviews: NonNullable<MessageAnalysisResult['urlScanPreviews']> = [];
    for (const extractedUrl of entities.urls.slice(0, 2)) {
      const urlCheck = validateUrlInput(extractedUrl);
      if (urlCheck.valid && urlCheck.normalizedValue) {
        const scan = await runLiveWebsiteScan(urlCheck.normalizedValue);
        if (scan.ok) {
          urlScanPreviews.push({
            url: scan.report.inputUrl,
            scanId: scan.report.id,
            riskScore: scan.report.verdict.riskScore,
            riskLevel: scan.report.verdict.riskLevel,
            headline: scan.report.verdict.headline,
          });
        }
      }
    }

    const combinedPatterns = geminiResult?.patterns.length
      ? geminiResult.patterns
      : staticPatterns;

    const result: MessageAnalysisResult = {
      analysisMode: geminiResult ? 'gemini_ai' : 'static_heuristic',
      extractedUrls: entities.urls,
      extractedPhones: entities.phones,
      extractedBanks: entities.banks,
      detectedPatterns: combinedPatterns,
      riskHint:
        geminiResult?.riskHint ??
        (combinedPatterns.length >= 2 || urlScanPreviews.some((u) => (u.riskScore ?? 0) >= 60)
          ? 'Phát hiện nhiều dấu hiệu thao túng tâm lý / liên kết rủi ro'
          : combinedPatterns.length === 1 || entities.urls.length > 0
            ? 'Có yếu tố cần kiểm tra thêm trước khi tương tác'
            : hasImage && !geminiResult
              ? 'Đã nhận ảnh xem trước; cần cấu hình GEMINI_API_KEY để OCR trực tiếp ảnh'
              : 'Chưa phát hiện mẫu từ khóa lừa đảo phổ biến trong văn bản'),
      explanation:
        geminiResult?.explanation ||
        (geminiResult === null && hasImage
          ? 'Bộ trích xuất văn bản đã chạy trực tiếp trên nội dung chữ. Để đọc chữ trong ảnh chụp màn hình (OCR đa phương thức), hãy cấu hình biến môi trường GEMINI_API_KEY trong .env.local.'
          : 'Hệ thống đã trích xuất thực thể thực tế từ văn bản bạn cung cấp và tự động quét chéo các đường dẫn công khai (nếu có) qua Scanner thời gian thực.'),
      urlScanPreviews,
    };

    return NextResponse.json({ result }, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: 'Không thể phân tích nội dung tin nhắn.' },
      { status: 500 }
    );
  }
}
