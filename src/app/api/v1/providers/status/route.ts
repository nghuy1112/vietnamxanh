import { NextResponse } from 'next/server';
import { getFirebaseConnectionStatus } from '@/lib/firebase/admin';
import { getProviderConfigurations } from '@/lib/services/scan-repository';

export async function GET() {
  const providers = getProviderConfigurations();
  const firebase = getFirebaseConnectionStatus();
  return NextResponse.json(
    {
      version: 'v1',
      checkedAt: new Date().toISOString(),
      firebase,
      runtimeLimits: {
        maxScansPerHour: Number(process.env.MAX_SCANS_PER_HOUR ?? 10),
        scanTimeoutMs: Number(process.env.SCAN_TIMEOUT_MS ?? 20000),
        aiEnabled: process.env.AI_ENABLED?.trim().toLowerCase() === 'true',
        browserScanEnabled:
          process.env.BROWSER_SCAN_ENABLED?.trim().toLowerCase() === 'true',
      },
      providers,
    },
    { status: 200 }
  );
}
