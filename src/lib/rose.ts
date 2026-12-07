export interface RoseCloud {
  /** xyz interleaved (y is up), normalized so the larger half-extent is 1 */
  pos: Float32Array;
  /** xyz unit normals, world space */
  nrm: Float32Array;
  /** baked shading: ambient occlusion, rim light and per-petal variation */
  tone: Float32Array;
  /** 0 = petal, 1 = stem/receptacle, 2 = leaf/sepals */
  mat: Uint8Array;
  /** 0 = stem, 1..10 = one id per petal, 30..34 = sepals, 40+ = leaves */
  group: Uint8Array;
  maxRadius: number;
  maxHeight: number;
  count: number;
}

const PETAL_PU = 26;
const PETAL_PV = 24;
const STEM_SEG = 56;
const STEM_RING = 8;
const LEAF_U = 20;
const LEAF_V = 14;
const HIP_RING = 9;
const HIP_ROW = 9;

const GOLDEN_ANGLE = 2.399963;

interface PetalOptions {
  ang: number;
  /** radius where the petal leaves the receptacle */
  baseR: number;
  /** belly of the petal body (the fat part near the middle) */
  flare: number;
  /** extra radius at the rim, where the tip rolls outward */
  lip: number;
  len: number;
  wid: number;
  z0: number;
  /** vertical gain: 1 = petal stands up, ~0.3 = sepal spreads sideways */
  rise: number;
  /** tips curl down over the bud on the outer petals */
  droop: number;
  cup: number;
  /** 0 = red petal, 2 = green sepal */
  mat: 0 | 2;
  group: number;
}

function smoothstep(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/**
 * Stylized 3D rose: a plump bud whose petal walls bulge out from a pinched
 * base and roll over at the rim, sitting on a green receptacle with sepals,
 * a slender stem and three leaves. Built in z-up space, emitted y-up.
 */
export function buildRose(): RoseCloud {
  const px: number[] = [];
  const py: number[] = [];
  const pz: number[] = [];
  const nx: number[] = [];
  const ny: number[] = [];
  const nz: number[] = [];
  const tone: number[] = [];
  const mats: number[] = [];
  const groups: number[] = [];

  const emit = (
    gx: number,
    gy: number,
    gz: number,
    n0: number,
    n1: number,
    n2: number,
    mat: number,
    toneValue: number,
    group: number,
  ) => {
    // geometry z-up -> world y-up
    px.push(gx);
    py.push(gz);
    pz.push(gy);
    nx.push(n0);
    ny.push(n2);
    nz.push(n1);
    tone.push(toneValue);
    mats.push(mat);
    groups.push(group);
  };

  // ---- petals -------------------------------------------------------------
  const petal = (o: PetalOptions) => {
    const surface = (u: number, v: number): [number, number, number] => {
      const s = Math.min(1, Math.max(0.001, u));

      // petal outline: narrow where it grips the receptacle, wide at the rim
      const spread =
        o.mat === 2
          ? Math.pow(s, 0.5) *
            Math.pow(Math.sin(Math.PI * Math.pow(s, 0.9)), 0.85)
          : Math.pow(s, 0.4) *
            Math.pow(Math.sin(Math.PI * Math.pow(s, 0.5) * 0.9), 0.3);
      const halfW = o.wid * spread;

      // gentle S silhouette: the body swells above the receptacle, relaxes into
      // a soft waist, then the rim opens outward again -- no hard step anywhere
      const belly = Math.sin(Math.PI * Math.pow(s, 0.75));
      const lip = Math.pow(smoothstep(0.65, 1, s), 1.5);
      const r = o.baseR + o.flare * belly * 0.5 + o.lip * lip;
      const droop = o.droop * o.len * smoothstep(0.62, 1, s);
      const z = o.z0 + o.len * o.rise * Math.pow(s, 0.92) - droop;

      // wrapping the lateral offset around the axis cups the petal against
      // the bud instead of letting it stick out as a flat blade
      const span = Math.min(1.15, (halfW / Math.max(0.16, r)) * 1.2);
      const phi = o.ang + v * span;
      const cup = o.cup * halfW * v * v;

      return [Math.cos(phi) * r, Math.sin(phi) * r, z + cup];
    };

    for (let iu = 0; iu < PETAL_PU; iu++) {
      const u = (iu + 0.7) / PETAL_PU;
      for (let iv = 0; iv < PETAL_PV; iv++) {
        const v = -1 + (2 * (iv + 0.5)) / PETAL_PV;
        const p = surface(u, v);
        const pu = surface(Math.min(0.999, u + 0.004), v);
        const pv = surface(u, Math.min(0.999, v + 0.008));

        const ax = pu[0] - p[0];
        const ay = pu[1] - p[1];
        const az = pu[2] - p[2];
        const bx = pv[0] - p[0];
        const by = pv[1] - p[1];
        const bz = pv[2] - p[2];

        let nX = ay * bz - az * by;
        let nY = az * bx - ax * bz;
        let nZ = ax * by - ay * bx;
        const nl = Math.sqrt(nX * nX + nY * nY + nZ * nZ) || 1;
        nX /= nl;
        nY /= nl;
        nZ /= nl;

        const rl = Math.sqrt(p[0] * p[0] + p[1] * p[1]) || 1;
        if (nX * (p[0] / rl) + nY * (p[1] / rl) + nZ * 0.6 < 0) {
          nX = -nX;
          nY = -nY;
          nZ = -nZ;
        }

        const rim = smoothstep(0.55, 1, Math.abs(v));

        let value: number;
        if (o.mat === 2) {
          value = 0.72 * (0.85 + 0.3 * u) * (1 - 0.18 * rim);
        } else {
          // every petal gets its own brightness, and it brightens toward the
          // rim: neighbouring shells never share the same value, so the bloom
          // reads as layered petals instead of one red silhouette
          const petalVariation = 0.68 + 0.62 * (((o.group * 5) % 7) / 6);
          const shade = 0.5 + 0.5 * smoothstep(0, 0.6, u);
          value =
            petalVariation *
            shade *
            (0.88 + 0.3 * u) *
            (1 + 0.22 * rim);
        }

        emit(p[0], p[1], p[2], nX, nY, nZ, o.mat, value, o.group);
      }
    }
  };

  // ---- the bud ------------------------------------------------------------
  const PETALS = 10;
  for (let i = 0; i < PETALS; i++) {
    const t = i / (PETALS - 1);
    const open = Math.pow(t, 0.9);
    petal({
      ang: i * GOLDEN_ANGLE + 0.35,
      baseR: 0.05 + 0.03 * open,
      flare: 0.2 + 0.2 * open,
      lip: 0.08 + 0.22 * open,
      len: 0.6 + 0.22 * open,
      wid: 0.2 + 0.24 * open,
      z0: 0.1 - 0.03 * open,
      rise: 1,
      droop: 0.16 * open,
      cup: 0.45,
      mat: 0,
      group: 1 + i,
    });
  }

  // ---- receptacle (the green hip under the petals) ------------------------
  for (let row = 0; row < HIP_ROW; row++) {
    const b = -0.09 + (1.5 * (row + 0.5)) / HIP_ROW; // sin of latitude
    const rad = Math.sqrt(Math.max(0, 1 - b * b));
    for (let k = 0; k < HIP_RING; k++) {
      const a = (k / HIP_RING) * Math.PI * 2;
      const hx = Math.cos(a) * rad * 0.1;
      const hy = Math.sin(a) * rad * 0.1;
      const hz = b * 0.1 - 0.02;
      emit(
        hx,
        hy,
        hz,
        Math.cos(a) * rad,
        Math.sin(a) * rad,
        b,
        1,
        0.7,
        0,
      );
    }
  }

  // ---- sepals: broad green leaves opening sideways under the hip ----------
  const SEPALS = 5;
  for (let i = 0; i < SEPALS; i++) {
    const k = ((i * 3) % SEPALS) / (SEPALS - 1);
    petal({
      ang: (i * Math.PI * 2) / SEPALS + 0.28,
      baseR: 0.06,
      flare: 0.14,
      lip: 0.1 + 0.1 * k,
      len: 0.26 + 0.12 * k,
      wid: 0.1 + 0.06 * k,
      z0: -0.05,
      rise: 0.36,
      droop: 0.1,
      cup: 0.2,
      mat: 2,
      group: 30 + i,
    });
  }

  // ---- stem ---------------------------------------------------------------
  const stemAt = (f: number): [number, number, number] => [
    0.03 * Math.sin(f * 1.6) - 0.01,
    0.024 * Math.cos(f * 1.9) - 0.02,
    -0.1 - 1.5 * f,
  ];

  for (let s = 0; s < STEM_SEG; s++) {
    const f = s / (STEM_SEG - 1);
    const [sx, sy, sz] = stemAt(f);
    const thick = 0.018 * (1 - 0.08 * f);
    for (let k = 0; k < STEM_RING; k++) {
      const a = (k / STEM_RING) * Math.PI * 2;
      emit(
        sx + Math.cos(a) * thick,
        sy + Math.sin(a) * thick,
        sz,
        Math.cos(a),
        Math.sin(a),
        0,
        1,
        0.82,
        0,
      );
    }
  }

  // ---- leaves -------------------------------------------------------------
  const leaf = (
    bx: number,
    by: number,
    bz: number,
    angle: number,
    length: number,
    width: number,
    group: number,
  ) => {
    const ca = Math.cos(angle);
    const sa = Math.sin(angle);

    for (let iu = 0; iu < LEAF_U; iu++) {
      const u = (iu + 1) / LEAF_U;
      const profile = Math.pow(Math.sin(Math.PI * Math.pow(u, 0.7)), 0.75);
      for (let iv = 0; iv < LEAF_V; iv++) {
        const v = -1 + (2 * (iv + 0.5)) / LEAF_V;
        const along = u * length;
        const halfW = width * profile;
        const side = v * halfW;
        const arch = 0.14 * length * Math.sin(Math.PI * u * 0.9);
        const fold = 0.4 * halfW * v * v;
        const fall = -0.22 * length * Math.pow(u, 1.7);

        const gx = bx + ca * along - sa * side;
        const gy = by + sa * along + ca * side;
        const gz = bz + arch + fold + fall;

        const tu: [number, number, number] = [
          ca * length,
          sa * length,
          0.02 * length,
        ];
        const tv: [number, number, number] = [
          -sa * halfW,
          ca * halfW,
          0.8 * halfW * v,
        ];
        let nX = tu[1] * tv[2] - tu[2] * tv[1];
        let nY = tu[2] * tv[0] - tu[0] * tv[2];
        let nZ = tu[0] * tv[1] - tu[1] * tv[0];
        const nl = Math.sqrt(nX * nX + nY * nY + nZ * nZ) || 1;
        nX /= nl;
        nY /= nl;
        nZ /= nl;
        if (nZ < 0) {
          nX = -nX;
          nY = -nY;
          nZ = -nZ;
        }

        const rim = smoothstep(0.55, 1, Math.abs(v));
        emit(gx, gy, gz, nX, nY, nZ, 2, 0.72 * (1 - 0.18 * rim), group);
      }
    }
  };

  for (let i = 0; i < 3; i++) {
    const [bx, by, bz] = stemAt(0.16 + i * 0.16);
    leaf(bx, by, bz, i * GOLDEN_ANGLE + 0.6, 0.46, 0.11, 40 + i);
  }

  // ---- normalize ----------------------------------------------------------
  const n = mats.length;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;

  for (let i = 0; i < n; i++) {
    if (px[i] < minX) minX = px[i];
    if (px[i] > maxX) maxX = px[i];
    if (py[i] < minY) minY = py[i];
    if (py[i] > maxY) maxY = py[i];
    if (pz[i] < minZ) minZ = pz[i];
    if (pz[i] > maxZ) maxZ = pz[i];
  }

  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const cz = (minZ + maxZ) / 2;
  const halfX = (maxX - minX) / 2;
  const halfY = (maxY - minY) / 2;
  const halfZ = (maxZ - minZ) / 2;
  const halfRadius = Math.max(halfX, halfZ);
  const scale = 1 / Math.max(halfY, halfRadius);

  const pos = new Float32Array(n * 3);
  const nrm = new Float32Array(n * 3);
  const tones = new Float32Array(n);
  const mat = new Uint8Array(n);
  const group = new Uint8Array(n);

  for (let i = 0; i < n; i++) {
    const i3 = i * 3;
    pos[i3] = (px[i] - cx) * scale;
    pos[i3 + 1] = (py[i] - cy) * scale;
    pos[i3 + 2] = (pz[i] - cz) * scale;
    nrm[i3] = nx[i];
    nrm[i3 + 1] = ny[i];
    nrm[i3 + 2] = nz[i];
    tones[i] = tone[i];
    mat[i] = mats[i];
    group[i] = groups[i];
  }

  return {
    pos,
    nrm,
    tone: tones,
    mat,
    group,
    maxRadius: halfRadius * scale,
    maxHeight: halfY * scale,
    count: n,
  };
}
