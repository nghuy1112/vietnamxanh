'use client';

import { useState } from 'react';
import {
  Camera,
  ExternalLink,
  Globe,
  Lock,
  Monitor,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { RiskLevel } from '@/types/risk';
import { AiAnalysisResult } from '@/types/scan';

interface LiveWebsitePreviewProps {
  targetUrl: string;
  riskLevel: RiskLevel;
  aiAnalysis: AiAnalysisResult;
  onInspectZoom: (src: string, title: string) => void;
}

export function LiveWebsitePreview({
  targetUrl,
  riskLevel,
  aiAnalysis,
  onInspectZoom,
}: LiveWebsitePreviewProps) {
  const [mode, setMode] = useState<'screenshot' | 'live'>('screenshot');
  const [allowDangerLive, setAllowDangerLive] = useState(false);
  const [iframeKey, setIframeKey] = useState(0);
  const [liveLoaded, setLiveLoaded] = useState(false);

  const preview = aiAnalysis.screenshotPreview;
  const isDangerous = riskLevel === 'high' || riskLevel === 'critical';
  const isDeadOrUnreachable =
    preview.httpStatus === 404 ||
    preview.httpStatus === 410 ||
    preview.httpStatus === 451 ||
    preview.httpStatus === null;

  const canRenderIframe = !isDangerous || allowDangerLive;

  return (
    <div className="flex flex-col">
      {/* Mode Switcher */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-1">
        <button
          type="button"
          onClick={() => setMode('screenshot')}
          className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
            mode === 'screenshot'
              ? 'bg-white text-[#10363b] shadow-xs border border-slate-200/80'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Camera className="h-3.5 w-3.5 text-[#1db66b]" />
          Ảnh chụp Sandbox
        </button>
        <button
          type="button"
          onClick={() => setMode('live')}
          className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
            mode === 'live'
              ? 'bg-[#10363b] text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Monitor className="h-3.5 w-3.5" />
          Trải nghiệm Trực tiếp
        </button>
      </div>

      {mode === 'screenshot' ? (
        <div>
          {preview.realScreenshotUrl ? (
            <button
              type="button"
              onClick={() =>
                onInspectZoom(
                  preview.realScreenshotUrl as string,
                  `Ảnh chụp trình duyệt cô lập — ${preview.simulatedUrlBar}`
                )
              }
              className="group relative w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-950 text-left transition-all hover:border-[#1db66b]"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={preview.realScreenshotUrl}
                alt={`Ảnh chụp thực tế từ trình duyệt Sandbox cho ${preview.simulatedUrlBar}`}
                className="max-h-[260px] w-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.015]"
              />
              <div className="flex items-center justify-between border-t border-slate-800 bg-slate-900/95 px-3 py-2 text-[11px] text-slate-200">
                <span>Nhấn để phóng to ảnh chụp Sandbox</span>
                <span className="font-semibold text-[#4ae293]">
                  {aiAnalysis.browserObservation?.executed
                    ? 'Playwright Sandbox'
                    : 'Archive Snapshot'}
                </span>
              </div>
            </button>
          ) : (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/80 px-4 py-10 text-center">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl border border-slate-200 bg-white shadow-xs">
                <Globe className="h-5 w-5 text-slate-400" />
              </div>
              <p className="text-xs font-semibold text-slate-700">
                Chưa có ảnh chụp màn hình từ trình duyệt Sandbox
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
                {aiAnalysis.browserObservation?.statusNote ||
                  'Website đích chặn truy cập headless hoặc không phản hồi.'}
              </p>
            </div>
          )}
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
          {/* Simulated Browser Toolbar */}
          <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-slate-100 px-3 py-2">
            <div className="flex min-w-0 flex-1 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] text-slate-600">
              <Lock className="h-3 w-3 shrink-0 text-[#1db66b]" />
              <span className="truncate font-mono">{targetUrl}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setLiveLoaded(false);
                setIframeKey((prev) => prev + 1);
              }}
              title="Tải lại khung cô lập"
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
            <a
              href={targetUrl}
              target="_blank"
              rel="noopener noreferrer nofollow"
              title="Mở trong tab trình duyệt riêng (Cẩn trọng)"
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            >
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>

          {/* Dead / 404 Technical Notice */}
          {isDeadOrUnreachable && (
            <div className="border-b border-amber-200 bg-amber-50 px-3 py-2 text-[11px] leading-relaxed text-amber-800">
              Trang đích ghi nhận trạng thái{' '}
              <strong>
                {preview.httpStatus ? `HTTP ${preview.httpStatus}` : 'khó kết nối'}
              </strong>
              . Hệ thống vẫn mở khung cô lập để bạn kiểm chứng trực quan nếu trang có phản hồi hoặc nội dung 404.
            </div>
          )}

          {/* Safety Gate Overlay for High / Critical Risk Websites */}
          {!canRenderIframe ? (
            <div className="flex flex-col items-center justify-center bg-rose-50/90 px-4 py-8 text-center">
              <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-rose-100 text-rose-600">
                <ShieldAlert className="h-6 w-6" />
              </div>
              <p className="text-xs font-bold text-rose-900">
                Khóa an toàn đang bật cho website Nguy hiểm
              </p>
              <p className="mt-1.5 max-w-xs text-[11px] leading-relaxed text-rose-800">
                Website này được xếp loại rủi ro cao. Nếu mở xem trực tiếp, tuyệt đối không đăng nhập, không nhập OTP và không tải xuống bất kỳ tệp nào.
              </p>
              <button
                type="button"
                onClick={() => setAllowDangerLive(true)}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3.5 py-2 text-xs font-bold text-rose-700 shadow-xs transition-colors hover:bg-rose-600 hover:text-white cursor-pointer"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Mở khung tương tác cô lập (Chỉ quan sát)
              </button>
            </div>
          ) : (
            <div className="relative bg-slate-50">
              {!liveLoaded && (
                <div className="absolute inset-0 z-10 flex items-center justify-center bg-slate-50/90 text-xs font-medium text-slate-500">
                  Đang nạp trang web trong khung sandbox...
                </div>
              )}
              <iframe
                key={iframeKey}
                src={targetUrl}
                title={`Khung tương tác cô lập cho ${targetUrl}`}
                sandbox="allow-scripts allow-forms allow-same-origin"
                referrerPolicy="no-referrer"
                loading="lazy"
                onLoad={() => setLiveLoaded(true)}
                className="h-[310px] w-full border-0 bg-white"
              />
              <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-3 py-1.5 text-[10px] text-slate-500">
                <span>Khung iframe cô lập (Chặn pop-up & top navigation)</span>
                <span>Một số site bật X-Frame-Options có thể từ chối nhúng</span>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
