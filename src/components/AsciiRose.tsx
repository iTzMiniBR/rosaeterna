import { useEffect, useRef } from "react";
import { buildRose } from "@/lib/rose";
import { buildHeartSprite } from "@/lib/asciiHeart";
import { audioEngine } from "@/lib/audio";

const RAMP = [".", ":", "-", "=", "+", "*", "o", "#", "@"];

// level 0 = darkest surface (sparse glyph), 8 = brightest (dense glyph).
// Each level is a hue stop that spawns several variants, so the ramp covers
// many distinct colors instead of a single brightness gradient.
const PETAL_STOPS: [number, number, number][] = [
  [326, 80, 15],
  [333, 83, 21],
  [340, 86, 28],
  [347, 88, 36],
  [353, 90, 45],
  [358, 92, 54],
  [5, 92, 63],
  [341, 95, 75],
  [330, 100, 88],
];

const LEAF_STOPS: [number, number, number][] = [
  [154, 64, 13],
  [150, 68, 20],
  [146, 71, 28],
  [141, 74, 36],
  [133, 76, 43],
  [123, 80, 49],
  [109, 84, 56],
  [97, 88, 66],
  [89, 93, 79],
];

const VARIANTS = 3;

const hsl = (h: number, s: number, l: number) =>
  `hsl(${((h % 360) + 360) % 360} ${Math.round(
    Math.min(100, s),
  )}% ${Math.round(Math.min(100, Math.max(0, l)))}%)`;

const buildRamp = (stops: [number, number, number][]): string[][] =>
  stops.map(([h, s, l]) =>
    Array.from({ length: VARIANTS }, (_, v) => {
      const t = v - (VARIANTS - 1) / 2;
      return hsl(h + t * 9, s + t * 3, l + t * 4.5);
    }),
  );

const PETAL_COLORS = buildRamp(PETAL_STOPS);
const LEAF_COLORS = buildRamp(LEAF_STOPS);

const HEART_COLORS = [
  "#ff2f86",
  "#ff5aa5",
  "#ff8ec7",
  "#ff3d6e",
  "#ff77b8",
  "#ff4fa0",
  "#ff9ec8",
  "#ffc2df",
];

const DUST_COLORS = ["#ff9ec8", "#ffffff", "#ffd6e6", "#c9a6ff", "#ff6aac"];
const DUST_GLYPHS = ["+", "-", "*", ".", ":", "=", "/", "<", ">", "|"];
const MOTE_GLYPHS = ["*", "+", ".", ":", "'", "`"];

// slow wind that makes petals and leaves breathe
const WIND_SPEED = 1.05;
const WIND_PETAL = 0.55;
const WIND_LEAF = 0.95;

const FONT = '"JetBrains Mono", "Cascadia Mono", "Consolas", monospace';

const LIGHT = (() => {
  const x = -0.6;
  const y = 0.65;
  const z = 0.46;
  const len = Math.sqrt(x * x + y * y + z * z);
  return [x / len, y / len, z / len] as const;
})();

const AUTO_SPIN = 0.09;
const ROLL = 0.18;
const BASE_PITCH = 0.44;

// depth slab tolerance for the per-cell z-buffer, and the depth jump that
// counts as a petal boundary (used to outline petals)
const Z_TOL = 0.1;
const EDGE_JUMP = 0.08;
const OUTLINE_COLOR = "#000000";
const OUTLINE_SCALE = 0.34;

interface Heart {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
  rot: number;
  rotV: number;
  color: string;
}

interface Dust {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  phase: number;
  freq: number;
  color: string;
  glyph: string;
}

/** one-click ripple that makes petals and leaves sway */
interface Sway {
  x: number;
  y: number;
  born: number;
  amp: number;
  radius: number;
  decay: number;
}

const SWAY_LIFE = 1.6;

/** bright white speck layer, softer and slower than the ascii dust */
interface Mote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  phase: number;
  freq: number;
  alpha: number;
  glyph: string;
}

/** heart drifting inside the edge fog */
interface FogHeart {
  x: number;
  y: number;
  size: number;
  speed: number;
  swayAmp: number;
  swayFreq: number;
  phase: number;
  rot: number;
  rotV: number;
  alpha: number;
  color: string;
}

interface AsciiRoseProps {
  className?: string;
  /** fires on every tap (pointer down + up with no drag) */
  onTap?: () => void;
}

const AsciiRose = ({ className, onTap }: AsciiRoseProps) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const onTapRef = useRef(onTap);

  useEffect(() => {
    onTapRef.current = onTap;
  }, [onTap]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const cloud = buildRose();
    const heart = buildHeartSprite();

    // model-space radius is static, so the per-point wind reach is precomputed
    const reachBuf = new Float32Array(cloud.count);
    for (let i = 0; i < cloud.count; i++) {
      const px = cloud.pos[i * 3];
      const pz = cloud.pos[i * 3 + 2];
      reachBuf[i] = 0.32 + 0.8 * Math.min(1.1, Math.sqrt(px * px + pz * pz));
    }

    // per-petal wind phase/amplitude, derived deterministically from group id so
    // every petal (and leaf) swings on its own rhythm
    const GROUP_COUNT = 64;
    const groupPhase = new Float32Array(GROUP_COUNT);
    const groupAmp = new Float32Array(GROUP_COUNT);
    for (let g = 0; g < GROUP_COUNT; g++) {
      const f1 = Math.sin(g * 12.9898 + 1.7) * 43758.5453;
      const f2 = Math.sin(g * 78.233 + 4.1) * 12345.6789;
      groupPhase[g] = (f1 - Math.floor(f1)) * Math.PI * 2;
      groupAmp[g] = 0.5 + (f2 - Math.floor(f2)) * 0.9;
    }

    // per-frame wind tables: the wave is evaluated once per group instead of
    // once per point, which removes ~60k trig calls every frame
    const windSin = new Float32Array(GROUP_COUNT);
    const windCos = new Float32Array(GROUP_COUNT);
    // wind clock: it advances faster on busy passages, slower on quiet ones
    let windTime = 0;

    // hearts are pre-rendered once per color: drawing a cached sprite keeps the
    // burst smooth instead of rebuilding 40 glyphs and a gradient every frame
    const HEART_SPRITE = 128;
    const HEART_UNIT = 13;
    const heartSprites = new Map<string, HTMLCanvasElement>();

    const heartSprite = (color: string) => {
      const cached = heartSprites.get(color);
      if (cached) return cached;

      const sprite = document.createElement("canvas");
      sprite.width = HEART_SPRITE;
      sprite.height = HEART_SPRITE;
      const g = sprite.getContext("2d");
      if (g) {
        const mid = HEART_SPRITE / 2;
        const glow = g.createRadialGradient(
          mid,
          mid,
          0,
          mid,
          mid,
          HEART_SPRITE * 0.5,
        );
        glow.addColorStop(0, "rgba(255, 150, 200, 0.3)");
        glow.addColorStop(0.55, "rgba(255, 150, 200, 0.08)");
        glow.addColorStop(1, "rgba(255, 150, 200, 0)");
        g.fillStyle = glow;
        g.fillRect(0, 0, HEART_SPRITE, HEART_SPRITE);

        g.font = `600 ${(HEART_UNIT / 0.62).toFixed(1)}px ${FONT}`;
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.fillStyle = color;
        for (let r = 0; r < heart.rows; r++) {
          for (let c = 0; c < heart.cols; c++) {
            const glyph = heart.chars[r * heart.cols + c];
            if (!glyph) continue;
            g.fillText(
              glyph,
              mid + (c - heart.cols / 2 + 0.5) * HEART_UNIT,
              mid + (r - heart.rows / 2 + 0.5) * HEART_UNIT,
            );
          }
        }
      }

      heartSprites.set(color, sprite);
      return sprite;
    };

    let width = 0;
    let height = 0;
    let cellW = 12;
    let cellH = 14;
    let fontSize = 20;
    let cols = 0;
    let rows = 0;

    let count = new Uint16Array(0);
    let shade = new Float32Array(0);
    let matCount = new Uint16Array(0);
    let depthBuf = new Float32Array(0);
    let edgeBuf = new Uint8Array(0);
    let buckets = new Int32Array(0);
    const bucketCount = new Int32Array(18);

    const dust: Dust[] = [];
    const motes: Mote[] = [];
    const fogHearts: FogHeart[] = [];

    const fogSpot = (): { x: number; y: number } => {
      const r = Math.random();
      if (r < 0.34) {
        return {
          x: Math.random() * width * 0.22,
          y: height * (0.15 + Math.random() * 0.85),
        };
      }
      if (r < 0.68) {
        return {
          x: width * (0.78 + Math.random() * 0.22),
          y: height * (0.15 + Math.random() * 0.85),
        };
      }
      return { x: Math.random() * width, y: height * (0.62 + Math.random() * 0.38) };
    };

    const rollFogHeart = (x: number, y: number): FogHeart => ({
      x,
      y,
      size: 2.6 + Math.random() * 2.6,
      speed: 6 + Math.random() * 16,
      swayAmp: 14 + Math.random() * 26,
      swayFreq: 0.4 + Math.random() * 1.1,
      phase: Math.random() * Math.PI * 2,
      rot: (Math.random() - 0.5) * 0.5,
      rotV: (Math.random() - 0.5) * 0.5,
      alpha: 0.3 + Math.random() * 0.45,
      color: HEART_COLORS[Math.floor(Math.random() * HEART_COLORS.length)],
    });

    const buildBackdrop = () => {
      dust.length = 0;
      const total = Math.round(
        Math.min(460, Math.max(160, (width * height) / 3000)),
      );
      for (let i = 0; i < total; i++) {
        dust.push({
          x: Math.random() * width,
          y: Math.random() * height,
          vx: (Math.random() - 0.5) * 8,
          vy: -6 - Math.random() * 16,
          size: 8 + Math.random() * 8,
          phase: Math.random() * Math.PI * 2,
          freq: 0.6 + Math.random() * 1.6,
          color: DUST_COLORS[Math.floor(Math.random() * DUST_COLORS.length)],
          glyph: DUST_GLYPHS[Math.floor(Math.random() * DUST_GLYPHS.length)],
        });
      }

      // second particle kind: soft white specks
      motes.length = 0;
      const moteTotal = Math.round(
        Math.min(90, Math.max(28, (width * height) / 17000)),
      );
      for (let i = 0; i < moteTotal; i++) {
        motes.push({
          x: Math.random() * width,
          y: Math.random() * height,
          vx: (Math.random() - 0.5) * 7,
          vy: -4 - Math.random() * 11,
          size: 6 + Math.random() * 9,
          phase: Math.random() * Math.PI * 2,
          freq: 0.3 + Math.random() * 1.1,
          alpha: 0.2 + Math.random() * 0.5,
          glyph: MOTE_GLYPHS[Math.floor(Math.random() * MOTE_GLYPHS.length)],
        });
      }

      // hearts living in the edge fog
      fogHearts.length = 0;
      const fogTotal = Math.round(
        Math.min(18, Math.max(7, (width * height) / 52000)),
      );
      for (let i = 0; i < fogTotal; i++) {
        const spot = fogSpot();
        fogHearts.push(rollFogHeart(spot.x, Math.random() * height));
      }
    };

    // tablets sit between phone and desktop: they get a mid pixel ratio, a
    // coarser grid and no browser drop-shadow, which is what kills their fps
    let quality = 1;
    let smoothedMs = 16;
    let slowFrames = 0;

    // third-res bloom buffer: the bright glyphs are re-drawn tiny here and then
    // upscaled with an additive pass, which reads as a soft glow everywhere
    // without a single shadowBlur call
    const BLOOM_DIV = 3;
    const bloomLayer = document.createElement("canvas");
    let bloomScale = 1;
    const bctx = bloomLayer.getContext("2d");

    // half-res baked fog: cheap to sample, invisible at this softness
    const fogLayer = document.createElement("canvas");
    const buildFog = () => {
      const w = Math.max(1, Math.round(width / 2));
      const h = Math.max(1, Math.round(height / 2));
      if (fogLayer.width === w && fogLayer.height === h) return;
      fogLayer.width = w;
      fogLayer.height = h;
      const g = fogLayer.getContext("2d");
      if (!g) return;

      const outer = Math.max(w, h) * 0.78;
      const inner = Math.min(w, h) * 0.3;

      const warm = g.createRadialGradient(w * 0.5, h * 0.55, inner, w * 0.5, h * 0.55, outer);
      warm.addColorStop(0, "rgba(255, 110, 180, 0)");
      warm.addColorStop(0.6, "rgba(255, 110, 180, 0.045)");
      warm.addColorStop(1, "rgba(255, 145, 205, 0.17)");
      g.fillStyle = warm;
      g.fillRect(0, 0, w, h);

      const cool = g.createRadialGradient(w * 0.5, h * 0.5, inner * 1.15, w * 0.5, h * 0.5, outer * 1.1);
      cool.addColorStop(0, "rgba(150, 90, 255, 0)");
      cool.addColorStop(1, "rgba(150, 90, 255, 0.12)");
      g.fillStyle = cool;
      g.fillRect(0, 0, w, h);
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      const narrow = width < 640;
      const cap = narrow ? 1.5 : width < 1280 ? 1.5 : 2;
      const dpr = Math.min(window.devicePixelRatio || 1, cap);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // tablets draw with a coarser grid (fewer fillText calls per frame) while
      // phones and desktops keep their tuned densities
      const density = narrow ? 150 : width < 1280 ? 118 : 150;
      cellW = Math.min(9, Math.max(narrow ? 4.6 : 3.6, width / density) * quality);
      cellH = cellW * 1.45;

      // measure the real advance of the resolved monospace font: Android often
      // falls back to a wider face, and assuming 0.6em makes glyphs overlap
      ctx.font = `600 100px ${FONT}`;
      const advanceRatio = Math.max(0.42, ctx.measureText("@").width / 100);
      fontSize = cellW / advanceRatio;
      cols = Math.max(1, Math.ceil(width / cellW));
      rows = Math.max(1, Math.ceil(height / cellH));

      const cells = cols * rows;
      count = new Uint16Array(cells);
      shade = new Float32Array(cells);
      matCount = new Uint16Array(cells * 3);
      depthBuf = new Float32Array(cells);
      edgeBuf = new Uint8Array(cells);
      buckets = new Int32Array(18 * cells);

      const bw = Math.max(1, Math.round(width / BLOOM_DIV));
      const bh = Math.max(1, Math.round(height / BLOOM_DIV));
      if (bloomLayer.width !== bw || bloomLayer.height !== bh) {
        bloomLayer.width = bw;
        bloomLayer.height = bh;
      }
      bloomScale = bw / width;

      buildBackdrop();
      buildFog();
    };

    resize();

    // rose silhouette test against the last rendered frame (the occupancy grid
    // is only cleared inside the render loop)
    const roseAt = (x: number, y: number) => {
      const c = (x / cellW) | 0;
      const r = (y / cellH) | 0;
      return (
        c >= 0 && c < cols && r >= 0 && r < rows && count[r * cols + c] > 0
      );
    };

    const roseNear = (x: number, y: number, r: number) =>
      roseAt(x, y) ||
      roseAt(x - r, y) ||
      roseAt(x + r, y) ||
      roseAt(x, y - r) ||
      roseAt(x, y + r);

    let yaw = 0.5;
    let pitch = BASE_PITCH;
    let yawVel = 0;
    let dragging = false;
    let moved = 0;
    let downAt = 0;
    let lastX = 0;
    let lastY = 0;

    const hearts: Heart[] = [];
    const sways: Sway[] = [];

    const spawnBurst = (x: number, y: number, total = 24) => {
      for (let i = 0; i < total; i++) {
        const ang = (i / total) * Math.PI * 2 + Math.random() * 0.7;
        const speed = 95 + Math.random() * 185;
        const away = 12 + Math.random() * 30;
        // wildly uneven sizes: a few big hearts, mostly small ones
        const big = Math.random() < 0.22;
        const size = big
          ? 5.2 + Math.random() * 2.6
          : 1.9 + Math.random() * 2.6;
        hearts.push({
          x: x + Math.cos(ang) * away,
          y: y + Math.sin(ang) * away,
          vx: Math.cos(ang) * speed,
          vy: Math.sin(ang) * speed * 0.82 - 46,
          age: -Math.random() * 0.2,
          life: 1.15 + Math.random() * 0.9,
          size,
          rot: (Math.random() - 0.5) * 0.8,
          rotV: (Math.random() - 0.5) * 2.4,
          color: HEART_COLORS[Math.floor(Math.random() * HEART_COLORS.length)],
        });
      }
      if (hearts.length > 96) hearts.splice(0, hearts.length - 96);
    };

    const onPointerDown = (event: PointerEvent) => {
      dragging = true;
      moved = 0;
      downAt = performance.now();
      lastX = event.clientX;
      lastY = event.clientY;
      canvas.setPointerCapture(event.pointerId);
      canvas.style.cursor = "grabbing";
    };

    const onPointerMove = (event: PointerEvent) => {
      if (!dragging) return;
      const dx = event.clientX - lastX;
      const dy = event.clientY - lastY;
      lastX = event.clientX;
      lastY = event.clientY;
      moved += Math.abs(dx) + Math.abs(dy);

      yaw += dx * 0.008;
      pitch = Math.min(0.95, Math.max(-0.15, pitch + dy * 0.004));
      yawVel = Math.max(-4, Math.min(4, dx * 0.1));
    };

    const endDrag = (event: PointerEvent) => {
      if (!dragging) return;
      dragging = false;
      canvas.style.cursor = "grab";
      if (canvas.hasPointerCapture(event.pointerId)) {
        canvas.releasePointerCapture(event.pointerId);
      }
      if (moved < 9 && performance.now() - downAt < 600) {
        const rect = canvas.getBoundingClientRect();
        const lx = event.clientX - rect.left;
        const ly = event.clientY - rect.top;
        spawnBurst(lx, ly);
        onTapRef.current?.();
        if (roseAt(lx, ly)) {
          sways.push({
            x: lx,
            y: ly,
            born: elapsed,
            amp: Math.max(4, cellW * 1.6),
            radius: Math.max(90, Math.min(width, height) * 0.34),
            decay: 1,
          });
          if (sways.length > 6) sways.shift();
        }
      }
    };

    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerup", endDrag);
    canvas.addEventListener("pointercancel", endDrag);

    const onResize = () => resize();
    window.addEventListener("resize", onResize);

    let raf = 0;
    let prev = performance.now();
    let elapsed = 0;

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;
      elapsed += dt;

      // adaptive quality: if the device keeps missing frames, grow the glyph
      // grid and drop the glow pass instead of letting it stutter
      smoothedMs += (dt * 1000 - smoothedMs) * 0.06;
      if (smoothedMs > 24) slowFrames++;
      else slowFrames = Math.max(0, slowFrames - 1);
      if (slowFrames > 40 && quality < 2.2 && cellW < 8.9) {
        quality *= 1.2;
        slowFrames = 0;
        resize();
      }

      // ---- soundtrack → wind ------------------------------------------------
      // the piano drives the breeze: quiet passages barely stir the petals,
      // loud ones push them and speed the wave up
      const music = audioEngine.read();
      const gust = 0.5 + music.level * 2.8 + music.bass * 1.8;
      windTime += dt * WIND_SPEED * (0.65 + music.mid * 1.2 + music.air * 0.9);

      for (let g = 0; g < GROUP_COUNT; g++) {
        const phase = groupPhase[g];
        windSin[g] = Math.sin(windTime + phase) * gust;
        windCos[g] = Math.cos(windTime * 0.78 + phase * 1.4) * gust;
      }

      if (dragging) {
        yawVel *= Math.exp(-6 * dt);
      } else {
        yaw += (yawVel + AUTO_SPIN) * dt;
        yawVel *= Math.exp(-2.4 * dt);
      }

      const cosYaw = Math.cos(yaw);
      const sinYaw = Math.sin(yaw);
      const cosPitch = Math.cos(pitch);
      const sinPitch = Math.sin(pitch);
      const cosRoll = Math.cos(ROLL);
      const sinRoll = Math.sin(ROLL);

      const {
        pos,
        nrm,
        tone,
        mat,
        group,
        maxRadius,
        maxHeight,
        count: pointCount,
      } = cloud;

      // narrow screens get a wider fit so the flower fills the phone viewport
      const widthFit = width < 640 ? 0.94 : 0.68;
      const scale = Math.min(
        (width * widthFit) / (2 * maxRadius),
        (height * 0.74) / (2 * maxHeight),
      );
      const centerX = width * 0.5;
      const centerY = height * (width < 640 ? 0.5 : 0.55);
      const focal = 3.4;
      const spread = 0.3;

      ctx.clearRect(0, 0, width, height);

      for (let i = sways.length - 1; i >= 0; i--) {
        const s = sways[i];
        const age = elapsed - s.born;
        if (age > SWAY_LIFE) {
          sways.splice(i, 1);
          continue;
        }
        s.decay = Math.exp(-2.4 * age);
      }

      // the previous frame's occupancy grid is still intact here, so it doubles
      // as a mask that keeps background dust from showing through the flower.
      // the particles ride the same breeze as the petals
      const driftSpeed = 1 + music.level * 2.4 + music.bass * 1.1;
      // ---- background dust ------------------------------------------------
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (let i = 0; i < dust.length; i++) {
        const d = dust[i];
        d.phase += dt * d.freq * (1 + music.air * 2.2);
        d.x += d.vx * dt * driftSpeed;
        d.y += d.vy * dt * driftSpeed;
        if (d.y < -14) {
          d.y = height + 14;
          d.x = Math.random() * width;
        }
        if (d.x < -14) d.x = width + 14;
        else if (d.x > width + 14) d.x = -14;

        if (roseNear(d.x, d.y, d.size * 0.5)) continue;

        const twinkle = 0.5 + 0.5 * Math.sin(d.phase);
        ctx.globalAlpha = 0.12 + 0.44 * twinkle;
        ctx.fillStyle = d.color;
        ctx.font = `${d.size.toFixed(1)}px ${FONT}`;
        ctx.fillText(d.glyph, d.x, d.y);
      }

      // ---- soft white motes ------------------------------------------------
      for (let i = 0; i < motes.length; i++) {
        const m = motes[i];
        m.phase += dt * m.freq * (1 + music.air * 2);
        m.x += m.vx * dt * driftSpeed;
        m.y += m.vy * dt * driftSpeed;
        if (m.y < -18) {
          m.y = height + 18;
          m.x = Math.random() * width;
        }
        if (m.x < -18) m.x = width + 18;
        else if (m.x > width + 18) m.x = -18;

        if (roseNear(m.x, m.y, m.size * 0.5)) continue;

        const twinkle = 0.5 + 0.5 * Math.sin(m.phase);
        ctx.globalAlpha = m.alpha * (0.35 + 0.65 * twinkle);
        ctx.fillStyle = "#ffffff";
        ctx.font = `400 ${m.size.toFixed(1)}px ${FONT}`;
        ctx.fillText(m.glyph, m.x, m.y);
      }
      ctx.globalAlpha = 1;

      count.fill(0);
      shade.fill(0);
      matCount.fill(0);
      depthBuf.fill(-1e9);
      edgeBuf.fill(0);

      const totalCells = cols * rows;

      for (let i = 0; i < pointCount; i++) {
        const i3 = i * 3;
        const px = pos[i3];
        const py = pos[i3 + 1];
        const pz = pos[i3 + 2];

        const x1 = px * cosYaw + pz * sinYaw;
        const z1 = pz * cosYaw - px * sinYaw;
        const y2 = py * cosPitch - z1 * sinPitch;
        const z2 = py * sinPitch + z1 * cosPitch;

        // constant roll so the flower leans toward the viewer
        const xr = x1 * cosRoll - y2 * sinRoll;
        const yr = x1 * sinRoll + y2 * cosRoll;

        const persp = focal / (focal - z2 * spread);
        let sx = centerX + xr * scale * persp;
        let sy = centerY - yr * scale * persp;

        // constant wind: every petal (0) and leaf (2) swings on its own phase,
        // softly, so the flower breathes like it is standing in a breeze
        const windMat = mat[i];
        if (windMat !== 1) {
          const g = group[i];
          const amp =
            cellW * (windMat === 2 ? WIND_LEAF : WIND_PETAL) * groupAmp[g] * reachBuf[i];
          sx += windSin[g] * amp;
          sy += windCos[g] * amp * 0.6;
        }

        // petals and leaves also ride a decaying radial ripple after a click
        if (sways.length && windMat !== 1) {
          for (let k = 0; k < sways.length; k++) {
            const s = sways[k];
            const ddx = sx - s.x;
            const ddy = sy - s.y;
            const dist2 = ddx * ddx + ddy * ddy;
            if (dist2 > s.radius * s.radius) continue;
            const dist = Math.sqrt(dist2) || 1;
            const falloff = 1 - dist / s.radius;
            const wave =
              Math.sin(elapsed * 15 - dist * 0.06) *
              s.amp *
              falloff *
              falloff *
              s.decay;
            sx += (ddx / dist) * wave;
            sy += (ddy / dist) * wave;
          }
        }

        if (sx < 0 || sx >= width) continue;
        if (sy < 0 || sy >= height) continue;

        const cell = ((sy / cellH) | 0) * cols + ((sx / cellW) | 0);

        const nx0 = nrm[i3];
        const ny0 = nrm[i3 + 1];
        const nz0 = nrm[i3 + 2];
        const nx1 = nx0 * cosYaw + nz0 * sinYaw;
        const nz1 = nz0 * cosYaw - nx0 * sinYaw;
        const ny2 = ny0 * cosPitch - nz1 * sinPitch;
        const nz2 = ny0 * sinPitch + nz1 * cosPitch;
        const nxr = nx1 * cosRoll - ny2 * sinRoll;
        const nyr = nx1 * sinRoll + ny2 * cosRoll;

        const lambert = nxr * LIGHT[0] + nyr * LIGHT[1] + nz2 * LIGHT[2];
        const light = 0.5 + 0.5 * lambert;
        const depth = Math.min(1, Math.max(0, (z2 + 1) * 0.5));
        const value = Math.min(
          1,
          Math.max(0, (0.58 * light * 1.06 + 0.42 * depth) * tone[i] * 1.26),
        );

        // z-buffer: only the frontmost surface slab of a cell survives, so the
        // stem/leaves can never bleed through the petals
        const cellZ = depthBuf[cell];
        if (z2 > cellZ + Z_TOL) {
          depthBuf[cell] = z2;
          count[cell] = 1;
          shade[cell] = value;
          matCount[cell * 3] = 0;
          matCount[cell * 3 + 1] = 0;
          matCount[cell * 3 + 2] = 0;
          matCount[cell * 3 + mat[i]] = 1;
        } else if (z2 >= cellZ - Z_TOL) {
          count[cell]++;
          shade[cell] += value;
          matCount[cell * 3 + mat[i]]++;
        }
      }

      // fill pinholes so the silhouette stays solid
      for (let r = 1; r < rows - 1; r++) {
        for (let c = 1; c < cols - 1; c++) {
          const cell = r * cols + c;
          if (count[cell]) continue;
          const up = cell - cols;
          const down = cell + cols;
          const left = cell - 1;
          const right = cell + 1;
          let filledNeighbours = 0;
          let sum = 0;
          let source = -1;
          if (count[up]) {
            filledNeighbours++;
            sum += shade[up] / count[up];
            source = up;
          }
          if (count[down]) {
            filledNeighbours++;
            sum += shade[down] / count[down];
            source = down;
          }
          if (count[left]) {
            filledNeighbours++;
            sum += shade[left] / count[left];
            source = left;
          }
          if (count[right]) {
            filledNeighbours++;
            sum += shade[right] / count[right];
            source = right;
          }
          if (filledNeighbours >= 3) {
            count[cell] = 1;
            shade[cell] = sum / filledNeighbours;
            depthBuf[cell] = depthBuf[source];
            const m0 = matCount[source * 3];
            const m1 = matCount[source * 3 + 1];
            const m2 = matCount[source * 3 + 2];
            const dominant = m1 > m0 ? (m2 > m1 ? 2 : 1) : m2 > m0 ? 2 : 0;
            matCount[cell * 3 + dominant] = 1;
          }
        }
      }

      bucketCount.fill(0);

      for (let cell = 0; cell < totalCells; cell++) {
        const hits = count[cell];
        if (hits === 0) continue;
        const value = shade[cell] / hits;
        let level = Math.round(Math.pow(value, 0.9) * 8.999);
        if (level < 0) level = 0;
        else if (level > 8) level = 8;

        const m0 = matCount[cell * 3];
        const m1 = matCount[cell * 3 + 1];
        const m2 = matCount[cell * 3 + 2];
        const dominant = m1 > m0 ? (m2 > m1 ? 2 : 1) : m2 > m0 ? 2 : 0;
        const key = (dominant === 0 ? 0 : 9) + level;
        buckets[key * totalCells + bucketCount[key]++] = cell;
      }

      // petal outlines: silhouette cells plus sharp depth discontinuities
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const cell = r * cols + c;
          if (!count[cell]) continue;
          if (r === 0 || c === 0 || r === rows - 1 || c === cols - 1) {
            edgeBuf[cell] = 1;
            continue;
          }
          const d = depthBuf[cell];
          if (
            !count[cell - cols] ||
            !count[cell + cols] ||
            !count[cell - 1] ||
            !count[cell + 1] ||
            Math.abs(depthBuf[cell - cols] - d) > EDGE_JUMP ||
            Math.abs(depthBuf[cell + cols] - d) > EDGE_JUMP ||
            Math.abs(depthBuf[cell - 1] - d) > EDGE_JUMP ||
            Math.abs(depthBuf[cell + 1] - d) > EDGE_JUMP
          ) {
            edgeBuf[cell] = 1;
          }
        }
      }

      ctx.font = `600 ${fontSize.toFixed(1)}px ${FONT}`;
      ctx.textAlign = "left";
      ctx.textBaseline = "top";

      // draws every cell of one brightness bucket, varying the hue variant per
      // cell so neighbouring glyphs never share the exact same color
      const drawBucket = (target: CanvasRenderingContext2D, key: number) => {
        const total = bucketCount[key];
        if (total === 0) return;
        const level = key % 9;
        const levelRamp = (key < 9 ? PETAL_COLORS : LEAF_COLORS)[level];
        const base = key * totalCells;
        let variant = -1;
        for (let b = 0; b < total; b++) {
          const cell = buckets[base + b];
          const c = cell % cols;
          const v = (cell * 7 + c * 3 + level) % VARIANTS;
          if (v !== variant) {
            variant = v;
            target.fillStyle = levelRamp[v];
          }
          target.fillText(RAMP[level], c * cellW, ((cell / cols) | 0) * cellH);
        }
      };

      // bloom underneath the petals: the bright buckets are re-drawn into the
      // tiny buffer, upscaled additively, so every device gets the same glow
      if (bctx) {
        bctx.setTransform(1, 0, 0, 1, 0, 0);
        bctx.clearRect(0, 0, bloomLayer.width, bloomLayer.height);
        bctx.setTransform(bloomScale, 0, 0, bloomScale, 0, 0);
        bctx.font = `600 ${fontSize.toFixed(1)}px ${FONT}`;
        bctx.textAlign = "left";
        bctx.textBaseline = "top";

        for (let key = 0; key < 18; key++) {
          if (key % 9 < 6) continue;
          drawBucket(bctx, key);
        }

        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = 0.5;
        ctx.drawImage(bloomLayer, 0, 0, width, height);
        // second, wider pass pushes the halo a few pixels outward
        ctx.globalAlpha = 0.32;
        ctx.drawImage(
          bloomLayer,
          -width * 0.02,
          -height * 0.02,
          width * 1.04,
          height * 1.04,
        );
        ctx.restore();
      }

      for (let key = 0; key < 18; key++) {
        drawBucket(ctx, key);
      }

      // ---- black ascii outlines between petals ---------------------------
      ctx.fillStyle = OUTLINE_COLOR;
      ctx.font = `700 ${(fontSize * OUTLINE_SCALE).toFixed(1)}px ${FONT}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (let cell = 0; cell < totalCells; cell++) {
        if (!edgeBuf[cell]) continue;
        const c = cell % cols;
        const r = (cell / cols) | 0;
        ctx.fillText("@", (c + 0.5) * cellW, (r + 0.5) * cellH);
      }
      ctx.textAlign = "left";
      ctx.textBaseline = "top";

      // ---- edge fog --------------------------------------------------------
      // both gradients are baked into one offscreen layer on resize, so the
      // frame only pays for a single drawImage instead of two gradient fills
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.drawImage(fogLayer, 0, 0, width, height);
      ctx.restore();

      // ---- hearts drifting inside the fog ----------------------------------
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (let i = 0; i < fogHearts.length; i++) {
        const fh = fogHearts[i];
        fh.y -= fh.speed * dt;
        fh.x += Math.sin(elapsed * fh.swayFreq + fh.phase) * fh.swayAmp * dt;
        fh.rot += fh.rotV * dt;

        if (fh.y < -40) {
          const spot = fogSpot();
          const next = rollFogHeart(spot.x, height + 30 + Math.random() * 70);
          fogHearts[i] = next;
          continue;
        }

        // 0 near the middle of the screen, 1 right at the foggy border
        const toEdge = Math.min(
          Math.abs(fh.x),
          Math.abs(width - fh.x),
          Math.abs(fh.y),
          Math.abs(height - fh.y),
        );
        const edge = Math.max(
          0,
          1 - toEdge / (Math.min(width, height) * 0.34),
        );
        const drawn = (HEART_SPRITE * fh.size * 0.62) / HEART_UNIT;

        ctx.save();
        ctx.globalAlpha = fh.alpha * (0.08 + 0.92 * edge);
        ctx.translate(fh.x, fh.y);
        ctx.rotate(fh.rot);
        ctx.drawImage(
          heartSprite(fh.color),
          -drawn / 2,
          -drawn / 2,
          drawn,
          drawn,
        );
        ctx.restore();
      }
      ctx.textAlign = "left";
      ctx.textBaseline = "top";

      // ---- ascii hearts --------------------------------------------------
      for (let i = hearts.length - 1; i >= 0; i--) {
        const h = hearts[i];
        h.age += dt;
        if (h.age > h.life) {
          hearts.splice(i, 1);
          continue;
        }
        if (h.age < 0) continue;

        h.vx *= Math.exp(-1.7 * dt);
        h.vy += 44 * dt;
        h.x += h.vx * dt;
        h.y += h.vy * dt;
        h.rot += h.rotV * dt;

        const p = h.age / h.life;
        const fade =
          p < 0.12 ? p / 0.12 : Math.pow(1 - (p - 0.12) / 0.88, 1.35);
        const grow = 0.62 + 0.45 * Math.pow(Math.min(1, p * 4), 0.65);
        const size = h.size * grow;
        // square cell so the 7x7 heart keeps its proportions
        const unit = size * 0.62;
        const drawn = (HEART_SPRITE * unit) / HEART_UNIT;

        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, fade)) * 0.96;
        ctx.translate(h.x, h.y);
        ctx.rotate(h.rot);
        ctx.drawImage(
          heartSprite(h.color),
          -drawn / 2,
          -drawn / 2,
          drawn,
          drawn,
        );
        ctx.restore();
      }

      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", endDrag);
      canvas.removeEventListener("pointercancel", endDrag);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className={className}
      style={{ cursor: "grab", touchAction: "none" }}
    />
  );
};

export default AsciiRose;
