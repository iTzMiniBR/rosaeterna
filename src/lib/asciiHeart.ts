export interface HeartSprite {
  cols: number;
  rows: number;
  /** chars[y * cols + x], "\u0000" means empty cell */
  chars: string[];
}

const MASK = [
  "  ###   ###  ",
  " ##### ##### ",
  "#############",
  "#############",
  " ########### ",
  "  #########  ",
  "   #######   ",
  "    #####    ",
  "     ###     ",
  "      #      ",
];

function filled(rows: string[], r: number, c: number): boolean {
  if (r < 0 || r >= rows.length) return false;
  const row = rows[r];
  if (c < 0 || c >= row.length) return false;
  return row[c] === "#";
}

/** ASCII heart sprite with rough edge/inner shading. */
export function buildHeartSprite(): HeartSprite {
  const rows = MASK.length;
  const cols = Math.max(...MASK.map((r) => r.length));
  const chars: string[] = new Array(rows * cols).fill("");

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (!filled(MASK, r, c)) continue;
      const neighbours =
        (filled(MASK, r - 1, c) ? 1 : 0) +
        (filled(MASK, r + 1, c) ? 1 : 0) +
        (filled(MASK, r, c - 1) ? 1 : 0) +
        (filled(MASK, r, c + 1) ? 1 : 0);
      chars[r * cols + c] =
        neighbours === 4 ? "#" : neighbours === 3 ? "*" : "+";
    }
  }

  return { cols, rows, chars };
}
