import { Pause, Play } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, Pressable, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Polyline, Rect } from 'react-native-svg';

import { radius, useTheme } from '@/theme/theme';
import { FALLBACK, FIGURES } from './figures/poses';
import { fit, FLOOR, H, L, lerp, solve, W, type Figure, type P, type Prop, type Solved } from './figures/rig';
import { t as tr } from '@/i18n';

const STROKE = 5.5;
const FAR = -200; // off the top of the box: straps, walls and poles run out of view
const CYCLE_MS = 3200;

export function figureFor(exerciseId: string, category?: string | null): Figure {
  const slug = exerciseId.startsWith('ex.') ? exerciseId.slice(3) : exerciseId;
  return FIGURES[slug] ?? FIGURES[FALLBACK[category ?? 'other'] ?? 'squat'];
}

// 0 -> 1 -> 0 with short holds at both ends, eased
function phase(p: number) {
  const ease = (x: number) => (1 - Math.cos(Math.PI * x)) / 2;
  if (p < 0.15) return 0;
  if (p < 0.5) return ease((p - 0.15) / 0.35);
  if (p < 0.65) return 1;
  return 1 - ease((p - 0.65) / 0.35);
}

function useReduceMotion() {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((v) => alive && setReduce(v))
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);
  return reduce;
}

function useCycle(active: boolean) {
  const [t, setT] = useState(0);
  useEffect(() => {
    if (!active) return;
    const start = Date.now();
    let raf = requestAnimationFrame(function tick() {
      setT(phase(((Date.now() - start) % CYCLE_MS) / CYCLE_MS));
      raf = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(raf);
  }, [active]);
  return active ? t : 0;
}

const pts = (...ps: P[]) => ps.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');

function PropShape({ p, j, color, fill, accent }: { p: Prop; j: Solved; color: string; fill: string; accent: string }) {
  switch (p.k) {
    case 'floor':
      return <Line x1={-W} x2={2 * W} y1={FLOOR} y2={FLOOR} stroke={color} strokeWidth={2.5} strokeLinecap="round" />;
    case 'bar':
      // seen end-on it would be a dot hidden by the hands: drawn as a short bar in front of them
      return <Line x1={p.at[0] - 15} x2={p.at[0] + 15} y1={p.at[1]} y2={p.at[1]} stroke={color} strokeWidth={3.5} strokeLinecap="round" />;
    case 'barLine':
      return <Line x1={p.x1} x2={p.x2} y1={p.y} y2={p.y} stroke={color} strokeWidth={3.5} strokeLinecap="round" />;
    case 'pbars':
      return (
        <G>
          <Line x1={p.x1} x2={p.x2} y1={p.y} y2={p.y} stroke={color} strokeWidth={3.5} strokeLinecap="round" />
          <Line x1={p.x1 + 5} x2={p.x1 + 5} y1={p.y} y2={FLOOR} stroke={color} strokeWidth={2.5} />
          <Line x1={p.x2 - 5} x2={p.x2 - 5} y1={p.y} y2={FLOOR} stroke={color} strokeWidth={2.5} />
          <Line x1={-W} x2={2 * W} y1={FLOOR} y2={FLOOR} stroke={color} strokeWidth={2.5} />
        </G>
      );
    case 'box':
      return <Rect x={p.x} y={p.y} width={p.w} height={FLOOR - p.y} rx={2} fill={fill} stroke={color} strokeWidth={2} />;
    case 'wall':
      return <Line x1={p.x} x2={p.x} y1={FAR} y2={FLOOR} stroke={color} strokeWidth={3} />;
    case 'pole':
      return <Line x1={p.x} x2={p.x} y1={FAR} y2={FLOOR} stroke={color} strokeWidth={4} strokeLinecap="round" />;
    case 'parallettes':
      return (
        <G>
          <Line x1={p.x - 8} x2={p.x + 8} y1={91.5} y2={91.5} stroke={color} strokeWidth={3} strokeLinecap="round" />
          <Line x1={p.x - 6} x2={p.x - 6} y1={91.5} y2={FLOOR} stroke={color} strokeWidth={2} />
          <Line x1={p.x + 6} x2={p.x + 6} y1={91.5} y2={FLOOR} stroke={color} strokeWidth={2} />
        </G>
      );
    case 'ring': {
      const h = j[p.joint];
      return (
        <G>
          <Line x1={h[0]} x2={h[0]} y1={FAR} y2={h[1] - 4.5} stroke={color} strokeWidth={1.5} />
          <Circle cx={h[0]} cy={h[1]} r={4.5} fill="none" stroke={color} strokeWidth={2} />
        </G>
      );
    }
    case 'plate': {
      const h = j[p.joint];
      return <Circle cx={h[0]} cy={h[1]} r={p.r ?? 7} fill={color} opacity={0.85} />;
    }
    case 'wheel':
      return <Circle cx={j.hand[0]} cy={j.hand[1] + 2} r={5} fill={fill} stroke={color} strokeWidth={2.5} />;
    case 'band': {
      const h = j[p.joint];
      return <Line x1={p.from[0]} y1={p.from[1]} x2={h[0]} y2={h[1]} stroke={accent} strokeWidth={2} strokeDasharray="3 3" />;
    }
    case 'cable':
      return (
        <G>
          <Line x1={j.hand[0]} x2={j.hand[0]} y1={FAR} y2={j.hand[1]} stroke={color} strokeWidth={1.5} />
          <Line x1={j.hand[0] - 10} x2={j.hand[0] + 10} y1={j.hand[1]} y2={j.hand[1]} stroke={color} strokeWidth={3} strokeLinecap="round" />
        </G>
      );
    case 'rope':
      return (
        <Path
          d={`M ${pts(j.hand)} Q ${j.hand[0] + 6} ${j.foot[1] + 16} ${j.foot[0] - 22} ${j.hand[1] + 4}`}
          fill="none"
          stroke={accent}
          strokeWidth={1.8}
        />
      );
  }
}

// Original stick-figure drawing of an exercise. `animate` loops between the start and end
// positions (respecting the system "reduce motion" setting); otherwise the end position is shown.
export function ExerciseFigure({
  exerciseId,
  category,
  size = 64,
  animate = false,
  still = 'b',
  label,
}: {
  exerciseId: string;
  category?: string | null;
  size?: number;
  animate?: boolean;
  still?: 'a' | 'b'; // which position a still picture shows
  label?: string;
}) {
  const { colors } = useTheme();
  const reduce = useReduceMotion();
  const [paused, setPaused] = useState(false);
  const figure = figureFor(exerciseId, category);
  const solved = useMemo(() => ({ a: solve(figure.a), b: figure.b ? solve(figure.b) : null }), [figure]);
  const box = useMemo(() => fit(solved.b ? [solved.a, solved.b] : [solved.a], figure.props ?? []), [solved, figure]);
  const moving = animate && !!solved.b && !reduce;
  const t = useCycle(moving && !paused);
  const j = solved.b ? (moving ? lerp(solved.a, solved.b, t) : still === 'a' ? solved.a : solved.b) : solved.a;
  const inFront = (p: Prop) => p.k === 'plate' || p.k === 'wheel' || p.k === 'bar' || p.k === 'barLine';
  const back = figure.props?.filter((p) => !inFront(p)) ?? [];
  const front = figure.props?.filter(inFront) ?? [];
  const propColor = colors.borderInput;

  const limb = (a: P, b: P, c: P, color: string, opacity = 1) => (
    <Polyline points={pts(a, b, c)} fill="none" stroke={color} strokeWidth={STROKE} strokeLinecap="round" strokeLinejoin="round" opacity={opacity} />
  );
  const toe = (from: P, to: P, opacity = 1) =>
    figure.front ? null : <Line x1={from[0]} y1={from[1]} x2={to[0]} y2={to[1]} stroke={colors.text} strokeWidth={STROKE - 1.5} strokeLinecap="round" opacity={opacity} />;

  const drawing = (
    <Svg width={size} height={(size * H) / W} viewBox={`0 0 ${W} ${H}`}>
      <G transform={`translate(${box.tx.toFixed(2)},${box.ty.toFixed(2)}) scale(${box.s.toFixed(3)})`}>
        {back.map((p, i) => (
          <PropShape key={i} p={p} j={j} color={propColor} fill={colors.border} accent={colors.accent} />
        ))}
        {limb(j.hip, j.knee2, j.foot2, colors.text, 0.4)}
        {toe(j.foot2, j.toe2, 0.4)}
        {limb(j.shoulder, j.elbow2, j.hand2, colors.text, 0.4)}
        <Polyline points={pts(j.hip, j.shoulder)} stroke={colors.text} strokeWidth={STROKE + 1} strokeLinecap="round" />
        <Circle cx={j.head[0]} cy={j.head[1]} r={L.head} fill={colors.text} />
        {limb(j.hip, j.knee, j.foot, colors.text)}
        {toe(j.foot, j.toe)}
        {limb(j.shoulder, j.elbow, j.hand, colors.text)}
        {front.map((p, i) => (
          <PropShape key={i} p={p} j={j} color={propColor} fill={colors.border} accent={colors.accent} />
        ))}
      </G>
    </Svg>
  );

  const frame = { width: size, borderRadius: radius.md, backgroundColor: colors.surface2, overflow: 'hidden' as const };
  if (!moving) {
    return (
      <View accessible accessibilityRole="image" accessibilityLabel={label ?? tr('Illustration de l’exercice', 'Exercise illustration')} style={frame}>
        {drawing}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={paused ? tr('Relancer l’animation', 'Play the animation') : tr('Mettre l’animation en pause', 'Pause the animation')}
      accessibilityHint={label}
      onPress={() => setPaused(!paused)}
      style={frame}>
      {drawing}
      <View style={{ position: 'absolute', right: 8, bottom: 8, opacity: 0.8 }}>
        {paused ? <Play color={colors.textMuted} size={18} /> : <Pause color={colors.textMuted} size={18} />}
      </View>
    </Pressable>
  );
}
