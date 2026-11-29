import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { NextResponse } from 'next/server';

const FEEDBACK_IMAGE_DIR = path.join(process.cwd(), '.data', 'feedback-images');

const EXT_TO_MIME: { ext: string; mime: string }[] = [
  { ext: 'png', mime: 'image/png' },
  { ext: 'jpg', mime: 'image/jpeg' },
  { ext: 'webp', mime: 'image/webp' },
];

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!/^[a-zA-Z0-9_-]{4,80}$/.test(id)) {
    return NextResponse.json({ error: 'Invalid feedback image id' }, { status: 400 });
  }

  for (const entry of EXT_TO_MIME) {
    const candidate = path.join(FEEDBACK_IMAGE_DIR, `${id}.${entry.ext}`);
    try {
      const buffer = await readFile(candidate);
      return new NextResponse(new Uint8Array(buffer), {
        status: 200,
        headers: {
          'Content-Type': entry.mime,
          'Cache-Control': 'public, max-age=3600',
          'X-Content-Type-Options': 'nosniff',
        },
      });
    } catch {
      // Try next supported extension
    }
  }

  return NextResponse.json(
    { error: 'Không tìm thấy ảnh bằng chứng được đính kèm.' },
    { status: 404 }
  );
}
