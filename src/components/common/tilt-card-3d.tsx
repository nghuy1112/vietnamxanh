'use client';

import * as React from 'react';
import { cn } from '@/lib/utils/cn';

interface TiltCard3DProps {
  children: React.ReactNode;
  className?: string;
  maxTiltDeg?: number;
}

/**
 * Enterprise 3D perspective container responding subtly to cursor orientation.
 * Respects prefers-reduced-motion and avoids floaty distraction.
 */
export function TiltCard3D({
  children,
  className,
  maxTiltDeg = 4,
}: TiltCard3DProps) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const [transformStyle, setTransformStyle] = React.useState(
    'perspective(1100px) rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)'
  );
  const [sheenPos, setSheenPos] = React.useState<{ x: number; y: number; active: boolean }>({
    x: 50,
    y: 50,
    active: false,
  });

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const normX = (e.clientX - rect.left) / rect.width - 0.5;
    const normY = (e.clientY - rect.top) / rect.height - 0.5;

    const rotateY = Number((normX * maxTiltDeg * 2).toFixed(2));
    const rotateX = Number((-normY * maxTiltDeg * 2).toFixed(2));

    setTransformStyle(
      `perspective(1100px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) scale3d(1.01, 1.01, 1.01)`
    );
    setSheenPos({
      x: Math.round(((e.clientX - rect.left) / rect.width) * 100),
      y: Math.round(((e.clientY - rect.top) / rect.height) * 100),
      active: true,
    });
  };

  const handleMouseLeave = () => {
    setTransformStyle('perspective(1100px) rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)');
    setSheenPos((prev) => ({ ...prev, active: false }));
  };

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{
        transform: transformStyle,
        transition: 'transform 320ms cubic-bezier(0.16, 1, 0.3, 1)',
        willChange: 'transform',
      }}
      className={cn('relative rounded-2xl', className)}
    >
      {children}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-2xl transition-opacity duration-300"
        style={{
          opacity: sheenPos.active ? 0.28 : 0,
          background: `radial-gradient(circle 220px at ${sheenPos.x}% ${sheenPos.y}%, rgba(29, 182, 107, 0.16), transparent 70%)`,
        }}
      />
    </div>
  );
}
