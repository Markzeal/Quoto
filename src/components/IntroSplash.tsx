import React, { useEffect, useRef, useState } from 'react';

interface IntroSplashProps {
  onComplete: () => void;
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
  // Live kinematic state updated via deltaTime
  x: number;
  y: number;
  rot: number;
  tilt: number;
  // Phase 1 scattered start & slow drift
  sx: number;
  sy: number;
  driftX: number;
  driftY: number;
  sRot: number;
  driftRot: number;
  sScale: number;
  sTilt: number;
  tiltSpeed: number;
  // Snap coordinates captured at start of Phase 2
  mergeStartX: number;
  mergeStartY: number;
  mergeStartRot: number;
  mergeStartTilt: number;
  mergeDelay: number;
  // Phase 4 shatter kinematics (stepped via deltaTime)
  vx: number;
  vy: number;
  spin: number;
  burstTiltSpeed: number;
  gravity: number;
  drag: number;
  fadeRate: number;
  glintAngle: number;
  // Angular polygon geometry (3 to 5 sharp vertices around 0,0)
  vertices: Point2D[];
  radius: number;
  litEdgeIndices: number[];
  shadowEdgeIndices: number[];
  creaseIndex: number;
  // Position-mapped dual-tone glass color (#38BDF8 -> #34D399)
  uPos: number;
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

// Exact 5.5-second (5500ms) 4-phase choreography
const TOTAL_DURATION_MS = 5500;
const PHASE1_END_MS = 1200; // 0 -> 1200ms: Void & drifting dual-tone shards
const PHASE2_END_MS = 2300; // 1200 -> 2300ms: Weighted magnetic merge
const CROSSFADE_START_MS = 2080; // 220ms smooth cross-fade into solid glass wordmark
const SHOCKWAVE_MS = 2300; // Crisp refractive shockwave on merge lock
const SWEEP_START_MS = 2400; // 2400 -> 3750ms = exact 1.35s calm specular light glide
const SWEEP_END_MS = 3750;
const PHASE3_END_MS = 3950; // Calm hold on solid beveled glass before cracking
const CRACK_DURATION_MS = 400; // Exact 400ms branching hairline stress fractures
const SHATTER_START_MS = PHASE3_END_MS + CRACK_DURATION_MS; // 4350ms
const VOID_FADE_START_MS = 4500; // 4500 -> 5500ms: Smooth obsidian void dissolve

const SKY_BLUE: RGB = { r: 56, g: 189, b: 248 }; // #38BDF8 (Primary)
const ICE_TEAL: RGB = { r: 54, g: 202, b: 202 }; // Smooth center blend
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

function easeInOutCubic(t: number): number {
  const c = clamp01(t);
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

function easeOutQuart(t: number): number {
  const c = clamp01(t);
  return 1 - Math.pow(1 - c, 4);
}

function easeOutCubic(t: number): number {
  const c = clamp01(t);
  return 1 - Math.pow(1 - c, 3);
}

function easeMagneticSnap(t: number): number {
  const c = clamp01(t);
  const cubic = easeInOutCubic(c);
  const quart = easeOutQuart(c);
  return cubic * (1 - c * 0.42) + quart * (c * 0.42);
}

/**
 * Draws the bold "Quoto" silhouette including the signature dot centered above
 * the first 'o' and returns measured bounds.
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
 * Renders the sculpted dual-tone optical glass "Quoto" wordmark offscreen:
 * - Continuous horizontal-diagonal gradient: Primary #38BDF8 -> ice-teal -> Secondary #34D399
 * - Frosted upper-half reflection (rgba(248,250,252,0.35) fading mid-letter)
 * - Crisp 1px bright white inner top-edge bevel highlight
 * - Subtle restrained #38BDF8 -> #34D399 outer glass rim glow
 * - Faint internal crystal seam lines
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

  // Layer 1: Restrained, classy translucent #38BDF8 -> #34D399 outer glass rim glow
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
    ctx.lineWidth = Math.max(3.2, fontSize * 0.032);
    ctx.strokeStyle = outerGlowGrad;
    strokeWordmarkSilhouette(ctx, cx, cy, fontSize, 0, 0);

    // Subtle chromatic rim dispersion micro-strokes
    ctx.lineWidth = 1.05;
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

    // Base dark smoked crystal volume so translucent glass reads with real weight
    bCtx.globalCompositeOperation = 'source-in';
    bCtx.fillStyle = boostedClarity
      ? 'rgba(11, 17, 23, 0.16)'
      : 'rgba(11, 17, 23, 0.34)';
    bCtx.fillRect(0, 0, boxWidth, boxHeight);

    // Continuous horizontal-diagonal Primary Sky-Blue -> Ice-Teal -> Secondary Emerald crystal gradient
    bCtx.globalCompositeOperation = 'source-atop';
    const dualGrad = bCtx.createLinearGradient(
      bounds.left,
      topY,
      bounds.left + bounds.width,
      botY
    );
    const bodyAlpha = boostedClarity ? 0.62 : 0.40;
    const midAlpha = boostedClarity ? 0.54 : 0.34;
    dualGrad.addColorStop(0.0, `rgba(56, 189, 248, ${bodyAlpha})`);
    dualGrad.addColorStop(0.32, `rgba(56, 194, 236, ${bodyAlpha})`);
    dualGrad.addColorStop(0.52, `rgba(54, 202, 202, ${midAlpha})`);
    dualGrad.addColorStop(0.72, `rgba(53, 208, 172, ${bodyAlpha})`);
    dualGrad.addColorStop(1.0, `rgba(52, 211, 153, ${bodyAlpha})`);
    bCtx.fillStyle = dualGrad;
    bCtx.fillRect(0, 0, boxWidth, boxHeight);

    // Soft frosted upper-half reflection (rgba(248,250,252,0.35) fading mid-letter) + deeper lower half
    const frostGrad = bCtx.createLinearGradient(0, topY, 0, botY);
    frostGrad.addColorStop(
      0.0,
      boostedClarity ? 'rgba(248, 250, 252, 0.46)' : 'rgba(248, 250, 252, 0.35)'
    );
    frostGrad.addColorStop(
      0.34,
      boostedClarity ? 'rgba(248, 250, 252, 0.18)' : 'rgba(248, 250, 252, 0.13)'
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
      boostedClarity ? 'rgba(248, 250, 252, 0.24)' : 'rgba(248, 250, 252, 0.15)'
    );
    bCtx.fillStyle = frostGrad;
    bCtx.fillRect(0, 0, boxWidth, boxHeight);

    // Subtle internal crystal seam lines visible within the glass letters
    bCtx.save();
    bCtx.lineWidth = 0.65;
    const seamCount = 22;
    for (let i = 0; i < seamCount; i++) {
      const u = i / seamCount;
      const seamRgb = lerpDualToneRgb(u);
      // Deterministic pseudo-random geometry so base & boosted clarity layers align identically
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
          ? rgbaStr(seamRgb, boostedClarity ? 0.26 : 0.16)
          : `rgba(248, 250, 252, ${boostedClarity ? 0.22 : 0.13})`;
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
        ? 'rgba(248, 250, 252, 0.96)'
        : 'rgba(248, 250, 252, 0.85)';
      tbCtx.fillRect(0, 0, boxWidth, boxHeight);

      bCtx.globalCompositeOperation = 'source-atop';
      bCtx.drawImage(topBevel, 0, 0, boxWidth, boxHeight);
    }

    // Subtle bottom inner refraction rim matching the sky-blue -> emerald flow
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
      botRimGrad.addColorStop(0, 'rgba(56, 189, 248, 0.48)');
      botRimGrad.addColorStop(0.5, 'rgba(54, 202, 202, 0.42)');
      botRimGrad.addColorStop(1, 'rgba(52, 211, 153, 0.48)');
      bbCtx.fillStyle = botRimGrad;
      bbCtx.fillRect(0, 0, boxWidth, boxHeight);

      bCtx.globalCompositeOperation = 'source-atop';
      bCtx.drawImage(bottomBevel, 0, 0, boxWidth, boxHeight);
    }

    ctx.drawImage(bodyCanvas, 0, 0, boxWidth, boxHeight);
  }

  // Layer 3: Crisp hairline glass outline combining white specular top + dual-tone lower edge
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
 * Generates an irregular angular crystal polygon (3 to 5 sharp vertices)
 * and classifies top-left lit bevel edges vs opposite dark/refractive edges.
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

function generateDualToneScene(viewportW: number, viewportH: number, dpr: number) {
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
        const tintAlpha = 0.28 + Math.random() * 0.14; // 0.28 to 0.42

        letterAnchors.push({ x: tx, y: ty, u: uPos });

        // Depth-layered scatter across the dark midnight void
        const scatterAngle =
          Math.atan2(ty - cy, tx - cx) + (Math.random() - 0.5) * 1.5;
        const maxRadius = Math.hypot(viewportW, viewportH) * 0.45;
        const scatterDist = 75 + Math.random() * maxRadius;
        const sx = cx + Math.cos(scatterAngle) * scatterDist;
        const sy = cy + Math.sin(scatterAngle) * scatterDist * 0.84;

        const depthScale = 0.52 + Math.random() * 1.22;
        const poly = buildOpticalPolygon(step * 0.82);

        // Calm, graceful radial burst velocity for Phase 4
        const burstAngle =
          Math.atan2(ty - cy, tx - cx) + (Math.random() - 0.5) * 0.72;
        const burstSpeed = 160 + Math.random() * 390;
        const vx = Math.cos(burstAngle) * burstSpeed;
        const vy = Math.sin(burstAngle) * burstSpeed - (45 + Math.random() * 95);

        const sRot = (Math.random() - 0.5) * Math.PI * 2.2;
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
          driftX: (Math.random() - 0.5) * 20 * depthScale,
          driftY: (Math.random() - 0.5) * 18 * depthScale,
          sRot,
          driftRot: (Math.random() - 0.5) * 0.55,
          sScale: depthScale,
          sTilt,
          tiltSpeed: (Math.random() < 0.5 ? -1 : 1) * (0.9 + Math.random() * 1.6),
          mergeStartX: sx,
          mergeStartY: sy,
          mergeStartRot: sRot,
          mergeStartTilt: sTilt,
          mergeDelay: Math.random() * 120,
          vx,
          vy,
          spin: (Math.random() - 0.5) * 8.5,
          burstTiltSpeed:
            (Math.random() < 0.5 ? -1 : 1) * (4.2 + Math.random() * 7.2),
          gravity: 240 + Math.random() * 180,
          drag: 0.988,
          fadeRate: 0.88 + Math.random() * 0.45,
          glintAngle: Math.random() * Math.PI,
          vertices: poly.vertices,
          radius: poly.radius,
          litEdgeIndices: poly.litEdgeIndices,
          shadowEdgeIndices: poly.shadowEdgeIndices,
          creaseIndex: poly.creaseIndex,
          uPos,
          rgb,
          tintAlpha,
        });
      }
    }

    // 56 tiny diamond micro-splinters retaining exact position-mapped sky-blue & emerald crystal tints
    const splinterCount = 56;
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
      const speed = 280 + Math.random() * 520;
      const tx = anchor.x + (Math.random() - 0.5) * 8;
      const ty = anchor.y + (Math.random() - 0.5) * 8;

      microSplinters.push({
        tx,
        ty,
        x: tx,
        y: ty,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - (50 + Math.random() * 110),
        rot: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 14,
        gravity: 220 + Math.random() * 190,
        drag: 0.986,
        size: 2 + Math.random() * 2.2,
        aspect: 0.42 + Math.random() * 0.34,
        twinklePhase: Math.random() * Math.PI * 2,
        twinkleSpeed: 8 + Math.random() * 11,
        fadeRate: 0.85 + Math.random() * 0.52,
        rgb: lerpDualToneRgb(anchor.u),
      });
    }
  }

  // Generate jagged branching spiderweb fracture lines from 3 impact points across "Quoto"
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
        angle += (Math.random() - 0.5) * 0.88;
        px += Math.cos(angle) * segLen;
        py += Math.sin(angle) * segLen;
        pts.push({ x: px, y: py });

        if (s >= 1 && s <= segs - 2 && Math.random() < 0.68) {
          const forkPts: Point2D[] = [{ x: px, y: py }];
          let fx = px;
          let fy = py;
          let fAngle =
            angle + (Math.random() < 0.5 ? -1 : 1) * (0.45 + Math.random() * 0.65);
          const forkSegs = 2 + Math.floor(Math.random() * 2);
          for (let fs = 0; fs < forkSegs; fs++) {
            fAngle += (Math.random() - 0.5) * 0.65;
            const fLen = segLen * (0.55 + Math.random() * 0.35);
            fx += Math.cos(fAngle) * fLen;
            fy += Math.sin(fAngle) * fLen;
            forkPts.push({ x: fx, y: fy });
          }
          fractures.push({
            points: forkPts,
            startDelay: Math.min(0.68, baseDelay + 0.18 + s * 0.11),
            width: 0.65 + Math.random() * 0.35,
            isSecondary: true,
          });
        }
      }

      fractures.push({
        points: pts,
        startDelay: Math.min(0.55, baseDelay + Math.random() * 0.14),
        width: 0.95 + Math.random() * 0.6,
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

/**
 * Renders a position-mapped dual-tone optical glass shard with realistic refraction
 * gradient, bright white top bevel, matching #38BDF8/#34D399 edge catch, dark shadow
 * bevel, and 3D tumbling specular glints.
 */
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
  const tiltScaleY = Math.max(0.18, Math.abs(Math.cos(tilt)));

  // Restrained specular glint when tumbling face catches light angle
  const align = Math.abs(Math.cos(tilt - shard.glintAngle));
  const glint = align > 0.9 ? Math.pow((align - 0.9) / 0.1, 1.65) : 0;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(scale, scale * tiltScaleY);
  ctx.globalAlpha = alpha;

  // 1. Shard polygon
  ctx.beginPath();
  ctx.moveTo(verts[0].x, verts[0].y);
  for (let i = 1; i < n; i++) {
    ctx.lineTo(verts[i].x, verts[i].y);
  }
  ctx.closePath();

  // 2. Internal linear refraction gradient (cool white highlight -> clear body -> dual-tone tint)
  const r = shard.radius;
  const grad = ctx.createLinearGradient(-r, -r, r, r);
  grad.addColorStop(0.0, 'rgba(248, 250, 252, 0.28)');
  grad.addColorStop(0.36, rgbaStr(shard.rgb, shard.tintAlpha * 0.38));
  grad.addColorStop(0.76, rgbaStr(shard.rgb, shard.tintAlpha));
  grad.addColorStop(1.0, rgbaStr(shard.rgb, shard.tintAlpha * 0.65));
  ctx.fillStyle = grad;
  ctx.fill();

  // 3. Subtle cut-crystal inner facet
  ctx.beginPath();
  ctx.moveTo(verts[0].x, verts[0].y);
  ctx.lineTo(verts[1].x, verts[1].y);
  ctx.lineTo(verts[shard.creaseIndex].x, verts[shard.creaseIndex].y);
  ctx.closePath();
  ctx.fillStyle = 'rgba(248, 250, 252, 0.065)';
  ctx.fill();

  // 4. Specular reflection flash on glint alignment
  if (glint > 0.02) {
    ctx.beginPath();
    ctx.moveTo(verts[0].x, verts[0].y);
    for (let i = 1; i < n; i++) {
      ctx.lineTo(verts[i].x, verts[i].y);
    }
    ctx.closePath();
    ctx.fillStyle = `rgba(248, 250, 252, ${(0.45 * glint).toFixed(3)})`;
    ctx.fill();
  }

  // 5. Opposite dark shadow bevel (rgba(11, 17, 23, 0.65)) + matching dual-tone edge refraction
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

  // 6. Crisp bright white top-left specular bevel stroke (rgba(248, 250, 252, 0.8))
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
      ? `rgba(248, 250, 252, ${Math.min(0.96, 0.8 + glint * 0.16).toFixed(3)})`
      : 'rgba(248, 250, 252, 0.80)';
  ctx.stroke();

  // Internal crystal ridge line
  ctx.beginPath();
  ctx.moveTo(verts[0].x, verts[0].y);
  ctx.lineTo(verts[shard.creaseIndex].x, verts[shard.creaseIndex].y);
  ctx.lineWidth = 0.55;
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.20)';
  ctx.stroke();

  ctx.restore();
}

/**
 * Draws a tiny diamond micro glass splinter carrying its position-mapped
 * sky-blue / emerald crystal tint and ice-white specular core.
 */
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
  ctx.globalAlpha = clamp01(alpha * (0.58 + twinkle * 0.42));

  ctx.beginPath();
  ctx.moveTo(0, -s);
  ctx.lineTo(w, 0);
  ctx.lineTo(0, s);
  ctx.lineTo(-w, 0);
  ctx.closePath();

  // Blend ice-white highlight with dual-tone crystal tint
  ctx.fillStyle =
    twinkle > 0.72
      ? 'rgba(248, 250, 252, 0.94)'
      : rgbaStr(splinter.rgb, 0.88);
  ctx.fill();

  ctx.lineWidth = 0.45;
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.72)';
  ctx.stroke();
  ctx.restore();
}

/**
 * Renders a restrained, calm horizontal studio glint where the slow specular
 * light beam passes through the center of the crystal wordmark.
 */
function drawCalmStudioGlint(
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

  // Soft tinted crystal bloom (peak restrained <= 0.35)
  const bloomR = fontSize * 0.62;
  const bloomGrad = ctx.createRadialGradient(x, y, 0.5, x, y, bloomR);
  bloomGrad.addColorStop(0, `rgba(248, 250, 252, ${(intensity * 0.36).toFixed(3)})`);
  bloomGrad.addColorStop(0.32, rgbaStr(rgb, intensity * 0.20));
  bloomGrad.addColorStop(1, rgbaStr(rgb, 0));
  ctx.fillStyle = bloomGrad;
  ctx.beginPath();
  ctx.arc(x, y, bloomR, 0, Math.PI * 2);
  ctx.fill();

  // Subtle horizontal specular sheen line
  const streakHalfW = fontSize * (0.85 + intensity * 0.35);
  const streakGrad = ctx.createLinearGradient(
    x - streakHalfW,
    y,
    x + streakHalfW,
    y
  );
  streakGrad.addColorStop(0, rgbaStr(rgb, 0));
  streakGrad.addColorStop(0.35, rgbaStr(rgb, intensity * 0.22));
  streakGrad.addColorStop(0.5, `rgba(248, 250, 252, ${(intensity * 0.44).toFixed(3)})`);
  streakGrad.addColorStop(0.65, rgbaStr(rgb, intensity * 0.22));
  streakGrad.addColorStop(1, rgbaStr(rgb, 0));

  ctx.fillStyle = streakGrad;
  ctx.beginPath();
  ctx.moveTo(x - streakHalfW, y);
  ctx.lineTo(x, y - 1.5);
  ctx.lineTo(x + streakHalfW, y);
  ctx.lineTo(x, y + 1.5);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

export const IntroSplash: React.FC<IntroSplashProps> = ({ onComplete }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const completedRef = useRef(false);
  const passThroughRef = useRef(false);
  const onCompleteRef = useRef(onComplete);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [reducedPhase, setReducedPhase] = useState<'in' | 'out'>('in');
  const [passThrough, setPassThrough] = useState(false);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  const finishIntro = () => {
    if (completedRef.current) return;
    completedRef.current = true;
    onCompleteRef.current();
  };

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      setReducedMotion(true);
      const fadeTimer = window.setTimeout(() => setReducedPhase('out'), 190);
      const doneTimer = window.setTimeout(() => finishIntro(), 350);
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

      const scene = generateDualToneScene(viewportW, viewportH, dpr);

      // Scratch canvas for masked Phase 3 light glide & Phase 4 spiderweb fractures
      const fxCanvas = document.createElement('canvas');
      fxCanvas.width = Math.round(scene.boxWidth * dpr);
      fxCanvas.height = Math.round(scene.boxHeight * dpr);
      const fxCtx = fxCanvas.getContext('2d');

      // Secondary scratch canvas for the clarity-boosted colored glass pass under the beam
      const boostCanvas = document.createElement('canvas');
      boostCanvas.width = Math.round(scene.boxWidth * dpr);
      boostCanvas.height = Math.round(scene.boxHeight * dpr);
      const boostCtx = boostCanvas.getContext('2d');

      const startTime = performance.now();
      let lastTime = startTime;
      let capturedMergeStart = false;
      let initializedShatter = false;

      const renderFrame = (now: number) => {
        if (cancelled || completedRef.current) return;

        const elapsed = now - startTime;
        const deltaSec = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;

        if (elapsed >= TOTAL_DURATION_MS) {
          finishIntro();
          return;
        }

        if (!passThroughRef.current && elapsed >= 5050) {
          passThroughRef.current = true;
          setPassThrough(true);
        }

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, viewportW, viewportH);

        const cx = viewportW / 2;
        const cy = viewportH / 2;

        // Obsidian Void Background (#06090D) with subtle dual-tone atmospheric depth
        let voidAlpha = 1;
        if (elapsed > VOID_FADE_START_MS) {
          const dissolveP = clamp01(
            (elapsed - VOID_FADE_START_MS) / (TOTAL_DURATION_MS - VOID_FADE_START_MS)
          );
          voidAlpha = 1 - easeInOutCubic(dissolveP);
        }

        if (voidAlpha > 0.004) {
          ctx.save();
          ctx.globalAlpha = voidAlpha;
          ctx.fillStyle = '#06090D';
          ctx.fillRect(0, 0, viewportW, viewportH);

          // Barely-there calm dual-tone vignette
          const vignette = ctx.createRadialGradient(
            cx,
            cy,
            Math.min(viewportW, viewportH) * 0.05,
            cx,
            cy,
            Math.max(viewportW, viewportH) * 0.68
          );
          vignette.addColorStop(0, 'rgba(54, 202, 202, 0.036)');
          vignette.addColorStop(0.45, 'rgba(15, 23, 42, 0.014)');
          vignette.addColorStop(1, 'rgba(2, 4, 7, 0.46)');
          ctx.fillStyle = vignette;
          ctx.fillRect(0, 0, viewportW, viewportH);
          ctx.restore();
        }

        // Restrained dual-tone refractive shockwave ring right behind wordmark at merge lock
        if (elapsed >= SHOCKWAVE_MS && elapsed <= SHOCKWAVE_MS + 520) {
          const ringP = clamp01((elapsed - SHOCKWAVE_MS) / 520);
          const easedRing = easeOutQuart(ringP);
          const ringAlpha = (1 - easeOutCubic(ringP)) * 0.56;

          if (ringAlpha > 0.01) {
            const rx = scene.bounds.width * (0.46 + easedRing * 0.54);
            const ry = scene.fontSize * (0.52 + easedRing * 0.92);

            ctx.save();
            const ringGrad = ctx.createLinearGradient(cx - rx, cy, cx + rx, cy);
            ringGrad.addColorStop(0, `rgba(56, 189, 248, ${(ringAlpha * 0.85).toFixed(3)})`);
            ringGrad.addColorStop(0.5, `rgba(248, 250, 252, ${(ringAlpha * 0.72).toFixed(3)})`);
            ringGrad.addColorStop(1, `rgba(52, 211, 153, ${(ringAlpha * 0.85).toFixed(3)})`);

            ctx.beginPath();
            ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
            ctx.lineWidth = 1.4;
            ctx.strokeStyle = ringGrad;
            ctx.stroke();

            ctx.beginPath();
            ctx.ellipse(cx, cy, rx * 0.985, ry * 0.975, 0, 0, Math.PI * 2);
            ctx.lineWidth = 0.9;
            ctx.strokeStyle = `rgba(248, 250, 252, ${(ringAlpha * 0.58).toFixed(3)})`;
            ctx.stroke();
            ctx.restore();
          }
        }

        // PHASE 1 (0ms - 1200ms): Void & Suspended Position-Mapped Dual-Tone Glass Shards
        if (elapsed < PHASE1_END_MS) {
          const introFade = easeOutCubic(elapsed / 320);

          for (let i = 0; i < scene.shards.length; i++) {
            const s = scene.shards[i];
            s.x += s.driftX * deltaSec;
            s.y += s.driftY * deltaSec;
            s.rot += s.driftRot * deltaSec;
            s.tilt += s.tiltSpeed * deltaSec;
            drawDualToneShard(ctx, s, s.x, s.y, s.rot, s.sScale, s.tilt, introFade);
          }
        }
        // PHASE 2 (1200ms - 2300ms): Weighted Magnetic Merge into Dual-Tone Glass "Quoto"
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

          const crossFade = clamp01(
            (elapsed - CROSSFADE_START_MS) / (PHASE2_END_MS - CROSSFADE_START_MS)
          );
          const shardOpacity = 1 - easeInOutCubic(crossFade) * 0.92;

          for (let i = 0; i < scene.shards.length; i++) {
            const s = scene.shards[i];
            const span = Math.max(220, PHASE2_END_MS - PHASE1_END_MS - s.mergeDelay);
            const localT = clamp01((elapsed - PHASE1_END_MS - s.mergeDelay) / span);
            const eased = easeMagneticSnap(localT);

            s.x = lerp(s.mergeStartX, s.tx, eased);
            s.y = lerp(s.mergeStartY, s.ty, eased);
            s.rot = s.mergeStartRot * (1 - eased);
            s.tilt = s.mergeStartTilt * (1 - eased);
            const scale = lerp(s.sScale, 1, eased);

            drawDualToneShard(ctx, s, s.x, s.y, s.rot, scale, s.tilt, shardOpacity);
          }

          if (crossFade > 0) {
            ctx.save();
            ctx.globalAlpha = easeInOutCubic(crossFade);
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
        // PHASE 3 (2300ms - 3950ms): Toned-Down 1.35s Soft Specular Light Glide & Hold
        else if (elapsed < PHASE3_END_MS) {
          // Base solid sculpted dual-tone glass wordmark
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
            const sweepP = clamp01(
              (elapsed - SWEEP_START_MS) / (SWEEP_END_MS - SWEEP_START_MS)
            );
            const easedSweep = easeInOutCubic(sweepP);
            const sweepStartX = scene.bounds.left - scene.fontSize * 0.9;
            const sweepEndX =
              scene.bounds.left + scene.bounds.width + scene.fontSize * 0.9;
            const beamX = lerp(sweepStartX, sweepEndX, easedSweep);
            const beamHalfW = scene.fontSize * 0.56;
            const beamU = clamp01(
              (beamX - scene.bounds.left) / Math.max(1, scene.bounds.width)
            );
            const localRgb = lerpDualToneRgb(beamU);

            // Step 3A: Gently boost sky-blue & emerald clarity/saturation right where beam passes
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
            maskGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.72)');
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
            ctx.globalAlpha = 0.85;
            ctx.drawImage(
              boostCanvas,
              scene.boxOriginX,
              scene.boxOriginY,
              scene.boxWidth,
              scene.boxHeight
            );
            ctx.restore();

            // Step 3B: Soft white studio specular beam (peak opacity restrained ~0.45)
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
            beamGrad.addColorStop(0.28, rgbaStr(localRgb, 0.22));
            beamGrad.addColorStop(0.5, 'rgba(248, 250, 252, 0.45)');
            beamGrad.addColorStop(0.72, rgbaStr(localRgb, 0.22));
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

            // Restrained calm studio glint as the light glides across the wordmark
            const centerBell = Math.sin(sweepP * Math.PI);
            const glintIntensity = Math.pow(centerBell, 2.2);
            if (glintIntensity > 0.02) {
              drawCalmStudioGlint(
                ctx,
                scene.boxOriginX + beamX,
                cy - scene.fontSize * 0.08,
                glintIntensity,
                scene.fontSize,
                localRgb
              );
            }
          }
        }
        // PHASE 4A (3950ms - 4350ms): 400ms Ice-White Branching Fractures with Blue/Emerald Edge Catch
        else if (elapsed < SHATTER_START_MS) {
          const tensionP = clamp01(
            (elapsed - PHASE3_END_MS) / CRACK_DURATION_MS
          );
          const tremorAmp = 0.25 + easeOutCubic(tensionP) * 1.15;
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
            edgeCatchGrad.addColorStop(0.0, 'rgba(56, 189, 248, 0.50)');
            edgeCatchGrad.addColorStop(0.5, 'rgba(54, 202, 202, 0.45)');
            edgeCatchGrad.addColorStop(1.0, 'rgba(52, 211, 153, 0.50)');

            for (let i = 0; i < scene.fractures.length; i++) {
              const frac = scene.fractures[i];
              const segP = clamp01(
                (tensionP - frac.startDelay) / Math.max(0.15, 1 - frac.startDelay)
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

              // Subtle matching blue/emerald fracture edge catch
              fxCtx.lineWidth = frac.width * 2.3;
              fxCtx.strokeStyle = edgeCatchGrad;
              fxCtx.stroke();

              // Crisp ice-white fracture core (rgba(248, 250, 252, 0.9))
              fxCtx.lineWidth = frac.width;
              fxCtx.strokeStyle = frac.isSecondary
                ? 'rgba(248, 250, 252, 0.78)'
                : 'rgba(248, 250, 252, 0.90)';
              fxCtx.stroke();
            }

            // Subtle ice-white stress points at fracture origins
            for (let i = 0; i < scene.impactPoints.length; i++) {
              const pt = scene.impactPoints[i];
              const ptP = clamp01((tensionP - i * 0.14) / 0.35);
              if (ptP <= 0) continue;
              const uPt = clamp01(
                (pt.x - scene.bounds.left) / Math.max(1, scene.bounds.width)
              );
              const ptRgb = lerpDualToneRgb(uPt);
              const r = 3.5 + ptP * 7;
              const g = fxCtx.createRadialGradient(pt.x, pt.y, 0.5, pt.x, pt.y, r);
              g.addColorStop(0, 'rgba(248, 250, 252, 0.85)');
              g.addColorStop(0.55, rgbaStr(ptRgb, 0.38));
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
        // PHASE 4B (4350ms - 5500ms): Dual-Tone Shatter & Graceful Reveal (deltaTime-stepped)
        else {
          if (!initializedShatter) {
            initializedShatter = true;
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

          const shatterMs = elapsed - SHATTER_START_MS;
          const shatterP = clamp01(
            shatterMs / (TOTAL_DURATION_MS - SHATTER_START_MS)
          );
          const dragPow = deltaSec * 60;

          // Subtle brief optical release gleam at fracture break
          if (shatterMs < 130) {
            const flashAlpha = (1 - shatterMs / 130) * 0.20;
            const flashGrad = ctx.createRadialGradient(
              cx,
              cy,
              4,
              cx,
              cy,
              scene.bounds.width * 0.58
            );
            flashGrad.addColorStop(0, `rgba(248, 250, 252, ${flashAlpha.toFixed(3)})`);
            flashGrad.addColorStop(
              0.48,
              `rgba(54, 202, 202, ${(flashAlpha * 0.55).toFixed(3)})`
            );
            flashGrad.addColorStop(1, 'rgba(54, 202, 202, 0)');
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.fillStyle = flashGrad;
            ctx.fillRect(0, 0, viewportW, viewportH);
            ctx.restore();
          }

          // Primary dual-tone beveled shards tumbling outward
          for (let i = 0; i < scene.shards.length; i++) {
            const s = scene.shards[i];
            const damp = Math.pow(s.drag, dragPow);
            s.vx *= damp;
            s.vy = s.vy * damp + s.gravity * deltaSec;
            s.x += s.vx * deltaSec;
            s.y += s.vy * deltaSec;
            s.rot += s.spin * deltaSec;
            s.tilt += s.burstTiltSpeed * deltaSec;

            const scale = Math.max(0.45, 1 - shatterP * 0.24);
            const alpha = clamp01(1 - Math.pow(shatterP * s.fadeRate, 1.4));

            drawDualToneShard(ctx, s, s.x, s.y, s.rot, scale, s.tilt, alpha);
          }

          // Diamond micro-splinters retaining their dual-tone sky-blue & emerald tints
          const elapsedSec = shatterMs / 1000;
          for (let i = 0; i < scene.microSplinters.length; i++) {
            const m = scene.microSplinters[i];
            const damp = Math.pow(m.drag, dragPow);
            m.vx *= damp;
            m.vy = m.vy * damp + m.gravity * deltaSec;
            m.x += m.vx * deltaSec;
            m.y += m.vy * deltaSec;
            m.rot += m.spin * deltaSec;

            const twinkle =
              0.5 + 0.5 * Math.sin(m.twinklePhase + m.twinkleSpeed * elapsedSec);
            const alpha = clamp01(1 - Math.pow(shatterP * m.fadeRate, 1.3));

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
        className={`fixed inset-0 z-50 flex items-center justify-center bg-[#06090D] transition-opacity duration-150 ${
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
      className={`fixed inset-0 z-50 select-none overflow-hidden ${
        passThrough ? 'pointer-events-none' : 'pointer-events-auto'
      }`}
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
