const PALETTE: Record<string, string> = {
  p: "#8f1550",
  P: "#ff4f9e",
  c: "#ffd0e6",
  v: "#4f8f52",
  g: "#78dc72",
};

const FLOWER = [
  "....ppp....",
  "...pPPPp...",
  "..pPPPPPp..",
  ".pPPPcPPPp.",
  ".pPPcccPPp.",
  ".pPPPcPPPp.",
  "..pPPPPPp..",
  "...pPPPp...",
  ".....v.....",
  "..g..v..g..",
  "...ggvgg...",
];

/** decorative pixel rule: small blocks fading out, diamond in the middle */
const RULE = [
  { w: 4, a: 0.2 },
  { w: 5, a: 0.35 },
  { w: 6, a: 0.55 },
  { w: 9, a: 0.9 },
  { w: 6, a: 0.55 },
  { w: 5, a: 0.35 },
  { w: 4, a: 0.2 },
];

const PixelFlower = () => (
  <div
    aria-hidden
    className="grid"
    style={{
      gridTemplateColumns: "repeat(11, clamp(2.4px, 0.5vw, 4px))",
      gridAutoRows: "clamp(2.4px, 0.5vw, 4px)",
    }}
  >
    {FLOWER.map((row, r) =>
      row.split("").map((key, c) => (
        <span
          key={`${r}-${c}`}
          style={{ backgroundColor: PALETTE[key] ?? "transparent" }}
        />
      )),
    )}
  </div>
);

const PixelRule = () => (
  <div aria-hidden className="flex items-center gap-[4px]">
    {RULE.map((block, i) => (
      <span
        key={i}
        className="block"
        style={{
          width: block.w,
          height: i === 3 ? 9 : block.w,
          backgroundColor: i === 3 ? "#ffd0e6" : "#ff9ec8",
          opacity: block.a,
        }}
      />
    ))}
  </div>
);

const PixelVerse = () => (
  <div className="flex flex-col items-start gap-3 sm:gap-4">
    {/* the pixel bloom sits centred above the line */}
    <div className="flex w-full flex-col items-center gap-2">
      <PixelFlower />
      <PixelRule />
    </div>

    <p
      className="font-pixel text-[0.8rem] leading-[1.85] tracking-[0.04em] text-[#ffe6f3] sm:text-[1rem] md:text-[1.1rem]"
      style={{ textShadow: "0 0 18px rgba(255, 60, 140, 0.45), 0 2px 0 rgba(10, 3, 18, 0.6)" }}
    >
      Uma <span className="text-[#ff5aa5]">flor</span> eterna,
      <br className="sm:hidden" /> jamais secará.
    </p>

    <div className="flex w-full justify-center">
      <PixelRule />
    </div>
  </div>
);

export default PixelVerse;
