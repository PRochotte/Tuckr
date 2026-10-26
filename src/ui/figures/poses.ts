// Start (a) and end (b) pose of every bundled exercise, side view facing right unless `front`.
// Holds have a single pose. Values are hand-tuned in the 120 x 108 box of rig.ts.
import { at, G, L, type Figure, type Limb, type P, type Prop, type Spec } from './rig';

const ik = (x: number, y: number, b: 1 | -1 = 1): Limb => ({ t: [x, y], b });
const hipBelow = (shoulder: P, torso: number): P => at(shoulder, -L.torso, torso);
const fig = (a: Spec, b?: Spec, props: Prop[] = [], front = false): Figure => ({ a, b, props, front });
const floor: Prop = { k: 'floor' };
const bar = (x = 60, y = 10): Prop => ({ k: 'bar', at: [x, y] });
const ring: Prop[] = [{ k: 'ring', joint: 'hand' }];
const plate = (r = 7, joint: 'hand' | 'hand2' | 'shoulder' | 'hip' = 'hand'): Prop => ({ k: 'plate', joint, r });

// ---- bases
const stand = (o: Partial<Spec> = {}): Spec => ({ hip: [60, 65], torso: -90, arm: [95, 88], leg: [90, 90], ...o });
const squatLow = (o: Partial<Spec> = {}): Spec => ({ hip: [46, 82], torso: -58, arm: [-5, -5], leg: ik(60, G, -1), ...o });
// straight body from the feet at angle `beta`, hands on a target
const plank = (foot: P, beta: number, hand: P, b: 1 | -1 = 1, o: Partial<Spec> = {}): Spec => ({
  hip: at(foot, L.thigh + L.shin, beta),
  torso: beta,
  arm: ik(hand[0], hand[1], b),
  leg: ik(foot[0], foot[1]),
  ...o,
});
const kneePlank = (knee: P, beta: number, hand: P): Spec => ({ hip: at(knee, L.thigh, beta), torso: beta, arm: ik(hand[0], hand[1]), leg: [beta + 180, 195] });

const pushTop = (o: Partial<Spec> = {}) => plank([22, G], -25.8, [78, G], 1, o);
const pushLow = (o: Partial<Spec> = {}) => plank([22, G], -9, [78, G], 1, o);
const forearmPlank = (o: Partial<Spec> = {}) => plank([22, G], -13, [95, G], 1, { arm: [90, 0], ...o });
const pikeTop: Spec = { hip: [39.2, 67.2], torso: 39.6, head: 60, arm: ik(76, G), leg: ik(27, G) };
// head travels forward of the hands, the hips stay up
const pikeLow: Spec = { hip: [52, 71], torso: 46.5, head: 80, arm: ik(76, G), leg: ik(27, G) };

const hang = (o: Partial<Spec> = {}): Spec => ({ hip: [60, 63], torso: -90, arm: ik(60, 10), leg: [95, 95], ...o });
const pullTop = (o: Partial<Spec> = {}): Spec => ({ hip: hipBelow([52, 28], -95), torso: -95, head: -80, arm: ik(60, 10), leg: [100, 100], ...o });

const dipTop = (o: Partial<Spec> = {}): Spec => ({ hip: [55.5, 54.6], torso: -80, head: -85, arm: ik(60, 56), leg: [100, 150], ...o });
const dipLow = (o: Partial<Spec> = {}): Spec => ({ hip: [51, 69.6], torso: -65, arm: ik(60, 56), leg: [110, 160], ...o });
const pbars: Prop = { k: 'pbars', y: 58.5, x1: 30, x2: 92 };

const planche = (torso: number, leg: Limb, leg2?: Limb, shoulder: P = [70.1, 76]): Spec => ({
  hip: hipBelow(shoulder, torso),
  torso,
  head: torso / 2,
  arm: ik(60, G),
  leg,
  leg2,
});
const hs = (o: Partial<Spec> = {}): Spec => ({ hip: [60, 48], torso: 90, arm: ik(60, G), leg: [-90, -90], ...o });

const fl = (leg: Limb, leg2?: Limb, o: Partial<Spec> = {}): Spec => ({ hip: [50, 36], torso: 0, head: 0, arm: ik(72, 10), leg, leg2, ...o });
const flPulled = (leg: Limb, leg2?: Limb): Spec => fl(leg, leg2, { hip: [48, 26], arm: ik(72, 10, 1) });
const bl = (leg: Limb, leg2?: Limb): Spec => ({ hip: [46, 34], torso: 0, head: 0, arm: ik(56, 10), leg, leg2 });
const germanHang: Spec = { hip: hipBelow([70, 34], -85), torso: -85, arm: ik(56, 10), leg: [95, 95] };
const flag = (leg: Limb, leg2?: Limb): Spec => ({ hip: [72, 40], torso: 180, head: -100, arm: ik(26, 28), arm2: ik(26, 58), leg, leg2 });
const pole: Prop = { k: 'pole', x: 26 };

const lsit = (leg: Limb, leg2?: Limb): Spec => ({ hip: [56, 88], torso: -83.4, arm: ik(60, 89), leg, leg2 });
const parallettes: Prop = { k: 'parallettes', x: 60 };
const hollow = (tilt = 0): Spec => ({ hip: [60, 96], torso: 192 + tilt, head: 192 + tilt, arm: [192 + tilt, 192 + tilt], leg: [-12 + tilt, -12 + tilt] });

const lungeHigh: Spec = { hip: [56, 66], torso: -90, arm: [95, 88], leg: ik(74, G, -1), leg2: ik(38, G, -1) };
const lungeLow = (o: Partial<Spec> = {}): Spec => ({ hip: [56, 82], torso: -90, arm: [95, 88], leg: ik(74, G, -1), leg2: ik(36, G, -1), ...o });
const pistolLow = (o: Partial<Spec> = {}): Spec => ({ hip: [52, 90], torso: -60, arm: [-5, -5], leg: ik(60, G, -1), leg2: [-2, -2], ...o });
const bridgeLow: Spec = { hip: [50, 98], torso: 180, head: 180, arm: [5, 0], leg: ik(74, G, -1) };
const bridgeHigh = (o: Partial<Spec> = {}): Spec => ({ hip: [52, 80], torso: 145.3, head: 160, arm: [15, 0], leg: ik(74, G, -1), ...o });
const hinge = (o: Partial<Spec> = {}): Spec => ({ hip: [46, 70], torso: -20, arm: [90, 90], leg: ik(58, G, -1), ...o });
const quad = (torso: number, head: number): Spec => ({ hip: [44, 83], torso, head, arm: ik(70, G), leg: [90, 180] });

export const FIGURES: Record<string, Figure> = {
  // ---- push
  'wall-push-up': fig(plank([30, G], -68, [78, 44]), plank([30, G], -60, [78, 44]), [floor, { k: 'wall', x: 80.5 }]),
  'incline-push-up': fig(plank([22, G], -53.8, [60, 78]), plank([22, G], -40, [60, 78]), [floor, { k: 'box', x: 48, y: 80.5, w: 30 }]),
  'knee-push-up': fig(kneePlank([40, G], -37.8, [75, G]), kneePlank([40, G], -12, [75, G]), [floor]),
  'push-up': fig(pushTop(), pushLow(), [floor]),
  'wide-push-up': fig(pushTop(), pushLow(), [floor]),
  'diamond-push-up': fig(pushTop(), pushLow(), [floor]),
  'decline-push-up': fig(plank([20, 78], -3.7, [82, G]), plank([20, 78], 10, [82, G]), [floor, { k: 'box', x: 6, y: 80.5, w: 26 }]),
  'archer-push-up': fig(pushTop({ arm2: ik(106, G) }), pushLow({ arm2: ik(106, G) }), [floor]),
  'typewriter-push-up': fig(pushLow({ arm2: ik(106, G) }), pushLow({ arm: ik(106, G), arm2: ik(78, G) }), [floor]),
  'pseudo-planche-push-up': fig(plank([22, G], -24, [66, G]), plank([22, G], -10, [66, G]), [floor]),
  'one-arm-push-up': fig(pushTop({ arm2: [160, 200] }), pushLow({ arm2: [175, 210] }), [floor]),
  'pike-push-up': fig(pikeTop, pikeLow, [floor]),
  'explosive-push-up': fig(pushLow(), plank([22, G], -30, [78, G], 1, { arm: [105, 75] }), [floor]),
  'clap-push-up': fig(pushLow(), plank([22, G], -31, [78, G], 1, { arm: [110, 40] }), [floor]),
  'double-clap-push-up': fig(pushLow(), plank([22, G], -33, [78, G], 1, { arm: [120, 20] }), [floor]),
  'superman-push-up': fig(pushLow(), plank([22, 84], -12, [78, G], 1, { arm: [-12, -12] }), [floor]),
  'hindu-push-up': fig(pikeTop, { hip: [60, 95], torso: -50, head: -70, arm: ik(80, G), leg: ik(22, G) }, [floor]),
  'spiderman-push-up': fig(pushTop(), pushLow({ leg: [-5, 160] }), [floor]),
  'ring-push-up': fig(plank([22, G], -25.8, [78, 92]), plank([22, G], -9, [78, 92]), [floor, ...ring]),
  'tiger-bend-push-up': fig(plank([5, G], -13, [78, G], 1, { arm: [90, 0] }), plank([5, G], -21, [78, G]), [floor]),
  // ---- planche
  'planche-lean': fig(plank([12, G], -25, [58, G]), undefined, [floor]),
  'frog-stand': fig({ hip: [52, 66], torso: 41.6, head: 30, arm: ik(60, G), leg: [55, 200] }, undefined, [floor]),
  'crow-pose': fig({ hip: [54, 60], torso: 50, head: 35, arm: ik(60, G), leg: [60, 200] }, undefined, [floor]),
  'tuck-planche': fig(planche(20, [40, 170]), undefined, [floor]),
  'adv-tuck-planche': fig(planche(5, [90, 180]), undefined, [floor]),
  'straddle-planche': fig(planche(0, [184, 184], [176, 176]), undefined, [floor]),
  'full-planche': fig(planche(0, [180, 180]), undefined, [floor]),
  'tuck-planche-push-up': fig(planche(20, [40, 170]), planche(20, [40, 170], undefined, [74, 87]), [floor]),
  'planche-push-up': fig(planche(0, [180, 180]), planche(0, [180, 180], undefined, [74, 88]), [floor]),
  maltese: fig({ hip: [50, 90], torso: 0, head: 0, arm: ik(48, G), leg: [180, 180] }, undefined, [floor]),
  // ---- handstand
  'wall-plank-hold': fig({ hip: [56.5, 48.7], torso: 100, head: 100, arm: ik(48, G), leg: [-80, -80] }, undefined, [floor, { k: 'wall', x: 66.5 }]),
  'wall-handstand': fig(hs(), undefined, [floor, { k: 'wall', x: 66.5 }]),
  handstand: fig(hs(), undefined, [floor]),
  'elevated-pike-push-up': fig(
    { hip: [52, 56], torso: 60, head: 75, arm: ik(74, G), leg: ik(22, 78) },
    { hip: [54, 60], torso: 72, head: 85, arm: ik(74, G), leg: ik(22, 78) },
    [floor, { k: 'box', x: 8, y: 80.5, w: 26 }],
  ),
  'wall-hspu': fig(hs(), hs({ hip: [60, 62] }), [floor, { k: 'wall', x: 66.5 }]),
  'deficit-hspu': fig(hs({ hip: [60, 37], arm: ik(60, 90) }), hs({ hip: [60, 52], arm: ik(60, 90) }), [floor, { k: 'wall', x: 66.5 }, parallettes]),
  'freestanding-hspu': fig(hs(), hs({ hip: [60, 62] }), [floor]),
  'handstand-walk': fig(hs({ arm2: ik(70, 94) }), hs({ arm: ik(70, 94), arm2: ik(60, G) }), [floor]),
  'press-to-handstand': fig({ hip: [64.3, 48.2], torso: 95, arm: ik(60, G), leg: [70, 70] }, hs(), [floor]),
  'one-arm-handstand': fig(hs({ arm2: [0, 0] }), undefined, [floor]),
  // ---- dips
  'bench-dip': fig(
    { hip: [57, 75], torso: -90, arm: ik(54, 76), leg: ik(88, G, -1) },
    { hip: [58, 89], torso: -90, arm: ik(54, 76), leg: ik(88, G, -1) },
    [floor, { k: 'box', x: 24, y: 78.5, w: 32 }],
  ),
  dip: fig(dipTop(), dipLow(), [pbars]),
  'ring-dip': fig(dipTop(), dipLow(), ring),
  'straight-bar-dip': fig(
    { hip: hipBelow([64, 33], -70), torso: -70, arm: ik(60, 60), leg: [100, 140] },
    { hip: [48.1, 68.7], torso: -40, arm: ik(60, 60), leg: [120, 160] },
    [bar(60, 60)],
  ),
  'korean-dip': fig(
    { hip: [58.3, 58.9], torso: -95, arm: ik(52, 60, -1), leg: [70, 150] },
    { hip: [56, 77], torso: -75, arm: ik(52, 60), leg: [60, 140] },
    [bar(52, 60)],
  ),
  'impossible-dip': fig({ hip: [60, 68], torso: -90, arm: [90, 0], leg: [100, 150] }, dipTop(), [pbars]),
  'bulgarian-dip': fig(dipTop(), dipLow({ hip: [50, 74] }), ring),
  'iron-cross': fig({ hip: [60, 58], torso: -90, arm: [180, 180], arm2: [0, 0], leg: [90, 90] }, undefined, [...ring, { k: 'ring', joint: 'hand2' }], true),
  // ---- pull
  'dead-hang': fig(hang(), undefined, [bar()]),
  'scapular-pull': fig(hang(), hang({ hip: [60, 61] }), [bar()]),
  'australian-row': fig(plank([20, G], -13.1, [80, 60]), plank([20, G], -30.5, [80, 60]), [floor, bar(80, 60)]),
  'table-row': fig(plank([20, G], -13.1, [80, 60]), plank([20, G], -30.5, [80, 60]), [floor, bar(80, 60)]),
  'door-row': fig(plank([30, G], -68, [78, 44]), plank([30, G], -60, [78, 44]), [floor, { k: 'wall', x: 80.5 }]),
  'ring-row': fig(plank([20, G], -13.1, [80, 60]), plank([20, G], -30.5, [80, 60]), [floor, ...ring]),
  'negative-pull-up': fig(pullTop(), hang(), [bar()]),
  'band-pull-up': fig(hang(), pullTop(), [bar(), { k: 'band', from: [60, 10], joint: 'foot' }]),
  'pull-up': fig(hang(), pullTop(), [bar()]),
  'chin-up': fig(hang(), pullTop(), [bar()]),
  'commando-pull-up': fig(hang(), pullTop(), [bar()]),
  'l-sit-pull-up': fig(hang({ leg: [0, 0] }), pullTop({ leg: [-5, -5] }), [bar()]),
  'archer-pull-up': fig(
    { hip: [62, 56], torso: -90, arm: ik(44, 10, -1), arm2: ik(80, 10), leg: [90, 90] },
    { hip: [48, 44], torso: -90, arm: ik(44, 10, -1), arm2: ik(80, 10), leg: [90, 90] },
    [{ k: 'barLine', y: 10, x1: 24, x2: 96 }],
    true,
  ),
  'typewriter-pull-up': fig(
    { hip: [48, 44], torso: -90, arm: ik(44, 10, -1), arm2: ik(80, 10), leg: [90, 90] },
    { hip: [76, 44], torso: -90, arm: ik(44, 10, -1), arm2: ik(80, 10), leg: [90, 90] },
    [{ k: 'barLine', y: 10, x1: 24, x2: 96 }],
    true,
  ),
  'wide-pull-up': fig(
    { hip: [60, 56], torso: -90, arm: ik(40, 10, -1), arm2: ik(80, 10), leg: [90, 90] },
    { hip: [60, 44], torso: -90, arm: ik(40, 10, -1), arm2: ik(80, 10), leg: [90, 90] },
    [{ k: 'barLine', y: 10, x1: 24, x2: 96 }],
    true,
  ),
  'chest-to-bar': fig(hang(), { hip: hipBelow([60, 17], -100), torso: -100, head: -80, arm: ik(60, 10), leg: [110, 110] }, [bar()]),
  'explosive-pull-up': fig(hang(), pullTop({ hip: hipBelow([56, 21], -95), arm: ik(62, 2) }), [bar()]),
  'high-pull-up': fig(hang(), { hip: hipBelow([60, 18], -95), torso: -95, head: -80, arm: ik(60, 10), leg: [100, 100] }, [bar()]),
  'one-arm-negative': fig(pullTop({ arm2: [100, 95] }), hang({ arm2: [95, 90] }), [bar()]),
  'one-arm-pull-up': fig(hang({ arm2: [95, 90] }), pullTop({ arm2: [100, 95] }), [bar()]),
  'muscle-up': fig(
    { hip: [60, 99], torso: -90, arm: ik(60, 46), leg: [-10, 80] },
    { hip: [55, 44], torso: -80, head: -85, arm: ik(60, 46), leg: [100, 100] },
    [bar(60, 46)],
  ),
  'jumping-muscle-up': fig(
    { hip: [60, 99], torso: -90, arm: ik(60, 46), leg: [80, 100] },
    { hip: [55, 44], torso: -80, head: -85, arm: ik(60, 46), leg: [100, 100] },
    [bar(60, 46)],
  ),
  'negative-muscle-up': fig(
    { hip: [55, 44], torso: -80, head: -85, arm: ik(60, 46), leg: [100, 100] },
    { hip: [60, 99], torso: -90, arm: ik(60, 46), leg: [-10, 80] },
    [bar(60, 46)],
  ),
  'ring-muscle-up': fig(
    { hip: [60, 99], torso: -90, arm: ik(60, 46), leg: [-10, 80] },
    { hip: [55, 44], torso: -80, head: -85, arm: ik(60, 46), leg: [100, 100] },
    ring,
  ),
  // ---- front lever
  'tuck-front-lever': fig(fl([-25, 175]), undefined, [bar(72)]),
  'adv-tuck-front-lever': fig(fl([-90, 180]), undefined, [bar(72)]),
  'one-leg-front-lever': fig(fl([180, 180], [-90, 180]), undefined, [bar(72)]),
  'straddle-front-lever': fig(fl([176, 176], [184, 184]), undefined, [bar(72)]),
  'full-front-lever': fig(fl([180, 180]), undefined, [bar(72)]),
  'front-lever-raise': fig({ hip: [72, 63], torso: -90, arm: ik(72, 10), leg: [90, 90] }, fl([180, 180]), [bar(72)]),
  'tuck-front-lever-row': fig(fl([-25, 175]), flPulled([-25, 175]), [bar(72)]),
  'front-lever-pull-up': fig(fl([180, 180]), flPulled([180, 180]), [bar(72)]),
  // ---- back lever
  'german-hang': fig(germanHang, undefined, [bar(56)]),
  'skin-the-cat': fig({ hip: [56, 63], torso: -90, arm: ik(56, 10), leg: [0, 90] }, germanHang, [bar(56)]),
  'tuck-back-lever': fig(bl([20, 160]), undefined, [bar(56)]),
  'adv-tuck-back-lever': fig(bl([90, 180]), undefined, [bar(56)]),
  'straddle-back-lever': fig(bl([176, 176], [184, 184]), undefined, [bar(56)]),
  'full-back-lever': fig(bl([180, 180]), undefined, [bar(56)]),
  hefesto: fig(germanHang, { hip: [66, 8], torso: -90, arm: ik(56, 10), leg: [80, 80] }, [bar(56)]),
  // ---- flag
  'side-plank': fig(forearmPlank({ arm: [90, 0], arm2: [-90, -90] }), undefined, [floor], true),
  'vertical-flag': fig({ hip: [40, 18], torso: 90, head: 150, arm: ik(26, 30), arm2: ik(26, 58), leg: [-90, -90] }, undefined, [pole], true),
  'tuck-flag': fig(flag([-130, 0]), undefined, [pole], true),
  'straddle-flag': fig(flag([-5, -5], [5, 5]), undefined, [pole], true),
  'human-flag': fig(flag([0, 0]), undefined, [pole], true),
  // ---- core
  plank: fig(forearmPlank(), undefined, [floor]),
  'dead-bug': fig(
    { hip: [64, 97], torso: 180, head: 180, arm: [-90, -90], leg: [-90, 0] },
    { hip: [64, 97], torso: 180, head: 180, arm: [-170, -170], arm2: [-90, -90], leg: [-10, -10], leg2: [-90, 0] },
    [floor],
  ),
  'hollow-hold': fig(hollow(), undefined, [floor]),
  'hollow-rock': fig(hollow(8), hollow(-8), [floor]),
  'arch-hold': fig({ hip: [60, 96], torso: 190, head: 200, arm: [200, 200], leg: [-10, -10] }, undefined, [floor]),
  'knee-raise': fig(hang(), hang({ leg: [0, 90] }), [bar()]),
  'hanging-leg-raise': fig(hang(), hang({ leg: [0, 0] }), [bar()]),
  'toes-to-bar': fig(hang(), { hip: hipBelow([60, 37], -70), torso: -70, arm: ik(60, 10), leg: [-75, -75] }, [bar()]),
  'windshield-wiper': fig(
    { hip: hipBelow([60, 37], -70), torso: -70, arm: ik(60, 10), leg: [-75, -75] },
    { hip: hipBelow([60, 37], -70), torso: -70, arm: ik(60, 10), leg: [-40, -40] },
    [bar()],
  ),
  'l-sit': fig(lsit([0, 0]), undefined, [floor, parallettes]),
  'tuck-l-sit': fig(lsit([-40, 80]), undefined, [floor, parallettes]),
  'one-leg-l-sit': fig(lsit([0, 0], [-40, 80]), undefined, [floor, parallettes]),
  'v-sit': fig({ hip: [61, 97], torso: -100, arm: ik(52, G), leg: [-45, -45] }, undefined, [floor]),
  manna: fig({ hip: [62, 90], torso: -160, head: -150, arm: ik(52, G), leg: [-75, -75] }, undefined, [floor]),
  'dragon-flag': fig(
    { hip: [64, 64], torso: 30.3, head: 20, arm: ik(104, 80, -1), leg: [210.3, 210.3] },
    { hip: [62, 74], torso: 9, head: 5, arm: ik(104, 80, -1), leg: [189, 189] },
    [floor, { k: 'box', x: 56, y: 82.5, w: 56 }],
  ),
  'tuck-dragon-flag': fig(
    { hip: [64, 64], torso: 30.3, head: 20, arm: ik(104, 80, -1), leg: [230, 130] },
    { hip: [62, 74], torso: 9, head: 5, arm: ik(104, 80, -1), leg: [200, 120] },
    [floor, { k: 'box', x: 56, y: 82.5, w: 56 }],
  ),
  'ab-wheel-rollout': fig(
    { hip: [45, 83], torso: -40, arm: ik(70, 95), leg: [106, 180] },
    { hip: [58, 92], torso: -8, arm: ik(108, 96), leg: [156, 180] },
    [floor, { k: 'wheel', joint: 'hand' }],
  ),
  'standing-ab-wheel': fig(
    { hip: [44, 64], torso: 50, arm: ik(66, 96), leg: ik(30, G) },
    { hip: [57, 95], torso: -3, arm: ik(110, 96), leg: ik(22, G) },
    [floor, { k: 'wheel', joint: 'hand' }],
  ),
  'pike-compression': fig(
    { hip: [50, 98], torso: -95, arm: ik(64, 99), leg: [0, 0] },
    { hip: [50, 98], torso: -95, arm: ik(64, 99), leg: [-12, -12] },
    [floor],
  ),
  // ---- legs
  squat: fig(stand({ arm: [5, 0] }), squatLow(), [floor]),
  'deep-squat-hold': fig({ hip: [52, 92], torso: -70, arm: [70, 60], leg: ik(60, G, -1) }, undefined, [floor]),
  lunge: fig(lungeHigh, lungeLow(), [floor]),
  'split-squat': fig(lungeHigh, lungeLow(), [floor]),
  'bulgarian-split-squat': fig(
    { hip: [58, 66], torso: -90, arm: [95, 88], leg: ik(74, G, -1), leg2: ik(34, 78, -1) },
    { hip: [56, 84], torso: -90, arm: [95, 88], leg: ik(76, G, -1), leg2: ik(34, 78, -1) },
    [floor, { k: 'box', x: 16, y: 80.5, w: 24 }],
  ),
  'jump-squat': fig(squatLow(), stand({ hip: [60, 56], arm: [-80, -80] }), [floor]),
  'shrimp-squat': fig(
    stand({ leg2: [100, 200], arm: [0, 0], arm2: ik(41, 77) }),
    { hip: [50, 84], torso: -60, arm: [-10, -10], arm2: ik(28, 95), leg: ik(62, G, -1), leg2: [110, 200] },
    [floor],
  ),
  'advanced-shrimp': fig(
    stand({ leg2: [100, 200], arm: [0, 0] }),
    { hip: [50, 84], torso: -60, arm: [-10, -10], leg: ik(62, G, -1), leg2: [110, 225] },
    [floor],
  ),
  'pistol-squat': fig(stand({ leg2: [70, 70], arm: [0, 0] }), pistolLow(), [floor]),
  'assisted-pistol': fig(stand({ leg2: [70, 70], arm: ik(100, 50) }), pistolLow({ arm: ik(100, 66) }), [floor, { k: 'pole', x: 101 }]),
  'box-pistol': fig(stand({ leg2: [70, 70], arm: [0, 0] }), pistolLow({ hip: [44, 80], torso: -65, leg2: [-5, -5] }), [floor, { k: 'box', x: 20, y: 82.5, w: 26 }]),
  'dragon-pistol': fig(stand({ leg2: [120, 150], arm: [0, 0] }), pistolLow({ leg2: [160, 100] }), [floor]),
  'nordic-curl': fig(
    { hip: [50, 83], torso: -90, arm: [95, 90], leg: [90, 180] },
    { hip: [63.8, 89.4], torso: -40, arm: [60, 70], leg: [140, 180] },
    [floor],
  ),
  'natural-leg-extension': fig(
    { hip: [50, 83], torso: -90, arm: [95, 90], leg: [90, 180] },
    { hip: [41, 85.4], torso: -120, arm: [-20, -20], leg: [60, 180] },
    [floor],
  ),
  'glute-bridge': fig(bridgeLow, bridgeHigh(), [floor]),
  'single-leg-glute-bridge': fig({ ...bridgeLow, leg2: [-10, -10] }, bridgeHigh({ leg2: [-25, -25] }), [floor]),
  'calf-raise': fig(stand(), stand({ hip: [60, 60], toe: 50 }), [floor]),
  'single-leg-calf-raise': fig(stand({ leg2: [100, 150] }), stand({ hip: [60, 60], toe: 50, leg2: [100, 150] }), [floor]),
  'wall-sit': fig({ hip: [40, 83], torso: -90, arm: [90, 90], leg: [0, 90] }, undefined, [floor, { k: 'wall', x: 33 }]),
  'step-up': fig(
    { hip: [52, 65], torso: -90, arm: [95, 88], leg: [90, 90], leg2: ik(74, 76, -1) },
    { hip: [72, 41], torso: -90, arm: [95, 88], leg: ik(74, 76, -1), leg2: [110, 150] },
    [floor, { k: 'box', x: 62, y: 78.5, w: 34 }],
  ),
  'cossack-squat': fig(
    { hip: [64, 66], torso: -90, arm: [100, 95], arm2: [80, 85], leg: ik(46, G), leg2: ik(82, G) },
    { hip: [56, 86], torso: -85, arm: [30, 10], arm2: [10, 0], leg: ik(38, G), leg2: ik(94, G) },
    [floor],
    true,
  ),
  'jump-lunge': fig(lungeLow(), lungeLow({ leg: ik(36, G, -1), leg2: ik(74, G, -1) }), [floor]),
  'box-jump': fig(
    squatLow({ hip: [22, 82], leg: ik(36, G, -1), arm: [150, 150] }),
    stand({ hip: [84, 34], arm: [0, 0], leg: [90, 90] }),
    [floor, { k: 'box', x: 66, y: 72.5, w: 34 }],
  ),
  'broad-jump': fig(squatLow({ hip: [26, 82], leg: ik(40, G, -1), arm: [150, 150] }), { hip: [84, 60], torso: -70, arm: [-30, -30], leg: [20, 100] }, [floor]),
  'sissy-squat': fig(stand({ arm: [0, 0] }), { hip: [64.4, 73.7], torso: -115, arm: [-10, -10], leg: [65, 137.5], toe: 0 }, [floor]),
  burpee: fig(stand({ arm: [-95, -95] }), pushTop(), [floor]),
  'burpee-pull-up': fig(stand({ arm: ik(60, 10) }), pullTop(), [floor, bar()]),
  // ---- weights
  'back-squat': fig(stand({ arm: [120, -60] }), squatLow({ arm: [120, -60] }), [floor, plate(8, 'shoulder')]),
  'goblet-squat': fig(stand({ arm: ik(66, 47) }), squatLow({ arm: ik(66, 68) }), [floor, plate(6)]),
  deadlift: fig({ hip: [46, 72], torso: -25, arm: [90, 90], leg: ik(60, G, -1) }, stand({ arm: [90, 90] }), [floor, plate(11)]),
  'romanian-deadlift': fig(stand({ arm: [90, 90] }), { hip: [44, 64], torso: -15, arm: [90, 90], leg: ik(58, G, -1) }, [floor, plate(8)]),
  'bench-press': fig(
    { hip: [40, 78], torso: 0, head: 0, arm: [-90, -90], leg: ik(26, G) },
    { hip: [40, 78], torso: 0, head: 0, arm: [175, -60], leg: ik(26, G) },
    [floor, { k: 'box', x: 34, y: 82.5, w: 66 }, plate(8)],
  ),
  'overhead-press': fig(stand({ arm: [110, -70] }), stand({ arm: [-90, -90] }), [floor, plate(7)]),
  'barbell-row': fig(hinge(), hinge({ arm: ik(62, 76) }), [floor, plate(9)]),
  'dumbbell-row': fig(
    { hip: [44, 66], torso: -12, arm: [90, 90], arm2: ik(90, 76), leg: ik(40, G), leg2: ik(52, G) },
    { hip: [44, 66], torso: -12, arm: ik(62, 70), arm2: ik(90, 76), leg: ik(40, G), leg2: ik(52, G) },
    [floor, { k: 'box', x: 74, y: 78.5, w: 32 }, plate(5)],
  ),
  'dumbbell-curl': fig(stand({ arm: [92, 90] }), stand({ arm: [92, -70] }), [floor, plate(5)]),
  'triceps-extension': fig(stand({ arm: [-92, -92] }), stand({ arm: [-92, 100] }), [floor, plate(6)]),
  'hip-thrust': fig(
    { hip: [52, 94], torso: -144, head: -150, arm: [30, 20], leg: ik(76, G, -1) },
    { hip: [56, 76], torso: 175.6, head: 175, arm: [30, 20], leg: ik(78, G, -1) },
    [floor, { k: 'box', x: 6, y: 80.5, w: 26 }, plate(7, 'hip')],
  ),
  'lat-pulldown': fig(
    { hip: [56, 80], torso: -95, arm: ik(56, 26), leg: [0, 90] },
    { hip: [56, 80], torso: -95, arm: ik(58, 42), leg: [0, 90] },
    [floor, { k: 'box', x: 42, y: 82.5, w: 28 }, { k: 'cable', joint: 'hand' }],
  ),
  'kettlebell-swing': fig({ hip: [46, 70], torso: -30, arm: [100, 100], leg: ik(58, G, -1) }, stand({ arm: [0, 0] }), [floor, plate(6)]),
  'farmer-walk': fig(
    stand({ arm: [90, 90], leg: ik(70, G, -1), leg2: ik(50, G, -1) }),
    stand({ arm: [90, 90], leg: ik(50, G, -1), leg2: ik(70, G, -1) }),
    [floor, plate(6)],
  ),
  // ---- mobility
  'cat-cow': fig(quad(-17, 40), quad(-22, -40), [floor]),
  'wrist-warmup': fig(quad(-17, 10), undefined, [floor]),
  'shoulder-dislocate': fig(stand({ arm: [-60, -60] }), stand({ arm: [-125, -125] }), [floor]),
  'pike-stretch': fig({ hip: [44, 98], torso: -20, head: -5, arm: [8, 8], leg: [0, 0] }, undefined, [floor]),
  'pancake-stretch': fig({ hip: [44, 98], torso: -15, head: -5, arm: [5, 5], leg: [0, 0], leg2: [-6, -6] }, undefined, [floor]),
  bridge: fig({ hip: [64, 64], torso: 150, head: 110, arm: ik(30, G), leg: ik(78, G, -1) }, undefined, [floor]),
  'middle-split': fig({ hip: [60, 97], torso: -90, arm: [120, 120], arm2: [60, 60], leg: [180, 180], leg2: [0, 0] }, undefined, [floor], true),
  'front-split': fig({ hip: [60, 97], torso: -90, arm: [100, 90], arm2: [80, 90], leg: [0, 0], leg2: [180, 180] }, undefined, [floor]),
  'shoulder-stretch-wall': fig({ hip: [48, 64], torso: 0, head: 0, arm: ik(98, 60), leg: [90, 90] }, undefined, [floor, { k: 'wall', x: 100.5 }]),
  'hip-flexor-stretch': fig({ hip: [56, 80], torso: -95, arm: [90, 90], leg: ik(76, G, -1), leg2: [123.7, 180] }, undefined, [floor]),
  // ---- cardio
  'jumping-jack': fig(
    { hip: [60, 65], torso: -90, arm: [100, 95], arm2: [80, 85], leg: [93, 93], leg2: [87, 87] },
    { hip: [60, 62], torso: -90, arm: [-140, -130], arm2: [-40, -50], leg: [112, 112], leg2: [68, 68] },
    [floor],
    true,
  ),
  'mountain-climber': fig(pushTop({ leg: [25, 150] }), pushTop({ leg2: [25, 150] }), [floor]),
  'jump-rope': fig(stand({ arm: [100, 30] }), stand({ hip: [60, 60], arm: [100, 30] }), [floor, { k: 'rope' }]),
  'high-knees': fig(
    stand({ arm: [60, -40], arm2: [130, 100], leg: [-10, 90] }),
    stand({ arm: [130, 100], arm2: [60, -40], leg2: [-10, 90] }),
    [floor],
  ),
  sprint: fig(
    { hip: [56, 62], torso: -78, arm: [130, 60], arm2: [60, -30], leg: [20, 100], leg2: [115, 160] },
    { hip: [56, 62], torso: -78, arm: [60, -30], arm2: [130, 60], leg: [115, 160], leg2: [20, 100] },
    [floor],
  ),
  'skater-jump': fig(
    { hip: [44, 70], torso: -80, arm: [20, 20], arm2: [140, 140], leg: ik(40, G, -1), leg2: [110, 150] },
    { hip: [76, 70], torso: -100, arm: [40, 40], arm2: [160, 160], leg: [70, 30], leg2: ik(80, G) },
    [floor],
    true,
  ),
};

// Custom exercises (or anything new) get a neutral picture for their category.
export const FALLBACK: Record<string, string> = {
  strength: 'push-up',
  skill: 'handstand',
  balance: 'handstand',
  flexibility: 'pike-stretch',
  cardio: 'jumping-jack',
  other: 'squat',
};
