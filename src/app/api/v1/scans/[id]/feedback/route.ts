import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  getUserFeedbackSummaryForDomain,
  submitUserFeedback,
} from '@/lib/services/feedback-service';
import { deriveRiskLevel } from '@/lib/services/risk-engine';
import { completeScan, getScan } from '@/lib/services/scan-repository';
import { UserFeedbackReasonCode, UserFeedbackType } from '@/types/scan';

const feedbackSchema = z.object({
  feedbackType: z.enum(['report_scam', 'false_positive', 'additional_evidence']),
  email: z.string().trim().min(5).max(160),
  reasonCode: z.enum([
    'phishing_login',
    'financial_fraud',
    'malware_apk',
    'impersonation_brand',
    'false_positive_safe',
    'dead_link_takedown',
    'other_reason',
  ]),
  detailText: z.string().trim().min(15).max(2000),
  imageDataUrl: z.string().max(3_200_000).nullable().optional(),
  domain: z.string().trim().min(2).max(255).optional(),
  targetHostname: z.string().trim().max(255).optional(),
  targetUrl: z.string().trim().max(600).optional(),
});

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const bundle = await getScan(id);
  const { searchParams } = new URL(request.url);
  const domain =
    bundle?.job.domain || searchParams.get('domain') || '';
  const hostname =
    bundle?.report?.targetHostname || searchParams.get('hostname') || domain;

  if (!domain) {
    return NextResponse.json(
      { error: 'Không tìm thấy phiên quét hoặc tên miền hợp lệ.' },
      { status: 404 }
    );
  }

  const hasOfficialHit = Boolean(
    bundle?.report?.providerResults.some((p) => p.status === 'detected')
  );
  const summary = await getUserFeedbackSummaryForDomain(domain, hostname, hasOfficialHit);
  return NextResponse.json({ ok: true, summary });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  let jsonBody: unknown;
  try {
    jsonBody = await request.json();
  } catch {
    return NextResponse.json({ error: 'Payload JSON không hợp lệ.' }, { status: 400 });
  }

  const parsed = feedbackSchema.safeParse(jsonBody);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return NextResponse.json(
      {
        error:
          firstIssue?.path[0] === 'detailText'
            ? 'Nội dung chi tiết phải từ 15 đến 2000 ký tự.'
            : firstIssue?.path[0] === 'email'
              ? 'Vui lòng nhập địa chỉ Email hợp lệ.'
              : 'Dữ liệu gửi đánh giá chưa đầy đủ hoặc không hợp lệ.',
      },
      { status: 400 }
    );
  }

  const bundle = await getScan(id);
  const domain = bundle?.job.domain || parsed.data.domain;
  if (!domain) {
    return NextResponse.json(
      { error: 'Không xác định được tên miền mục tiêu cho phiên quét này.' },
      { status: 404 }
    );
  }

  const hostname = bundle?.report?.targetHostname || parsed.data.targetHostname || domain;
  const targetUrl = bundle?.job.redactedUrl || parsed.data.targetUrl;

  const outcome = await submitUserFeedback({
    scanId: id,
    domain,
    targetHostname: hostname,
    targetUrl,
    feedbackType: parsed.data.feedbackType as UserFeedbackType,
    email: parsed.data.email,
    reasonCode: parsed.data.reasonCode as UserFeedbackReasonCode,
    detailText: parsed.data.detailText,
    imageDataUrl: parsed.data.imageDataUrl,
  });

  if (!outcome.ok) {
    return NextResponse.json({ error: outcome.error }, { status: outcome.statusCode });
  }

  const hasOfficialHit = Boolean(
    bundle?.report?.providerResults.some((p) => p.status === 'detected')
  );
  const summary = await getUserFeedbackSummaryForDomain(domain, hostname, hasOfficialHit);

  let updatedRiskScore = bundle?.report?.verdict.riskScore ?? null;
  let updatedRiskLevel = bundle?.report?.verdict.riskLevel ?? null;

  if (bundle?.report) {
    const prevAdj = bundle.report.userFeedback?.scoreAdjustment ?? 0;
    const diff = summary.scoreAdjustment - prevAdj;
    bundle.report.userFeedback = summary;

    if (bundle.report.verdict.riskScore !== null && diff !== 0) {
      let nextScore = Math.min(100, Math.max(0, bundle.report.verdict.riskScore + diff));
      if (hasOfficialHit) {
        nextScore = Math.max(nextScore, 68);
      }
      bundle.report.verdict.riskScore = nextScore;
      bundle.report.verdict.riskLevel = deriveRiskLevel(nextScore);
      updatedRiskScore = nextScore;
      updatedRiskLevel = bundle.report.verdict.riskLevel;
      if (bundle.result) {
        bundle.result.riskScore = nextScore;
      }
    }

    await completeScan(bundle).catch(() => undefined);
  }

  return NextResponse.json(
    {
      ok: true,
      item: outcome.item,
      summary,
      updatedRiskScore,
      updatedRiskLevel,
    },
    { status: 201 }
  );
}
