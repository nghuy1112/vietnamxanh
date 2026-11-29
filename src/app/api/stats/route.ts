import { NextResponse } from 'next/server';
import {
  getStoredCommunityReports,
  listRecentRealScans,
} from '@/lib/services/storage-service';
import { getOpenPhishFeed } from '@/lib/services/threat-intel-service';

export async function GET() {
  try {
    const [openPhish, storedScans, storedReports] = await Promise.all([
      getOpenPhishFeed(),
      listRecentRealScans(100),
      getStoredCommunityReports(),
    ]);

    const openPhishCount = openPhish?.totalCount ?? 0;
    const totalIndicators = openPhishCount + storedScans.length + storedReports.length;

    const lowRiskScans = storedScans.filter(
      (s) => s.verdict.riskLevel === 'low'
    ).length;
    const cautionOrMediumScans = storedScans.filter(
      (s) => s.verdict.riskLevel === 'caution' || s.verdict.riskLevel === 'medium'
    ).length;
    const highOrCriticalScans = storedScans.filter(
      (s) => s.verdict.riskLevel === 'high' || s.verdict.riskLevel === 'critical'
    ).length;

    return NextResponse.json(
      {
        totalIndicators,
        openPhishCount,
        storedScansCount: storedScans.length,
        storedReportsCount: storedReports.length,
        scanBreakdown: {
          low: lowRiskScans,
          cautionOrMedium: cautionOrMediumScans,
          highOrCritical: highOrCriticalScans,
        },
        recentScans: storedScans.slice(0, 5).map((s) => ({
          id: s.id,
          domain: s.normalizedDomain,
          riskScore: s.verdict.riskScore,
          riskLevel: s.verdict.riskLevel,
          scanTimestamp: s.scanTimestamp,
        })),
        updatedAt: new Date().toISOString(),
      },
      { status: 200 }
    );
  } catch {
    return NextResponse.json(
      { error: 'Không thể tải thống kê hệ thống.' },
      { status: 500 }
    );
  }
}
