'use client';

import { useEffect, useRef } from 'react';
import * as THREE from 'three';

function createSoftParticleTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    2,
    size / 2,
    size / 2,
    size / 2
  );
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.32, 'rgba(74, 226, 147, 0.85)');
  grad.addColorStop(0.7, 'rgba(29, 182, 107, 0.25)');
  grad.addColorStop(1, 'rgba(29, 182, 107, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

/**
 * Interactive 3D hydrogen/molecular particle network in Three.js.
 * Follows pointer orientation and draws dynamic teal molecular bonds.
 */
export function HeroThreeBackground() {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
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

    const width = container.clientWidth || 1200;
    const height = container.clientHeight || 620;
    const isCompactViewport = width < 768;

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setSize(width, height);
    renderer.domElement.setAttribute('data-testid', 'hero-three-canvas');
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(52, width / height, 1, 1200);
    camera.position.z = 360;

    const group = new THREE.Group();
    scene.add(group);

    const particleCount = isCompactViewport ? 48 : 88;
    const spreadX = isCompactViewport ? 380 : 640;
    const spreadY = 300;
    const spreadZ = 220;
    const maxBondDist = isCompactViewport ? 95 : 112;
    const maxBondDistSq = maxBondDist * maxBondDist;

    const positions = new Float32Array(particleCount * 3);
    const velocities = new Float32Array(particleCount * 3);
    const colors = new Float32Array(particleCount * 3);

    const palette = [
      new THREE.Color('#1db66b'),
      new THREE.Color('#4ae293'),
      new THREE.Color('#2dd4bf'),
      new THREE.Color('#7cf0be'),
    ];

    for (let i = 0; i < particleCount; i++) {
      const i3 = i * 3;
      positions[i3] = (Math.random() - 0.5) * spreadX;
      positions[i3 + 1] = (Math.random() - 0.5) * spreadY;
      positions[i3 + 2] = (Math.random() - 0.5) * spreadZ;

      velocities[i3] = (Math.random() - 0.5) * 0.24;
      velocities[i3 + 1] = (Math.random() - 0.5) * 0.22;
      velocities[i3 + 2] = (Math.random() - 0.5) * 0.14;

      const c = palette[i % palette.length];
      colors[i3] = c.r;
      colors[i3 + 1] = c.g;
      colors[i3 + 2] = c.b;
    }

    const pointGeometry = new THREE.BufferGeometry();
    pointGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    pointGeometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const particleTexture = createSoftParticleTexture();
    const pointMaterial = new THREE.PointsMaterial({
      size: isCompactViewport ? 11 : 13,
      map: particleTexture ?? undefined,
      vertexColors: true,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const points = new THREE.Points(pointGeometry, pointMaterial);
    group.add(points);

    // Pre-allocated line buffer for hydrogen-style molecular bonds
    const maxSegments = (particleCount * (particleCount - 1)) / 2;
    const linePositions = new Float32Array(maxSegments * 6);
    const lineColors = new Float32Array(maxSegments * 6);
    const lineGeometry = new THREE.BufferGeometry();
    lineGeometry.setAttribute(
      'position',
      new THREE.BufferAttribute(linePositions, 3)
    );
    lineGeometry.setAttribute('color', new THREE.BufferAttribute(lineColors, 3));
    lineGeometry.setDrawRange(0, 0);

    const lineMaterial = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const lines = new THREE.LineSegments(lineGeometry, lineMaterial);
    group.add(lines);

    const pointer = { x: 0, y: 0, targetX: 0, targetY: 0, active: false };

    const handlePointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
      pointer.targetX = Math.max(-1.2, Math.min(1.2, nx));
      pointer.targetY = Math.max(-1.2, Math.min(1.2, ny));
      pointer.active = true;
    };

    const handleResize = () => {
      const nextW = container.clientWidth || window.innerWidth;
      const nextH = container.clientHeight || 560;
      camera.aspect = nextW / nextH;
      camera.updateProjectionMatrix();
      renderer.setSize(nextW, nextH);
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    const updateBonds = () => {
      let ptr = 0;
      let vertexCount = 0;
      for (let i = 0; i < particleCount; i++) {
        const i3 = i * 3;
        const ax = positions[i3];
        const ay = positions[i3 + 1];
        const az = positions[i3 + 2];

        for (let j = i + 1; j < particleCount; j++) {
          const j3 = j * 3;
          const dx = ax - positions[j3];
          const dy = ay - positions[j3 + 1];
          const dz = az - positions[j3 + 2];
          const distSq = dx * dx + dy * dy + dz * dz;

          if (distSq < maxBondDistSq) {
            const strength = 1 - Math.sqrt(distSq) / maxBondDist;
            linePositions[ptr] = ax;
            linePositions[ptr + 1] = ay;
            linePositions[ptr + 2] = az;
            linePositions[ptr + 3] = positions[j3];
            linePositions[ptr + 4] = positions[j3 + 1];
            linePositions[ptr + 5] = positions[j3 + 2];

            lineColors[ptr] = 0.14 * strength;
            lineColors[ptr + 1] = 0.84 * strength;
            lineColors[ptr + 2] = 0.58 * strength;
            lineColors[ptr + 3] = 0.18 * strength;
            lineColors[ptr + 4] = 0.88 * strength;
            lineColors[ptr + 5] = 0.65 * strength;

            ptr += 6;
            vertexCount += 2;
          }
        }
      }

      lineGeometry.setDrawRange(0, vertexCount);
      (lineGeometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      (lineGeometry.attributes.color as THREE.BufferAttribute).needsUpdate = true;
    };

    let rafId = 0;
    const halfX = spreadX * 0.55;
    const halfY = spreadY * 0.58;
    const halfZ = spreadZ * 0.55;

    const animate = () => {
      pointer.x += (pointer.targetX - pointer.x) * 0.055;
      pointer.y += (pointer.targetY - pointer.y) * 0.055;

      // Subtle 3D parallax camera rig tilt following cursor
      group.rotation.y = pointer.x * 0.14;
      group.rotation.x = -pointer.y * 0.1;

      const worldMouseX = pointer.x * (spreadX * 0.42);
      const worldMouseY = pointer.y * (spreadY * 0.42);

      for (let i = 0; i < particleCount; i++) {
        const i3 = i * 3;
        positions[i3] += velocities[i3];
        positions[i3 + 1] += velocities[i3 + 1];
        positions[i3 + 2] += velocities[i3 + 2];

        // Gentle hydro-molecular attraction/swirl around cursor
        if (pointer.active) {
          const dx = worldMouseX - positions[i3];
          const dy = worldMouseY - positions[i3 + 1];
          const distSq = dx * dx + dy * dy;
          if (distSq < 18000 && distSq > 400) {
            positions[i3] += dx * 0.0042;
            positions[i3 + 1] += dy * 0.0042;
          }
        }

        if (positions[i3] > halfX || positions[i3] < -halfX) velocities[i3] *= -1;
        if (positions[i3 + 1] > halfY || positions[i3 + 1] < -halfY) velocities[i3 + 1] *= -1;
        if (positions[i3 + 2] > halfZ || positions[i3 + 2] < -halfZ) velocities[i3 + 2] *= -1;
      }

      (pointGeometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      updateBonds();
      renderer.render(scene, camera);
      rafId = window.requestAnimationFrame(animate);
    };

    if (prefersReducedMotion) {
      updateBonds();
      renderer.render(scene, camera);
    } else {
      rafId = window.requestAnimationFrame(animate);
    }

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', handlePointerMove);
      resizeObserver.disconnect();
      pointGeometry.dispose();
      pointMaterial.dispose();
      lineGeometry.dispose();
      lineMaterial.dispose();
      particleTexture?.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-[1] overflow-hidden opacity-85"
    />
  );
}
