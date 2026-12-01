import { useEffect, useMemo, useRef } from "react";

type PixelDots = {
  dots: string[];
  gridW: number;
  gridH: number;
};

const key = (x: number, y: number) => `${x}:${y}`;

/** Horizontal vine flourish: wavy stem + chunky pixel leaves, mirrored from the centre. */
const buildDivider = (): PixelDots => {
  const half = 26;
  const mid = 7;
  const set = new Set<string>();
  const add = (x: number, y: number) => set.add(key(x, y));

  const stemY = (x: number) => {
    const t = (half - x) / half; // 0 at centre, 1 at the tip
    return Math.round(mid + Math.sin(t * Math.PI * 2.6) * 3.6 * t);
  };

  for (let x = 0; x <= half; x += 1) add(x, stemY(x));

  // leaves: small almond clusters hanging off the stem, alternating sides
  let flip = false;
  for (let x = 3; x <= half - 4; x += 5) {
    const y = stemY(x);
    const dir = flip ? 1 : -1;
    flip = !flip;
    add(x, y + dir);
    add(x + 1, y + dir * 2);
    add(x + 2, y + dir * 2);
    add(x + 1, y + dir * 3);
  }

  // tip bud
  const tipY = stemY(0);
  add(0, tipY - 1);
  add(0, tipY + 1);
  add(1, tipY - 2);
  add(1, tipY + 2);
  add(0, tipY - 3);

  // centre fleuron (plus-shaped, 3 px across)
  add(half, mid);
  add(half, mid - 1);
  add(half, mid + 1);
  add(half, mid - 2);
  add(half, mid + 2);
  add(half - 1, mid);
  add(half + 1, mid);

  // mirror every dot to the right of centre
  const mirrored = new Set<string>(set);
  set.forEach((entry) => {
    const [x, y] = entry.split(":").map(Number);
    if (x < half) mirrored.add(key(2 * half - x, y));
  });

  return { dots: Array.from(mirrored), gridW: 2 * half + 1, gridH: 15 };
};

/** Vertical trailing sprig for corner framing. */
const buildSprig = (): PixelDots => {
  const height = 44;
  const mid = 6;
  const set = new Set<string>();
  const add = (x: number, y: number) => set.add(key(x, y));

  const stemX = (y: number) => {
    const t = y / height;
    return Math.round(mid + Math.sin(t * Math.PI * 2.2) * 3.6 * (0.35 + t * 0.65));
  };

  for (let y = 0; y <= height; y += 1) add(stemX(y), y);

  let flip = false;
  for (let y = 6; y <= height - 6; y += 8) {
    const x = stemX(y);
    const dir = flip ? 1 : -1;
    flip = !flip;
    add(x + dir, y);
    add(x + dir * 2, y - 1);
    add(x + dir * 2, y + 1);
    add(x + dir * 3, y);
  }

  // curled tip
  add(stemX(height) + 1, height + 1);
  add(stemX(height) + 2, height);

  return { dots: Array.from(set), gridW: 15, gridH: height + 3 };
};

const DIVIDER = buildDivider();
const SPRIG = buildSprig();

type Props = {
  color?: string;
  className?: string;
  delay?: number;
};

const PixelDotsCanvas = ({
  data,
  color,
  className = "",
  delay = 0,
}: Props & { data: PixelDots }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const style = useMemo(
    () => ({
      display: "block",
      width: `calc(${data.gridW} * var(--px, 2px))`,
      height: `calc(${data.gridH} * var(--px, 2px))`,
      imageRendering: "pixelated" as const,
      animationDelay: `${delay}ms`,
    }),
    [data.gridW, data.gridH, delay],
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    canvas.width = data.gridW;
    canvas.height = data.gridH;
    ctx.clearRect(0, 0, data.gridW, data.gridH);
    ctx.fillStyle = color;
    data.dots.forEach((entry) => {
      const [x, y] = entry.split(":").map(Number);
      ctx.fillRect(x, y, 1, 1);
    });
  }, [data, color]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className={`animate-fade-in ${className}`}
      style={style}
    />
  );
};

export const PixelDivider = (props: Props) => (
  <PixelDotsCanvas data={DIVIDER} {...props} />
);

export const PixelSprig = (props: Props) => (
  <PixelDotsCanvas data={SPRIG} {...props} />
);
