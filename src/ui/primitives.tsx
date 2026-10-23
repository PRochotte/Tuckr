import { useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text as RNText,
  TextInput,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';

import { layout, radius, space, useTheme, type Colors } from '@/theme/theme';
import { tokens, type ColorRole, type TypeRole } from '@/theme/tokens';
import { t } from '@/i18n';

// ---------- Text ----------
export function Text({
  variant = 'base',
  color = 'text',
  weight,
  style,
  children,
  numberOfLines,
  center,
  header,
  live,
}: {
  header?: boolean;
  live?: boolean;
  variant?: TypeRole;
  color?: ColorRole;
  weight?: TextStyle['fontWeight'];
  style?: StyleProp<TextStyle>;
  children: ReactNode;
  numberOfLines?: number;
  center?: boolean;
}) {
  const { colors } = useTheme();
  const t = tokens.type[variant];
  return (
    <RNText
      numberOfLines={numberOfLines}
      accessibilityRole={header ? 'header' : undefined}
      accessibilityLiveRegion={live ? 'polite' : undefined}
      style={[
        {
          fontSize: t.size,
          lineHeight: t.line,
          fontWeight: weight ?? (t.weight as TextStyle['fontWeight']),
          color: colors[color],
          fontVariant: variant === 'timer' ? ['tabular-nums'] : undefined,
          textAlign: center ? 'center' : undefined,
        },
        style,
      ]}>
      {children}
    </RNText>
  );
}

// ---------- Screen ----------
export function Screen({
  children,
  scroll = true,
  padded = true,
  edges = ['top'],
}: {
  children: ReactNode;
  scroll?: boolean;
  padded?: boolean;
  edges?: ('top' | 'bottom')[];
}) {
  const { colors } = useTheme();
  const inner: ViewStyle = {
    padding: padded ? layout.gutter : 0,
    gap: space[3],
    width: '100%',
    maxWidth: layout.max_content_width,
    alignSelf: 'center',
  };
  return (
    <SafeAreaView edges={edges} style={{ flex: 1, backgroundColor: colors.bg }}>
      {scroll ? (
        <ScrollView contentContainerStyle={[inner, { paddingBottom: space[8] }]} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      ) : (
        <View style={[inner, { flex: 1 }]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

// ---------- Button ----------
type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  disabled,
  loading,
  icon,
  style,
  accessibilityHint,
}: {
  label: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
  loading?: boolean;
  icon?: ReactNode;
  style?: StyleProp<ViewStyle>;
  accessibilityHint?: string;
}) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);
  const height = size === 'sm' ? 36 : size === 'lg' ? 56 : layout.touch_min;
  const palette = buttonPalette(colors, variant);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!disabled, busy: !!loading }}
      disabled={disabled || loading}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={({ pressed }) => [
        {
          minHeight: height,
          paddingHorizontal: size === 'sm' ? space[3] : space[5],
          borderRadius: radius.md,
          backgroundColor: pressed ? palette.pressed : palette.bg,
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'row',
          gap: space[2],
          opacity: disabled ? 0.4 : 1,
          borderWidth: focused ? 2 : 0,
          borderColor: colors.focus,
          transform: [{ scale: pressed ? 0.98 : 1 }],
        },
        style,
      ]}>
      {loading ? <ActivityIndicator color={palette.fg} /> : icon}
      <RNText style={{ color: palette.fg, fontSize: size === 'lg' ? 18 : 16, fontWeight: '600' }}>{label}</RNText>
    </Pressable>
  );
}

function buttonPalette(c: Colors, v: ButtonVariant) {
  switch (v) {
    case 'primary':
      return { bg: c.accent, pressed: c.accentStrong, fg: c.onAccent };
    case 'secondary':
      return { bg: c.surface2, pressed: c.border, fg: c.text };
    case 'danger':
      return { bg: c.danger, pressed: c.danger, fg: c.onAccent };
    default:
      return { bg: 'transparent', pressed: c.surface2, fg: c.accent };
  }
}

// ---------- IconButton ----------
export function IconButton({
  icon,
  label,
  onPress,
  filled,
}: {
  icon: ReactNode;
  label: string;
  onPress?: () => void;
  filled?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => ({
        width: layout.touch_min,
        height: layout.touch_min,
        borderRadius: radius.pill,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: pressed ? colors.border : filled ? colors.surface2 : 'transparent',
      })}>
      {icon}
    </Pressable>
  );
}

// ---------- Card ----------
export function Card({
  children,
  onPress,
  selected,
  style,
  accessibilityLabel,
  tone,
}: {
  children: ReactNode;
  onPress?: () => void;
  selected?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  tone?: 'default' | 'accent';
}) {
  const { colors, scheme } = useTheme();
  const base: ViewStyle = {
    backgroundColor: tone === 'accent' ? colors.accentSoft : colors.surface,
    borderRadius: radius.lg,
    padding: space[4],
    gap: space[2],
    borderWidth: selected ? 2 : 1,
    borderColor: selected ? colors.accent : scheme === 'dark' ? colors.border : 'transparent',
    ...(scheme === 'light'
      ? { shadowColor: '#140f0c', shadowOpacity: 0.08, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 1 }
      : null),
  };
  if (!onPress) return <View style={[base, style]}>{children}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected: !!selected }}
      onPress={onPress}
      style={({ pressed }) => [base, pressed && { opacity: 0.85 }, style]}>
      {children}
    </Pressable>
  );
}

// ---------- Chip ----------
export function Chip({
  label,
  selected,
  onPress,
  leading,
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  leading?: ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: !!selected }}
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 40,
        paddingHorizontal: space[4],
        borderRadius: radius.pill,
        flexDirection: 'row',
        alignItems: 'center',
        gap: space[2],
        backgroundColor: selected ? colors.accentSoft : pressed ? colors.border : colors.surface2,
        borderWidth: 1,
        borderColor: selected ? colors.accent : 'transparent',
      })}>
      {leading}
      <RNText style={{ color: selected ? colors.accentStrong : colors.text, fontSize: 14, fontWeight: selected ? '600' : '400' }}>
        {label}
      </RNText>
    </Pressable>
  );
}

export function Row({ children, gap = 2, wrap, style }: { children: ReactNode; gap?: number; wrap?: boolean; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap: space[gap], flexWrap: wrap ? 'wrap' : 'nowrap' }, style]}>{children}</View>;
}

// ---------- SegmentedControl ----------
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
}) {
  const { colors } = useTheme();
  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={label}
      style={{ flexDirection: 'row', backgroundColor: colors.surface2, borderRadius: radius.md, padding: 4, gap: 4 }}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="tab"
            accessibilityLabel={o.label}
            accessibilityState={{ selected: on }}
            onPress={() => onChange(o.value)}
            style={{
              flex: 1,
              minHeight: 40,
              borderRadius: radius.sm,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: on ? colors.surface : 'transparent',
            }}>
            <RNText style={{ color: on ? colors.text : colors.textMuted, fontWeight: on ? '600' : '400', fontSize: 14 }}>{o.label}</RNText>
          </Pressable>
        );
      })}
    </View>
  );
}

// ---------- Inputs ----------
export function Field({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType,
  error,
}: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  keyboardType?: 'default' | 'number-pad' | 'decimal-pad';
  error?: string;
}) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: space[1] }}>
      <Text variant="sm" color="textMuted">
        {label}
      </Text>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textMuted}
        keyboardType={keyboardType}
        style={{
          minHeight: 52,
          borderWidth: 1,
          borderColor: error ? colors.danger : colors.borderInput,
          borderRadius: radius.md,
          paddingHorizontal: space[4],
          color: colors.text,
          backgroundColor: colors.surface,
          fontSize: 16,
        }}
      />
      {error ? (
        <Text variant="sm" color="danger">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

export function Stepper({
  value,
  onChange,
  min = 0,
  max = 999,
  step = 1,
  unit,
  label,
}: {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  label: string;
}) {
  const { colors } = useTheme();
  const btn = (txt: string, delta: number, a11y: string) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y}
      onPress={() => onChange(Math.min(max, Math.max(min, value + delta)))}
      style={({ pressed }) => ({
        width: 64,
        height: 64,
        borderRadius: radius.pill,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: pressed ? colors.border : colors.surface2,
      })}>
      <RNText style={{ fontSize: 28, color: colors.text, fontWeight: '600' }}>{txt}</RNText>
    </Pressable>
  );
  return (
    <View accessibilityLabel={`${label}: ${value} ${unit ?? ''}`} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space[5] }}>
      {btn('−', -step, t(`Moins ${step}`, `Minus ${step}`))}
      <View style={{ alignItems: 'center', minWidth: 120 }}>
        <Text variant="timer">{value}</Text>
        {unit ? (
          <Text variant="sm" color="textMuted">
            {unit}
          </Text>
        ) : null}
      </View>
      {btn('+', step, t(`Plus ${step}`, `Plus ${step}`))}
    </View>
  );
}

// ---------- ListRow ----------
export function ListRow({
  title,
  subtitle,
  leading,
  trailing,
  onPress,
}: {
  title: string;
  subtitle?: string;
  leading?: ReactNode;
  trailing?: ReactNode;
  onPress?: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={subtitle ? `${title}, ${subtitle}` : title}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: layout.row_height,
        flexDirection: 'row',
        alignItems: 'center',
        gap: space[3],
        paddingVertical: space[2],
        paddingHorizontal: space[3],
        borderRadius: radius.md,
        backgroundColor: pressed ? colors.surface2 : colors.surface,
      })}>
      {leading}
      <View style={{ flex: 1, gap: 2 }}>
        <Text weight="600" numberOfLines={2}>
          {title}
        </Text>
        {subtitle ? (
          <Text variant="sm" color="textMuted" numberOfLines={2}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {trailing}
    </Pressable>
  );
}

// ---------- Progress ----------
export function ProgressBar({ value, color = 'accent', label }: { value: number; color?: ColorRole; label: string }) {
  const { colors } = useTheme();
  const pct = Math.max(0, Math.min(1, value));
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(pct * 100) }}
      style={{ height: 8, borderRadius: radius.pill, backgroundColor: colors.surface2, overflow: 'hidden' }}>
      <View style={{ width: `${pct * 100}%`, height: '100%', backgroundColor: colors[color], borderRadius: radius.pill }} />
    </View>
  );
}

export function Ring({ value, size = 56, stroke = 6, label, children }: { value: number; size?: number; stroke?: number; label: string; children?: ReactNode }) {
  const { colors } = useTheme();
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(1, value));
  return (
    <View accessibilityLabel={label} style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.surface2} strokeWidth={stroke} fill="none" />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={colors.accent}
          strokeWidth={stroke}
          fill="none"
          strokeDasharray={`${c} ${c}`}
          strokeDashoffset={c * (1 - pct)}
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      {children}
    </View>
  );
}

export function DifficultyMeter({ value }: { value: number }) {
  const { colors } = useTheme();
  const steps = Math.ceil(value / 2);
  return (
    <View accessibilityLabel={t(`Difficulté ${value} sur 10`, `Difficulty ${value} out of 10`)} style={{ flexDirection: 'row', gap: 2 }}>
      {[1, 2, 3, 4, 5].map((i) => (
        <View key={i} style={{ width: 6, height: 14, borderRadius: 2, backgroundColor: i <= steps ? colors.accent : colors.surface2 }} />
      ))}
    </View>
  );
}

// ---------- Section + EmptyState ----------
export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <Row style={{ justifyContent: 'space-between', marginTop: space[3] }}>
      <Text variant="lg" header>
        {children}
      </Text>
      {action}
    </Row>
  );
}

export function EmptyState({ icon, title, body, action }: { icon?: ReactNode; title: string; body?: string; action?: ReactNode }) {
  return (
    <Card style={{ alignItems: 'center', paddingVertical: space[7] }}>
      {icon}
      <Text variant="lg" center>
        {title}
      </Text>
      {body ? (
        <Text color="textMuted" center>
          {body}
        </Text>
      ) : null}
      {action}
    </Card>
  );
}

export function Loading() {
  const { colors } = useTheme();
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg }}>
      <ActivityIndicator color={colors.accent} />
    </View>
  );
}

export const qualityColor: Record<string, ColorRole> = {
  strength: 'qStrength',
  flexibility: 'qFlexibility',
  balance: 'qBalance',
  cardio: 'qCardio',
  skill: 'accent',
  other: 'textMuted',
};

// ---------- compact number stepper (forms) ----------
export function MiniStepper({
  label,
  value,
  onChange,
  min = 0,
  max = 999,
  step = 1,
  unit,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
}) {
  const { colors } = useTheme();
  const btn = (txt: string, delta: number) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label} ${delta > 0 ? t('plus', 'plus') : t('moins', 'minus')} ${step}`}
      disabled={delta < 0 ? value <= min : value >= max}
      onPress={() => onChange(Math.min(max, Math.max(min, value + delta)))}
      style={({ pressed }) => ({
        width: 40,
        height: 40,
        borderRadius: radius.pill,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: pressed ? colors.border : colors.surface2,
        opacity: (delta < 0 ? value <= min : value >= max) ? 0.4 : 1,
      })}>
      <RNText style={{ fontSize: 20, color: colors.text, fontWeight: '600' }}>{txt}</RNText>
    </Pressable>
  );
  return (
    <View style={{ gap: space[1], flex: 1, minWidth: 140 }}>
      <Text variant="xs" color="textMuted">
        {label}
      </Text>
      <View accessibilityLabel={`${label} : ${value} ${unit ?? ''}`} style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
        {btn('−', -step)}
        <RNText style={{ minWidth: 48, textAlign: 'center', fontSize: 18, fontWeight: '700', color: colors.text, fontVariant: ['tabular-nums'] }}>
          {value}
          {unit ? <RNText style={{ fontSize: 12, fontWeight: '400', color: colors.textMuted }}> {unit}</RNText> : null}
        </RNText>
        {btn('+', step)}
      </View>
    </View>
  );
}

// ---------- program colour ----------
export function programColor(name: string | null | undefined, scheme: 'light' | 'dark'): string {
  const key = (name && name in tokens.accents ? name : tokens.accentDefault) as keyof typeof tokens.accents;
  return tokens.accents[key][scheme].accent;
}

export function ColorPicker({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  const { colors, scheme } = useTheme();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[3] }}>
      {(Object.keys(tokens.accents) as (keyof typeof tokens.accents)[]).map((a) => {
        const on = value === a;
        return (
          <Pressable
            key={a}
            accessibilityRole="radio"
            accessibilityLabel={accentName(a)}
            accessibilityState={{ checked: on }}
            onPress={() => onChange(a)}
            style={{
              width: 40,
              height: 40,
              borderRadius: radius.pill,
              backgroundColor: tokens.accents[a][scheme].accent,
              borderWidth: on ? 3 : 0,
              borderColor: colors.text,
            }}
          />
        );
      })}
    </View>
  );
}

const ACCENT_LABELS: Record<keyof typeof tokens.accents, [string, string]> = {
  blue: ['Bleu', 'Blue'],
  indigo: ['Indigo', 'Indigo'],
  orange: ['Orange', 'Orange'],
  green: ['Vert', 'Green'],
  purple: ['Violet', 'Purple'],
  red: ['Rouge', 'Red'],
};
export const accentName = (a: keyof typeof tokens.accents) => t(...ACCENT_LABELS[a]);

// ---------- typeable number with − / + (quiz, loads) ----------
export function NumberField({
  label,
  value,
  onChange,
  min = 0,
  max = 999,
  step = 1,
  unit,
  hint,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  hint?: string;
}) {
  const { colors } = useTheme();
  const [text, setText] = useState<string | null>(null);
  const clamp = (v: number) => Math.min(max, Math.max(min, v));
  const shown = text ?? String(value);
  const bump = (d: number) => {
    setText(null);
    onChange(clamp(Math.round((value + d) * 100) / 100));
  };
  const btn = (txt: string, d: number) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label} ${d > 0 ? t('plus', 'plus') : t('moins', 'minus')} ${step}`}
      onPress={() => bump(d)}
      style={({ pressed }) => ({
        width: 44,
        height: 44,
        borderRadius: radius.pill,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: pressed ? colors.border : colors.surface2,
      })}>
      <RNText style={{ fontSize: 20, color: colors.text, fontWeight: '600' }}>{txt}</RNText>
    </Pressable>
  );
  return (
    <View style={{ gap: space[1] }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Text variant="sm" style={{ flex: 1 }}>
          {label}
        </Text>
        <Row gap={2}>
          {btn('−', -step)}
          <TextInput
            accessibilityLabel={label}
            keyboardType="decimal-pad"
            value={shown}
            selectTextOnFocus
            onChangeText={(t) => {
              setText(t);
              const v = Number(t.replace(',', '.'));
              if (t.trim() !== '' && Number.isFinite(v)) onChange(clamp(v));
            }}
            onBlur={() => setText(null)}
            style={{
              width: 64,
              height: 44,
              textAlign: 'center',
              borderWidth: 1,
              borderColor: colors.borderInput,
              borderRadius: radius.md,
              color: colors.text,
              fontSize: 18,
              fontWeight: '700',
              backgroundColor: colors.surface,
            }}
          />
          {btn('+', step)}
          {unit ? (
            <Text variant="xs" color="textMuted" style={{ width: 28 }}>
              {unit}
            </Text>
          ) : null}
        </Row>
      </Row>
      {hint ? (
        <Text variant="xs" color="textMuted">
          {hint}
        </Text>
      ) : null}
    </View>
  );
}
