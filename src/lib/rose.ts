export interface RoseCloud {
  /** xyz interleaved (y is up), normalized so the larger half-extent is 1 */
  pos: Float32Array;
  /** xyz unit normals, world space */
  nrm: Float32Array;
  /** baked shading: ambient occlusion, rim light and vein shading (0..~1.3) */
  tone: Float32Array;
  /** 0 = petal, 1 = stem, 2 = leaf/sepals */
  mat: Uint8Array;
  /** 0 = stem, 1..26 = one id per petal, 30..34 = sepals, 40+ = leaves */
  group: Uint8Array;
  maxRadius: number;
  maxHeight: number;
  count: number;
}

const PETAL_PU = 24;
const PETAL_PV = 22;
const PETAL_STEPS = 64;
const STEM_SEG = 64;
const STEM_RING = 8;
const LEAF_U = 22;
const LEAF_V = 14;

const GOLDEN_ANGLE = 2.399963;

interface PetalOptions {
  ang: number;
  baseR: number;
  len: number;
  wid: number;
  /** lean from vertical at the base of the petal */
  tilt0: number;
  /** extra lean accumulated toward the tip */
  curl: number;
  z0: number;
  cup: number;
  ruffle: number;
  /** 0 = red petal, 2 = green sepal */
  mat: 0 | 2;
  group: number;
}

function smoothstep(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/**
 * Stylized 3D rose: a tight spiral of tall, deeply cupped petals that flare
 * only near their rims, small sepals, a slender stem and three leaves.
 * Generated in z-up space, emitted as y-up world space.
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
    // midrib: an arc that hugs the axis and only bends outward near its tip
    const rs = new Float32Array(PETAL_STEPS + 1);
    const zs = new Float32Array(PETAL_STEPS + 1);
    const ds = o.len / PETAL_STEPS;
    let rr = o.baseR;
    let zz = o.z0;
    for (let k = 0; k <= PETAL_STEPS; k++) {
      rs[k] = rr;
      zs[k] = zz;
      const u = k / PETAL_STEPS;
      const tilt = o.tilt0 + o.curl * Math.pow(u, 2.6);
      rr += Math.sin(tilt) * ds;
      zz += Math.cos(tilt) * ds;
    }

    const at = (u: number): [number, number] => {
      const f = Math.min(PETAL_STEPS - 1, Math.max(0, u * PETAL_STEPS));
      const k = Math.floor(f);
      const w = f - k;
      return [rs[k] + (rs[k + 1] - rs[k]) * w, zs[k] + (zs[k + 1] - zs[k]) * w];
    };

    const surface = (u: number, v: number): [number, number, number] => {
      const s = Math.min(1, Math.max(0.001, u));
      // narrow where the petal attaches, broad and rounded at the rim
      const spread =
        o.mat === 2
          ? Math.pow(s, 0.5) *
            Math.pow(Math.sin(Math.PI * Math.pow(s, 0.9)), 0.85)
          : Math.pow(s, 0.42) *
            Math.pow(Math.sin(Math.PI * Math.pow(s, 0.5)), 0.3);
      const halfW = o.wid * spread;
      const [r, z] = at(s);
      // the petal wraps around the axis: its lateral offset turns into an arc,
      // which is what makes it a cupped shell instead of a flat blade
      const span = Math.min(1.15, (halfW / Math.max(0.18, r)) * 1.2);
      const phi = o.ang + v * span;
      const cup = o.cup * halfW * v * v;
      const ruffle = o.ruffle * o.len * Math.sin(s * 6.5 + v * 2.4) * v * v;
      return [Math.cos(phi) * r, Math.sin(phi) * r, z + cup + ruffle];
    };

    for (let iu = 0; iu < PETAL_PU; iu++) {
      const u = (iu + 0.6) / PETAL_PU;
      for (let iv = 0; iv < PETAL_PV; iv++) {
        const v = -1 + (2 * (iv + 0.5)) / PETAL_PV;
        const p = surface(u, v);
        const pu = surface(Math.min(0.999, u + 0.003), v);
        const pv = surface(u, Math.min(0.999, v + 0.006));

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

        const rim = smoothstep(0.5, 1, Math.abs(v));
        const tipness = smoothstep(0.86, 1, u);
        const radial = Math.sqrt(p[0] * p[0] + p[1] * p[1]);

        let value: number;
        if (o.mat === 2) {
          value = 0.5 * (1 - 0.25 * rim) * (0.85 + 0.3 * u);
        } else {
          // deep shade near the axis, bright rim so petals read as separate
          // shells instead of one pink mass; the per-petal wobble keeps
          // neighbouring petals from sharing the same value
          const ao = 0.42 + 0.58 * Math.min(1, radial / 0.7);
          const wobble = 0.88 + 0.2 * (((o.group * 7) % 5) / 4);
          value =
            ao *
            (0.92 + 0.5 * rim) *
            (1 - 0.3 * tipness) *
            wobble *
            (0.86 + 0.3 * u);
        }

        emit(p[0], p[1], p[2], nX, nY, nZ, o.mat, value, o.group);
      }
    }
  };

  // 26 petals on a golden-angle spiral: the bloom opens from the inside out
  const PETALS = 26;
  for (let i = 0; i < PETALS; i++) {
    const t = i / (PETALS - 1);
    const open = Math.pow(t, 0.85);
    petal({
      ang: i * GOLDEN_ANGLE + 0.35,
      baseR: 0.04 + 0.11 * open,
      len: 0.45 + 0.45 * open,
      wid: 0.15 + 0.3 * open,
      tilt0: 0.05 + 0.1 * open,
      curl: 0.3 + 0.95 * Math.pow(t, 1.5),
      z0: 0.34 - 0.24 * open,
      cup: 0.5,
      ruffle: 0.045 * open,
      mat: 0,
      group: 1 + i,
    });
  }

  // ---- sepals -------------------------------------------------------------
  for (let i = 0; i < 5; i++) {
    petal({
      ang: (i * Math.PI * 2) / 5 + 0.28,
      baseR: 0.1,
      len: 0.34,
      wid: 0.09,
      tilt0: 0.75,
      curl: 0.5,
      z0: -0.04,
      cup: 0.15,
      ruffle: 0,
      mat: 2,
      group: 30 + i,
    });
  }

  // ---- stem ---------------------------------------------------------------
  const stemAt = (f: number): [number, number, number] => [
    0.035 * Math.sin(f * 1.6) - 0.01,
    0.028 * Math.cos(f * 1.9) - 0.02,
    -0.1 - 1.55 * f,
  ];

  for (let s = 0; s < STEM_SEG; s++) {
    const f = s / (STEM_SEG - 1);
    const [sx, sy, sz] = stemAt(f);
    const thick = 0.021 * (1 - 0.1 * f);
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
        0.7,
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
        const fall = -0.24 * length * Math.pow(u, 1.7);

        const gx = bx + ca * along - sa * side;
        const gy = by + sa * along + ca * side;
        const gz = bz + arch + fold + fall;

        const tu: [number, number, number] = [ca * length, sa * length, 0.02 * length];
        const tv: [number, number, number] = [-sa * halfW, ca * halfW, 0.8 * halfW * v];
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
        emit(gx, gy, gz, nX, nY, nZ, 2, 0.55 * (1 - 0.2 * rim), group);
      }
    }
  };

  for (let i = 0; i < 3; i++) {
    const [bx, by, bz] = stemAt(0.34 + i * 0.18);
    leaf(bx, by, bz, i * GOLDEN_ANGLE + 0.6, 0.46 + i * 0.03, 0.11, 40 + i);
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
