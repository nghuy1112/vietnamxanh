import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { NextResponse } from 'next/server';

const ARTIFACTS_DIR = path.join(process.cwd(), '.data', 'artifacts');

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const safeId = id.replace(/[^a-zA-Z0-9_-]/g, '');
  if (!safeId) {
    return NextResponse.json({ error: 'Invalid scanId' }, { status: 400 });
  }

  const filePath = path.join(ARTIFACTS_DIR, `${safeId}.jpg`);
  try {
    const buffer = await readFile(filePath);
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        'Content-Type': 'image/jpeg',
        'Cache-Control': 'public, max-age=3600',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch {
    return NextResponse.json(
      { error: 'Ảnh chụp màn hình không tồn tại hoặc đã hết hạn.' },
      { status: 404 }
    );
  }
}
