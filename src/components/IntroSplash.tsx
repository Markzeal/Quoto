import React, { useEffect, useRef, useState } from 'react';

interface IntroSplashProps {
  onComplete: () => void;
  onRevealStart?: () => void;
}

interface Point2D {
  x: number;
  y: number;
}

interface RGB {
  r: number;
  g: number;
  b: number;
}

interface OpticalShard {
  // Target assembled coordinates in viewport CSS px
  tx: number;
  ty: number;
  // Live kinematic state updated strictly via deltaTime
  x: number;
  y: number;
  rot: number;
  tilt: number;
  // Phase 1 scattered start & slow weightless drift
  sx: number;
  sy: number;
  driftX: number;
  driftY: number;
  sRot: number;
  driftRot: number;
  sScale: number;
  sTilt: number;
  tiltSpeed: number;
  // Captured starting state when Phase 2 assembly begins
  mergeStartX: number;
  mergeStartY: number;
  mergeStartRot: number;
  mergeStartTilt: number;
  mergeDelay: number; // Soft per-shard stagger (0ms to 450ms)
  // Phase 4 slow-motion break-off kinematics (stepped via deltaTime)
  vx: number;
  vy: number;
  spin: number;
  burstTiltSpeed: number;
  gravity: number;
  drag: number;
  fadeRate: number;
  glintAngle: number;
  // Irregular angular polygon (3 to 5 sharp vertices around 0,0)
  vertices: Point2D[];
  radius: number;
  litEdgeIndices: number[];
  shadowEdgeIndices: number[];
  creaseIndex: number;
  // Position-mapped dual-tone glass color (#38BDF8 -> #34D399)
  rgb: RGB;
  tintAlpha: number;
}

interface MicroSplinter {
  tx: number;
  ty: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  spin: number;
  gravity: number;
  drag: number;
  size: number;
  aspect: number;
  twinklePhase: number;
  twinkleSpeed: number;
  fadeRate: number;
  rgb: RGB;
}

interface FractureBranch {
  points: Point2D[];
  startDelay: number;
  width: number;
  isSecondary: boolean;
}

// Exact 9.0-second (9000ms) slow-motion 4-phase choreography
const TOTAL_DURATION_MS = 9000;
const PHASE1_FADEIN_MS = 700; // 0 -> 700ms: Smooth fade-in of scattered shards
const PHASE1_END_MS = 1800; // 0 -> 1800ms (1.8s): Slow Void & Weightless Shards
const PHASE2_END_MS = 4300; // 1800 -> 4300ms (2.5s): Slow-Motion Glass Assembly
const CROSSFADE_START_MS = 3900; // 3900 -> 4300ms (400ms): Soft cross-fade to solid glass wordmark
const SWEEP_START_MS = 4450; // 4450 -> 6450ms (2.0s): Slow, silky diagonal light glide
const SWEEP_END_MS = 6450;
const PHASE3_END_MS = 6800; // 6450 -> 6800ms (350ms): Calm hold before cracking
const CRACK_DURATION_MS = 700; // 6800 -> 7500ms (0.7s): Slow spreading hairline fractures
const SHATTER_START_MS = PHASE3_END_MS + CRACK_DURATION_MS; // 7500ms
const VOID_FADE_START_MS = 7800; // 7800 -> 9000ms (1.2s): Smooth #06090D void dissolve
const PASS_THROUGH_MS = 8500;

const SKY_BLUE: RGB = { r: 56, g: 189, b: 248 }; // #38BDF8 (Primary)
const ICE_TEAL: RGB = { r: 54, g: 202, b: 202 }; // Center blend
const EMERALD: RGB = { r: 52, g: 211, b: 153 }; // #34D399 (Secondary)

function clamp01(value: number): number {
  return value < 0 ? 0 : value > 1 ? 1 : value;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpDualToneRgb(u: number): RGB {
  const t = clamp01(u);
  if (t < 0.5) {
    const k = t * 2;
    return {
      r: Math.round(lerp(SKY_BLUE.r, ICE_TEAL.r, k)),
      g: Math.round(lerp(SKY_BLUE.g, ICE_TEAL.g, k)),
      b: Math.round(lerp(SKY_BLUE.b, ICE_TEAL.b, k)),
    };
  }
  const k = (t - 0.5) * 2;
  return {
    r: Math.round(lerp(ICE_TEAL.r, EMERALD.r, k)),
    g: Math.round(lerp(ICE_TEAL.g, EMERALD.g, k)),
    b: Math.round(lerp(ICE_TEAL.b, EMERALD.b, k)),
  };
}

function rgbaStr(c: RGB, alpha: number): string {
  return `rgba(${c.r}, ${c.g}, ${c.b}, ${alpha.toFixed(3)})`;
}

function easeInOutSine(t: number): number {
  const c = clamp01(t);
  return -(Math.cos(Math.PI * c) - 1) / 2;
}

function easeInOutCubic(t: number): number {
  const c = clamp01(t);
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

/**
 * Very gentle sine/cubic ease-in-out curve for smooth, zero-snap slow-motion convergence.
 */
function easeGentleAssembly(t: number): number {
  const c = clamp01(t);
  return easeInOutSine(c) * 0.55 + easeInOutCubic(c) * 0.45;
}

function easeOutCubic(t: number): number {
  const c = clamp01(t);
  return 1 - Math.pow(1 - c, 3);
}

/**
 * Draws the bold "Quoto" silhouette (including signature dot over the first 'o').
 */
function fillWordmarkSilhouette(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  centerY: number,
  fontSize: number
): {
  width: number;
  height: number;
  left: number;
  top: number;
  quWidth: number;
  dotX: number;
  dotY: number;
  dotRadius: number;
} {
  ctx.font = `800 ${fontSize}px "Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';

  const fullText = 'Quoto';
  const totalWidth = ctx.measureText(fullText).width;
  const quWidth = ctx.measureText('Qu').width;
  const firstOWidth = ctx.measureText('o').width;
  const startX = centerX - totalWidth / 2;
  const dotX = startX + quWidth + firstOWidth * 0.5;
  const dotY = centerY - fontSize * 0.37;
  const dotRadius = Math.max(2.8, fontSize * 0.056);

  ctx.fillText(fullText, startX, centerY);
  ctx.beginPath();
  ctx.arc(dotX, dotY, dotRadius, 0, Math.PI * 2);
  ctx.fill();

  return {
    width: totalWidth,
    height: fontSize * 1.15,
    left: startX,
    top: centerY - fontSize * 0.58,
    quWidth,
    dotX,
    dotY,
    dotRadius,
  };
}

function strokeWordmarkSilhouette(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  centerY: number,
  fontSize: number,
  offsetX = 0,
  offsetY = 0
) {
  ctx.font = `800 ${fontSize}px "Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';

  const fullText = 'Quoto';
  const totalWidth = ctx.measureText(fullText).width;
  const quWidth = ctx.measureText('Qu').width;
  const firstOWidth = ctx.measureText('o').width;
  const startX = centerX - totalWidth / 2 + offsetX;
  const y = centerY + offsetY;
  const dotX = startX + quWidth + firstOWidth * 0.5;
  const dotY = y - fontSize * 0.37;
  const dotRadius = Math.max(2.8, fontSize * 0.056);

  ctx.strokeText(fullText, startX, y);
  ctx.beginPath();
  ctx.arc(dotX, dotY, dotRadius, 0, Math.PI * 2);
  ctx.stroke();
}

/**
 * Renders the solid beveled dual-tone optical glass "Quoto" wordmark offscreen.
 */
function buildDualToneGlassWordmark(
  maskCanvas: HTMLCanvasElement,
  boxWidth: number,
  boxHeight: number,
  fontSize: number,
  dpr: number,
  bounds: {
    width: number;
    height: number;
    left: number;
    top: number;
    quWidth: number;
    dotX: number;
    dotY: number;
    dotRadius: number;
  },
  boostedClarity: boolean
): HTMLCanvasElement {
  const out = document.createElement('canvas');
  out.width = Math.round(boxWidth * dpr);
  out.height = Math.round(boxHeight * dpr);
  const ctx = out.getContext('2d');
  if (!ctx) return out;

  const cx = boxWidth / 2;
  const cy = boxHeight / 2;
  const topY = cy - fontSize * 0.52;
  const botY = cy + fontSize * 0.48;

  ctx.scale(dpr, dpr);

  // Layer 1: Restrained translucent #38BDF8 -> #34D399 outer glass rim glow
  if (!boostedClarity) {
    ctx.save();
    ctx.lineJoin = 'round';
    const outerGlowGrad = ctx.createLinearGradient(
      bounds.left,
      topY,
      bounds.left + bounds.width,
      botY
    );
    outerGlowGrad.addColorStop(0.0, 'rgba(56, 189, 248, 0.16)');
    outerGlowGrad.addColorStop(0.5, 'rgba(54, 202, 202, 0.14)');
    outerGlowGrad.addColorStop(1.0, 'rgba(52, 211, 153, 0.16)');
    ctx.lineWidth = Math.max(3.0, fontSize * 0.03);
    ctx.strokeStyle = outerGlowGrad;
    strokeWordmarkSilhouette(ctx, cx, cy, fontSize, 0, 0);

    // Subtle chromatic dispersion micro-strokes
    ctx.lineWidth = 1.0;
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.24)';
    strokeWordmarkSilhouette(ctx, cx, cy, fontSize, -0.85, -0.7);
    const rimTintGrad = ctx.createLinearGradient(
      bounds.left,
      cy,
      bounds.left + bounds.width,
      cy
    );
    rimTintGrad.addColorStop(0, 'rgba(56, 189, 248, 0.34)');
    rimTintGrad.addColorStop(1, 'rgba(52, 211, 153, 0.34)');
    ctx.strokeStyle = rimTintGrad;
    strokeWordmarkSilhouette(ctx, cx, cy, fontSize, 0.85, 0.75);
    ctx.restore();
  }

  // Layer 2: Clipped sculpted glass body
  const bodyCanvas = document.createElement('canvas');
  bodyCanvas.width = Math.round(boxWidth * dpr);
  bodyCanvas.height = Math.round(boxHeight * dpr);
  const bCtx = bodyCanvas.getContext('2d');

  if (bCtx) {
    bCtx.scale(dpr, dpr);
    bCtx.drawImage(maskCanvas, 0, 0);

    bCtx.globalCompositeOperation = 'source-in';
    bCtx.fillStyle = boostedClarity
      ? 'rgba(11, 17, 23, 0.16)'
      : 'rgba(11, 17, 23, 0.34)';
    bCtx.fillRect(0, 0, boxWidth, boxHeight);

    // Smooth horizontal-diagonal Sky-Blue -> Ice-Teal -> Emerald optical glass gradient
    bCtx.globalCompositeOperation = 'source-atop';
    const dualGrad = bCtx.createLinearGradient(
      bounds.left,
      topY,
      bounds.left + bounds.width,
      botY
    );
    const bodyAlpha = boostedClarity ? 0.58 : 0.40;
    const midAlpha = boostedClarity ? 0.50 : 0.34;
    dualGrad.addColorStop(0.0, `rgba(56, 189, 248, ${bodyAlpha})`);
    dualGrad.addColorStop(0.32, `rgba(56, 194, 236, ${bodyAlpha})`);
    dualGrad.addColorStop(0.52, `rgba(54, 202, 202, ${midAlpha})`);
    dualGrad.addColorStop(0.72, `rgba(53, 208, 172, ${bodyAlpha})`);
    dualGrad.addColorStop(1.0, `rgba(52, 211, 153, ${bodyAlpha})`);
    bCtx.fillStyle = dualGrad;
    bCtx.fillRect(0, 0, boxWidth, boxHeight);

    // Frosted upper-half glass reflection fading cleanly mid-letter
    const frostGrad = bCtx.createLinearGradient(0, topY, 0, botY);
    frostGrad.addColorStop(
      0.0,
      boostedClarity ? 'rgba(248, 250, 252, 0.44)' : 'rgba(248, 250, 252, 0.35)'
    );
    frostGrad.addColorStop(
      0.34,
      boostedClarity ? 'rgba(248, 250, 252, 0.16)' : 'rgba(248, 250, 252, 0.12)'
    );
    frostGrad.addColorStop(0.50, 'rgba(248, 250, 252, 0.0)');
    frostGrad.addColorStop(
      0.53,
      boostedClarity ? 'rgba(11, 17, 23, 0.10)' : 'rgba(11, 17, 23, 0.24)'
    );
    frostGrad.addColorStop(
      0.86,
      boostedClarity ? 'rgba(11, 17, 23, 0.04)' : 'rgba(11, 17, 23, 0.12)'
    );
    frostGrad.addColorStop(
      1.0,
      boostedClarity ? 'rgba(248, 250, 252, 0.22)' : 'rgba(248, 250, 252, 0.15)'
    );
    bCtx.fillStyle = frostGrad;
    bCtx.fillRect(0, 0, boxWidth, boxHeight);

    // Fine internal crystal seam lines
    bCtx.save();
    bCtx.lineWidth = 0.65;
    const seamCount = 22;
    for (let i = 0; i < seamCount; i++) {
      const u = i / seamCount;
      const seamRgb = lerpDualToneRgb(u);
      const seedA = Math.sin(i * 12.9898) * 43758.5453;
      const randA = seedA - Math.floor(seedA);
      const seedB = Math.sin((i + 7) * 78.233) * 43758.5453;
      const randB = seedB - Math.floor(seedB);

      const x1 = bounds.left + u * bounds.width + (randA - 0.5) * 16;
      const y1 = topY + randB * fontSize * 0.24;
      const angle = 0.48 + randA * 1.25;
      const len = fontSize * (0.48 + randB * 0.48);
      const midX = x1 + Math.cos(angle) * len * 0.5 + (randB - 0.5) * 8;
      const midY = y1 + Math.sin(angle) * len * 0.5;
      const x2 = x1 + Math.cos(angle + (randA - 0.5) * 0.3) * len;
      const y2 = y1 + Math.sin(angle + (randA - 0.5) * 0.3) * len;

      bCtx.beginPath();
      bCtx.moveTo(x1, y1);
      bCtx.lineTo(midX, midY);
      bCtx.lineTo(x2, y2);
      bCtx.strokeStyle =
        i % 2 === 0
          ? rgbaStr(seamRgb, boostedClarity ? 0.24 : 0.15)
          : `rgba(248, 250, 252, ${boostedClarity ? 0.20 : 0.13})`;
      bCtx.stroke();
    }
    bCtx.restore();

    // Crisp 1px bright white inner top-edge bevel highlight
    const topBevel = document.createElement('canvas');
    topBevel.width = Math.round(boxWidth * dpr);
    topBevel.height = Math.round(boxHeight * dpr);
    const tbCtx = topBevel.getContext('2d');
    if (tbCtx) {
      tbCtx.scale(dpr, dpr);
      tbCtx.drawImage(maskCanvas, 0, 0);
      tbCtx.globalCompositeOperation = 'destination-out';
      tbCtx.drawImage(maskCanvas, 0.45, 1.45);
      tbCtx.globalCompositeOperation = 'source-in';
      tbCtx.fillStyle = boostedClarity
        ? 'rgba(248, 250, 252, 0.94)'
        : 'rgba(248, 250, 252, 0.85)';
      tbCtx.fillRect(0, 0, boxWidth, boxHeight);

      bCtx.globalCompositeOperation = 'source-atop';
      bCtx.drawImage(topBevel, 0, 0, boxWidth, boxHeight);
    }

    // Subtle dual-tone inner bottom refraction rim
    const bottomBevel = document.createElement('canvas');
    bottomBevel.width = Math.round(boxWidth * dpr);
    bottomBevel.height = Math.round(boxHeight * dpr);
    const bbCtx = bottomBevel.getContext('2d');
    if (bbCtx) {
      bbCtx.scale(dpr, dpr);
      bbCtx.drawImage(maskCanvas, 0, 0);
      bbCtx.globalCompositeOperation = 'destination-out';
      bbCtx.drawImage(maskCanvas, -0.4, -1.4);
      bbCtx.globalCompositeOperation = 'source-in';
      const botRimGrad = bbCtx.createLinearGradient(
        bounds.left,
        cy,
        bounds.left + bounds.width,
        cy
      );
      botRimGrad.addColorStop(0, 'rgba(56, 189, 248, 0.46)');
      botRimGrad.addColorStop(0.5, 'rgba(54, 202, 202, 0.40)');
      botRimGrad.addColorStop(1, 'rgba(52, 211, 153, 0.46)');
      bbCtx.fillStyle = botRimGrad;
      bbCtx.fillRect(0, 0, boxWidth, boxHeight);

      bCtx.globalCompositeOperation = 'source-atop';
      bCtx.drawImage(bottomBevel, 0, 0, boxWidth, boxHeight);
    }

    ctx.drawImage(bodyCanvas, 0, 0, boxWidth, boxHeight);
  }

  // Layer 3: Crisp hairline glass outline
  ctx.save();
  ctx.lineJoin = 'round';
  const outlineGrad = ctx.createLinearGradient(
    bounds.left,
    topY,
    bounds.left + bounds.width,
    botY
  );
  outlineGrad.addColorStop(0.0, 'rgba(248, 250, 252, 0.80)');
  outlineGrad.addColorStop(0.35, 'rgba(56, 189, 248, 0.56)');
  outlineGrad.addColorStop(0.68, 'rgba(52, 211, 153, 0.56)');
  outlineGrad.addColorStop(1.0, 'rgba(248, 250, 252, 0.72)');
  ctx.lineWidth = 1.05;
  ctx.strokeStyle = outlineGrad;
  strokeWordmarkSilhouette(ctx, cx, cy, fontSize, 0, 0);
  ctx.restore();

  return out;
}

/**
 * Generates an irregular angular crystal polygon (3 to 5 sharp vertices).
 */
function buildOpticalPolygon(baseRadius: number): {
  vertices: Point2D[];
  radius: number;
  litEdgeIndices: number[];
  shadowEdgeIndices: number[];
  creaseIndex: number;
} {
  const r = Math.random();
  const sides = r < 0.45 ? 3 : r < 0.82 ? 4 : 5;
  const vertices: Point2D[] = [];
  const startAngle = Math.random() * Math.PI * 2;
  const step = (Math.PI * 2) / sides;
  let maxR = 0;

  for (let i = 0; i < sides; i++) {
    const jitter = (Math.random() - 0.5) * step * 0.44;
    const angle = startAngle + i * step + jitter;
    const elong =
      i === 0 ? 1.24 + Math.random() * 0.42 : 0.64 + Math.random() * 0.56;
    const dist = baseRadius * elong;
    if (dist > maxR) maxR = dist;
    vertices.push({
      x: Math.cos(angle) * dist,
      y: Math.sin(angle) * dist,
    });
  }

  const edgeScores: Array<{ index: number; dot: number }> = [];
  for (let i = 0; i < sides; i++) {
    const a = vertices[i];
    const b = vertices[(i + 1) % sides];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    let nx = dy / len;
    let ny = -dx / len;
    const mx = (a.x + b.x) * 0.5;
    const my = (a.y + b.y) * 0.5;
    if (nx * mx + ny * my < 0) {
      nx = -nx;
      ny = -ny;
    }
    const dot = nx * -0.7071 + ny * -0.7071;
    edgeScores.push({ index: i, dot });
  }

  edgeScores.sort((a, b) => b.dot - a.dot);
  const litCount = sides === 3 ? 1 : 2;
  const litEdgeIndices = edgeScores.slice(0, litCount).map((e) => e.index);
  const shadowEdgeIndices = edgeScores.slice(litCount).map((e) => e.index);

  return {
    vertices,
    radius: Math.max(4, maxR),
    litEdgeIndices,
    shadowEdgeIndices,
    creaseIndex: Math.min(sides - 1, Math.floor(sides / 2) + 1),
  };
}

function generateSlowMotionScene(
  viewportW: number,
  viewportH: number,
  dpr: number
) {
  const fontSize = Math.round(
    Math.max(54, Math.min(138, viewportW * 0.175))
  );

  const boxWidth = Math.ceil(fontSize * 4.5);
  const boxHeight = Math.ceil(fontSize * 1.95);
  const boxOriginX = Math.round(viewportW / 2 - boxWidth / 2);
  const boxOriginY = Math.round(viewportH / 2 - boxHeight / 2);

  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = boxWidth;
  maskCanvas.height = boxHeight;
  const maskCtx = maskCanvas.getContext('2d', { willReadFrequently: true });

  let bounds = {
    width: fontSize * 3.1,
    height: fontSize * 1.1,
    left: boxWidth / 2 - fontSize * 1.55,
    top: boxHeight / 2 - fontSize * 0.55,
    quWidth: fontSize * 1.35,
    dotX: boxWidth / 2,
    dotY: boxHeight / 2 - fontSize * 0.37,
    dotRadius: Math.max(2.8, fontSize * 0.056),
  };

  if (maskCtx) {
    maskCtx.fillStyle = '#FFFFFF';
    bounds = fillWordmarkSilhouette(maskCtx, boxWidth / 2, boxHeight / 2, fontSize);
  }

  const wordmarkCanvas = buildDualToneGlassWordmark(
    maskCanvas,
    boxWidth,
    boxHeight,
    fontSize,
    dpr,
    bounds,
    false
  );
  const vividWordmarkCanvas = buildDualToneGlassWordmark(
    maskCanvas,
    boxWidth,
    boxHeight,
    fontSize,
    dpr,
    bounds,
    true
  );

  const shards: OpticalShard[] = [];
  const microSplinters: MicroSplinter[] = [];
  const cx = viewportW / 2;
  const cy = viewportH / 2;

  if (maskCtx) {
    const imgData = maskCtx.getImageData(0, 0, boxWidth, boxHeight).data;
    const step = Math.max(7, Math.round(fontSize / 11));
    const letterAnchors: Array<{ x: number; y: number; u: number }> = [];

    for (
      let y = Math.floor(bounds.top) - 4;
      y <= Math.ceil(bounds.top + bounds.height) + 4;
      y += step
    ) {
      for (
        let x = Math.floor(bounds.left) - 4;
        x <= Math.ceil(bounds.left + bounds.width) + 4;
        x += step
      ) {
        const sxLocal = Math.min(
          boxWidth - 1,
          Math.max(0, Math.round(x + (Math.random() - 0.5) * step * 0.4))
        );
        const syLocal = Math.min(
          boxHeight - 1,
          Math.max(0, Math.round(y + (Math.random() - 0.5) * step * 0.4))
        );
        const alpha = imgData[(syLocal * boxWidth + sxLocal) * 4 + 3];
        if (alpha < 110) continue;

        const tx = boxOriginX + sxLocal;
        const ty = boxOriginY + syLocal;
        const uPos = clamp01((sxLocal - bounds.left) / Math.max(1, bounds.width));
        const rgb = lerpDualToneRgb(uPos);
        const tintAlpha = 0.28 + Math.random() * 0.14;

        letterAnchors.push({ x: tx, y: ty, u: uPos });

        // Depth-layered scatter across the dark obsidian void
        const scatterAngle =
          Math.atan2(ty - cy, tx - cx) + (Math.random() - 0.5) * 1.45;
        const maxRadius = Math.hypot(viewportW, viewportH) * 0.44;
        const scatterDist = 70 + Math.random() * maxRadius;
        const sx = cx + Math.cos(scatterAngle) * scatterDist;
        const sy = cy + Math.sin(scatterAngle) * scatterDist * 0.84;

        const depthScale = 0.55 + Math.random() * 1.18;
        const poly = buildOpticalPolygon(step * 0.82);

        // Slow-motion break-off kinematics (~60% slower than energetic shatter)
        const breakAngle =
          Math.atan2(ty - cy, tx - cx) + (Math.random() - 0.5) * 0.75;
        const breakSpeed = 48 + Math.random() * 105; // Very low outward velocity
        const vx = Math.cos(breakAngle) * breakSpeed;
        const vy = Math.sin(breakAngle) * breakSpeed - (10 + Math.random() * 28);

        const sRot = (Math.random() - 0.5) * Math.PI * 1.8;
        const sTilt = Math.random() * Math.PI * 2;

        shards.push({
          tx,
          ty,
          x: sx,
          y: sy,
          rot: sRot,
          tilt: sTilt,
          sx,
          sy,
          // Lazy weightless ambient drift (~60% slower)
          driftX: (Math.random() - 0.5) * 8.5 * depthScale,
          driftY: (Math.random() - 0.5) * 7.5 * depthScale,
          sRot,
          driftRot: (Math.random() - 0.5) * 0.22,
          sScale: depthScale,
          sTilt,
          tiltSpeed: (Math.random() < 0.5 ? -1 : 1) * (0.32 + Math.random() * 0.46),
          mergeStartX: sx,
          mergeStartY: sy,
          mergeStartRot: sRot,
          mergeStartTilt: sTilt,
          mergeDelay: Math.random() * 450, // Soft 0ms to 450ms stagger
          vx,
          vy,
          spin: (Math.random() - 0.5) * 2.4,
          burstTiltSpeed:
            (Math.random() < 0.5 ? -1 : 1) * (1.25 + Math.random() * 1.85),
          gravity: 52 + Math.random() * 58, // Feather-light downward drift
          drag: 0.992,
          fadeRate: 0.85 + Math.random() * 0.4,
          glintAngle: Math.random() * Math.PI,
          vertices: poly.vertices,
          radius: poly.radius,
          litEdgeIndices: poly.litEdgeIndices,
          shadowEdgeIndices: poly.shadowEdgeIndices,
          creaseIndex: poly.creaseIndex,
          rgb,
          tintAlpha,
        });
      }
    }

    // 48 subtle dual-tone crystal flecks drifting gently on slow-motion break-off
    const splinterCount = 48;
    for (let i = 0; i < splinterCount; i++) {
      const anchor =
        letterAnchors.length > 0
          ? letterAnchors[Math.floor(Math.random() * letterAnchors.length)]
          : {
              x: cx + (Math.random() - 0.5) * bounds.width,
              y: cy,
              u: Math.random(),
            };
      const angle =
        Math.atan2(anchor.y - cy, anchor.x - cx) + (Math.random() - 0.5) * 1.1;
      const speed = 78 + Math.random() * 135;
      const tx = anchor.x + (Math.random() - 0.5) * 8;
      const ty = anchor.y + (Math.random() - 0.5) * 8;

      microSplinters.push({
        tx,
        ty,
        x: tx,
        y: ty,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - (12 + Math.random() * 34),
        rot: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 4.5,
        gravity: 48 + Math.random() * 56,
        drag: 0.991,
        size: 1.9 + Math.random() * 2.0,
        aspect: 0.44 + Math.random() * 0.34,
        twinklePhase: Math.random() * Math.PI * 2,
        twinkleSpeed: 3.2 + Math.random() * 4.2,
        fadeRate: 0.84 + Math.random() * 0.45,
        rgb: lerpDualToneRgb(anchor.u),
      });
    }
  }

  // Branching hairline fractures creeping steadily across "Quoto" over 700ms
  const impactPoints: Point2D[] = [
    { x: bounds.left + bounds.width * 0.22, y: boxHeight * 0.48 },
    { x: bounds.left + bounds.width * 0.51, y: boxHeight * 0.46 },
    { x: bounds.left + bounds.width * 0.78, y: boxHeight * 0.52 },
  ];

  const fractures: FractureBranch[] = [];
  impactPoints.forEach((origin, impactIdx) => {
    const primaryRays = 7;
    const baseDelay = impactIdx * 0.14;
    for (let r = 0; r < primaryRays; r++) {
      const baseAngle =
        (r / primaryRays) * Math.PI * 2 + (Math.random() - 0.5) * 0.42;
      const segs = 4 + Math.floor(Math.random() * 3);
      const pts: Point2D[] = [{ x: origin.x, y: origin.y }];
      let px = origin.x;
      let py = origin.y;
      let angle = baseAngle;
      const segLen = fontSize * (0.13 + Math.random() * 0.11);

      for (let s = 0; s < segs; s++) {
        angle += (Math.random() - 0.5) * 0.85;
        px += Math.cos(angle) * segLen;
        py += Math.sin(angle) * segLen;
        pts.push({ x: px, y: py });

        if (s >= 1 && s <= segs - 2 && Math.random() < 0.68) {
          const forkPts: Point2D[] = [{ x: px, y: py }];
          let fx = px;
          let fy = py;
          let fAngle =
            angle + (Math.random() < 0.5 ? -1 : 1) * (0.45 + Math.random() * 0.62);
          const forkSegs = 2 + Math.floor(Math.random() * 2);
          for (let fs = 0; fs < forkSegs; fs++) {
            fAngle += (Math.random() - 0.5) * 0.62;
            const fLen = segLen * (0.55 + Math.random() * 0.35);
            fx += Math.cos(fAngle) * fLen;
            fy += Math.sin(fAngle) * fLen;
            forkPts.push({ x: fx, y: fy });
          }
          fractures.push({
            points: forkPts,
            startDelay: Math.min(0.68, baseDelay + 0.18 + s * 0.11),
            width: 0.62 + Math.random() * 0.32,
            isSecondary: true,
          });
        }
      }

      fractures.push({
        points: pts,
        startDelay: Math.min(0.54, baseDelay + Math.random() * 0.14),
        width: 0.9 + Math.random() * 0.55,
        isSecondary: false,
      });
    }
  });

  return {
    shards,
    microSplinters,
    fractures,
    impactPoints,
    fontSize,
    wordmarkCanvas,
    vividWordmarkCanvas,
    maskCanvas,
    bounds,
    boxWidth,
    boxHeight,
    boxOriginX,
    boxOriginY,
  };
}

function drawDualToneShard(
  ctx: CanvasRenderingContext2D,
  shard: OpticalShard,
  x: number,
  y: number,
  rot: number,
  scale: number,
  tilt: number,
  alpha: number
) {
  if (alpha <= 0.01) return;

  const verts = shard.vertices;
  const n = verts.length;
  const tiltScaleY = Math.max(0.2, Math.abs(Math.cos(tilt)));

  const align = Math.abs(Math.cos(tilt - shard.glintAngle));
  const glint = align > 0.91 ? Math.pow((align - 0.91) / 0.09, 1.7) : 0;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(scale, scale * tiltScaleY);
  ctx.globalAlpha = alpha;

  ctx.beginPath();
  ctx.moveTo(verts[0].x, verts[0].y);
  for (let i = 1; i < n; i++) {
    ctx.lineTo(verts[i].x, verts[i].y);
  }
  ctx.closePath();

  const r = shard.radius;
  const grad = ctx.createLinearGradient(-r, -r, r, r);
  grad.addColorStop(0.0, 'rgba(248, 250, 252, 0.28)');
  grad.addColorStop(0.36, rgbaStr(shard.rgb, shard.tintAlpha * 0.38));
  grad.addColorStop(0.76, rgbaStr(shard.rgb, shard.tintAlpha));
  grad.addColorStop(1.0, rgbaStr(shard.rgb, shard.tintAlpha * 0.65));
  ctx.fillStyle = grad;
  ctx.fill();

  // Subtle cut-crystal inner facet
  ctx.beginPath();
  ctx.moveTo(verts[0].x, verts[0].y);
  ctx.lineTo(verts[1].x, verts[1].y);
  ctx.lineTo(verts[shard.creaseIndex].x, verts[shard.creaseIndex].y);
  ctx.closePath();
  ctx.fillStyle = 'rgba(248, 250, 252, 0.065)';
  ctx.fill();

  // Soft specular reflection glint
  if (glint > 0.02) {
    ctx.beginPath();
    ctx.moveTo(verts[0].x, verts[0].y);
    for (let i = 1; i < n; i++) {
      ctx.lineTo(verts[i].x, verts[i].y);
    }
    ctx.closePath();
    ctx.fillStyle = `rgba(248, 250, 252, ${(0.38 * glint).toFixed(3)})`;
    ctx.fill();
  }

  // Opposite dark shadow bevel + matching sky-blue / emerald edge refraction
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i < shard.shadowEdgeIndices.length; i++) {
    const idx = shard.shadowEdgeIndices[i];
    const a = verts[idx];
    const b = verts[(idx + 1) % n];
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
  }
  ctx.lineWidth = 1.35;
  ctx.strokeStyle = 'rgba(11, 17, 23, 0.65)';
  ctx.stroke();

  ctx.lineWidth = 0.85;
  ctx.strokeStyle = rgbaStr(shard.rgb, 0.48);
  ctx.stroke();

  // Crisp bright white top-left specular bevel stroke
  ctx.beginPath();
  for (let i = 0; i < shard.litEdgeIndices.length; i++) {
    const idx = shard.litEdgeIndices[i];
    const a = verts[idx];
    const b = verts[(idx + 1) % n];
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
  }
  ctx.lineWidth = 1.2;
  ctx.strokeStyle =
    glint > 0.2
      ? `rgba(248, 250, 252, ${Math.min(0.95, 0.8 + glint * 0.15).toFixed(3)})`
      : 'rgba(248, 250, 252, 0.80)';
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(verts[0].x, verts[0].y);
  ctx.lineTo(verts[shard.creaseIndex].x, verts[shard.creaseIndex].y);
  ctx.lineWidth = 0.55;
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.20)';
  ctx.stroke();

  ctx.restore();
}

function drawMicroSplinter(
  ctx: CanvasRenderingContext2D,
  splinter: MicroSplinter,
  alpha: number,
  twinkle: number
) {
  if (alpha <= 0.02) return;
  const s = splinter.size;
  const w = s * splinter.aspect;

  ctx.save();
  ctx.translate(splinter.x, splinter.y);
  ctx.rotate(splinter.rot);
  ctx.globalAlpha = clamp01(alpha * (0.55 + twinkle * 0.45));

  ctx.beginPath();
  ctx.moveTo(0, -s);
  ctx.lineTo(w, 0);
  ctx.lineTo(0, s);
  ctx.lineTo(-w, 0);
  ctx.closePath();

  ctx.fillStyle =
    twinkle > 0.74
      ? 'rgba(248, 250, 252, 0.92)'
      : rgbaStr(splinter.rgb, 0.86);
  ctx.fill();

  ctx.lineWidth = 0.45;
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.68)';
  ctx.stroke();
  ctx.restore();
}

function drawSoftStudioSheen(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  intensity: number,
  fontSize: number,
  rgb: RGB
) {
  if (intensity <= 0.01) return;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  const bloomR = fontSize * 0.6;
  const bloomGrad = ctx.createRadialGradient(x, y, 0.5, x, y, bloomR);
  bloomGrad.addColorStop(0, `rgba(248, 250, 252, ${(intensity * 0.26).toFixed(3)})`);
  bloomGrad.addColorStop(0.35, rgbaStr(rgb, intensity * 0.16));
  bloomGrad.addColorStop(1, rgbaStr(rgb, 0));
  ctx.fillStyle = bloomGrad;
  ctx.beginPath();
  ctx.arc(x, y, bloomR, 0, Math.PI * 2);
  ctx.fill();

  const streakHalfW = fontSize * (0.78 + intensity * 0.28);
  const streakGrad = ctx.createLinearGradient(
    x - streakHalfW,
    y,
    x + streakHalfW,
    y
  );
  streakGrad.addColorStop(0, rgbaStr(rgb, 0));
  streakGrad.addColorStop(0.36, rgbaStr(rgb, intensity * 0.18));
  streakGrad.addColorStop(0.5, `rgba(248, 250, 252, ${(intensity * 0.34).toFixed(3)})`);
  streakGrad.addColorStop(0.64, rgbaStr(rgb, intensity * 0.18));
  streakGrad.addColorStop(1, rgbaStr(rgb, 0));

  ctx.fillStyle = streakGrad;
  ctx.beginPath();
  ctx.moveTo(x - streakHalfW, y);
  ctx.lineTo(x, y - 1.3);
  ctx.lineTo(x + streakHalfW, y);
  ctx.lineTo(x, y + 1.3);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

export const IntroSplash: React.FC<IntroSplashProps> = ({
  onComplete,
  onRevealStart,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const completedRef = useRef(false);
  const revealTriggeredRef = useRef(false);
  const passThroughRef = useRef(false);
  const onCompleteRef = useRef(onComplete);
  const onRevealStartRef = useRef(onRevealStart);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [reducedPhase, setReducedPhase] = useState<'in' | 'out'>('in');
  const [isDissolving, setIsDissolving] = useState(false);
  const [passThrough, setPassThrough] = useState(false);

  useEffect(() => {
    onCompleteRef.current = onComplete;
    onRevealStartRef.current = onRevealStart;
  }, [onComplete, onRevealStart]);

  const triggerReveal = () => {
    if (revealTriggeredRef.current) return;
    revealTriggeredRef.current = true;
    setIsDissolving(true);
    onRevealStartRef.current?.();
  };

  const finishIntro = () => {
    if (completedRef.current) return;
    completedRef.current = true;
    triggerReveal();
    onCompleteRef.current();
  };

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      setReducedMotion(true);
      const fadeTimer = window.setTimeout(() => {
        triggerReveal();
        setReducedPhase('out');
      }, 220);
      const doneTimer = window.setTimeout(() => finishIntro(), 420);
      return () => {
        window.clearTimeout(fadeTimer);
        window.clearTimeout(doneTimer);
      };
    }

    let cancelled = false;
    let rafId = 0;

    const startAnimation = async () => {
      if (document.fonts?.ready) {
        await Promise.race([
          document.fonts.ready,
          new Promise((resolve) => window.setTimeout(resolve, 160)),
        ]);
      }
      if (cancelled) return;

      const canvas = canvasRef.current;
      if (!canvas) {
        finishIntro();
        return;
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      const viewportW = window.innerWidth;
      const viewportH = window.innerHeight;
      canvas.width = Math.round(viewportW * dpr);
      canvas.height = Math.round(viewportH * dpr);
      canvas.style.width = `${viewportW}px`;
      canvas.style.height = `${viewportH}px`;

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        finishIntro();
        return;
      }

      const scene = generateSlowMotionScene(viewportW, viewportH, dpr);

      const fxCanvas = document.createElement('canvas');
      fxCanvas.width = Math.round(scene.boxWidth * dpr);
      fxCanvas.height = Math.round(scene.boxHeight * dpr);
      const fxCtx = fxCanvas.getContext('2d');

      const boostCanvas = document.createElement('canvas');
      boostCanvas.width = Math.round(scene.boxWidth * dpr);
      boostCanvas.height = Math.round(scene.boxHeight * dpr);
      const boostCtx = boostCanvas.getContext('2d');

      const startTime = performance.now();
      let lastTime = startTime;
      let capturedMergeStart = false;
      let initializedBreakOff = false;

      const renderFrame = (now: number) => {
        if (cancelled || completedRef.current) return;

        const elapsed = now - startTime;
        const deltaSec = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;

        if (elapsed >= TOTAL_DURATION_MS) {
          finishIntro();
          return;
        }

        if (!revealTriggeredRef.current && elapsed >= VOID_FADE_START_MS) {
          triggerReveal();
        }

        if (!passThroughRef.current && elapsed >= PASS_THROUGH_MS) {
          passThroughRef.current = true;
          setPassThrough(true);
        }

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, viewportW, viewportH);

        const cx = viewportW / 2;
        const cy = viewportH / 2;

        // Solid #06090D obsidian void on frame 1 -> smooth 1.2s dissolve (7800ms -> 9000ms)
        let voidAlpha = 1;
        if (elapsed > VOID_FADE_START_MS) {
          const dissolveT = clamp01(
            (elapsed - VOID_FADE_START_MS) / (TOTAL_DURATION_MS - VOID_FADE_START_MS)
          );
          voidAlpha = 1 - easeInOutSine(dissolveT);
        }

        if (voidAlpha > 0.004) {
          ctx.save();
          ctx.globalAlpha = voidAlpha;
          ctx.fillStyle = '#06090D';
          ctx.fillRect(0, 0, viewportW, viewportH);

          // Barely-there calm obsidian radial vignette
          const vignette = ctx.createRadialGradient(
            cx,
            cy,
            Math.min(viewportW, viewportH) * 0.05,
            cx,
            cy,
            Math.max(viewportW, viewportH) * 0.68
          );
          vignette.addColorStop(0, 'rgba(54, 202, 202, 0.032)');
          vignette.addColorStop(0.45, 'rgba(15, 23, 42, 0.014)');
          vignette.addColorStop(1, 'rgba(2, 4, 7, 0.44)');
          ctx.fillStyle = vignette;
          ctx.fillRect(0, 0, viewportW, viewportH);
          ctx.restore();
        }

        // PHASE 1 (0ms - 1800ms | 1.8s): Slow Void & Weightless Shards
        if (elapsed < PHASE1_END_MS) {
          const fadeInT = clamp01(elapsed / PHASE1_FADEIN_MS);
          const shardFadeIn = easeInOutSine(fadeInT);

          for (let i = 0; i < scene.shards.length; i++) {
            const s = scene.shards[i];
            s.x += s.driftX * deltaSec;
            s.y += s.driftY * deltaSec;
            s.rot += s.driftRot * deltaSec;
            s.tilt += s.tiltSpeed * deltaSec;
            drawDualToneShard(ctx, s, s.x, s.y, s.rot, s.sScale, s.tilt, shardFadeIn);
          }
        }
        // PHASE 2 (1800ms - 4300ms | 2.5s): Slow-Motion Glass Assembly
        else if (elapsed < PHASE2_END_MS) {
          if (!capturedMergeStart) {
            capturedMergeStart = true;
            for (let i = 0; i < scene.shards.length; i++) {
              const s = scene.shards[i];
              s.mergeStartX = s.x;
              s.mergeStartY = s.y;
              s.mergeStartRot = s.rot;
              s.mergeStartTilt = s.tilt;
            }
          }

          // 400ms soft cross-fade (3900ms -> 4300ms) into solid beveled glass wordmark
          const crossFadeT = clamp01(
            (elapsed - CROSSFADE_START_MS) / (PHASE2_END_MS - CROSSFADE_START_MS)
          );
          const crossFade = easeInOutSine(crossFadeT);
          const shardOpacity = 1 - crossFade * 0.94;

          for (let i = 0; i < scene.shards.length; i++) {
            const s = scene.shards[i];
            const span = Math.max(
              600,
              PHASE2_END_MS - PHASE1_END_MS - s.mergeDelay
            );
            const localT = clamp01(
              (elapsed - PHASE1_END_MS - s.mergeDelay) / span
            );
            const eased = easeGentleAssembly(localT);

            s.x = lerp(s.mergeStartX, s.tx, eased);
            s.y = lerp(s.mergeStartY, s.ty, eased);
            s.rot = s.mergeStartRot * (1 - eased);
            s.tilt = s.mergeStartTilt * (1 - eased);
            const scale = lerp(s.sScale, 1, eased);

            drawDualToneShard(ctx, s, s.x, s.y, s.rot, scale, s.tilt, shardOpacity);
          }

          if (crossFade > 0) {
            ctx.save();
            ctx.globalAlpha = crossFade;
            ctx.drawImage(
              scene.wordmarkCanvas,
              scene.boxOriginX,
              scene.boxOriginY,
              scene.boxWidth,
              scene.boxHeight
            );
            ctx.restore();
          }
        }
        // PHASE 3 (4300ms - 6800ms | 2.5s): Slow 2.0s Silky Light Glide & 350ms Calm Hold
        else if (elapsed < PHASE3_END_MS) {
          ctx.drawImage(
            scene.wordmarkCanvas,
            scene.boxOriginX,
            scene.boxOriginY,
            scene.boxWidth,
            scene.boxHeight
          );

          if (
            elapsed >= SWEEP_START_MS &&
            elapsed <= SWEEP_END_MS &&
            fxCtx &&
            boostCtx
          ) {
            const sweepT = clamp01(
              (elapsed - SWEEP_START_MS) / (SWEEP_END_MS - SWEEP_START_MS)
            );
            const easedSweep = easeInOutSine(sweepT);
            const sweepStartX = scene.bounds.left - scene.fontSize * 0.95;
            const sweepEndX =
              scene.bounds.left + scene.bounds.width + scene.fontSize * 0.95;
            const beamX = lerp(sweepStartX, sweepEndX, easedSweep);
            const beamHalfW = scene.fontSize * 0.68; // Gentle feathered edge
            const beamU = clamp01(
              (beamX - scene.bounds.left) / Math.max(1, scene.bounds.width)
            );
            const localRgb = lerpDualToneRgb(beamU);

            // Subtle colored-crystal clarity illumination right beneath the gliding beam
            boostCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
            boostCtx.globalCompositeOperation = 'source-over';
            boostCtx.clearRect(0, 0, scene.boxWidth, scene.boxHeight);

            boostCtx.save();
            boostCtx.translate(beamX, scene.boxHeight / 2);
            boostCtx.rotate(0.36);
            const maskGrad = boostCtx.createLinearGradient(
              -beamHalfW * 1.25,
              0,
              beamHalfW * 1.25,
              0
            );
            maskGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
            maskGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.65)');
            maskGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
            boostCtx.fillStyle = maskGrad;
            boostCtx.fillRect(
              -beamHalfW * 1.25,
              -scene.boxHeight,
              beamHalfW * 2.5,
              scene.boxHeight * 2
            );
            boostCtx.restore();

            boostCtx.globalCompositeOperation = 'source-in';
            boostCtx.drawImage(
              scene.vividWordmarkCanvas,
              0,
              0,
              scene.boxWidth,
              scene.boxHeight
            );

            ctx.save();
            ctx.globalAlpha = 0.78;
            ctx.drawImage(
              boostCanvas,
              scene.boxOriginX,
              scene.boxOriginY,
              scene.boxWidth,
              scene.boxHeight
            );
            ctx.restore();

            // Soft diagonal cool-white specular beam (max opacity restrained ~0.40)
            fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
            fxCtx.globalCompositeOperation = 'source-over';
            fxCtx.clearRect(0, 0, scene.boxWidth, scene.boxHeight);
            fxCtx.drawImage(scene.maskCanvas, 0, 0);

            fxCtx.globalCompositeOperation = 'source-in';
            fxCtx.save();
            fxCtx.translate(beamX, scene.boxHeight / 2);
            fxCtx.rotate(0.36);
            const beamGrad = fxCtx.createLinearGradient(
              -beamHalfW,
              0,
              beamHalfW,
              0
            );
            beamGrad.addColorStop(0, rgbaStr(localRgb, 0));
            beamGrad.addColorStop(0.28, rgbaStr(localRgb, 0.18));
            beamGrad.addColorStop(0.5, 'rgba(248, 250, 252, 0.40)');
            beamGrad.addColorStop(0.72, rgbaStr(localRgb, 0.18));
            beamGrad.addColorStop(1, rgbaStr(localRgb, 0));
            fxCtx.fillStyle = beamGrad;
            fxCtx.fillRect(
              -beamHalfW,
              -scene.boxHeight,
              beamHalfW * 2,
              scene.boxHeight * 2
            );
            fxCtx.restore();

            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.drawImage(
              fxCanvas,
              scene.boxOriginX,
              scene.boxOriginY,
              scene.boxWidth,
              scene.boxHeight
            );
            ctx.restore();

            const centerBell = Math.sin(sweepT * Math.PI);
            const sheenIntensity = Math.pow(centerBell, 2.2);
            if (sheenIntensity > 0.02) {
              drawSoftStudioSheen(
                ctx,
                scene.boxOriginX + beamX,
                cy - scene.fontSize * 0.08,
                sheenIntensity,
                scene.fontSize,
                localRgb
              );
            }
          }
        }
        // PHASE 4A (6800ms - 7500ms | 0.7s): Slow Spreading Hairline Fractures
        else if (elapsed < SHATTER_START_MS) {
          const fractureT = clamp01(
            (elapsed - PHASE3_END_MS) / CRACK_DURATION_MS
          );
          const easedFracture = easeInOutSine(fractureT);

          // Very subtle micro-tremor only in the final ~200ms before gentle break-off
          const lateTension = clamp01((fractureT - 0.72) / 0.28);
          const tremorAmp = lateTension * 0.65;
          const jitterX = (Math.random() - 0.5) * 2 * tremorAmp;
          const jitterY = (Math.random() - 0.5) * 2 * tremorAmp;

          ctx.drawImage(
            scene.wordmarkCanvas,
            scene.boxOriginX + jitterX,
            scene.boxOriginY + jitterY,
            scene.boxWidth,
            scene.boxHeight
          );

          if (fxCtx) {
            fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
            fxCtx.globalCompositeOperation = 'source-over';
            fxCtx.clearRect(0, 0, scene.boxWidth, scene.boxHeight);
            fxCtx.drawImage(scene.maskCanvas, 0, 0);

            fxCtx.globalCompositeOperation = 'source-in';
            fxCtx.lineCap = 'round';
            fxCtx.lineJoin = 'miter';

            const edgeCatchGrad = fxCtx.createLinearGradient(
              scene.bounds.left,
              0,
              scene.bounds.left + scene.bounds.width,
              0
            );
            edgeCatchGrad.addColorStop(0.0, 'rgba(56, 189, 248, 0.46)');
            edgeCatchGrad.addColorStop(0.5, 'rgba(54, 202, 202, 0.42)');
            edgeCatchGrad.addColorStop(1.0, 'rgba(52, 211, 153, 0.46)');

            for (let i = 0; i < scene.fractures.length; i++) {
              const frac = scene.fractures[i];
              const segP = clamp01(
                (easedFracture - frac.startDelay) /
                  Math.max(0.15, 1 - frac.startDelay)
              );
              if (segP <= 0) continue;

              const totalSegs = frac.points.length - 1;
              const drawn = segP * totalSegs;
              const whole = Math.floor(drawn);
              const partial = drawn - whole;

              fxCtx.beginPath();
              fxCtx.moveTo(frac.points[0].x, frac.points[0].y);
              for (let s = 1; s <= whole && s < frac.points.length; s++) {
                fxCtx.lineTo(frac.points[s].x, frac.points[s].y);
              }
              if (whole < totalSegs) {
                const a = frac.points[whole];
                const b = frac.points[whole + 1];
                fxCtx.lineTo(
                  lerp(a.x, b.x, partial),
                  lerp(a.y, b.y, partial)
                );
              }

              fxCtx.lineWidth = frac.width * 2.2;
              fxCtx.strokeStyle = edgeCatchGrad;
              fxCtx.stroke();

              fxCtx.lineWidth = frac.width;
              fxCtx.strokeStyle = frac.isSecondary
                ? 'rgba(248, 250, 252, 0.76)'
                : 'rgba(248, 250, 252, 0.90)';
              fxCtx.stroke();
            }

            for (let i = 0; i < scene.impactPoints.length; i++) {
              const pt = scene.impactPoints[i];
              const ptP = clamp01((easedFracture - i * 0.14) / 0.35);
              if (ptP <= 0) continue;
              const uPt = clamp01(
                (pt.x - scene.bounds.left) / Math.max(1, scene.bounds.width)
              );
              const ptRgb = lerpDualToneRgb(uPt);
              const r = 3 + ptP * 6;
              const g = fxCtx.createRadialGradient(pt.x, pt.y, 0.5, pt.x, pt.y, r);
              g.addColorStop(0, 'rgba(248, 250, 252, 0.80)');
              g.addColorStop(0.55, rgbaStr(ptRgb, 0.34));
              g.addColorStop(1, rgbaStr(ptRgb, 0));
              fxCtx.fillStyle = g;
              fxCtx.beginPath();
              fxCtx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
              fxCtx.fill();
            }

            ctx.drawImage(
              fxCanvas,
              scene.boxOriginX + jitterX,
              scene.boxOriginY + jitterY,
              scene.boxWidth,
              scene.boxHeight
            );
          }
        }
        // PHASE 4B (7500ms - 9000ms | 1.5s): Weightless Slow-Motion Break-Off & App Reveal
        else {
          if (!initializedBreakOff) {
            initializedBreakOff = true;
            for (let i = 0; i < scene.shards.length; i++) {
              const s = scene.shards[i];
              s.x = s.tx;
              s.y = s.ty;
              s.rot = 0;
              s.tilt = 0;
            }
            for (let i = 0; i < scene.microSplinters.length; i++) {
              const m = scene.microSplinters[i];
              m.x = m.tx;
              m.y = m.ty;
            }
          }

          const breakMs = elapsed - SHATTER_START_MS;
          const breakT = clamp01(
            breakMs / (TOTAL_DURATION_MS - SHATTER_START_MS)
          );
          const dragPow = deltaSec * 60;

          // Whisper-soft release glow at 7500ms
          if (breakMs < 220) {
            const glowAlpha = (1 - easeOutCubic(breakMs / 220)) * 0.14;
            const glowGrad = ctx.createRadialGradient(
              cx,
              cy,
              4,
              cx,
              cy,
              scene.bounds.width * 0.56
            );
            glowGrad.addColorStop(0, `rgba(248, 250, 252, ${glowAlpha.toFixed(3)})`);
            glowGrad.addColorStop(
              0.5,
              `rgba(54, 202, 202, ${(glowAlpha * 0.5).toFixed(3)})`
            );
            glowGrad.addColorStop(1, 'rgba(54, 202, 202, 0)');
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.fillStyle = glowGrad;
            ctx.fillRect(0, 0, viewportW, viewportH);
            ctx.restore();
          }

          // Weightless dual-tone shards drifting apart in slow motion
          for (let i = 0; i < scene.shards.length; i++) {
            const s = scene.shards[i];
            const damp = Math.pow(s.drag, dragPow);
            s.vx *= damp;
            s.vy = s.vy * damp + s.gravity * deltaSec;
            s.x += s.vx * deltaSec;
            s.y += s.vy * deltaSec;
            s.rot += s.spin * deltaSec;
            s.tilt += s.burstTiltSpeed * deltaSec;

            const scale = Math.max(0.55, 1 - breakT * 0.2);
            const alpha = clamp01(1 - Math.pow(breakT * s.fadeRate, 1.35));

            drawDualToneShard(ctx, s, s.x, s.y, s.rot, scale, s.tilt, alpha);
          }

          // Subtle dual-tone diamond crystal flecks drifting gently out
          const breakSec = breakMs / 1000;
          for (let i = 0; i < scene.microSplinters.length; i++) {
            const m = scene.microSplinters[i];
            const damp = Math.pow(m.drag, dragPow);
            m.vx *= damp;
            m.vy = m.vy * damp + m.gravity * deltaSec;
            m.x += m.vx * deltaSec;
            m.y += m.vy * deltaSec;
            m.rot += m.spin * deltaSec;

            const twinkle =
              0.5 + 0.5 * Math.sin(m.twinklePhase + m.twinkleSpeed * breakSec);
            const alpha = clamp01(1 - Math.pow(breakT * m.fadeRate, 1.25));

            drawMicroSplinter(ctx, m, alpha, twinkle);
          }
        }

        rafId = window.requestAnimationFrame(renderFrame);
      };

      rafId = window.requestAnimationFrame(renderFrame);
    };

    startAnimation();

    return () => {
      cancelled = true;
      if (rafId) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, []);

  if (reducedMotion) {
    return (
      <div
        role="presentation"
        className={`fixed inset-0 z-[9999] flex items-center justify-center bg-[#06090D] transition-opacity duration-200 ${
          reducedPhase === 'out' ? 'pointer-events-none opacity-0' : 'opacity-100'
        }`}
      >
        <span
          className="bg-gradient-to-r from-[#38BDF8] via-[#36CACA] to-[#34D399] bg-clip-text text-[44px] font-extrabold leading-none tracking-[-0.03em] text-transparent sm:text-[56px]"
          aria-label="Quoto"
        >
          Quoto
        </span>
      </div>
    );
  }

  return (
    <div
      role="presentation"
      className={`fixed inset-0 z-[9999] select-none overflow-hidden ${
        isDissolving ? 'bg-transparent' : 'bg-[#06090D]'
      } ${passThrough ? 'pointer-events-none' : 'pointer-events-auto'}`}
    >
      <canvas ref={canvasRef} className="block h-full w-full" />

      {!passThrough && (
        <button
          type="button"
          onClick={finishIntro}
          className="fixed bottom-5 right-5 z-10 inline-flex min-h-[40px] items-center rounded-[10px] px-3 text-[13px] font-medium text-[#94A3B8]/80 transition-colors hover:text-[#F1F5F9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
        >
          Skip
        </button>
      )}
    </div>
  );
};
