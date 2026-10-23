// Stick-figure rig for the exercise illustrations (original artwork, drawn in code).
// Coordinates live in a 120 x 108 box, y down; angles are in degrees, 0 = right, 90 = down.
// A pose is a hip position, a torso angle and four limbs, each given either as two absolute
// segment angles or as an inverse-kinematics target for the hand / foot.

export type P = [number, number];
export type Limb = [number, number] | { t: P; b?: 1 | -1 };
export type Spec = {
  hip: P;
  torso: number; // direction hip -> shoulder
  head?: number; // direction shoulder -> head, defaults to the torso direction
  arm: Limb;
  arm2?: Limb; // far side, defaults to the near one
  leg: Limb;
  leg2?: Limb;
  toe?: number; // foot direction override (calf raises), otherwise square to the shin
};

export type Prop =
  | { k: 'floor' }
  | { k: 'bar'; at: P }
  | { k: 'barLine'; y: number; x1: number; x2: number }
  | { k: 'pbars'; y: number; x1: number; x2: number }
  | { k: 'box'; x: number; y: number; w: number }
  | { k: 'wall'; x: number }
  | { k: 'pole'; x: number }
  | { k: 'parallettes'; x: number }
  | { k: 'ring'; joint: 'hand' | 'hand2' }
  | { k: 'plate'; joint: Joint; r?: number }
  | { k: 'wheel'; joint: 'hand' }
  | { k: 'band'; from: P; joint: Joint }
  | { k: 'cable'; joint: 'hand' }
  | { k: 'rope' };

export type Figure = { a: Spec; b?: Spec; props?: Prop[]; front?: boolean };

export type Joint = 'hip' | 'shoulder' | 'head' | 'elbow' | 'hand' | 'elbow2' | 'hand2' | 'knee' | 'foot' | 'knee2' | 'foot2' | 'toe' | 'toe2';
export type Solved = Record<Joint, P>;

export const L = { upper: 14, fore: 13, torso: 26, neck: 9.5, head: 6, thigh: 18, shin: 18, toe: 6 };
export const G = 101; // ground contact height
export const FLOOR = 103.5;
export const W = 120;
export const H = 108;

const rad = (d: number) => (d * Math.PI) / 180;
export const at = (p: P, len: number, deg: number): P => [p[0] + len * Math.cos(rad(deg)), p[1] + len * Math.sin(rad(deg))];
const angle = (a: P, b: P) => (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;

// two-bone chain from `root`; an out-of-reach target gives a straight limb pointing at it
function chain(root: P, limb: Limb, l1: number, l2: number): [P, P] {
  if (Array.isArray(limb)) {
    const mid = at(root, l1, limb[0]);
    return [mid, at(mid, l2, limb[1])];
  }
  const dx = limb.t[0] - root[0];
  const dy = limb.t[1] - root[1];
  const d = Math.min(l1 + l2 - 0.01, Math.max(Math.abs(l1 - l2) + 0.01, Math.hypot(dx, dy)));
  const base = Math.atan2(dy, dx);
  const bend = Math.acos((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)) * (limb.b ?? 1);
  const mid: P = [root[0] + l1 * Math.cos(base + bend), root[1] + l1 * Math.sin(base + bend)];
  return [mid, [root[0] + d * Math.cos(base), root[1] + d * Math.sin(base)]];
}

export function solve(s: Spec): Solved {
  const shoulder = at(s.hip, L.torso, s.torso);
  const head = at(shoulder, L.neck, s.head ?? s.torso);
  const [elbow, hand] = chain(shoulder, s.arm, L.upper, L.fore);
  const [elbow2, hand2] = chain(shoulder, s.arm2 ?? s.arm, L.upper, L.fore);
  const [knee, foot] = chain(s.hip, s.leg, L.thigh, L.shin);
  const [knee2, foot2] = chain(s.hip, s.leg2 ?? s.leg, L.thigh, L.shin);
  const toe = at(foot, L.toe, s.toe ?? angle(knee, foot) - 90);
  const toe2 = at(foot2, L.toe, s.toe ?? angle(knee2, foot2) - 90);
  return { hip: s.hip, shoulder, head, elbow, hand, elbow2, hand2, knee, foot, knee2, foot2, toe, toe2 };
}

export function lerp(a: Solved, b: Solved, t: number): Solved {
  const out = {} as Solved;
  for (const k of Object.keys(a) as Joint[]) out[k] = [a[k][0] + (b[k][0] - a[k][0]) * t, a[k][1] + (b[k][1] - a[k][1]) * t];
  return out;
}

// Uniform scale + offset that keeps every pose and fixed prop inside the box (most figures need none).
export function fit(poses: Solved[], props: Prop[]): { s: number; tx: number; ty: number } {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  const add = (x: number, y: number, pad = 4) => {
    x0 = Math.min(x0, x - pad);
    x1 = Math.max(x1, x + pad);
    y0 = Math.min(y0, y - pad);
    y1 = Math.max(y1, y + pad);
  };
  for (const p of poses) {
    for (const [k, v] of Object.entries(p)) add(v[0], v[1], k === 'head' ? L.head + 3 : 4);
  }
  for (const p of props) {
    if (p.k === 'bar') add(p.at[0], p.at[1], 5);
    if (p.k === 'barLine' || p.k === 'pbars') {
      add(p.x1, p.y);
      add(p.x2, p.y);
    }
    if (p.k === 'box') {
      add(p.x, p.y, 1);
      add(p.x + p.w, p.y, 1);
    }
    if (p.k === 'floor') add(W / 2, FLOOR, 2);
  }
  const margin = 2;
  const hasFloor = props.some((p) => p.k === 'floor');
  if (x0 >= margin && y0 >= margin && x1 <= W - margin && y1 <= H - margin) {
    // standing on the floor: keep it at the bottom; hanging or held in the air: centre vertically
    return { s: 1, tx: 0, ty: hasFloor ? 0 : H / 2 - (y0 + y1) / 2 };
  }
  const s = Math.min(1, (W - 2 * margin) / (x1 - x0), (H - 2 * margin) / (y1 - y0));
  const tx = W / 2 - ((x0 + x1) / 2) * s;
  // keep the floor at the bottom; otherwise centre vertically
  const ty = hasFloor ? H - margin - y1 * s : H / 2 - ((y0 + y1) / 2) * s;
  return { s, tx, ty };
}
