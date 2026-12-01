import { useEffect, useRef } from "react";
import { buildRose, buildFoliage, type RoseCloud } from "@/lib/rose";
import { buildHeartSprite } from "@/lib/asciiHeart";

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

const buildRamp = (
  stops: [number, number, number][],
  hueShift = 0,
  lightShift = 0,
): string[][] =>
  stops.map(([h, s, l]) =>
    Array.from({ length: VARIANTS }, (_, v) => {
      const t = v - (VARIANTS - 1) / 2;
      return hsl(
        h + hueShift + t * 9,
        s + t * 3,
        l + lightShift + t * 4.5,
      );
    }),
  );

/** bouquets run from pink (negative shift) to red (positive shift) */
const FLOWER_TONES: [number, number][] = [
  [-26, -2],
  [-13, 0],
  [0, 1],
  [7, -1],
  [13, -2],
];

const PETAL_COLORS = FLOWER_TONES.map(([hue, light]) =>
  buildRamp(PETAL_STOPS, hue, light),
);
const LEAF_COLORS = buildRamp(LEAF_STOPS);

/**
 * Blooms live in the same model space as the rose cloud (head radius ~1), so
 * the whole bouquet shares one rotation: dragging spins the bunch, not each
 * flower in place.
 */
interface BloomSpec {
  x: number;
  y: number;
  z: number;
  scale: number;
  tone: number;
}

const BLOOMS_WIDE: BloomSpec[] = [
  // back row, highest and narrowest
  { x: -1.15, y: 1.5, z: -0.72, scale: 0.86, tone: 3 },
  { x: 0, y: 1.58, z: -0.6, scale: 0.9, tone: 1 },
  { x: 1.15, y: 1.46, z: -0.5, scale: 0.85, tone: 2 },
  // middle row, widest
  { x: -2.15, y: 0.55, z: -0.16, scale: 0.9, tone: 0 },
  { x: -0.78, y: 0.62, z: -0.02, scale: 0.97, tone: 4 },
  { x: 0.78, y: 0.58, z: 0.1, scale: 0.95, tone: 1 },
  { x: 2.15, y: 0.5, z: 0.02, scale: 0.88, tone: 3 },
  // front row, closest to the viewer
  { x: -1.5, y: -0.3, z: 0.42, scale: 0.98, tone: 2 },
  { x: 0, y: -0.22, z: 0.62, scale: 1, tone: 0 },
  { x: 1.5, y: -0.28, z: 0.44, scale: 0.96, tone: 4 },
];

const BLOOMS_NARROW: BloomSpec[] = [
  { x: -0.95, y: 1.45, z: -0.5, scale: 0.8, tone: 3 },
  { x: 0.05, y: 1.52, z: -0.52, scale: 0.84, tone: 1 },
  { x: 1.0, y: 1.42, z: -0.46, scale: 0.78, tone: 2 },
  { x: -1.7, y: 0.55, z: 0, scale: 0.86, tone: 0 },
  { x: 1.72, y: 0.52, z: 0.04, scale: 0.84, tone: 4 },
  { x: -0.82, y: -0.25, z: 0.5, scale: 0.9, tone: 2 },
  { x: 0.84, y: -0.28, z: 0.48, scale: 0.9, tone: 1 },
];

/** leaf collar drawn once beneath the dome of heads */
const FOLIAGE = { x: 0, y: -1.7, z: 0.7, scale: 2.2 };

const MAX_BLOOMS = 10;

const HEART_COLORS = ["#ff2f86", "#ff6aac", "#ffd6e6", "#ff0f6b", "#ff9ec8"];
const DUST_COLORS = ["#ff9ec8", "#ffffff", "#ffd6e6", "#c9a6ff", "#ff6aac"];
const DUST_GLYPHS = ["+", "-", "*", ".", ":", "=", "/", "<", ">", "|"];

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

interface AsciiRoseProps {
  className?: string;
}

const AsciiRose = ({ className }: AsciiRoseProps) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // bouquet heads carry no stem, so the collar below provides all the green
    const headCloud = buildRose({ stem: false, petalU: 18, petalV: 16 });
    const foliageCloud = buildFoliage();
    const heart = buildHeartSprite();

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
    let toneBuf = new Uint8Array(0);
    let buckets = new Int32Array(0);
    const bucketCount = new Int32Array(18);

    // per frame, rotated bloom offsets (model space)
    const bloomX = new Float32Array(MAX_BLOOMS);
    const bloomY = new Float32Array(MAX_BLOOMS);
    const bloomZ = new Float32Array(MAX_BLOOMS);
    const bloomScale = new Float32Array(MAX_BLOOMS);
    const bloomTone = new Uint8Array(MAX_BLOOMS);

    // the collar is a single instance, kept in its own one-slot arrays
    const foliageX = new Float32Array(1);
    const foliageY = new Float32Array(1);
    const foliageZ = new Float32Array(1);
    const foliageScale = new Float32Array(1);
    const foliageTone = new Uint8Array(1);

    const dust: Dust[] = [];

    const buildDust = () => {
      dust.length = 0;
      const total = Math.round(
        Math.min(150, Math.max(50, (width * height) / 9000)),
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
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      cellW = Math.min(8, Math.max(3.6, width / 150));
      cellH = cellW * 1.45;
      fontSize = cellW / 0.6;
      cols = Math.max(1, Math.ceil(width / cellW));
      rows = Math.max(1, Math.ceil(height / cellH));

      const cells = cols * rows;
      count = new Uint16Array(cells);
      shade = new Float32Array(cells);
      matCount = new Uint16Array(cells * 3);
      depthBuf = new Float32Array(cells);
      edgeBuf = new Uint8Array(cells);
      toneBuf = new Uint8Array(cells);
      buckets = new Int32Array(18 * cells);

      buildDust();
    };

    resize();

    let yaw = 0.5;
    let pitch = BASE_PITCH;
    let yawVel = 0;
    let dragging = false;
    let moved = 0;
    let downAt = 0;
    let lastX = 0;
    let lastY = 0;

    const hearts: Heart[] = [];

    const spawnBurst = (x: number, y: number, total = 13) => {
      for (let i = 0; i < total; i++) {
        const ang = (i / total) * Math.PI * 2 + Math.random() * 0.7;
        const speed = 55 + Math.random() * 115;
        hearts.push({
          x,
          y,
          vx: Math.cos(ang) * speed,
          vy: Math.sin(ang) * speed * 0.82 - 42,
          age: -Math.random() * 0.12,
          life: 0.85 + Math.random() * 0.75,
          size: 4.2 + Math.random() * 2.8,
          rot: (Math.random() - 0.5) * 0.8,
          rotV: (Math.random() - 0.5) * 2.4,
          color: HEART_COLORS[Math.floor(Math.random() * HEART_COLORS.length)],
        });
      }
      if (hearts.length > 52) hearts.splice(0, hearts.length - 52);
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
        spawnBurst(event.clientX - rect.left, event.clientY - rect.top);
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
    let greeted = false;

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;
      elapsed += dt;

      if (!greeted && elapsed > 1.1) {
        greeted = true;
        spawnBurst(width * 0.5, height * 0.42, 18);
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

      const spec = width >= 720 ? BLOOMS_WIDE : BLOOMS_NARROW;
      const bloomCount = spec.length;

      // the bunch shares one orientation, so rotate the bloom offsets once and
      // reuse them for every point
      let halfW = 0.001;
      let top = -Infinity;
      let bottom = Infinity;

      for (let f = 0; f < bloomCount; f++) {
        const s = spec[f];
        const ox1 = s.x * cosYaw + s.z * sinYaw;
        const oz1 = s.z * cosYaw - s.x * sinYaw;
        const oy2 = s.y * cosPitch - oz1 * sinPitch;
        const oz2 = s.y * sinPitch + oz1 * cosPitch;
        bloomX[f] = ox1 * cosRoll - oy2 * sinRoll;
        bloomY[f] = ox1 * sinRoll + oy2 * cosRoll;
        bloomZ[f] = oz2;
        bloomScale[f] = s.scale;
        bloomTone[f] = s.tone;

        halfW = Math.max(
          halfW,
          Math.hypot(s.x, s.z) + s.scale * headCloud.maxRadius,
        );
        top = Math.max(top, s.y + s.scale * headCloud.maxHeight);
        bottom = Math.min(bottom, s.y - s.scale * headCloud.maxHeight);
      }

      // leaf collar: one instance, rotated with the same yaw/pitch/roll
      const fox1 = FOLIAGE.x * cosYaw + FOLIAGE.z * sinYaw;
      const foz1 = FOLIAGE.z * cosYaw - FOLIAGE.x * sinYaw;
      const foy2 = FOLIAGE.y * cosPitch - foz1 * sinPitch;
      const foz2 = FOLIAGE.y * sinPitch + foz1 * cosPitch;
      foliageX[0] = fox1 * cosRoll - foy2 * sinRoll;
      foliageY[0] = fox1 * sinRoll + foy2 * cosRoll;
      foliageZ[0] = foz2;
      foliageScale[0] = FOLIAGE.scale;
      foliageTone[0] = 0;

      halfW = Math.max(
        halfW,
        Math.hypot(FOLIAGE.x, FOLIAGE.z) + FOLIAGE.scale * foliageCloud.maxRadius,
      );
      top = Math.max(top, FOLIAGE.y + FOLIAGE.scale * foliageCloud.maxHeight);
      bottom = Math.min(
        bottom,
        FOLIAGE.y - FOLIAGE.scale * foliageCloud.maxHeight,
      );

      const midY = (top + bottom) / 2;
      const halfH = Math.max(0.001, (top - bottom) / 2);
      // factors are half of the fraction of the canvas the bunch should fill
      const baseScale = Math.min(
        (width * 0.44) / halfW,
        (height * 0.41) / halfH,
      );
      const centerX = width * 0.5;
      const centerY = height * 0.5 + midY * baseScale;
      const focal = 6;
      const spread = 0.42;

      ctx.clearRect(0, 0, width, height);

      // ---- background dust ------------------------------------------------
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (let i = 0; i < dust.length; i++) {
        const d = dust[i];
        d.phase += dt * d.freq;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        if (d.y < -14) {
          d.y = height + 14;
          d.x = Math.random() * width;
        }
        if (d.x < -14) d.x = width + 14;
        else if (d.x > width + 14) d.x = -14;

        const twinkle = 0.5 + 0.5 * Math.sin(d.phase);
        ctx.globalAlpha = 0.16 + 0.5 * twinkle;
        ctx.fillStyle = d.color;
        ctx.font = `${d.size.toFixed(1)}px ${FONT}`;
        ctx.fillText(d.glyph, d.x, d.y);
      }
      ctx.globalAlpha = 1;

      count.fill(0);
      shade.fill(0);
      matCount.fill(0);
      depthBuf.fill(-1e9);
      edgeBuf.fill(0);
      toneBuf.fill(0);

      const totalCells = cols * rows;

      /**
       * Projects one shape cloud into `n` instances. Every point is rotated and
       * shaded once, then offset per instance, so a head and the collar share
       * the exact same camera.
       */
      const plot = (
        shape: RoseCloud,
        n: number,
        offX: Float32Array,
        offY: Float32Array,
        offZ: Float32Array,
        scales: Float32Array,
        tones: Uint8Array,
      ) => {
        const { pos, nrm, tone, mat, count: points } = shape;

        for (let i = 0; i < points; i++) {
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
          const m = mat[i];

          for (let f = 0; f < n; f++) {
            const sc = scales[f];
            const wx = xr * sc + offX[f];
            const wy = yr * sc + offY[f];
            const wz = z2 * sc + offZ[f];

            const persp = focal / (focal - wz * spread);
            const sx = centerX + wx * baseScale * persp;
            if (sx < 0 || sx >= width) continue;
            const sy = centerY - wy * baseScale * persp;
            if (sy < 0 || sy >= height) continue;

            const cell = ((sy / cellH) | 0) * cols + ((sx / cellW) | 0);

            // z-buffer: only the frontmost surface slab of a cell survives, so
            // the collar can never bleed through the petals
            const cellZ = depthBuf[cell];
            if (wz > cellZ + Z_TOL) {
              depthBuf[cell] = wz;
              count[cell] = 1;
              shade[cell] = value;
              toneBuf[cell] = tones[f];
              matCount[cell * 3] = 0;
              matCount[cell * 3 + 1] = 0;
              matCount[cell * 3 + 2] = 0;
              matCount[cell * 3 + m] = 1;
            } else if (wz >= cellZ - Z_TOL) {
              count[cell]++;
              shade[cell] += value;
              matCount[cell * 3 + m]++;
            }
          }
        }
      };

      plot(headCloud, bloomCount, bloomX, bloomY, bloomZ, bloomScale, bloomTone);
      plot(
        foliageCloud,
        1,
        foliageX,
        foliageY,
        foliageZ,
        foliageScale,
        foliageTone,
      );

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
            toneBuf[cell] = toneBuf[source];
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
      const drawBucket = (key: number) => {
        const total = bucketCount[key];
        if (total === 0) return;
        const level = key % 9;
        const petal = key < 9;
        const base = key * totalCells;
        for (let b = 0; b < total; b++) {
          const cell = buckets[base + b];
          const c = cell % cols;
          const v = (cell * 7 + c * 3 + level) % VARIANTS;
          ctx.fillStyle = petal
            ? PETAL_COLORS[toneBuf[cell]][level][v]
            : LEAF_COLORS[level][v];
          ctx.fillText(RAMP[level], c * cellW, ((cell / cols) | 0) * cellH);
        }
      };

      // bloom pass: the brightest glyphs glow
      ctx.save();
      ctx.shadowBlur = Math.max(7, cellW * 1.1);
      for (let key = 0; key < 18; key++) {
        if (key % 9 < 6) continue;
        ctx.shadowColor =
          key < 9 ? "rgba(255, 55, 145, 0.9)" : "rgba(80, 240, 130, 0.85)";
        drawBucket(key);
      }
      ctx.restore();

      for (let key = 0; key < 18; key++) {
        drawBucket(key);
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
        const grow = 0.5 + 0.75 * Math.pow(Math.min(1, p * 4), 0.65);
        const size = h.size * grow;
        const cw = size * 0.58;
        const ch = size * 0.88;

        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, fade));
        ctx.translate(h.x, h.y);
        ctx.rotate(h.rot);

        const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, size * 2.6);
        glow.addColorStop(0, "rgba(255, 90, 160, 0.35)");
        glow.addColorStop(1, "rgba(255, 90, 160, 0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, 0, size * 2.6, 0, Math.PI * 2);
        ctx.fill();

        ctx.font = `700 ${size.toFixed(1)}px ${FONT}`;
        ctx.fillStyle = h.color;

        for (let r = 0; r < heart.rows; r++) {
          for (let c = 0; c < heart.cols; c++) {
            const glyph = heart.chars[r * heart.cols + c];
            if (!glyph) continue;
            ctx.fillText(
              glyph,
              (c - heart.cols / 2 + 0.5) * cw,
              (r - heart.rows / 2 + 0.5) * ch,
            );
          }
        }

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
