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
  { w: 3, a: 0.2 },
  { w: 4, a: 0.35 },
  { w: 5, a: 0.55 },
  { w: 7, a: 0.9 },
  { w: 5, a: 0.55 },
  { w: 4, a: 0.35 },
  { w: 3, a: 0.2 },
];

const PixelFlower = () => (
  <div
    aria-hidden
    className="grid"
    style={{
      gridTemplateColumns: "repeat(11, clamp(2px, 0.42vw, 3.5px))",
      gridAutoRows: "clamp(2px, 0.42vw, 3.5px)",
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
          height: i === 3 ? 7 : block.w,
          backgroundColor: i === 3 ? "#ffd0e6" : "#ff9ec8",
          opacity: block.a,
        }}
      />
    ))}
  </div>
);

const PixelVerse = () => (
  <div className="flex flex-col items-center gap-3 text-center sm:gap-4">
    <PixelFlower />

    <PixelRule />

    <p
      className="font-pixel text-[0.6rem] leading-[1.9] tracking-[0.05em] text-[#ffe6f3] sm:text-[0.82rem] md:text-[0.95rem]"
      style={{ textShadow: "0 0 18px rgba(255, 60, 140, 0.45), 0 2px 0 rgba(10, 3, 18, 0.6)" }}
    >
      Uma <span className="text-[#ff5aa5]">flor</span> eterna,
      <br className="sm:hidden" /> jamais secará.
    </p>

    <PixelRule />
  </div>
);

export default PixelVerse;
