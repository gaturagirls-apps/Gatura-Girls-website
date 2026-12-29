import React, { useEffect, useRef } from 'react';

const TILE = 160;
const BAND = 80;
const PIN_1 = 110.75;
const PIN_2 = 120.75;
const STEP = 20;

const BASE_COLOR = '#f1f0e8';
const GREEN_BAND = 'rgba(28, 110, 80, 0.55)';
const PINSTRIPE = 'rgba(39, 51, 46, 0.85)';

// Small offscreen lighting buffer scaled smoothly by the GPU for silky 3D folds
const SHADE_W = 96;
const SHADE_H = 60;

// Height of the static draped cloth surface at (x, y)
function clothHeight(x: number, y: number, phase: number): number {
  const u = x * 0.92 + y * 0.39; // diagonal pleat direction
  const v = -x * 0.39 + y * 0.92;
  const pleat = Math.sin(u * 0.0165 - phase + Math.sin(v * 0.005 + phase * 0.4) * 0.55);
  const billow = Math.sin(v * 0.0105 - phase * 0.6 + Math.cos(u * 0.006 + phase * 0.3) * 0.4) * 0.45;
  const ripple = Math.sin(u * 0.032 + v * 0.009 - phase * 1.2) * 0.14;
  return pleat + billow + ripple;
}

// Warp an undistorted plaid coordinate (x, y) onto the static draped cloth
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
  /** Static fold offset so different sections show unique draped folds */
  phase?: number;
}

export const WavySkirtBg: React.FC<WavySkirtBgProps> = ({ phase = 0.85 }) => {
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

    let lastW = 0;
    let lastH = 0;

    const render = () => {
      const rect = canvas.getBoundingClientRect();
      const width = Math.max(1, Math.round(rect.width));
      const height = Math.max(1, Math.round(rect.height));
      if (width === lastW && height === lastH) return;
      lastW = width;
      lastH = height;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // 1. Base ivory fabric
      ctx.fillStyle = BASE_COLOR;
      ctx.fillRect(0, 0, width, height);

      const xStart = -TILE * 2;
      const xEnd = width + TILE * 2;
      const yStart = -TILE * 2;
      const yEnd = height + TILE * 2;

      const xCount = Math.ceil((xEnd - xStart) / STEP);
      const yCount = Math.ceil((yEnd - yStart) / STEP);

      // 2. Wide vertical green blocks
      ctx.fillStyle = GREEN_BAND;
      const firstColTile = Math.floor(xStart / TILE) * TILE;
      for (let tx = firstColTile; tx <= xEnd; tx += TILE) {
        const x0 = tx;
        const x1 = tx + BAND;
        ctx.beginPath();
        for (let j = 0; j <= yCount; j++) {
          const y = yStart + j * STEP;
          const [wx, wy] = warpPoint(x0, y, phase);
          if (j === 0) ctx.moveTo(wx, wy);
          else ctx.lineTo(wx, wy);
        }
        for (let j = yCount; j >= 0; j--) {
          const y = yStart + j * STEP;
          const [wx, wy] = warpPoint(x1, y, phase);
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
          const [wx, wy] = warpPoint(x, y0, phase);
          if (i === 0) ctx.moveTo(wx, wy);
          else ctx.lineTo(wx, wy);
        }
        for (let i = xCount; i >= 0; i--) {
          const x = xStart + i * STEP;
          const [wx, wy] = warpPoint(x, y1, phase);
          ctx.lineTo(wx, wy);
        }
        ctx.closePath();
        ctx.fill();
      }

      // 4. Crisp dark double pinstripes (vertical)
      ctx.strokeStyle = PINSTRIPE;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let tx = firstColTile; tx <= xEnd; tx += TILE) {
        for (const offset of [PIN_1, PIN_2]) {
          const x = tx + offset;
          for (let j = 0; j <= yCount; j++) {
            const y = yStart + j * STEP;
            const [wx, wy] = warpPoint(x, y, phase);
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
            const [wx, wy] = warpPoint(x, y, phase);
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
          const h = clothHeight(x, y, phase);
          const dhdx =
            (clothHeight(x + sampleEps, y, phase) - clothHeight(x - sampleEps, y, phase)) /
            (sampleEps * 2);
          const dhdy =
            (clothHeight(x, y + sampleEps, phase) - clothHeight(x, y - sampleEps, phase)) /
            (sampleEps * 2);

          const light = -(dhdx * 0.85 + dhdy * 0.45) * 34;
          const idx = (sy * SHADE_W + sx) * 4;

          if (light >= 0) {
            const alpha = Math.min(0.26, light * 0.22);
            data[idx] = 255;
            data[idx + 1] = 255;
            data[idx + 2] = 250;
            data[idx + 3] = Math.round(alpha * 255);
          } else {
            const trough = Math.max(0, -h) * 0.05;
            const alpha = Math.min(0.32, -light * 0.25 + trough);
            data[idx] = 9;
            data[idx + 1] = 28;
            data[idx + 2] = 20;
            data[idx + 3] = Math.round(alpha * 255);
          }
        }
      }
      shadeCtx.putImageData(shadeImg, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(shadeCanvas, 0, 0, width, height);
    };

    render();

    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(render) : null;
    if (resizeObserver) resizeObserver.observe(canvas);
    window.addEventListener('resize', render);

    return () => {
      if (resizeObserver) resizeObserver.disconnect();
      window.removeEventListener('resize', render);
    };
  }, [phase]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 -z-20 h-full w-full"
    />
  );
};
