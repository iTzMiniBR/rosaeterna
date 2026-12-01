import { useEffect, useMemo, useRef } from "react";

const GW = 5;
const GH = 7;

const GLYPHS: Record<string, string[]> = {
  A: [".###.", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
  B: ["####.", "#...#", "#...#", "####.", "#...#", "#...#", "####."],
  C: [".###.", "#...#", "#....", "#....", "#....", "#...#", ".###."],
  D: ["####.", "#...#", "#...#", "#...#", "#...#", "#...#", "####."],
  E: ["#####", "#....", "#....", "####.", "#....", "#....", "#####"],
  F: ["#####", "#....", "#....", "####.", "#....", "#....", "#...."],
  G: [".###.", "#...#", "#....", "#.###", "#...#", "#...#", ".###."],
  H: ["#...#", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
  I: ["#####", "..#..", "..#..", "..#..", "..#..", "..#..", "#####"],
  J: ["..###", "...#.", "...#.", "...#.", "...#.", "#..#.", ".##.."],
  K: ["#...#", "#..#.", "#.#..", "##...", "#.#..", "#..#.", "#...#"],
  L: ["#....", "#....", "#....", "#....", "#....", "#....", "#####"],
  M: ["#...#", "##.##", "#.#.#", "#...#", "#...#", "#...#", "#...#"],
  N: ["#...#", "##..#", "#.#.#", "#..##", "#...#", "#...#", "#...#"],
  O: [".###.", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  P: ["####.", "#...#", "#...#", "####.", "#....", "#....", "#...."],
  Q: [".###.", "#...#", "#...#", "#...#", "#.#.#", "#..#.", ".##.#"],
  R: ["####.", "#...#", "#...#", "####.", "#.#..", "#..#.", "#...#"],
  S: [".####", "#....", "#....", ".###.", "....#", "....#", "####."],
  T: ["#####", "..#..", "..#..", "..#..", "..#..", "..#..", "..#.."],
  U: ["#...#", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  V: ["#...#", "#...#", "#...#", "#...#", "#...#", ".#.#.", "..#.."],
  W: ["#...#", "#...#", "#...#", "#...#", "#.#.#", "##.##", "#...#"],
  X: ["#...#", "#...#", ".#.#.", "..#..", ".#.#.", "#...#", "#...#"],
  Y: ["#...#", "#...#", ".#.#.", "..#..", "..#..", "..#..", "..#.."],
  Z: ["#####", "....#", "...#.", "..#..", ".#...", "#....", "#####"],
  "0": [".###.", "#...#", "#..##", "#.#.#", "##..#", "#...#", ".###."],
  "1": ["..#..", ".##..", "..#..", "..#..", "..#..", "..#..", ".###."],
  "2": [".###.", "#...#", "....#", "...#.", "..#..", ".#...", "#####"],
  "3": ["####.", "....#", "....#", ".###.", "....#", "....#", "####."],
  "4": ["...#.", "..##.", ".#.#.", "#..#.", "#####", "...#.", "...#."],
  "5": ["#####", "#....", "####.", "....#", "....#", "#...#", ".###."],
  "6": ["..##.", ".#...", "#....", "####.", "#...#", "#...#", ".###."],
  "7": ["#####", "....#", "...#.", "..#..", ".#...", ".#...", ".#..."],
  "8": [".###.", "#...#", "#...#", ".###.", "#...#", "#...#", ".###."],
  "9": [".###.", "#...#", "#...#", ".####", "....#", "...#.", ".##.."],
  ".": [".....", ".....", ".....", ".....", ".....", "..##.", "..##."],
  ",": [".....", ".....", ".....", ".....", "..##.", "..##.", ".#..."],
  "!": ["..#..", "..#..", "..#..", "..#..", "..#..", ".....", "..#.."],
  "?": [".###.", "#...#", "....#", "..##.", "..#..", ".....", "..#.."],
  "-": [".....", ".....", ".....", "#####", ".....", ".....", "....."],
  ":": [".....", "..##.", "..##.", ".....", "..##.", "..##.", "....."],
  "'": ["..#..", "..#..", ".....", ".....", ".....", ".....", "....."],
  "/": ["....#", "...#.", "...#.", "..#..", ".#...", ".#...", "#...."],
  "+": [".....", "..#..", "..#..", "#####", "..#..", "..#..", "....."],
  "*": [".....", "#.#.#", ".###.", "#####", ".###.", "#.#.#", "....."],
  "=": [".....", ".....", "#####", ".....", "#####", ".....", "....."],
  "·": [".....", ".....", ".....", "..##.", "..##.", ".....", "....."],
  " ": [".....", ".....", ".....", ".....", ".....", ".....", "....."],
};

const BLANK = GLYPHS[" "];

type Line = { text: string; color?: string };

type PixelTextProps = {
  lines: Line[];
  align?: "left" | "right";
  className?: string;
  letterGap?: number;
  lineGap?: number;
  glow?: string;
};

/**
 * Renders text with a hand-built 5x7 bitmap font.
 * The canvas is sized to the raw glyph grid, then scaled up with CSS,
 * so every glyph pixel stays a crisp square at any viewport size.
 * Size is driven by the `--px` CSS variable.
 */
const PixelText = ({
  lines,
  align = "left",
  className = "",
  letterGap = 1,
  lineGap = 3,
  glow = "rgba(255, 80, 160, 0.5)",
}: PixelTextProps) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const { gridW, gridH, rows } = useMemo(() => {
    const advance = GW + letterGap;
    const normalized = lines.map((line) => {
      const chars = Array.from(line.text.toUpperCase()).map((ch) => GLYPHS[ch] ?? BLANK);
      return {
        chars,
        color: line.color ?? "#ffe6f3",
        width: chars.length === 0 ? 0 : chars.length * advance - letterGap,
      };
    });
    const width = normalized.reduce((max, line) => Math.max(max, line.width), 0);
    const height = normalized.length * GH + Math.max(0, normalized.length - 1) * lineGap;
    return { gridW: Math.max(width, 1), gridH: Math.max(height, 1), rows: normalized };
  }, [lines, letterGap, lineGap]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    canvas.width = gridW;
    canvas.height = gridH;
    ctx.clearRect(0, 0, gridW, gridH);

    const advance = GW + letterGap;
    rows.forEach((row, rowIndex) => {
      const y = rowIndex * (GH + lineGap);
      const x0 = align === "right" ? gridW - row.width : 0;
      ctx.fillStyle = row.color;
      row.chars.forEach((glyph, charIndex) => {
        const gx = x0 + charIndex * advance;
        glyph.forEach((pattern, py) => {
          for (let px = 0; px < GW; px += 1) {
            if (pattern[px] === "#") ctx.fillRect(gx + px, y + py, 1, 1);
          }
        });
      });
    });
  }, [rows, gridW, gridH, align, letterGap, lineGap]);

  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label={lines.map((line) => line.text).join(" ")}
      className={className}
      style={{
        display: "block",
        width: `calc(${gridW} * var(--px, 3px))`,
        height: `calc(${gridH} * var(--px, 3px))`,
        imageRendering: "pixelated",
        filter: `drop-shadow(0 0 10px ${glow})`,
      }}
    />
  );
};

export default PixelText;
