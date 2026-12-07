export interface RoseCloud {
  /** xyz interleaved (y is up), normalized so the larger half-extent is 1 */
  pos: Float32Array;
  /** xyz unit normals, world space */
  nrm: Float32Array;
  /** baked shading: ambient occlusion plus petal rim engraving (0..1) */
  tone: Float32Array;
  /** 0 = petal, 1 = stem, 2 = leaf/sepals */
  mat: Uint8Array;
  /** 0 = stem, 1..32 = one id per petal, 33..37 = sepals, 40+ = leaves */
  group: Uint8Array;
  maxRadius: number;
  maxHeight: number;
  count: number;
}

const PETAL_PU = 24;
const PETAL_PV = 22;
const PETAL_STEPS = 64;
const STEM_SEG = 72;
const STEM_RING = 8;
const LEAF_U = 24;
const LEAF_V = 16;

const GOLDEN_ANGLE = 2.399963;

interface PetalOptions {
  ang: number;
  baseR: number;
  len: number;
  wid: number;
  /** lean from vertical at the base of the petal */
  tilt0: number;
  /** extra lean accumulated toward the tip (negative curls inward) */
  curl: number;
  z0: number;
  cup: number;
  ruffle: number;
  /** 0 = red petal, 2 = green sepal */
  mat: 0 | 2;
  /** unique id so the renderer can move this petal on its own */
  group: number;
}

function smoothstep(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/**
 * Stylized 3D rose as a point cloud: a spiral of cupped petals that opens from
 * a tight bud, reflexed outer petals, sepals, a stem and foliage.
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
    // the midrib is an arc whose lean grows along the petal, so the surface
    // starts near vertical and curls outward (or inward) toward the tip
    const rs = new Float32Array(PETAL_STEPS + 1);
    const zs = new Float32Array(PETAL_STEPS + 1);
    const ds = o.len / PETAL_STEPS;
    let rr = o.baseR;
    let zz = o.z0;
    for (let k = 0; k <= PETAL_STEPS; k++) {
      rs[k] = rr;
      zs[k] = zz;
      const u = k / PETAL_STEPS;
      // petals stay close to vertical and only flare near the tip, which is
      // what keeps the bloom tight instead of splaying flat like a daisy
      const tilt = o.tilt0 + o.curl * Math.pow(u, 2.3);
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
      const clamped = Math.min(1, Math.max(0.001, u));
      // petals are narrow where they attach and stay broad up to a rounded tip;
      // sepals taper to a point instead
      const spread =
        o.mat === 2
          ? Math.pow(clamped, 0.5) *
            Math.pow(Math.sin(Math.PI * Math.pow(clamped, 0.9)), 0.85)
          : Math.pow(clamped, 0.45) *
            Math.pow(Math.sin(Math.PI * Math.pow(clamped, 0.55)), 0.35);
      const halfW = o.wid * spread;
      const [r, z] = at(clamped);
      const across = v * halfW;
      // wrapping the lateral offset around the axis is what makes the petal
      // cup against the bud instead of sticking out as a flat ribbon
      const phi = o.ang + (across / Math.max(0.16, r)) * 1.08;
      // cupped edges plus a soft ruffle along the rim, like a real rose
      const cup = o.cup * halfW * v * v * (1 - 0.3 * clamped);
      const ruffle =
        o.ruffle * o.len * Math.sin(clamped * 7.5 + v * 2.2) * v * v;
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

        const rim = smoothstep(0.62, 0.98, Math.abs(v));
        const tipness = smoothstep(0.86, 1, u);
        const engrave = (1 - 0.46 * rim) * (1 - 0.3 * tipness);
        const radial = Math.sqrt(p[0] * p[0] + p[1] * p[1]);
        const ao = 0.44 + 0.56 * Math.min(1, radial / 1.15);
        const matTone = o.mat === 2 ? 0.9 : 1;

        emit(
          p[0],
          p[1],
          p[2],
          nX,
          nY,
          nZ,
          o.mat,
          ao * engrave * matTone,
          o.group,
        );
      }
    }
  };

  // a spiral of petals: innermost ones curl inward to close the bud, the outer
  // ones reflex down and open up, exactly the way a rose unfurls
  const PETALS = 32;
  for (let i = 0; i < PETALS; i++) {
    const t = i / (PETALS - 1);
    const open = Math.pow(t, 0.9);
    petal({
      ang: i * GOLDEN_ANGLE + 0.35,
      baseR: 0.03 + 0.14 * open,
      len: 0.34 + 0.64 * open,
      wid: 0.14 + 0.34 * open,
      tilt0: 0.09 + 0.2 * open,
      curl: -0.24 + 1.75 * Math.pow(t, 1.3),
      z0: 0.3 - 0.4 * open,
      cup: 0.55,
      ruffle: 0.05 * open,
      mat: 0,
      group: 1 + i,
    });
  }

  // ---- sepals (the small green leaves hugging the bud) --------------------
  for (let i = 0; i < 5; i++) {
    petal({
      ang: (i * Math.PI * 2) / 5 + 0.28,
      baseR: 0.11,
      len: 0.52,
      wid: 0.13,
      tilt0: 0.9,
      curl: 0.55,
      z0: -0.12,
      cup: 0.18,
      ruffle: 0,
      mat: 2,
      group: 33 + i,
    });
  }

  // ---- stem ---------------------------------------------------------------
  const stemAt = (f: number): [number, number, number] => [
    0.05 * Math.sin(f * 1.6) - 0.01,
    0.04 * Math.cos(f * 1.9) - 0.03,
    -0.16 - 1.7 * f,
  ];

  for (let s = 0; s < STEM_SEG; s++) {
    const f = s / (STEM_SEG - 1);
    const [sx, sy, sz] = stemAt(f);
    const thick = 0.052 * (1 - 0.12 * f);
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
        0.62,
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
      const profile = Math.pow(
        Math.sin(Math.PI * Math.pow(u, 0.72)),
        0.72,
      );
      for (let iv = 0; iv < LEAF_V; iv++) {
        const v = -1 + (2 * (iv + 0.5)) / LEAF_V;
        const along = u * length;
        const halfW = width * profile;
        const side = v * halfW;
        const arch = 0.16 * length * Math.sin(Math.PI * u * 0.9);
        const fold = 0.45 * halfW * v * v;
        const fall = -0.26 * length * Math.pow(u, 1.7);

        const gx = bx + ca * along - sa * side;
        const gy = by + sa * along + ca * side;
        const gz = bz + arch + fold + fall;

        // cross product of the two tangents, flipped so it points upward
        const tu: [number, number, number] = [
          ca * length,
          sa * length,
          -0.26 * length * 1.7 * Math.pow(u, 0.7) + 0.04 * length,
        ];
        const tv: [number, number, number] = [-sa * halfW, ca * halfW, 0.9 * halfW * v];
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
        emit(gx, gy, gz, nX, nY, nZ, 2, 0.86 * (1 - 0.3 * rim), group);
      }
    }
  };

  const leafCount = 4;
  for (let i = 0; i < leafCount; i++) {
    const f = 0.34 + i * 0.13;
    const [bx, by, bz] = stemAt(f);
    leaf(
      bx,
      by,
      bz,
      i * GOLDEN_ANGLE + 0.6,
      0.95 - i * 0.09,
      0.21 - i * 0.02,
      40 + i,
    );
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
