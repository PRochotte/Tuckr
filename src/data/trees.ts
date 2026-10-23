// Full progression trees for the high-level skills. Each tree is a curated set of exercises; its
// edges are the catalogue's easier -> harder links between them, laid out in steps (longest path).
import type { SQLiteDatabase } from 'expo-sqlite';

import { availableAt } from './programs';
import type { Exercise } from './types';
import { t as tr } from '@/i18n';

export type SkillTree = { slug: string; readonly name: string; goal: string; nodes: string[] };

// name: [français, English], read in the current language
const t = (slug: string, names: [string, string], nodes: string[], goal = nodes[nodes.length - 1]): SkillTree => ({
  slug,
  get name() {
    return tr(...names);
  },
  goal: `ex.${goal}`,
  nodes: nodes.map((n) => `ex.${n}`),
});

export const SKILL_TREES: SkillTree[] = [
  t('front-lever', ['Front lever', 'Front lever'], ['dead-hang', 'scapular-pull', 'tuck-front-lever', 'tuck-front-lever-row', 'adv-tuck-front-lever', 'front-lever-raise', 'one-leg-front-lever', 'straddle-front-lever', 'full-front-lever', 'front-lever-pull-up'], 'full-front-lever'),
  t('planche', ['Planche', 'Planche'], ['push-up', 'decline-push-up', 'planche-lean', 'pseudo-planche-push-up', 'frog-stand', 'tuck-planche', 'tuck-planche-push-up', 'adv-tuck-planche', 'straddle-planche', 'full-planche', 'planche-push-up', 'maltese'], 'full-planche'),
  t('back-lever', ['Back lever', 'Back lever'], ['shoulder-stretch-wall', 'german-hang', 'skin-the-cat', 'tuck-back-lever', 'adv-tuck-back-lever', 'straddle-back-lever', 'full-back-lever', 'hefesto'], 'full-back-lever'),
  t('human-flag', ['Drapeau humain', 'Human flag'], ['plank', 'side-plank', 'vertical-flag', 'tuck-flag', 'straddle-flag', 'human-flag']),
  t('muscle-up', ['Muscle-up', 'Muscle-up'], ['pull-up', 'dip', 'chest-to-bar', 'explosive-pull-up', 'straight-bar-dip', 'high-pull-up', 'jumping-muscle-up', 'negative-muscle-up', 'muscle-up', 'ring-muscle-up'], 'muscle-up'),
  t('handstand', ['Équilibre sur les mains', 'Handstand'], ['pike-push-up', 'frog-stand', 'wall-plank-hold', 'crow-pose', 'wall-handstand', 'handstand', 'handstand-walk', 'press-to-handstand', 'one-arm-handstand'], 'handstand'),
  t('hspu', ['Pompe en équilibre', 'Handstand push-up'], ['pike-push-up', 'elevated-pike-push-up', 'wall-hspu', 'deficit-hspu', 'handstand', 'freestanding-hspu']),
  t('one-arm-pull-up', ['Traction à un bras', 'One-arm pull-up'], ['pull-up', 'wide-pull-up', 'typewriter-pull-up', 'archer-pull-up', 'one-arm-negative', 'one-arm-pull-up']),
  t('one-arm-push-up', ['Pompe à un bras', 'One-arm push-up'], ['push-up', 'wide-push-up', 'diamond-push-up', 'typewriter-push-up', 'archer-push-up', 'one-arm-push-up']),
  t('iron-cross', ['Croix de fer', 'Iron cross'], ['bench-dip', 'dip', 'ring-dip', 'bulgarian-dip', 'iron-cross']),
  t('manna', ['V-sit et manna', 'V-sit and manna'], ['hollow-hold', 'hanging-leg-raise', 'tuck-l-sit', 'one-leg-l-sit', 'l-sit', 'pike-compression', 'v-sit', 'manna']),
  t('dragon-flag', ['Dragon flag', 'Dragon flag'], ['plank', 'hollow-hold', 'tuck-dragon-flag', 'dragon-flag']),
  t('pistol', ['Pistol squat', 'Pistol squat'], ['squat', 'lunge', 'cossack-squat', 'split-squat', 'bulgarian-split-squat', 'assisted-pistol', 'shrimp-squat', 'box-pistol', 'pistol-squat', 'advanced-shrimp', 'dragon-pistol'], 'pistol-squat'),
  t('explosive', ['Pompes explosives', 'Explosive push-ups'], ['push-up', 'explosive-push-up', 'clap-push-up', 'double-clap-push-up', 'superman-push-up']),
];

export type NodeStatus = 'mastered' | 'working' | 'open' | 'locked';
export type TreeNode = Pick<Exercise, 'id' | 'name' | 'difficulty' | 'category' | 'default_unit'> & {
  step: number; // 0 = first step
  parents: string[];
  status: NodeStatus;
  mastery: number;
  record: number | null;
  doable: boolean;
};

export const treesFor = (exerciseId: string) => SKILL_TREES.filter((tr) => tr.nodes.includes(exerciseId));

async function nodeRows(db: SQLiteDatabase, ids: string[]) {
  const marks = ids.map(() => '?').join(',');
  const rows = await db.getAllAsync<Pick<Exercise, 'id' | 'name' | 'difficulty' | 'category' | 'default_unit'> & { mastery: number | null; is_mastered: number | null; record: number | null }>(
    `select e.id, e.name, e.difficulty, e.category, e.default_unit, p.mastery, p.is_mastered,
       (select max(value) from personal_records r where r.exercise_id = e.id and r.metric <> 'load_kg') as record
     from exercises e left join exercise_progress p on p.exercise_id = e.id where e.id in (${marks})`,
    ...ids,
  );
  return new Map(rows.map((r) => [r.id, r]));
}

export async function getTree(db: SQLiteDatabase, slug: string) {
  const tree = SKILL_TREES.find((x) => x.slug === slug);
  if (!tree) return null;
  const rows = await nodeRows(db, tree.nodes);
  const ids = tree.nodes.filter((id) => rows.has(id));
  const inTree = new Set(ids);
  const edges = (await db.getAllAsync<{ easier_id: string; harder_id: string }>('select easier_id, harder_id from exercise_progressions')).filter(
    (e) => inTree.has(e.easier_id) && inTree.has(e.harder_id),
  );
  const parents = new Map(ids.map((id) => [id, edges.filter((e) => e.harder_id === id).map((e) => e.easier_id)]));
  // step = longest chain of easier exercises before it
  const step = new Map<string, number>();
  const depth = (id: string, seen: Set<string>): number => {
    if (step.has(id)) return step.get(id)!;
    if (seen.has(id)) return 0;
    seen.add(id);
    const d = Math.max(-1, ...parents.get(id)!.map((p) => depth(p, seen))) + 1;
    step.set(id, d);
    return d;
  };
  ids.forEach((id) => depth(id, new Set()));
  const available = await availableAt(db, null);
  const mastered = (id: string) => (rows.get(id)?.is_mastered ?? 0) === 1;
  const nodes: TreeNode[] = ids.map((id) => {
    const r = rows.get(id)!;
    const ps = parents.get(id)!;
    const status: NodeStatus = mastered(id)
      ? 'mastered'
      : r.mastery != null || r.record != null
        ? 'working'
        : ps.length === 0 || ps.some(mastered)
          ? 'open'
          : 'locked';
    return {
      id,
      name: r.name,
      difficulty: r.difficulty,
      category: r.category,
      default_unit: r.default_unit,
      step: step.get(id)!,
      parents: ps,
      status,
      mastery: r.mastery ?? 0,
      record: r.record,
      doable: available.has(id),
    };
  });
  return { tree, nodes, edges };
}

export async function treeSummaries(db: SQLiteDatabase) {
  const rows = await nodeRows(db, [...new Set(SKILL_TREES.flatMap((x) => x.nodes))]);
  return SKILL_TREES.map((tree) => {
    const nodes = tree.nodes.filter((id) => rows.has(id));
    return {
      tree,
      total: nodes.length,
      mastered: nodes.filter((id) => rows.get(id)?.is_mastered === 1).length,
      started: nodes.filter((id) => rows.get(id)?.mastery != null || rows.get(id)?.record != null).length,
      goalMastered: rows.get(tree.goal)?.is_mastered === 1,
    };
  });
}
