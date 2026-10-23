import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { useLoad } from '@/data/hooks';
import { getTree, type NodeStatus, type TreeNode } from '@/data/trees';
import { radius, space, useTheme } from '@/theme/theme';
import { ExerciseFigure } from '@/ui/ExerciseFigure';
import { Card, ProgressBar, Row, Screen, Text } from '@/ui/primitives';

const NODE_H = 132;
const ROW_GAP = 34;
const GAP = 8;

const STATUS_LABEL: Record<NodeStatus, string> = {
  mastered: 'Maîtrisé',
  working: 'En cours',
  open: 'Accessible',
  locked: 'À débloquer',
};

// Rows by step; inside a row, nodes sit under the average position of their parents (fewer crossings).
function layout(nodes: TreeNode[], width: number) {
  const steps = Math.max(0, ...nodes.map((n) => n.step)) + 1;
  const rows: TreeNode[][] = Array.from({ length: steps }, () => []);
  for (const n of nodes) rows[n.step].push(n);
  const rel = new Map<string, number>();
  rows.forEach((row, s) => {
    if (s > 0) {
      const bary = (n: TreeNode) => {
        const ps = n.parents.filter((p) => rel.has(p));
        return ps.length ? ps.reduce((a, p) => a + rel.get(p)!, 0) / ps.length : 0.5;
      };
      row.sort((a, b) => bary(a) - bary(b));
    }
    row.forEach((n, i) => rel.set(n.id, (i + 0.5) / row.length));
  });
  const maxN = Math.max(1, ...rows.map((r) => r.length));
  const nodeW = Math.min(150, (width - GAP * (maxN - 1)) / maxN);
  const pos = new Map<string, { x: number; y: number }>();
  rows.forEach((row, s) =>
    row.forEach((n, i) => {
      const slot = width / row.length;
      pos.set(n.id, { x: slot * i + slot / 2 - nodeW / 2, y: s * (NODE_H + ROW_GAP) });
    }),
  );
  return { pos, nodeW, height: steps * (NODE_H + ROW_GAP) - ROW_GAP, rows };
}

export default function TreeScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { colors } = useTheme();
  const { data, error } = useLoad((d) => getTree(d, slug), [slug]);
  const [width, setWidth] = useState(0);
  if (error || data === null) return <Screen>{error ? <Text color="danger">Arbre introuvable.</Text> : null}</Screen>;
  if (!data) return <Screen>{null}</Screen>;

  const { tree, nodes, edges } = data;
  const goal = nodes.find((n) => n.id === tree.goal);
  const mastered = nodes.filter((n) => n.status === 'mastered').length;
  const { pos, nodeW, height } = layout(nodes, width || 1);
  const border: Record<NodeStatus, string> = { mastered: colors.success, working: colors.accent, open: colors.borderInput, locked: colors.border };

  return (
    <Screen edges={['bottom']}>
      <Stack.Screen options={{ title: tree.name }} />
      <Card>
        <Row style={{ alignItems: 'center' }}>
          <ExerciseFigure exerciseId={tree.goal} size={72} label={goal?.name} />
          <View style={{ flex: 1, gap: space[1] }}>
            <Text variant="lg">{tree.name}</Text>
            <Text variant="sm" color="textMuted">
              Objectif : {goal?.name ?? tree.name} · {nodes.length} étapes
            </Text>
            <ProgressBar value={nodes.length ? mastered / nodes.length : 0} label={`${mastered} sur ${nodes.length} étapes maîtrisées`} />
            <Text variant="xs" color="textMuted">
              {mastered} sur {nodes.length} maîtrisées
            </Text>
          </View>
        </Row>
      </Card>

      <Row wrap gap={3}>
        {(['mastered', 'working', 'open', 'locked'] as NodeStatus[]).map((s) => (
          <Row key={s} gap={1}>
            <View style={{ width: 12, height: 12, borderRadius: 3, borderWidth: 2, borderColor: border[s] }} />
            <Text variant="xs" color="textMuted">
              {STATUS_LABEL[s]}
            </Text>
          </Row>
        ))}
      </Row>
      <Text variant="sm" color="textMuted">
        Du plus facile (en haut) au plus dur. Une étape devient accessible quand tu maîtrises celle qui la précède. Touche une étape pour voir l’exercice.
      </Text>

      <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ height: width ? height : 0 }}>
        {width ? (
          <>
            <Svg width={width} height={height} style={{ position: 'absolute', left: 0, top: 0 }} pointerEvents="none">
              {edges.map((e) => {
                const a = pos.get(e.easier_id);
                const b = pos.get(e.harder_id);
                if (!a || !b) return null;
                const x1 = a.x + nodeW / 2;
                const y1 = a.y + NODE_H;
                const x2 = b.x + nodeW / 2;
                const y2 = b.y;
                const mid = (y1 + y2) / 2;
                const done = nodes.find((n) => n.id === e.easier_id)?.status === 'mastered';
                return (
                  <Path
                    key={`${e.easier_id}>${e.harder_id}`}
                    d={`M ${x1} ${y1} C ${x1} ${mid}, ${x2} ${mid}, ${x2} ${y2}`}
                    fill="none"
                    stroke={done ? colors.success : colors.borderInput}
                    strokeWidth={2}
                    opacity={done ? 1 : 0.6}
                  />
                );
              })}
            </Svg>
            {nodes.map((n) => {
              const p = pos.get(n.id)!;
              const unit = n.default_unit === 'seconds' ? 's' : 'rép.';
              return (
                <Pressable
                  key={n.id}
                  accessibilityRole="button"
                  accessibilityLabel={`Étape ${n.step + 1} : ${n.name}, ${STATUS_LABEL[n.status]}${n.doable ? '' : ', matériel manquant'}`}
                  onPress={() => router.push(`/exercise/${n.id}`)}
                  style={({ pressed }) => ({
                    position: 'absolute',
                    left: p.x,
                    top: p.y,
                    width: nodeW,
                    height: NODE_H,
                    padding: space[1],
                    gap: 2,
                    alignItems: 'center',
                    borderRadius: radius.md,
                    borderWidth: 2,
                    borderColor: border[n.status],
                    backgroundColor: pressed ? colors.surface2 : colors.surface,
                  })}>
                  {/* the card stays opaque so links behind it never show through; only its content is dimmed */}
                  <View style={{ alignItems: 'center', gap: 2, opacity: n.status === 'locked' ? 0.55 : 1 }}>
                    <ExerciseFigure exerciseId={n.id} category={n.category} size={Math.min(70, nodeW - 12)} />
                    <Text variant="xs" weight="600" center numberOfLines={2}>
                      {n.name}
                    </Text>
                    <Text variant="xs" color={n.status === 'mastered' ? 'success' : n.status === 'working' ? 'accentStrong' : 'textMuted'} center numberOfLines={1}>
                      {n.status === 'working' && n.record != null ? `Record ${n.record} ${unit}` : STATUS_LABEL[n.status]}
                      {n.doable ? '' : ' · matériel'}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </>
        ) : null}
      </View>
    </Screen>
  );
}
