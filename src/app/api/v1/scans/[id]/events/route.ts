import { getScanJobBundleById } from '@/lib/services/scan-repository';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const bundle = await getScanJobBundleById(id);

  if (!bundle) {
    return new Response(
      JSON.stringify({ error: `Không tìm thấy sự kiện cho scan job ${id}.` }),
      { status: 404, headers: { 'Content-Type': 'application/json' } }
    );
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    start(controller) {
      for (const ev of bundle.events) {
        const line = `event: scan_step\ndata: ${JSON.stringify(ev)}\n\n`;
        controller.enqueue(encoder.encode(line));
      }
      const terminalLine = `event: complete\ndata: ${JSON.stringify({
        scanId: bundle.job.id,
        status: bundle.job.status,
      })}\n\n`;
      controller.enqueue(encoder.encode(terminalLine));
      controller.close();
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  });
}
