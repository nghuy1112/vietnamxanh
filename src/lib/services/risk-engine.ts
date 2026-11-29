import { analyzeDeepPhishing } from './deep-phishing-analyzer';
import { HttpInspectionResult } from './forensics-service';
import { analyzeWebsiteWithGemini, GroundedEvidenceRef } from './gemini-analyzer';
import { IntelProviderResult } from '@/types/provider';
import { CommunityReportItem } from '@/types/report';
import {
  ConfidenceLevel,
  OverviewCardItem,
  RiskLevel,
  RiskVerdict,
} from '@/types/risk';
import {
  AiAnalysisResult,
  BrowserObservationData,
  DomainForensics,
  SecurityFinding,
  TimelineEvent,
  UserFeedbackSummary,
  WebsiteScanReport,
} from '@/types/scan';

function daysSinceIso(dateStr: string | null): number | null {
  if (!dateStr) return null;
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return null;
  return Math.floor((Date.now() - parsed.getTime()) / (1000 * 60 * 60 * 24));
}

export function deriveRiskLevel(
  score: number
): Exclude<RiskLevel, 'insufficient_data'> {
  if (score <= 20) return 'low';
  if (score <= 40) return 'caution';
  if (score <= 60) return 'medium';
  if (score <= 80) return 'high';
  return 'critical';
}

export async function evaluateRealWebsiteScan(params: {
  scanId: string;
  inputUrl: string;
  hostname?: string;
  normalizedDomain: string;
  resolvedIps: string[];
  forensics: DomainForensics;
  httpInspection: HttpInspectionResult;
  providerResults: IntelProviderResult[];
  latestScreenshotUrl: string | null;
  communityReports: CommunityReportItem[];
  userFeedbackSummary?: UserFeedbackSummary | null;
  browserObservation?: BrowserObservationData | null;
  screenshotBuffer?: Buffer | null;
  onPhaseChange?: (phase: 'AI_ANALYSIS' | 'CORRELATING' | 'SCORING') => Promise<void> | void;
}): Promise<WebsiteScanReport> {
  const {
    scanId,
    inputUrl,
    hostname,
    normalizedDomain,
    forensics,
    httpInspection,
    providerResults,
    latestScreenshotUrl,
    communityReports,
    userFeedbackSummary = null,
    browserObservation = null,
    screenshotBuffer = null,
    onPhaseChange,
  } = params;

  const nowIso = new Date().toISOString();
  const findings: SecurityFinding[] = [];
  const groundedEvidences: GroundedEvidenceRef[] = [];
  let rawScore = 0;

  const pushFinding = (
    item: Omit<SecurityFinding, 'evidenceId'>,
    evSourceId?: string
  ): string => {
    const evId = `evidence-${String(groundedEvidences.length + 1).padStart(3, '0')}`;
    findings.push({ ...item, evidenceId: evId });
    groundedEvidences.push({
      id: evId,
      sourceId: evSourceId ?? item.source,
      summary: `${item.title} — ${item.description}`,
    });
    return evId;
  };

  // Count real check groups with valid returned data
  let availableGroups = 0;
  const totalGroups = 12;

  if (forensics.dnsRecords.length > 0) availableGroups++;
  if (forensics.ipAddress) availableGroups++;
  if (forensics.asn || forensics.hostingProvider) availableGroups++;
  if (forensics.registrationDate || forensics.registrar) availableGroups++;
  if (forensics.tlsCertificate.available) availableGroups++;
  if (httpInspection.reachable) availableGroups++;
  if (browserObservation?.executed) availableGroups += 2; // DOM render + Safe interaction / screenshot

  const responsiveIntel = providerResults.filter(
    (p) => p.status === 'clean' || p.status === 'detected'
  );
  if (responsiveIntel.length >= 1) availableGroups++;
  if (responsiveIntel.length >= 3) availableGroups++;
  if (providerResults.some((p) => p.id === 'crtsh' && p.status === 'clean')) availableGroups++;
  if (providerResults.some((p) => p.id === 'urlscan' && (p.status === 'clean' || p.status === 'detected'))) {
    availableGroups++;
  }

  // 1. Threat Intelligence Signals
  const detectedProviders = providerResults.filter((p) => p.status === 'detected');
  if (detectedProviders.length > 0) {
    rawScore += Math.min(75, detectedProviders.length * 36);
    for (const p of detectedProviders) {
      pushFinding(
        {
          id: `finding-intel-${p.id}`,
          title: `${p.name} phát hiện cảnh báo rủi ro`,
          description: `${p.detailLabel}. ${p.summary}`,
          evidenceType: 'verified_evidence',
          severity: detectedProviders.length >= 2 ? 'critical' : 'high',
          source: p.name,
          recommendation: 'Tránh truy cập hoặc cung cấp bất kỳ thông tin đăng nhập/tài chính nào.',
        },
        p.id
      );
    }
  } else if (responsiveIntel.length > 0) {
    pushFinding(
      {
        id: 'finding-threat-clean',
        title: `${responsiveIntel.length} nguồn Threat Intelligence hiện hành chưa phát hiện cảnh báo`,
        description:
          'Lưu ý: Không có cảnh báo trong các bộ lọc tại thời điểm quét không đồng nghĩa khẳng định an toàn 100%.',
        evidenceType: 'verified_evidence',
        severity: 'info',
        source: responsiveIntel.map((p) => p.name).join(', '),
      },
      'threat_intel_summary'
    );
  }

  // 2. TLS & Protocol Signals
  const isHttpsInput = inputUrl.toLowerCase().startsWith('https://');
  if (!forensics.tlsCertificate.available && !isHttpsInput) {
    rawScore += 18;
    pushFinding(
      {
        id: 'finding-no-tls',
        title: 'Website không sử dụng mã hóa SSL/TLS (HTTPS)',
        description:
          'Truy cập qua HTTP không mã hóa khiến thông tin gửi đi có nguy cơ bị nghe lén hoặc chỉnh sửa trên đường truyền.',
        evidenceType: 'detected_risk',
        severity: 'medium',
        source: 'TLS Socket Inspector',
        recommendation: 'Không nhập mật khẩu hoặc dữ liệu cá nhân trên kết nối HTTP không mã hóa.',
      },
      'tls_inspector'
    );
  } else if (
    forensics.tlsCertificate.available &&
    forensics.tlsCertificate.authorized === false
  ) {
    rawScore += 24;
    pushFinding(
      {
        id: 'finding-invalid-tls',
        title: 'Chứng chỉ SSL/TLS không được xác thực tin cậy',
        description: `Lỗi xác thực chứng chỉ thực tế: ${forensics.tlsCertificate.authorizationError ?? 'Không hợp lệ'}.`,
        evidenceType: 'detected_risk',
        severity: 'high',
        source: 'TLS Socket Inspector',
        recommendation: 'Kiểm tra lại chứng chỉ trước khi đăng nhập.',
      },
      'tls_inspector'
    );
  } else if (forensics.tlsCertificate.available) {
    pushFinding(
      {
        id: 'finding-valid-tls',
        title: 'Chứng chỉ SSL/TLS hợp lệ',
        description: `Cấp bởi ${forensics.tlsCertificate.issuer ?? 'CA công khai'} (${forensics.tlsCertificate.protocol ?? 'TLS'}). Chứng chỉ chỉ xác thực mã hóa đường truyền, không bảo chứng nội dung không lừa đảo.`,
        evidenceType: 'verified_evidence',
        severity: 'info',
        source: 'TLS Socket Inspector',
      },
      'tls_inspector'
    );
  }

  // 3. Domain Age via ICANN RDAP
  const ageDays = daysSinceIso(forensics.registrationDate);
  if (ageDays !== null) {
    if (ageDays < 30) {
      rawScore += 20;
      pushFinding(
        {
          id: 'finding-domain-very-new',
          title: `Tên miền mới đăng ký (${ageDays} ngày trước)`,
          description:
            'Tên miền rất mới theo dữ liệu RDAP thực tế; nhiều chiến dịch giả mạo sử dụng tên miền mới tạo để né bộ lọc.',
          evidenceType: 'suspicious_signal',
          severity: 'medium',
          source: 'ICANN RDAP',
          recommendation: 'Xác minh kỹ thông tin pháp nhân của website mới.',
        },
        'icann_rdap'
      );
    } else if (ageDays < 90) {
      rawScore += 8;
      pushFinding(
        {
          id: 'finding-domain-recent',
          title: `Tên miền hoạt động dưới 90 ngày (${ageDays} ngày)`,
          description: 'Độ tuổi tên miền còn ngắn, cần kiểm tra kỹ tính xác thực.',
          evidenceType: 'suspicious_signal',
          severity: 'low',
          source: 'ICANN RDAP',
        },
        'icann_rdap'
      );
    } else {
      pushFinding(
        {
          id: 'finding-domain-aged',
          title: `Tên miền đã đăng ký ${ageDays.toLocaleString('vi-VN')} ngày`,
          description: `Ghi nhận từ RDAP ngày đăng ký: ${forensics.registrationDate}.`,
          evidenceType: 'verified_evidence',
          severity: 'info',
          source: 'ICANN RDAP',
        },
        'icann_rdap'
      );
    }
  }

  // 4. Redirect chain & Cross-domain redirect analysis (HTTP + Browser)
  const redirectChain =
    browserObservation?.executed && browserObservation.redirectChain.length > 0
      ? browserObservation.redirectChain
      : httpInspection.redirectChain;

  let crossDomainRedirect = false;
  if (redirectChain.length > 1) {
    const hopDomains = new Set<string>();
    for (const hop of redirectChain) {
      try {
        hopDomains.add(new URL(hop.url).hostname.replace(/^www\./, '').toLowerCase());
      } catch {
        // ignore
      }
    }
    if (hopDomains.size > 1) {
      const lastHost = Array.from(hopDomains).pop() ?? '';
      crossDomainRedirect =
        Boolean(lastHost) &&
        lastHost !== normalizedDomain &&
        !lastHost.endsWith(`.${normalizedDomain}`);
    }
  }

  if (crossDomainRedirect || redirectChain.length > 2) {
    rawScore += crossDomainRedirect ? 18 : 10;
    pushFinding(
      {
        id: 'finding-redirects',
        title: crossDomainRedirect
          ? `Chuyển hướng sang tên miền khác (${redirectChain.length} bước)`
          : `Chuỗi chuyển hướng gồm ${redirectChain.length} bước`,
        description: crossDomainRedirect
          ? `URL gốc chuyển hướng sang đích khác tên miền ban đầu: ${redirectChain[redirectChain.length - 1]?.url ?? ''}.`
          : 'URL gốc thực hiện nhiều lần chuyển hướng HTTP trước khi tới trang đích.',
        evidenceType: 'suspicious_signal',
        severity: crossDomainRedirect ? 'medium' : 'low',
        source: 'Redirect Analyzer',
        recommendation: 'Kiểm tra kỹ thanh địa chỉ đích cuối cùng trước khi thao tác.',
      },
      'redirect_analyzer'
    );
  }

  // 5. Browser Sandbox & HTML Form/Content Evidence Correlation
  const observedForms = browserObservation?.executed ? browserObservation.forms : [];
  const otpOrPaymentForms = observedForms.filter(
    (f) =>
      f.classification === 'otp_form' ||
      f.classification === 'card_collection_form' ||
      f.classification === 'payment_transfer_form'
  );
  const externalFormActions = new Set<string>(httpInspection.htmlMeta.externalFormActions);
  for (const bf of observedForms) {
    if (bf.isExternalAction && bf.actionUrl) {
      externalFormActions.add(bf.actionUrl);
    }
  }

  if (externalFormActions.size > 0) {
    rawScore += 28;
    pushFinding(
      {
        id: 'finding-external-form',
        title: 'Biểu mẫu gửi dữ liệu sang tên miền ngoài',
        description: `Phát hiện form action gửi dữ liệu tới tên miền khác: ${Array.from(externalFormActions).join(', ')}.`,
        evidenceType: 'detected_risk',
        severity: 'high',
        source: 'Browser & HTML Form Inspector',
        recommendation: 'Không nhập mật khẩu hay thông tin nhạy cảm vào biểu mẫu gửi ra tên miền lạ.',
      },
      'form_inspector'
    );
  }

  const finalPageUrl = browserObservation?.finalUrl || httpInspection.finalUrl || inputUrl;
  const isFinalHttp =
    finalPageUrl.toLowerCase().startsWith('http://') && !forensics.tlsCertificate.available;
  const hasPasswordForm =
    httpInspection.htmlMeta.passwordInputCount > 0 ||
    observedForms.some((f) => f.hasPasswordField);

  if (hasPasswordForm && isFinalHttp) {
    rawScore += 25;
    pushFinding(
      {
        id: 'finding-http-password',
        title: 'Trang yêu cầu nhập mật khẩu qua HTTP không mã hóa',
        description: 'Phát hiện trường nhập mật khẩu trên trang đích không sử dụng HTTPS.',
        evidenceType: 'detected_risk',
        severity: 'high',
        source: 'Browser & HTML Form Inspector',
        recommendation: 'Tuyệt đối không đăng nhập qua trang không có HTTPS.',
      },
      'form_inspector'
    );
  } else if (hasPasswordForm && externalFormActions.size === 0 && otpOrPaymentForms.length === 0) {
    // Form dang nhap HTTPS chuan tren cung ten mien: ghi nhan thong tin, KHONG tu tang diem rui ro gay canh bao nham
    pushFinding(
      {
        id: 'finding-standard-login-form',
        title: 'Trang có biểu mẫu đăng nhập trên cùng tên miền',
        description:
          'Biểu mẫu đăng nhập gửi về chính tên miền đang truy cập; cần đối chiếu ngữ cảnh thương hiệu và độ tuổi tên miền.',
        evidenceType: 'verified_evidence',
        severity: 'info',
        source: 'Browser Form Inspector',
      },
      'form_inspector'
    );
  }

  const combinedText = `${browserObservation?.title ?? httpInspection.htmlMeta.title ?? ''} ${
    browserObservation?.visibleTextPreview ?? httpInspection.visibleSnippet
  }`.toLowerCase();

  const urgencyMatched = [
    'khẩn cấp',
    'khóa tài khoản',
    'trong 24 giờ',
    'hết hạn ngay',
    'urgent',
    'account suspended',
    'verify immediately',
  ].filter((kw) => combinedText.includes(kw));

  const financialBaitMatched = [
    'đóng phí',
    'nhận thưởng',
    'trúng thưởng',
    'lợi nhuận',
    'chuyển khoản ngay',
    'fee to claim',
    'guaranteed profit',
    '.apk',
  ].filter((kw) => combinedText.includes(kw));

  if (otpOrPaymentForms.length > 0) {
    const riskyOtpContext =
      isFinalHttp ||
      urgencyMatched.length > 0 ||
      crossDomainRedirect ||
      (ageDays !== null && ageDays < 90) ||
      detectedProviders.length > 0;

    if (riskyOtpContext || browserObservation?.executed) {
      rawScore += riskyOtpContext ? 28 : 12;
      pushFinding(
        {
          id: 'finding-otp-or-payment-form',
          title: `Phát hiện biểu mẫu nhạy cảm (${otpOrPaymentForms.map((f) => f.classification).join(', ')})`,
          description: riskyOtpContext
            ? 'Trang chứa biểu mẫu yêu cầu OTP/thẻ/chuyển tiền đi kèm ngữ cảnh rủi ro (áp lực thời gian, chuyển hướng hoặc kết nối chưa tin cậy).'
            : 'Browser Sandbox ghi nhận biểu mẫu yêu cầu mã OTP hoặc thông tin thanh toán trên trang.',
          evidenceType: riskyOtpContext ? 'detected_risk' : 'suspicious_signal',
          severity: riskyOtpContext ? 'high' : 'medium',
          source: 'Browser Sandbox Scanner',
          recommendation: 'Không cung cấp mã OTP hoặc thông tin thẻ nếu chưa xác thực tổ chức sở hữu tên miền.',
        },
        'browser_form_otp'
      );
    }
  }

  if (browserObservation?.executed && browserObservation.downloadAttemptsBlocked > 0) {
    rawScore += 28;
    pushFinding(
      {
        id: 'finding-auto-download',
        title: `Phát hiện ${browserObservation.downloadAttemptsBlocked} yêu cầu tải tệp tự động`,
        description:
          'Website kích hoạt tải tệp xuống trình duyệt và đã bị Browser Sandbox cô lập chặn lại.',
        evidenceType: 'detected_risk',
        severity: 'high',
        source: 'Browser Sandbox Scanner',
        recommendation: 'Không cài đặt tệp thực thi (.exe, .apk) từ liên kết lạ.',
      },
      'browser_download_guard'
    );
  }

  if (urgencyMatched.length > 0 && financialBaitMatched.length > 0) {
    rawScore += 26;
    pushFinding(
      {
        id: 'finding-social-engineering-combo',
        title: 'Kết hợp nhiều tín hiệu thao túng tâm lý & mồi nhử tài chính/tải file',
        description: `Phát hiện đồng thời yếu tố tạo áp lực (${urgencyMatched.slice(0, 3).join(', ')}) và mồi nhử (${financialBaitMatched.slice(0, 3).join(', ')}).`,
        evidenceType: 'suspicious_signal',
        severity: 'high',
        source: 'Content Pattern Analyzer',
        recommendation: 'Cảnh giác cao với chiêu trò yêu cầu đóng phí, nhận thưởng hoặc cài ứng dụng ngoài kho chính thống.',
      },
      'content_heuristics'
    );
  }

  // Record a clean grounded observation node if Browser Sandbox observed the rendered DOM
  if (browserObservation?.executed) {
    pushFinding(
      {
        id: 'finding-browser-sandbox-observation',
        title: `Browser Sandbox quan sát thực tế tại ${browserObservation.finalUrl ?? inputUrl}`,
        description: `Tiêu đề: "${
          browserObservation.title ?? 'Không có'
        }", phát hiện ${browserObservation.forms.length} biểu mẫu, ${
          browserObservation.connectedDomains.length
        } tên miền kết nối, ${browserObservation.safeInteractions.length} tương tác chỉ đọc an toàn.`,
        evidenceType: 'verified_evidence',
        severity: 'info',
        source: 'Playwright Browser Sandbox',
      },
      'browser_sandbox'
    );
  }

  // 6. Community Matches & Direct User Feedback Synthesis
  if (communityReports.length > 0) {
    const verifiedCount = communityReports.filter(
      (r) => r.verificationStatus === 'verified'
    ).length;
    if (verifiedCount > 0) {
      rawScore += 25;
      pushFinding(
        {
          id: 'finding-community-verified',
          title: `${verifiedCount} phản ánh cộng đồng đã xác minh`,
          description: 'Tên miền trùng khớp báo cáo đã được kiểm duyệt trong hệ thống.',
          evidenceType: 'verified_evidence',
          severity: 'high',
          source: 'Cộng đồng Việt Nam Xanh',
        },
        'community_reports'
      );
    } else {
      rawScore += 8;
      pushFinding(
        {
          id: 'finding-community-unverified',
          title: `${communityReports.length} phản ánh cộng đồng đang chờ xác minh`,
          description: 'Phản ánh mới gửi từ người dùng, chưa qua xác minh cuối cùng.',
          evidenceType: 'unverified_community',
          severity: 'low',
          source: 'Cộng đồng Việt Nam Xanh',
        },
        'community_reports'
      );
    }
  }

  // 6b. Deep Phishing Structure, PaaS Multi-Tenant Impersonation & Dead 404 Phishing Detection
  const deepPhishing = analyzeDeepPhishing({
    inputUrl,
    hostname,
    normalizedDomain,
    httpInspection,
    browserObservation,
    detectedProviderCount: detectedProviders.length,
  });

  if (deepPhishing.signals.length > 0) {
    rawScore += deepPhishing.totalScoreContribution;
    for (const sig of deepPhishing.signals) {
      pushFinding(
        {
          id: `finding-${sig.id}`,
          title: sig.title,
          description: sig.description,
          evidenceType:
            sig.severity === 'critical' || sig.severity === 'high'
              ? 'detected_risk'
              : 'suspicious_signal',
          severity: sig.severity,
          source: 'Deep Phishing & PaaS Analyzer',
          recommendation: sig.recommendation,
        },
        sig.id
      );
    }
  }

  // 6c. Direct User Review / Report Feedback Weight (bounded -10 to +15)
  if (userFeedbackSummary && userFeedbackSummary.totalCount > 0) {
    if (userFeedbackSummary.scoreAdjustment !== 0) {
      rawScore += userFeedbackSummary.scoreAdjustment;
    }
    pushFinding(
      {
        id: 'finding-user-feedback-synthesis',
        title: `Tổng hợp ${userFeedbackSummary.totalCount} đánh giá thực tế từ người dùng`,
        description: `Ghi nhận ${userFeedbackSummary.scamReportCount} tố cáo lừa đảo, ${userFeedbackSummary.additionalEvidenceCount} bằng chứng bổ sung và ${userFeedbackSummary.falsePositiveCount} phản hồi kết quả chưa chuẩn (điều chỉnh có kiểm soát: ${userFeedbackSummary.scoreAdjustment > 0 ? `+${userFeedbackSummary.scoreAdjustment}` : userFeedbackSummary.scoreAdjustment} điểm).`,
        evidenceType:
          userFeedbackSummary.scamReportCount > userFeedbackSummary.falsePositiveCount
            ? 'suspicious_signal'
            : 'unverified_community',
        severity: userFeedbackSummary.scamReportCount >= 2 ? 'medium' : 'info',
        source: 'Phản hồi Người dùng Việt Nam Xanh',
      },
      'user_feedback_summary'
    );
  }

  // 7. Invoke Gemini 3.5 Multimodal AI with Grounded Evidence IDs + Screenshot
  await onPhaseChange?.('AI_ANALYSIS');

  const geminiOutcome = await analyzeWebsiteWithGemini({
    redactedUrl: inputUrl,
    domain: normalizedDomain,
    providerResults,
    forensics,
    httpInspection,
    browserObservation,
    screenshotBuffer,
    groundedEvidences,
  });

  await onPhaseChange?.('CORRELATING');

  // Integrate Gemini structured findings safely into Evidence & Scoring (controlled adjustments)
  let aiScoreDelta = 0;
  for (const af of geminiOutcome.findings) {
    const isHighRiskCategory = [
      'brand_impersonation',
      'phishing_form',
      'investment_scam',
      'malware_distribution',
      'domain_mismatch',
    ].includes(af.category);

    if (
      isHighRiskCategory &&
      (af.severity === 'critical' || af.severity === 'high') &&
      af.evidenceIds.length > 0
    ) {
      aiScoreDelta += af.confidence === 'high' ? 24 : 16;
    } else if (isHighRiskCategory && af.severity === 'medium' && af.evidenceIds.length > 0) {
      aiScoreDelta += 10;
    }

    findings.push({
      id: `finding-${af.id}`,
      evidenceId: af.evidenceIds[0],
      title: `Gemini AI [${af.category}] (${af.evidenceIds.join(', ')})`,
      description: af.description,
      evidenceType: 'ai_assessment',
      severity: af.severity,
      source: `Gemini AI (${geminiOutcome.modelUsed ?? 'gemini-3.5-flash-lite'})`,
      recommendation: af.recommendation,
    });
  }

  rawScore += Math.min(34, aiScoreDelta);

  await onPhaseChange?.('SCORING');

  const hasPageContentObservation = Boolean(
    browserObservation?.executed || httpInspection.reachable
  );
  const hasStrongDeepPhishing = deepPhishing.minimumEnforcedRiskScore !== null;
  const insufficientEvidence =
    (availableGroups < 3 || (!hasPageContentObservation && responsiveIntel.length === 0)) &&
    detectedProviders.length === 0 &&
    !hasStrongDeepPhishing;

  let synthesizedScore = insufficientEvidence
    ? null
    : Math.min(100, Math.max(0, rawScore));

  // Unified Synthesis Consistency Floor: eliminate top-vs-bottom contradictions
  if (synthesizedScore !== null) {
    if (deepPhishing.minimumEnforcedRiskScore !== null) {
      synthesizedScore = Math.max(
        synthesizedScore,
        deepPhishing.minimumEnforcedRiskScore
      );
    }
    if (detectedProviders.length > 0) {
      const intelFloor = detectedProviders.length >= 2 ? 82 : 68;
      synthesizedScore = Math.max(synthesizedScore, intelFloor);
    }
    synthesizedScore = Math.min(100, Math.max(0, synthesizedScore));
  }

  const finalScore = synthesizedScore;
  const riskLevel: RiskLevel =
    finalScore === null ? 'insufficient_data' : deriveRiskLevel(finalScore);

  const confidence: ConfidenceLevel =
    availableGroups >= 8 || hasStrongDeepPhishing
      ? 'high'
      : availableGroups >= 4
        ? 'medium'
        : 'low';

  const confidenceReason = `Tổng hợp từ ${availableGroups}/${totalGroups} nhóm kiểm chứng kỹ thuật (${responsiveIntel.length} nguồn Threat Intel phản hồi rõ ràng${
    deepPhishing.signals.length > 0
      ? `, ${deepPhishing.signals.length} tín hiệu cấu trúc phishing chuyên sâu`
      : ''
  }${
    browserObservation?.executed ? ', đã mở trang trong Playwright Sandbox' : ''
  }${geminiOutcome.available ? `, đã đối chiếu qua ${geminiOutcome.modelUsed}` : ''}).`;

  const limitations: string[] = [
    'Điểm số 0–100 hợp nhất đồng bộ Phân tích Kỹ thuật Tiêu chuẩn, Deep Phishing, Gemini AI và Phản hồi Cộng đồng.',
  ];
  if (!browserObservation?.executed) {
    limitations.push(
      browserObservation?.statusNote ||
        'BROWSER_SCAN_UNAVAILABLE: Chưa thể mở trình duyệt cô lập để quan sát trực tiếp website này.'
    );
  }
  if (!geminiOutcome.available) {
    limitations.push(
      `${geminiOutcome.aiUnavailableReason ?? 'AI_UNAVAILABLE'}: Đánh giá sử dụng Threat Intelligence, Forensics và Heuristic quan sát được.`
    );
  } else if (geminiOutcome.limitations.length > 0) {
    limitations.push(...geminiOutcome.limitations);
  }

  const supportingEvidenceIds = Array.from(
    new Set([
      ...findings
        .filter((f) => f.severity !== 'info' && f.evidenceId)
        .map((f) => f.evidenceId as string),
      ...groundedEvidences.map((e) => e.id),
    ])
  ).slice(0, 6);

  const unifiedHeadline =
    riskLevel === 'insufficient_data'
      ? 'Chưa đủ dữ liệu để kết luận mức độ an toàn (INSUFFICIENT_DATA)'
      : riskLevel === 'critical' || riskLevel === 'high'
        ? detectedProviders.length > 0 && deepPhishing.signals.length > 0
          ? `Nguy hiểm: ${detectedProviders.length} nguồn Threat Intel & phân tích sâu AI xác nhận rủi ro cao`
          : detectedProviders.length > 0
            ? `Nguy hiểm: Cảnh báo tổng hợp từ ${detectedProviders.length} nguồn Threat Intelligence & AI`
            : 'Nguy hiểm: Phân tích kỹ thuật sâu & AI phát hiện dấu hiệu giả mạo mức cao'
        : riskLevel === 'medium'
          ? 'Rủi ro trung bình: Kết hợp phân tích kỹ thuật & AI ghi nhận điểm bất thường'
          : riskLevel === 'caution'
            ? 'Cẩn thận: Có một số yếu tố kỹ thuật cần kiểm chứng thêm'
            : 'An toàn: Chưa ghi nhận dấu hiệu lừa đảo qua kiểm chứng tổng hợp Tiêu chuẩn & AI';

  const verdict: RiskVerdict = {
    riskScore: finalScore,
    riskLevel,
    confidence,
    confidenceReason,
    dataCoverage: {
      availableGroups,
      totalGroups,
      label: `${availableGroups}/${totalGroups} nhóm kiểm tra có dữ liệu`,
    },
    headline: unifiedHeadline,
    summary:
      riskLevel === 'insufficient_data'
        ? 'Không đủ phản hồi từ DNS/HTTP/Trình duyệt hoặc nguồn Threat Intelligence để tính điểm rủi ro tin cậy. Hệ thống ẩn điểm số để tránh suy đoán.'
        : geminiOutcome.available && geminiOutcome.summary
          ? `${geminiOutcome.summary}${
              supportingEvidenceIds.length > 0
                ? ` (Căn cứ bằng chứng hợp nhất: ${supportingEvidenceIds.join(', ')}).`
                : ''
            }`
          : detectedProviders.length > 0
            ? `Kết luận thống nhất từ phân tích tiêu chuẩn & AI: Đã phát hiện chỉ báo nguy hiểm từ ${detectedProviders.map((p) => p.name).join(', ')}. Khuyến nghị tránh nhập thông tin nhạy cảm.`
            : 'Kết luận thống nhất từ DNS, TLS, RDAP, Threat Intelligence, Deep Phishing và quan sát trình duyệt thực tế.',
    evidenceIds: supportingEvidenceIds,
    limitations,
    safetyRecommendations:
      riskLevel === 'high' || riskLevel === 'critical'
        ? [
            'Không nhập mật khẩu, thông tin thẻ ngân hàng hoặc mã OTP trên trang web này.',
            'Kiểm tra lại tên miền chính thức của tổ chức qua kênh xác thực độc lập.',
          ]
        : [
            'Luôn đối chiếu kỹ chính tả tên miền trước khi đăng nhập hoặc giao dịch.',
            'Cảnh giác nếu trang bất ngờ yêu cầu cài đặt tệp thực thi (.exe, .apk) hoặc cung cấp mã OTP.',
          ],
  };

  // Build unified AI & Browser Analysis section
  const lowerSnippet = `${
    browserObservation?.title ?? httpInspection.htmlMeta.title ?? ''
  } ${browserObservation?.visibleTextPreview ?? httpInspection.visibleSnippet}`.toLowerCase();
  const sensitiveKeywords = [
    'otp',
    'mật khẩu',
    'password',
    'pin',
    'cvv',
    'chuyển khoản',
  ].filter((kw) => lowerSnippet.includes(kw));

  const fallbackPageSummary = browserObservation?.executed
    ? `Trình duyệt cô lập mở thành công ${browserObservation.finalUrl ?? inputUrl}. Tiêu đề: "${
        browserObservation.title ?? 'Không có'
      }". Phát hiện ${browserObservation.forms.length} biểu mẫu và ${
        browserObservation.connectedDomains.length
      } tên miền kết nối.`
    : httpInspection.reachable
      ? `Máy chủ phản hồi HTTP ${httpInspection.httpStatus} trong ${httpInspection.responseTimeMs} ms. Phát hiện ${httpInspection.htmlMeta.formCount} biểu mẫu HTML.`
      : `Không thể tải nội dung từ trang đích (${httpInspection.errorNote ?? 'Lỗi kết nối'}).`;

  const sensitiveRequestsList = [
    ...(geminiOutcome.sensitiveInfoRequests ?? []),
    ...(otpOrPaymentForms.length > 0
      ? [
          `Browser phát hiện ${otpOrPaymentForms.length} biểu mẫu yêu cầu OTP/thẻ/thanh toán (${otpOrPaymentForms
            .map((f) => f.classification)
            .join(', ')}).`,
        ]
      : []),
    ...(hasPasswordForm
      ? ['Trang có trường nhập mật khẩu (<input type="password">).']
      : []),
    ...(sensitiveKeywords.length > 0
      ? [`Từ khóa nhạy cảm xuất hiện trong nội dung: ${sensitiveKeywords.join(', ')}.`]
      : []),
  ];

  const chosenScreenshotUrl =
    browserObservation?.executed && browserObservation.screenshotPublicUrl
      ? browserObservation.screenshotPublicUrl
      : latestScreenshotUrl;

  const aiAnalysis: AiAnalysisResult = {
    available: Boolean(geminiOutcome.available || browserObservation?.executed || httpInspection.reachable),
    mode: geminiOutcome.available
      ? 'gemini_ai'
      : browserObservation?.executed || httpInspection.reachable
        ? 'static_heuristic'
        : 'unavailable',
    modelUsed: geminiOutcome.modelUsed ?? undefined,
    confidence:
      geminiOutcome.available && browserObservation?.executed
        ? 'high'
        : httpInspection.reachable || browserObservation?.executed
          ? 'medium'
          : 'low',
    pageSummary: geminiOutcome.available
      ? geminiOutcome.summary
      : fallbackPageSummary,
    brandImpersonationSignals: geminiOutcome.brandImpersonationSignals,
    abnormalBehaviors: Array.from(
      new Set([
        ...geminiOutcome.abnormalBehaviors,
        ...(externalFormActions.size > 0
          ? [`Form action gửi ra tên miền ngoài: ${Array.from(externalFormActions).join(', ')}`]
          : []),
        ...(crossDomainRedirect
          ? [`Chuyển hướng khác tên miền gốc qua ${redirectChain.length} bước.`]
          : []),
        ...(browserObservation?.downloadAttemptsBlocked
          ? [`Chặn ${browserObservation.downloadAttemptsBlocked} yêu cầu tải tệp tự động.`]
          : []),
      ])
    ),
    suspiciousLinks: Array.from(externalFormActions),
    sensitiveInfoRequests: Array.from(new Set(sensitiveRequestsList)),
    safeInteractionChecks:
      browserObservation?.executed && browserObservation.safeInteractions.length > 0
        ? browserObservation.safeInteractions
        : httpInspection.reachable
          ? [
              {
                action: 'Truy vấn HTTP GET chỉ đọc và phân tích cấu trúc HTML',
                outcome: `HTTP ${httpInspection.httpStatus}, ${httpInspection.htmlMeta.externalScriptDomains.length} script từ tên miền ngoài.`,
                safeNote: 'Không thực thi biểu mẫu, không điền OTP hoặc mật khẩu.',
              },
            ]
          : [],
    evidenceNotes: [
      ...(browserObservation?.executed
        ? [browserObservation.statusNote]
        : [
            browserObservation?.statusNote ??
              'Trình duyệt Sandbox không khả dụng ở lượt quét này.',
          ]),
      ...(geminiOutcome.available
        ? [
            `Gemini AI (${geminiOutcome.modelUsed}) đã phân tích ${
              screenshotBuffer ? 'ảnh chụp màn hình + ' : ''
            }dữ liệu DOM/Forensics và liên kết bằng chứng hợp lệ.`,
          ]
        : [
            geminiOutcome.aiUnavailableReason ??
              'AI_UNAVAILABLE: Sử dụng phân tích kỹ thuật tĩnh.',
          ]),
    ],
    aiFindings: geminiOutcome.findings,
    limitations: geminiOutcome.limitations,
    needsManualReview: geminiOutcome.needsManualReview,
    browserObservation: browserObservation ?? undefined,
    screenshotPreview: {
      title: browserObservation?.screenshotPublicUrl
        ? 'Ảnh chụp màn hình trực tiếp (Playwright Sandbox)'
        : latestScreenshotUrl
          ? 'Ảnh chụp lưu trữ công khai (urlscan.io)'
          : 'Quan sát Metadata & DOM (Chưa có ảnh chụp màn hình)',
      simulatedUrlBar: finalPageUrl,
      httpStatus: httpInspection.httpStatus,
      responseTimeMs: httpInspection.responseTimeMs,
      realScreenshotUrl: chosenScreenshotUrl,
      capturedHeadline:
        browserObservation?.title ??
        httpInspection.htmlMeta.title ??
        (httpInspection.reachable || browserObservation?.executed
          ? 'Trang phản hồi nhưng không khai báo thẻ <title>'
          : 'Không thể kết nối tới máy chủ mục tiêu'),
      capturedSubtext:
        browserObservation?.metaDescription ??
        httpInspection.htmlMeta.description ??
        (browserObservation?.visibleTextPreview ||
          httpInspection.visibleSnippet ||
          httpInspection.errorNote ||
          'Không có mô tả meta từ trang đích.'),
      hasLoginForm: hasPasswordForm,
      hasPaymentPrompt:
        otpOrPaymentForms.length > 0 ||
        sensitiveKeywords.includes('chuyển khoản') ||
        sensitiveKeywords.includes('cvv'),
    },
    htmlMeta: {
      title: browserObservation?.title ?? httpInspection.htmlMeta.title,
      description: browserObservation?.metaDescription ?? httpInspection.htmlMeta.description,
      formCount: browserObservation?.executed
        ? browserObservation.forms.length
        : httpInspection.htmlMeta.formCount,
      passwordInputCount: hasPasswordForm
        ? Math.max(1, httpInspection.htmlMeta.passwordInputCount)
        : 0,
      externalFormActions: Array.from(externalFormActions),
      externalScriptDomains: browserObservation?.executed
        ? browserObservation.externalScriptDomains
        : httpInspection.htmlMeta.externalScriptDomains,
      securityHeaders: httpInspection.htmlMeta.securityHeaders,
    },
  };

  const overviewCards: OverviewCardItem[] = [
    {
      id: 'threat-intel',
      title: 'Threat Intelligence',
      targetSectionId: 'section-threat-intel',
      status:
        detectedProviders.length > 0
          ? 'danger'
          : responsiveIntel.length > 0
            ? 'safe'
            : 'unknown',
      statusLabel:
        detectedProviders.length > 0
          ? `${detectedProviders.length} nguồn phát hiện`
          : responsiveIntel.length > 0
            ? `0/${responsiveIntel.length} nguồn cảnh báo`
            : 'Chưa đủ phản hồi',
      shortDescription: `Đã đối chiếu ${providerResults.length} nguồn; ${responsiveIntel.length} nguồn trả trạng thái xác định.`,
      iconName: 'shield',
    },
    {
      id: 'domain-dns',
      title: 'Domain & DNS',
      targetSectionId: 'section-forensics',
      status:
        deepPhishing.signals.length > 0
          ? 'danger'
          : ageDays !== null && ageDays < 30
            ? 'warning'
            : forensics.dnsRecords.length > 0
              ? 'safe'
              : 'partial',
      statusLabel:
        deepPhishing.isSharedHostingPaas
          ? deepPhishing.paasProviderName ?? 'Free Hosting / PaaS'
          : ageDays !== null
            ? `Tuổi miền: ${ageDays} ngày`
            : `${forensics.dnsRecords.length} bản ghi DNS`,
      shortDescription:
        deepPhishing.signals.length > 0
          ? `Phát hiện ${deepPhishing.signals.length} dấu hiệu bất thường trên cấu trúc URL/PaaS.`
          : forensics.registrar
            ? `Nhà đăng ký: ${forensics.registrar}`
            : 'Đã phân giải bản ghi DNS trực tiếp từ máy chủ tên miền.',
      iconName: 'globe',
    },
    {
      id: 'ssl-tls',
      title: 'SSL / TLS',
      targetSectionId: 'section-forensics',
      status: !forensics.tlsCertificate.available
        ? 'danger'
        : forensics.tlsCertificate.authorized === false
          ? 'danger'
          : 'safe',
      statusLabel: !forensics.tlsCertificate.available
        ? 'Không có TLS/HTTPS'
        : forensics.tlsCertificate.authorized === false
          ? 'Chứng chỉ lỗi'
          : forensics.tlsCertificate.protocol ?? 'TLS hợp lệ',
      shortDescription: forensics.tlsCertificate.issuer
        ? `Đơn vị cấp: ${forensics.tlsCertificate.issuer}`
        : 'Không ghi nhận chứng chỉ TLS trên cổng 443.',
      iconName: 'lock',
    },
    {
      id: 'hosting',
      title: 'Hosting Information',
      targetSectionId: 'section-forensics',
      status: forensics.ipAddress ? 'safe' : 'unknown',
      statusLabel: forensics.asn
        ? `${forensics.asn}${forensics.ipLocation ? ` · ${forensics.ipLocation}` : ''}`
        : forensics.ipAddress ?? 'Chưa phân giải IP',
      shortDescription: forensics.hostingProvider
        ? `Nhà cung cấp: ${forensics.hostingProvider}`
        : 'Chưa lấy được thông tin ASN/ISP từ ipwho.is.',
      iconName: 'server',
    },
    {
      id: 'behavior',
      title: 'Browser Behavior',
      targetSectionId: 'section-ai-analysis',
      status: browserObservation?.executed
        ? browserObservation.downloadAttemptsBlocked > 0 || externalFormActions.size > 0
          ? 'danger'
          : crossDomainRedirect || otpOrPaymentForms.length > 0
            ? 'warning'
            : 'safe'
        : httpInspection.reachable
          ? 'partial'
          : 'unknown',
      statusLabel: browserObservation?.executed
        ? `Sandbox: ${browserObservation.forms.length} form · ${redirectChain.length} redirect`
        : httpInspection.reachable
          ? `HTTP ${httpInspection.httpStatus} · ${httpInspection.responseTimeMs}ms`
          : 'Không kết nối được',
      shortDescription: browserObservation?.executed
        ? `Kết nối ${browserObservation.connectedDomains.length} tên miền, ${browserObservation.safeInteractions.length} tương tác an toàn.`
        : 'Chưa mở được trình duyệt Sandbox; chỉ có quan sát HTTP tĩnh.',
      iconName: 'activity',
    },
    {
      id: 'community',
      title: 'Community Reports',
      targetSectionId: 'section-community',
      status: communityReports.some((r) => r.verificationStatus === 'verified')
        ? 'danger'
        : communityReports.length > 0
          ? 'warning'
          : 'safe',
      statusLabel: `${communityReports.length} báo cáo liên quan`,
      shortDescription:
        communityReports.length > 0
          ? 'Ghi nhận phản ánh khớp tên miền trong hệ thống cộng đồng.'
          : 'Chưa có phản ánh cộng đồng nào cho tên miền này.',
      iconName: 'users',
    },
    {
      id: 'ai-analysis',
      title: 'Gemini Multimodal AI',
      targetSectionId: 'section-ai-analysis',
      status: geminiOutcome.available
        ? aiScoreDelta > 0
          ? 'warning'
          : 'safe'
        : 'partial',
      statusLabel: geminiOutcome.available
        ? `${geminiOutcome.modelUsed} (${geminiOutcome.findings.length} nhận định)`
        : 'AI_UNAVAILABLE',
      shortDescription: geminiOutcome.available
        ? 'Phân tích kết hợp ảnh chụp màn hình, DOM và bằng chứng có kiểm soát.'
        : 'Gemini AI không khả dụng ở lượt này; giữ nguyên bằng chứng kỹ thuật.',
      iconName: 'cpu',
    },
  ];

  const timeline: TimelineEvent[] = [];
  if (forensics.registrationDate) {
    timeline.push({
      id: 'tl-rdap',
      timestamp: forensics.registrationDate,
      title: 'Ngày đăng ký tên miền (RDAP)',
      description: `Tên miền ${normalizedDomain} được khởi tạo theo dữ liệu RDAP.`,
      category: 'update',
    });
  }
  timeline.push({
    id: 'tl-scan-now',
    timestamp: nowIso,
    title: 'Thực hiện kiểm tra trực tiếp chuyên sâu',
    description: `Truy vấn DNS, TLS, RDAP, ${providerResults.length} nguồn Threat Intel${
      browserObservation?.executed ? ', Playwright Sandbox' : ''
    }${geminiOutcome.available ? ` và ${geminiOutcome.modelUsed}` : ''}.`,
    category: 'scan',
  });
  if (detectedProviders.length > 0) {
    timeline.push({
      id: 'tl-alert',
      timestamp: nowIso,
      title: 'Ghi nhận cảnh báo Threat Intelligence',
      description: `${detectedProviders.map((p) => p.name).join(', ')} đánh dấu rủi ro.`,
      category: 'alert',
    });
  }

  return {
    id: scanId,
    inputUrl,
    normalizedDomain,
    targetHostname: hostname,
    scanTimestamp: nowIso,
    uiState:
      riskLevel === 'insufficient_data'
        ? 'unknown'
        : riskLevel === 'high' || riskLevel === 'critical'
          ? 'danger'
          : riskLevel === 'medium' || riskLevel === 'caution'
            ? 'warning'
            : 'success',
    verdict,
    overviewCards,
    providerResults,
    forensics: {
      ...forensics,
      redirectChain,
    },
    securityFindings: findings,
    aiAnalysis,
    timeline,
    relatedCommunityReports: communityReports,
    deepPhishingSignals: deepPhishing.signals.map((s) => ({
      id: s.id,
      category: s.category,
      severity: s.severity,
      title: s.title,
      description: s.description,
    })),
    userFeedback: userFeedbackSummary ?? {
      totalCount: 0,
      scamReportCount: 0,
      falsePositiveCount: 0,
      additionalEvidenceCount: 0,
      scoreAdjustment: 0,
      recentItems: [],
    },
  };
}
