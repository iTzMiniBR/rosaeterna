import { useEffect, useRef } from "react";
import { buildRose } from "@/lib/rose";
import { buildHeartSprite } from "@/lib/asciiHeart";

const RAMP = [".", ":", "-", "=", "+", "*", "o", "#", "@"];

const PETAL_COLORS = [
  "#e9a4b7",
  "#e391a7",
  "#dc7e97",
  "#d06b86",
  "#c05874",
  "#ac4763",
  "#933a55",
  "#772d46",
  "#5b1f34",
];

const LEAF_COLORS = [
  "#cbd9b4",
  "#b7c89d",
  "#a2b587",
  "#8d9f73",
  "#788a62",
  "#637452",
  "#4e5e43",
  "#3c4a34",
  "#2b3727",
];

const HEART_COLORS = ["#fe5892", "#f2407f", "#d92f6e", "#ff86ad"];
const FONT = '"JetBrains Mono", "Cascadia Mono", "Consolas", monospace';

const LIGHT = (() => {
  const x = -0.6;
  const y = 0.65;
  const z = 0.46;
  const len = Math.sqrt(x * x + y * y + z * z);
  return [x / len, y / len, z / len] as const;
})();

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

    const cloud = buildRose();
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
    let buckets = new Int32Array(0);
    const bucketCount = new Int32Array(18);

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      cellW = Math.min(17, Math.max(6.2, width / 80));
      cellH = cellW * 1.45;
      fontSize = cellW / 0.6;
      cols = Math.max(1, Math.ceil(width / cellW));
      rows = Math.max(1, Math.ceil(height / cellH));

      const cells = cols * rows;
      count = new Uint16Array(cells);
      shade = new Float32Array(cells);
      matCount = new Uint16Array(cells * 3);
      buckets = new Int32Array(18 * cells);
    };

    resize();

    let yaw = 0.5;
    let pitch = 0.32;
    let yawVel = 0;
    let dragging = false;
    let moved = 0;
    let downAt = 0;
    let lastX = 0;
    let lastY = 0;

    const hearts: Heart[] = [];

    const spawnHearts = (x: number, y: number) => {
      const total = 4 + Math.floor(Math.random() * 3);
      for (let i = 0; i < total; i++) {
        hearts.push({
          x: x + (Math.random() - 0.5) * 48,
          y: y + (Math.random() - 0.5) * 36,
          vx: (Math.random() - 0.5) * 34,
          vy: -34 - Math.random() * 54,
          age: -Math.random() * 0.25,
          life: 1.8 + Math.random() * 1.1,
          size: 9 + Math.random() * 7,
          rot: (Math.random() - 0.5) * 0.4,
          rotV: (Math.random() - 0.5) * 0.9,
          color: HEART_COLORS[Math.floor(Math.random() * HEART_COLORS.length)],
        });
      }
      if (hearts.length > 64) hearts.splice(0, hearts.length - 64);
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

      yaw += dx * 0.009;
      pitch = Math.min(0.9, Math.max(-0.25, pitch + dy * 0.005));
      yawVel = Math.max(-6, Math.min(6, dx * 0.144));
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
        spawnHearts(event.clientX - rect.left, event.clientY - rect.top);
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
        spawnHearts(width * 0.5, height * 0.4);
      }

      if (dragging) {
        yawVel *= Math.exp(-6 * dt);
      } else {
        yaw += (yawVel + 0.24) * dt;
        yawVel *= Math.exp(-2.4 * dt);
      }

      const cosYaw = Math.cos(yaw);
      const sinYaw = Math.sin(yaw);
      const cosPitch = Math.cos(pitch);
      const sinPitch = Math.sin(pitch);

      const {
        pos,
        nrm,
        tone,
        mat,
        maxRadius,
        maxHeight,
        count: pointCount,
      } = cloud;

      const scale = Math.min(
        (width * 0.74) / (2 * maxRadius),
        (height * 0.88) / (2 * maxHeight),
      );
      const centerX = width * 0.5;
      const centerY = height * 0.5;
      const focal = 3.4;
      const spread = 0.3;

      ctx.clearRect(0, 0, width, height);
      count.fill(0);
      shade.fill(0);
      matCount.fill(0);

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

        const persp = focal / (focal - z2 * spread);
        const sx = centerX + x1 * scale * persp;
        if (sx < 0 || sx >= width) continue;
        const sy = centerY - y2 * scale * persp;
        if (sy < 0 || sy >= height) continue;

        const cell = ((sy / cellH) | 0) * cols + ((sx / cellW) | 0);

        const nx0 = nrm[i3];
        const ny0 = nrm[i3 + 1];
        const nz0 = nrm[i3 + 2];
        const nx1 = nx0 * cosYaw + nz0 * sinYaw;
        const nz1 = nz0 * cosYaw - nx0 * sinYaw;
        const ny2 = ny0 * cosPitch - nz1 * sinPitch;
        const nz2 = ny0 * sinPitch + nz1 * cosPitch;

        const lambert = nx1 * LIGHT[0] + ny2 * LIGHT[1] + nz2 * LIGHT[2];
        const light = 0.5 + 0.5 * lambert;
        const depth = Math.min(1, Math.max(0, (z2 + 1) * 0.5));
        const value = Math.min(
          1,
          Math.max(0, (0.58 * light * 1.02 + 0.42 * depth) * tone[i]),
        );

        count[cell]++;
        shade[cell] += value;
        matCount[cell * 3 + mat[i]]++;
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
          let filled = 0;
          let sum = 0;
          let source = -1;
          if (count[up]) {
            filled++;
            sum += shade[up] / count[up];
            source = up;
          }
          if (count[down]) {
            filled++;
            sum += shade[down] / count[down];
            source = down;
          }
          if (count[left]) {
            filled++;
            sum += shade[left] / count[left];
            source = left;
          }
          if (count[right]) {
            filled++;
            sum += shade[right] / count[right];
            source = right;
          }
          if (filled >= 3) {
            count[cell] = 1;
            shade[cell] = sum / filled;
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
        let level = Math.round((1 - Math.pow(value, 0.85)) * 8.999);
        if (level < 0) level = 0;
        else if (level > 8) level = 8;

        const m0 = matCount[cell * 3];
        const m1 = matCount[cell * 3 + 1];
        const m2 = matCount[cell * 3 + 2];
        const dominant = m1 > m0 ? (m2 > m1 ? 2 : 1) : m2 > m0 ? 2 : 0;
        const key = (dominant === 0 ? 0 : 9) + level;
        buckets[key * totalCells + bucketCount[key]++] = cell;
      }

      ctx.font = `600 ${fontSize.toFixed(1)}px ${FONT}`;
      ctx.textAlign = "left";
      ctx.textBaseline = "top";

      for (let key = 0; key < 18; key++) {
        const total = bucketCount[key];
        if (total === 0) continue;
        const level = key % 9;
        ctx.fillStyle = (key < 9 ? PETAL_COLORS : LEAF_COLORS)[level];
        const base = key * totalCells;
        for (let b = 0; b < total; b++) {
          const cell = buckets[base + b];
          ctx.fillText(
            RAMP[level],
            (cell % cols) * cellW,
            ((cell / cols) | 0) * cellH,
          );
        }
      }

      // ---- ascii hearts --------------------------------------------------
      for (let i = hearts.length - 1; i >= 0; i--) {
        const h = hearts[i];
        h.age += dt;
        if (h.age > h.life) {
          hearts.splice(i, 1);
          continue;
        }
        if (h.age < 0) continue;

        h.vy += 26 * dt;
        h.vx *= Math.exp(-1.1 * dt);
        h.x += h.vx * dt;
        h.y += h.vy * dt;
        h.rot += h.rotV * dt;

        const p = h.age / h.life;
        const fade = p < 0.16 ? p / 0.16 : Math.pow(1 - (p - 0.16) / 0.84, 1.5);
        const grow = 0.55 + 1.2 * Math.pow(p, 0.42);
        const size = h.size * grow;
        const cw = size * 0.62;
        const ch = size * 0.98;

        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, fade));
        ctx.translate(h.x, h.y);
        ctx.rotate(h.rot);

        const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, size * 2);
        glow.addColorStop(0, "rgba(255, 168, 200, 0.3)");
        glow.addColorStop(1, "rgba(255, 168, 200, 0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, 0, size * 2, 0, Math.PI * 2);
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
              (r - heart.rows / 2 + 0.5) * ch - size * 0.35 * p,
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
