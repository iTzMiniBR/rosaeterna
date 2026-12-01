export interface RoseCloud {
  /** xyz interleaved (y is up), normalized so the larger half-extent is 1 */
  pos: Float32Array;
  /** xyz unit normals, world space */
  nrm: Float32Array;
  /** baked shading: ambient occlusion plus petal rim engraving (0..1) */
  tone: Float32Array;
  /** 0 = petal, 1 = stem, 2 = leaf */
  mat: Uint8Array;
  maxRadius: number;
  maxHeight: number;
  count: number;
}

const PETAL_PU = 28;
const PETAL_PV = 26;
const STEM_SEG = 80;
const STEM_RING = 9;
const LEAF_U = 26;
const LEAF_V = 18;

interface PetalOptions {
  ang: number;
  baseR: number;
  len: number;
  wid: number;
  elev: number;
  cup: number;
  droop: number;
  z0: number;
}

function smoothstep(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** normalizes a z-up point soup into the y-up world space of a RoseCloud */
function finalizeCloud(
  px: number[],
  py: number[],
  pz: number[],
  nx: number[],
  ny: number[],
  nz: number[],
  tone: number[],
  mats: number[],
): RoseCloud {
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
  }

  return {
    pos,
    nrm,
    tone: tones,
    mat,
    maxRadius: halfRadius * scale,
    maxHeight: halfY * scale,
    count: n,
  };
}

export interface RoseOptions {
  /** include stem and leaves; off for bouquet heads */
  stem?: boolean;
  /** petal sampling density across and around each petal */
  petalU?: number;
  petalV?: number;
}

/**
 * Stylized 3D rose as a point cloud: 28 petals in five layered rings,
 * a stem, two leaves. Generated in z-up space, emitted as y-up world space.
 */
export function buildRose(options: RoseOptions = {}): RoseCloud {
  const withStem = options.stem ?? true;
  const petalU = options.petalU ?? PETAL_PU;
  const petalV = options.petalV ?? PETAL_PV;

  const px: number[] = [];
  const py: number[] = [];
  const pz: number[] = [];
  const nx: number[] = [];
  const ny: number[] = [];
  const nz: number[] = [];
  const tone: number[] = [];
  const mats: number[] = [];

  const emit = (
    gx: number,
    gy: number,
    gz: number,
    n0: number,
    n1: number,
    n2: number,
    mat: number,
    toneValue: number,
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

    for (let iu = 0; iu < petalU; iu++) {
      const u = (iu + 1) / petalU;
      for (let iv = 0; iv < petalV; iv++) {
        const v = -1 + (2 * (iv + 0.5)) / petalV;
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
        if (nX * (p[0] / rl) + nY * (p[1] / rl) + nZ * 0.6 < 0) {
          nX = -nX;
          nY = -nY;
          nZ = -nZ;
        }

        const rim = smoothstep(0.62, 0.98, Math.abs(v));
        const tipness = smoothstep(0.86, 1, u);
        const engrave = (1 - 0.5 * rim) * (1 - 0.32 * tipness);
        const radial = Math.sqrt(p[0] * p[0] + p[1] * p[1]);
        const ao = 0.42 + 0.58 * Math.min(1, radial / 1.3);

        emit(p[0], p[1], p[2], nX, nY, nZ, 0, ao * engrave);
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
    });
  }

  if (!withStem) {
    return finalizeCloud(px, py, pz, nx, ny, nz, tone, mats);
  }

  // ---- stem ---------------------------------------------------------------
  for (let s = 0; s < STEM_SEG; s++) {
    const f = s / (STEM_SEG - 1);
    const sx = 0.11 * Math.sin(f * 2.1) - 0.01;
    const sy = 0.08 * Math.cos(f * 1.7) - 0.04;
    const sz = -0.28 - 2.0 * f;
    const thick = 0.055 * (1 - 0.32 * f);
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
  ) => {
    const ca = Math.cos(angle);
    const sa = Math.sin(angle);
    for (let iu = 0; iu < LEAF_U; iu++) {
      const u = (iu + 1) / LEAF_U;
      const profile = Math.sin(Math.PI * Math.pow(u, 0.85));
      for (let iv = 0; iv < LEAF_V; iv++) {
        const v = -1 + (2 * (iv + 0.5)) / LEAF_V;
        const along = u * length;
        const side = v * width * profile;
        const blade = -0.16 * length * v * v * profile;
        const arch = 0.24 * length * Math.sin(Math.PI * u * 0.9);
        const fall = -0.2 * length * Math.pow(u, 2);
        const rim = smoothstep(0.55, 1, Math.abs(v));
        emit(
          bx + ca * along - sa * side,
          by + sa * along + ca * side,
          bz + arch + blade + fall,
          0,
          0,
          1,
          2,
          0.82 * (1 - 0.45 * rim),
        );
      }
    }
  };

  leaf(0.02, 0.02, -1.15, 0.6, 0.95, 0.2);
  leaf(-0.02, -0.02, -1.62, 3.5, 0.78, 0.17);

  return finalizeCloud(px, py, pz, nx, ny, nz, tone, mats);
}

/**
 * Leaf collar and gathered stem bundle that sits under a bouquet: leaves fan
 * outward and arch up, stems converge to a single binding point.
 */
export function buildFoliage(): RoseCloud {
  const px: number[] = [];
  const py: number[] = [];
  const pz: number[] = [];
  const nx: number[] = [];
  const ny: number[] = [];
  const nz: number[] = [];
  const tone: number[] = [];
  const mats: number[] = [];

  const emit = (
    gx: number,
    gy: number,
    gz: number,
    n0: number,
    n1: number,
    n2: number,
    mat: number,
    toneValue: number,
  ) => {
    px.push(gx);
    py.push(gz);
    pz.push(gy);
    nx.push(n0);
    ny.push(n2);
    nz.push(n1);
    tone.push(toneValue);
    mats.push(mat);
  };

  // ---- stems: three short stalks converging to a binding point ------------
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2 + 0.4;
    const topX = Math.cos(a) * 0.26;
    const topY = Math.sin(a) * 0.26;
    for (let s = 0; s < 30; s++) {
      const f = s / 29;
      const pinch = (1 - f) * (1 - f);
      const sx = topX * pinch;
      const sy = topY * pinch;
      const sz = -1.35 * f;
      const thick = 0.062 * (1 - 0.4 * f);
      for (let r = 0; r < 7; r++) {
        const ang = (r / 7) * Math.PI * 2;
        emit(
          sx + Math.cos(ang) * thick,
          sy + Math.sin(ang) * thick,
          sz,
          Math.cos(ang),
          Math.sin(ang),
          0,
          1,
          0.58,
        );
      }
    }
  }

  // ---- leaf collar -------------------------------------------------------
  const leaf = (
    angle: number,
    baseR: number,
    bz: number,
    length: number,
    width: number,
    tilt: number,
  ) => {
    const ca = Math.cos(angle);
    const sa = Math.sin(angle);
    const bx = ca * baseR;
    const by = sa * baseR;
    for (let iu = 0; iu < LEAF_U; iu++) {
      const u = (iu + 1) / LEAF_U;
      const profile = Math.sin(Math.PI * Math.pow(u, 0.85));
      for (let iv = 0; iv < LEAF_V; iv++) {
        const v = -1 + (2 * (iv + 0.5)) / LEAF_V;
        const along = u * length;
        const side = v * width * profile;
        const arch = tilt * length * Math.sin(Math.PI * u * 0.85);
        const fall = -0.24 * length * u * u;
        const blade = -0.15 * length * v * v * profile;
        const rim = smoothstep(0.55, 1, Math.abs(v));
        emit(
          bx + ca * along - sa * side,
          by + sa * along + ca * side,
          bz + arch + fall + blade,
          0,
          0,
          1,
          2,
          0.84 * (1 - 0.42 * rim),
        );
      }
    }
  };

  const lengths = [0.92, 0.74, 0.98, 0.8, 0.9, 0.72, 0.96, 0.78];
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2 + 0.32;
    leaf(
      angle,
      0.16 + (i % 2) * 0.06,
      -0.3 - (i % 3) * 0.1,
      lengths[i],
      0.18,
      0.46,
    );
  }

  return finalizeCloud(px, py, pz, nx, ny, nz, tone, mats);
}
