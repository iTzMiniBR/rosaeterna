export interface RoseCloud {
  /** xyz interleaved (y is up), normalized so the larger half-extent is 1 */
  pos: Float32Array;
  /** xyz unit normals, world space */
  nrm: Float32Array;
  /** baked shading: ambient occlusion plus petal rim engraving (0..1) */
  tone: Float32Array;
  /** 0 = petal, 1 = stem, 2 = leaf */
  mat: Uint8Array;
  /** 0 = stem, 1..34 = one id per petal, 40+ = leaves (for per-petal motion) */
  group: Uint8Array;
  maxRadius: number;
  maxHeight: number;
  count: number;
}

const PETAL_PU = 28;
const PETAL_PV = 26;
const STEM_SEG = 84;
const STEM_RING = 12;
const LEAF_U = 32;
const LEAF_V = 22;

interface PetalOptions {
  ang: number;
  baseR: number;
  len: number;
  wid: number;
  elev: number;
  cup: number;
  droop: number;
  z0: number;
  /** unique id so the renderer can move this petal on its own */
  group: number;
}

function smoothstep(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/**
 * Stylized 3D rose as a point cloud: 28 petals in five layered rings,
 * a stem, two leaves. Generated in z-up space, emitted as y-up world space.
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
    const ca = Math.cos(o.ang);
    const sa = Math.sin(o.ang);
    const ce = Math.cos(o.elev);
    const se = Math.sin(o.elev);

    const surface = (u: number, v: number): [number, number, number] => {
      const profile = Math.pow(Math.sin(Math.PI * Math.pow(u, 0.75)), 0.65);
      const halfW = o.wid * profile;
      const outward = u * o.len;
      const radius = o.baseR + outward * ce;
      const tipFall = -o.droop * Math.pow(u, 2.4) * o.len;
      const across = v * halfW;
      const cupZ = o.cup * v * v * halfW;
      return [
        ca * radius - sa * across,
        sa * radius + ca * across,
        o.z0 + outward * se + cupZ + tipFall,
      ];
    };

    for (let iu = 0; iu < PETAL_PU; iu++) {
      const u = (iu + 1) / PETAL_PU;
      for (let iv = 0; iv < PETAL_PV; iv++) {
        const v = -1 + (2 * (iv + 0.5)) / PETAL_PV;
        const p = surface(u, v);
        const pu = surface(Math.min(0.999, u + 0.002), v);
        const pv = surface(u, Math.min(0.999, v + 0.004));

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
        if (
          nX * (p[0] / rl) + nY * (p[1] / rl) + nZ * 0.6 <
          0
        ) {
          nX = -nX;
          nY = -nY;
          nZ = -nZ;
        }

        const rim = smoothstep(0.62, 0.98, Math.abs(v));
        const tipness = smoothstep(0.86, 1, u);
        const engrave = (1 - 0.5 * rim) * (1 - 0.32 * tipness);
        const radial = Math.sqrt(p[0] * p[0] + p[1] * p[1]);
        const ao = 0.42 + 0.58 * Math.min(1, radial / 1.3);

        emit(p[0], p[1], p[2], nX, nY, nZ, 0, ao * engrave, o.group);
      }
    }
  };

  // underside skirt (closes the bowl so no light shows through)
  for (let i = 0; i < 6; i++) {
    petal({
      ang: (i * Math.PI) / 3 + 0.26 + Math.PI / 6,
      baseR: 0.12,
      len: 0.88,
      wid: 0.55,
      elev: 0.05,
      cup: 0.3,
      droop: 0.18,
      z0: -0.34,
      group: 1 + i,
    });
  }
  // outer ring
  for (let i = 0; i < 6; i++) {
    petal({
      ang: (i * Math.PI) / 3 + 0.26,
      baseR: 0.16,
      len: 1.1,
      wid: 0.58,
      elev: 0.16,
      cup: 0.45,
      droop: 0.34,
      z0: -0.18,
      group: 7 + i,
    });
  }
  // second ring
  for (let i = 0; i < 7; i++) {
    petal({
      ang: (i * Math.PI * 2) / 7 + 0.7,
      baseR: 0.11,
      len: 0.82,
      wid: 0.46,
      elev: 0.58,
      cup: 0.5,
      droop: 0.3,
      z0: -0.02,
      group: 13 + i,
    });
  }
  // third ring
  for (let i = 0; i < 6; i++) {
    petal({
      ang: (i * Math.PI) / 3 + 0.1,
      baseR: 0.06,
      len: 0.56,
      wid: 0.34,
      elev: 0.92,
      cup: 0.5,
      droop: 0.18,
      z0: 0.11,
      group: 20 + i,
    });
  }
  // inner ring
  for (let i = 0; i < 5; i++) {
    petal({
      ang: (i * Math.PI * 2) / 5 + 0.5,
      baseR: 0.03,
      len: 0.37,
      wid: 0.24,
      elev: 1.18,
      cup: 0.45,
      droop: 0.06,
      z0: 0.23,
      group: 26 + i,
    });
  }
  // bud tip
  for (let i = 0; i < 4; i++) {
    petal({
      ang: (i * Math.PI) / 2 + 0.2,
      baseR: 0.01,
      len: 0.21,
      wid: 0.15,
      elev: 1.45,
      cup: 0.4,
      droop: 0,
      z0: 0.29,
      group: 31 + i,
    });
  }

  // ---- stem ---------------------------------------------------------------
  // a thicker, gently twisting stalk with three lengthwise ribs and a flare at
  // the cut end, so it reads as a stem instead of a dashed line
  for (let s = 0; s < STEM_SEG; s++) {
    const f = s / (STEM_SEG - 1);
    const sx = 0.13 * Math.sin(f * 2.1) - 0.01 + 0.025 * Math.sin(f * 5.4 + 0.8);
    const sy = 0.1 * Math.cos(f * 1.7) - 0.04;
    const sz = -0.3 - 2.0 * f;
    const flare = 1 + 0.32 * smoothstep(0.94, 1, f) + 0.12 * smoothstep(0.86, 0.94, f);
    const thick = 0.075 * (1 - 0.3 * f) * flare;
    for (let k = 0; k < STEM_RING; k++) {
      const a = (k / STEM_RING) * Math.PI * 2;
      const rib = 0.5 + 0.5 * Math.cos(a * 3 + f * 3.2);
      emit(
        sx + Math.cos(a) * thick,
        sy + Math.sin(a) * thick,
        sz,
        Math.cos(a),
        Math.sin(a),
        0,
        1,
        0.5 + 0.16 * rib + 0.1 * (1 - f),
        0,
      );
    }
  }

  // ---- leaves -------------------------------------------------------------
  // a leaf is a cupped blade with a raised midrib: the surface normal is
  // derived from the actual geometry, otherwise the whole leaf lights up as one
  // flat green shape
  const leaf = (
    bx: number,
    by: number,
    bz: number,
    angle: number,
    length: number,
    width: number,
    group: number,
    /** how deeply the blade cups, relative to its length */
    cup: number,
    /** loft of the blade above its base */
    arch: number,
    /** scalloped edge amount (0 = smooth) */
    serration: number,
    /** lower = slimmer and more pointed tip */
    pointy: number,
  ) => {
    const ca = Math.cos(angle);
    const sa = Math.sin(angle);

    const surface = (u: number, v: number): [number, number, number] => {
      const scallop = 1 + serration * Math.sin(u * Math.PI * 9.5);
      const profile =
        Math.pow(Math.sin(Math.PI * Math.pow(u, pointy)), 0.95) * scallop;
      const along = u * length;
      const side = v * width * profile;
      const archZ = arch * length * Math.sin(Math.PI * u * (pointy > 0.85 ? 0.75 : 0.9));
      const fall = -0.26 * length * Math.pow(u, 2.1);
      const cupZ = -cup * length * v * v * profile;
      const midrib = 0.035 * length * Math.exp(-v * v * 18) * (1 - u * 0.35);
      return [
        bx + ca * along - sa * side,
        by + sa * along + ca * side,
        bz + archZ + fall + cupZ + midrib,
      ];
    };

    for (let iu = 0; iu < LEAF_U; iu++) {
      const u = (iu + 1) / LEAF_U;
      for (let iv = 0; iv < LEAF_V; iv++) {
        const v = -1 + (2 * (iv + 0.5)) / LEAF_V;
        const p = surface(u, v);
        const pu = surface(Math.min(1, u + 0.0025), v);
        const pv = surface(u, Math.min(0.999, v + 0.004));

        const ax = pu[0] - p[0];
        const ay = pu[1] - p[1];
        const az = pu[2] - p[2];
        const bxv = pv[0] - p[0];
        const byv = pv[1] - p[1];
        const bzv = pv[2] - p[2];

        let nX = ay * bzv - az * byv;
        let nY = az * bxv - ax * bzv;
        let nZ = ax * byv - ay * bxv;
        const nl = Math.sqrt(nX * nX + nY * nY + nZ * nZ) || 1;
        nX /= nl;
        nY /= nl;
        nZ /= nl;
        if (nZ < 0) {
          nX = -nX;
          nY = -nY;
          nZ = -nZ;
        }

        const rim = smoothstep(0.58, 1, Math.abs(v));
        const vein = Math.exp(-v * v * 14);
        const tip = smoothstep(0.72, 1, u);
        const toneValue =
          (0.86 - 0.38 * rim + 0.15 * vein) *
          (0.8 + 0.2 * smoothstep(0, 0.32, u)) *
          (1 - 0.1 * tip);

        emit(p[0], p[1], p[2], nX, nY, nZ, 2, toneValue, group);
      }
    }
  };

  // three distinct silhouettes: slim and pointed, broad and scalloped, small
  // and deeply cupped
  leaf(0.03, 0.02, -0.92, 0.5, 0.62, 0.125, 40, 0.3, 0.26, 0, 0.92);
  leaf(-0.02, -0.03, -1.34, 3.55, 0.5, 0.15, 41, 0.16, 0.38, 0.13, 0.68);
  leaf(0.04, -0.02, -1.72, 1.85, 0.34, 0.09, 42, 0.44, 0.2, 0, 1.05);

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
