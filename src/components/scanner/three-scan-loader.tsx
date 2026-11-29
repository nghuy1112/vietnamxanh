'use client';

import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

const SCAN_STAGES = [
  'Chuẩn hóa URL, Punycode và kiểm tra bảo mật SSRF',
  'Truy vấn PhishTank Feed, Google Safe Browsing, VirusTotal, URLhaus',
  'Phân tích cấu trúc PaaS, tên miền DNS, TLS X.509 & ICANN RDAP',
  'Mở trang trong Playwright Browser Sandbox & chụp ảnh thực tế',
  'Phân tích đa phương thức Gemini AI và tổng hợp điểm thống nhất',
];

interface ThreeScanLoaderProps {
  targetQuery?: string;
  variant?: 'dark' | 'light';
}

/**
 * Interactive 3D Geodesic Core + Radar Rings in Three.js while analyzing a target URL.
 */
export function ThreeScanLoader({
  targetQuery,
  variant = 'dark',
}: ThreeScanLoaderProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const fallbackRef = useRef<HTMLDivElement>(null);
  const [stageIdx, setStageIdx] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setStageIdx((prev) => (prev + 1) % SCAN_STAGES.length);
    }, 1500);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const container = viewportRef.current;
    if (!container) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance',
      });
    } catch {
      return;
    }

    if (fallbackRef.current) {
      fallbackRef.current.style.display = 'none';
    }

    const size = 148;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(size, size);
    renderer.domElement.setAttribute('data-testid', 'three-scan-loader-canvas');
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(44, 1, 0.1, 100);
    camera.position.z = 5.4;

    const outerGeo = new THREE.IcosahedronGeometry(1.38, 1);
    const outerMat = new THREE.MeshBasicMaterial({
      color: 0x1db66b,
      wireframe: true,
      transparent: true,
      opacity: 0.72,
    });
    const outerMesh = new THREE.Mesh(outerGeo, outerMat);
    scene.add(outerMesh);

    const coreGeo = new THREE.OctahedronGeometry(0.68, 0);
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0x2dd4bf,
      wireframe: true,
      transparent: true,
      opacity: 0.9,
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    scene.add(coreMesh);

    const ring1Geo = new THREE.TorusGeometry(1.78, 0.024, 10, 64);
    const ring1Mat = new THREE.MeshBasicMaterial({
      color: 0x4ae293,
      transparent: true,
      opacity: 0.6,
    });
    const ring1 = new THREE.Mesh(ring1Geo, ring1Mat);
    ring1.rotation.x = Math.PI / 2.6;
    scene.add(ring1);

    const ring2Geo = new THREE.TorusGeometry(2.04, 0.018, 10, 64);
    const ring2Mat = new THREE.MeshBasicMaterial({
      color: variant === 'dark' ? 0x99f6e4 : 0x0f766e,
      transparent: true,
      opacity: 0.45,
    });
    const ring2 = new THREE.Mesh(ring2Geo, ring2Mat);
    ring2.rotation.y = Math.PI / 3;
    scene.add(ring2);

    let rafId = 0;
    const renderFrame = () => {
      outerMesh.rotation.y += 0.012;
      outerMesh.rotation.x += 0.006;
      coreMesh.rotation.y -= 0.022;
      coreMesh.rotation.z += 0.012;
      ring1.rotation.z += 0.018;
      ring2.rotation.x -= 0.014;
      ring2.rotation.z += 0.01;
      renderer.render(scene, camera);
      rafId = window.requestAnimationFrame(renderFrame);
    };

    if (prefersReducedMotion) {
      renderer.render(scene, camera);
    } else {
      rafId = window.requestAnimationFrame(renderFrame);
    }

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      outerGeo.dispose();
      outerMat.dispose();
      coreGeo.dispose();
      coreMat.dispose();
      ring1Geo.dispose();
      ring1Mat.dispose();
      ring2Geo.dispose();
      ring2Mat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [variant]);

  const isDark = variant === 'dark';

  return (
    <div
      role="status"
      data-testid="three-scan-loader"
      className={
        isDark
          ? 'mt-3 rounded-2xl border border-[#1db66b]/35 bg-[#082226]/95 p-4 text-left text-white shadow-2xl backdrop-blur-md'
          : 'mt-3 rounded-2xl border border-emerald-200 bg-white p-4 text-left text-[#10363b] shadow-lg'
      }
    >
      <div className="flex flex-col sm:flex-row items-center gap-4">
        {/* Three.js 3D Geodesic Core */}
        <div className="relative flex h-[148px] w-[148px] shrink-0 items-center justify-center rounded-xl border border-[#1db66b]/25 bg-radial from-[#1db66b]/15 to-transparent">
          <div ref={viewportRef} className="relative z-10 h-[148px] w-[148px]" />
          <div
            ref={fallbackRef}
            className="pointer-events-none absolute inset-4 rounded-full border-2 border-dashed border-[#1db66b] animate-radar-spin"
          />
        </div>

        {/* Live Telemetry Steps */}
        <div className="min-w-0 flex-1 space-y-2.5 w-full">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#1db66b]">
              <span className="h-2 w-2 rounded-full bg-[#1db66b] animate-pulse" />
              Đang phân tích sâu Tiêu chuẩn &amp; Gemini AI
            </span>
            {targetQuery && (
              <span
                className={
                  isDark
                    ? 'max-w-[230px] truncate rounded-md bg-white/10 px-2 py-0.5 font-mono text-[11px] text-emerald-200'
                    : 'max-w-[230px] truncate rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-700'
                }
              >
                {targetQuery}
              </span>
            )}
          </div>

          <div className="space-y-1.5">
            {SCAN_STAGES.map((label, idx) => {
              const active = idx === stageIdx;
              const passed = idx < stageIdx;
              return (
                <div
                  key={label}
                  className={`flex items-center gap-2 rounded-lg px-2.5 py-1 text-xs transition-all duration-300 ${
                    active
                      ? isDark
                        ? 'bg-[#1db66b]/20 text-white font-semibold border border-[#1db66b]/40'
                        : 'bg-emerald-50 text-[#10363b] font-semibold border border-emerald-200'
                      : passed
                        ? isDark
                          ? 'text-emerald-300/80'
                          : 'text-emerald-700/85'
                        : isDark
                          ? 'text-slate-400'
                          : 'text-slate-400'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                      active
                        ? 'bg-[#4ae293] scale-125'
                        : passed
                          ? 'bg-[#1db66b]'
                          : 'bg-slate-500/40'
                    }`}
                  />
                  <span className="truncate">{label}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
