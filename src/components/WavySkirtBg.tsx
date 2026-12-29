import React, { useEffect, useRef } from 'react';

const TILE = 160;
const BAND = 80;
const PIN_1 = 110.75;
const PIN_2 = 120.75;
const STEP = 20;

const LIGHT_PALETTE = {
  base: '#f1f0e8',
  greenBand: 'rgba(28, 110, 80, 0.55)',
  pinstripe: 'rgba(39, 51, 46, 0.85)',
  highlightRgb: [255, 255, 250] as const,
  highlightScale: 0.22,
  highlightCap: 0.26,
  shadowRgb: [9, 28, 20] as const,
  shadowScale: 0.25,
  shadowTrough: 0.05,
  shadowCap: 0.32,
};

const DARK_PALETTE = {
  base: '#10261c',
  greenBand: 'rgba(38, 128, 92, 0.45)',
  pinstripe: 'rgba(5, 12, 9, 0.90)',
  highlightRgb: [236, 214, 152] as const,
  highlightScale: 0.10,
  highlightCap: 0.11,
  shadowRgb: [3, 9, 6] as const,
  shadowScale: 0.34,
  shadowTrough: 0.08,
  shadowCap: 0.42,
};

// Small offscreen lighting buffer scaled smoothly by the GPU for silky 3D folds
const SHADE_W = 96;
const SHADE_H = 60;

// Height of the draped cloth surface at (x, y)
function clothHeight(x: number, y: number, phase: number): number {
  const u = x * 0.92 + y * 0.39; // diagonal pleat direction
  const v = -x * 0.39 + y * 0.92;
  const pleat = Math.sin(u * 0.0165 - phase + Math.sin(v * 0.005 + phase * 0.4) * 0.55);
  const billow = Math.sin(v * 0.0105 - phase * 0.6 + Math.cos(u * 0.006 + phase * 0.3) * 0.4) * 0.45;
  const ripple = Math.sin(u * 0.032 + v * 0.009 - phase * 1.2) * 0.14;
  return pleat + billow + ripple;
}

// Warp an undistorted plaid coordinate (x, y) onto the draped cloth
function warpPoint(x: number, y: number, phase: number): [number, number] {
  const h = clothHeight(x, y, phase);
  const dx =
    Math.sin(y * 0.011 + phase * 0.6) * 14 +
    Math.cos((x * 0.8 + y * 0.35) * 0.014 - phase) * 10 +
    h * 7;
  const dy = h * 18 + Math.sin(x * 0.009 + phase * 0.5) * 8;
  return [x + dx, y + dy];
}

interface WavySkirtBgProps {
  /** Initial fold offset so different sections show unique draped folds */
  phase?: number;
  /** When true, gently ripples the cloth (used only on the splash screen) */
  animate?: boolean;
  /** Wave speed multiplier when animate is true (lower = calmer breeze) */
  speed?: number;
}

export const WavySkirtBg: React.FC<WavySkirtBgProps> = ({
  phase = 0.85,
  animate = false,
  speed = 0.45,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const shadeCanvas = document.createElement('canvas');
    shadeCanvas.width = SHADE_W;
    shadeCanvas.height = SHADE_H;
    const shadeCtx = shadeCanvas.getContext('2d');
    if (!shadeCtx) return;
    const shadeImg = shadeCtx.createImageData(SHADE_W, SHADE_H);

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const shouldAnimate = animate && !reducedMotion;

    let width = 0;
    let height = 0;
    let rafId = 0;
    let currentPhase = phase;
    let isDark = document.documentElement.classList.contains('dark');
    let lastTime = performance.now();

    const resize = (force = false) => {
      const rect = canvas.getBoundingClientRect();
      const nextW = Math.max(1, Math.round(rect.width));
      const nextH = Math.max(1, Math.round(rect.height));
      if (!force && nextW === width && nextH === height) return false;
      width = nextW;
      height = nextH;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return true;
    };

    const drawFrame = (p: number) => {
      if (width === 0 || height === 0) return;
      const palette = isDark ? DARK_PALETTE : LIGHT_PALETTE;

      // 1. Base fabric
      ctx.fillStyle = palette.base;
      ctx.fillRect(0, 0, width, height);

      const xStart = -TILE * 2;
      const xEnd = width + TILE * 2;
      const yStart = -TILE * 2;
      const yEnd = height + TILE * 2;

      const xCount = Math.ceil((xEnd - xStart) / STEP);
      const yCount = Math.ceil((yEnd - yStart) / STEP);

      // 2. Wide vertical green blocks
      ctx.fillStyle = palette.greenBand;
      const firstColTile = Math.floor(xStart / TILE) * TILE;
      for (let tx = firstColTile; tx <= xEnd; tx += TILE) {
        const x0 = tx;
        const x1 = tx + BAND;
        ctx.beginPath();
        for (let j = 0; j <= yCount; j++) {
          const y = yStart + j * STEP;
          const [wx, wy] = warpPoint(x0, y, p);
          if (j === 0) ctx.moveTo(wx, wy);
          else ctx.lineTo(wx, wy);
        }
        for (let j = yCount; j >= 0; j--) {
          const y = yStart + j * STEP;
          const [wx, wy] = warpPoint(x1, y, p);
          ctx.lineTo(wx, wy);
        }
        ctx.closePath();
        ctx.fill();
      }

      // 3. Wide horizontal green blocks (overlaps naturally turn deep green)
      const firstRowTile = Math.floor(yStart / TILE) * TILE;
      for (let ty = firstRowTile; ty <= yEnd; ty += TILE) {
        const y0 = ty;
        const y1 = ty + BAND;
        ctx.beginPath();
        for (let i = 0; i <= xCount; i++) {
          const x = xStart + i * STEP;
          const [wx, wy] = warpPoint(x, y0, p);
          if (i === 0) ctx.moveTo(wx, wy);
          else ctx.lineTo(wx, wy);
        }
        for (let i = xCount; i >= 0; i--) {
          const x = xStart + i * STEP;
          const [wx, wy] = warpPoint(x, y1, p);
          ctx.lineTo(wx, wy);
        }
        ctx.closePath();
        ctx.fill();
      }

      // 4. Crisp dark double pinstripes (vertical)
      ctx.strokeStyle = palette.pinstripe;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let tx = firstColTile; tx <= xEnd; tx += TILE) {
        for (const offset of [PIN_1, PIN_2]) {
          const x = tx + offset;
          for (let j = 0; j <= yCount; j++) {
            const y = yStart + j * STEP;
            const [wx, wy] = warpPoint(x, y, p);
            if (j === 0) ctx.moveTo(wx, wy);
            else ctx.lineTo(wx, wy);
          }
        }
      }
      // 5. Crisp dark double pinstripes (horizontal)
      for (let ty = firstRowTile; ty <= yEnd; ty += TILE) {
        for (const offset of [PIN_1, PIN_2]) {
          const y = ty + offset;
          for (let i = 0; i <= xCount; i++) {
            const x = xStart + i * STEP;
            const [wx, wy] = warpPoint(x, y, p);
            if (i === 0) ctx.moveTo(wx, wy);
            else ctx.lineTo(wx, wy);
          }
        }
      }
      ctx.stroke();

      // 6. Smooth 3D fold highlights & shadows synced to the exact wave slope
      const data = shadeImg.data;
      const sampleEps = 10;
      for (let sy = 0; sy < SHADE_H; sy++) {
        const y = (sy / (SHADE_H - 1)) * height;
        for (let sx = 0; sx < SHADE_W; sx++) {
          const x = (sx / (SHADE_W - 1)) * width;
          const h = clothHeight(x, y, p);
          const dhdx =
            (clothHeight(x + sampleEps, y, p) - clothHeight(x - sampleEps, y, p)) /
            (sampleEps * 2);
          const dhdy =
            (clothHeight(x, y + sampleEps, p) - clothHeight(x, y - sampleEps, p)) /
            (sampleEps * 2);

          const light = -(dhdx * 0.85 + dhdy * 0.45) * 34;
          const idx = (sy * SHADE_W + sx) * 4;

          if (light >= 0) {
            const alpha = Math.min(palette.highlightCap, light * palette.highlightScale);
            data[idx] = palette.highlightRgb[0];
            data[idx + 1] = palette.highlightRgb[1];
            data[idx + 2] = palette.highlightRgb[2];
            data[idx + 3] = Math.round(alpha * 255);
          } else {
            const trough = Math.max(0, -h) * palette.shadowTrough;
            const alpha = Math.min(palette.shadowCap, -light * palette.shadowScale + trough);
            data[idx] = palette.shadowRgb[0];
            data[idx + 1] = palette.shadowRgb[1];
            data[idx + 2] = palette.shadowRgb[2];
            data[idx + 3] = Math.round(alpha * 255);
          }
        }
      }
      shadeCtx.putImageData(shadeImg, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(shadeCanvas, 0, 0, width, height);
    };

    const handleResize = () => {
      if (resize()) {
        drawFrame(currentPhase);
      }
    };

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      currentPhase += dt * speed;
      drawFrame(currentPhase);
      rafId = requestAnimationFrame(tick);
    };

    resize(true);
    drawFrame(currentPhase);

    if (shouldAnimate) {
      lastTime = performance.now();
      rafId = requestAnimationFrame(tick);
    }

    const themeObserver = new MutationObserver(() => {
      const nextDark = document.documentElement.classList.contains('dark');
      if (nextDark !== isDark) {
        isDark = nextDark;
        if (!shouldAnimate) drawFrame(currentPhase);
      }
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });

    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(handleResize) : null;
    if (resizeObserver) resizeObserver.observe(canvas);
    window.addEventListener('resize', handleResize);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      themeObserver.disconnect();
      if (resizeObserver) resizeObserver.disconnect();
      window.removeEventListener('resize', handleResize);
    };
  }, [phase, animate, speed]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 -z-20 h-full w-full"
    />
  );
};
