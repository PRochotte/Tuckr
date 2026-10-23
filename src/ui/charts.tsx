// Small SVG charts (react-native-svg: works in Expo Go and on the web).
// Specs follow the dataviz rules: columns <= 24px with a 4px rounded data end and a square base,
// 2px lines, >= 8px end dots with a 2px surface ring, 10% area wash, 1px recessive gridlines,
// text in text tokens (never the series colour), tap-to-read readout, legend for >= 2 series,
// and a table view for every chart.
import { useState, type ReactNode } from "react";
import {
  Pressable,
  View,
  type GestureResponderEvent,
  type LayoutChangeEvent,
} from "react-native";
import Svg, {
  Circle,
  G,
  Line,
  Path,
  Rect,
  Text as SvgText,
} from "react-native-svg";

import { radius, space, useTheme } from "@/theme/theme";
import { Row, Text } from "./primitives";
import { t } from '@/i18n';

const AXIS_FONT = 11;
// SVG text defaults to a serif face on the web: pin the sans used by the rest of the UI
const AXIS_FAMILY = 'Inter, system-ui, -apple-system, Roboto, sans-serif';
const PAD = { top: 12, right: 12, bottom: 22, left: 34 };

function useWidth(): [number, (e: LayoutChangeEvent) => void] {
  const [w, setW] = useState(0);
  return [w, (e) => setW(Math.round(e.nativeEvent.layout.width))];
}

// Clean ticks: 0 and 2-4 round steps up to at least max.
export function niceTicks(max: number, count = 4): number[] {
  if (max <= 0) return [0, 1];
  const raw = max / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step =
    [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw;
  const top = Math.ceil(max / step) * step;
  const out: number[] = [];
  for (let v = 0; v <= top + 1e-9; v += step)
    out.push(Math.round(v * 100) / 100);
  return out;
}

export const compact = (v: number) =>
  v >= 1000 ? `${Math.round(v / 100) / 10}K` : String(Math.round(v * 10) / 10);

function roundedTopBar(x: number, y: number, w: number, h: number, r = 4) {
  if (h <= 0) return "";
  const rr = Math.min(r, h, w / 2);
  const base = y + h;
  return `M${x},${base} L${x},${y + rr} Q${x},${y} ${x + rr},${y} L${x + w - rr},${y} Q${x + w},${y} ${x + w},${y + rr} L${x + w},${base} Z`;
}

// ---------- readout (the tooltip, shown above the plot) ----------
function Readout({
  title,
  rows,
}: {
  title: string;
  rows: { value: string; name?: string; color?: string }[];
}) {
  return (
    <View accessibilityLiveRegion="polite" style={{ minHeight: 40, gap: 2 }}>
      {rows.map((r, i) => (
        <Row key={i} gap={2}>
          {r.color ? (
            <View
              style={{
                width: 12,
                height: 2,
                borderRadius: 1,
                backgroundColor: r.color,
              }}
            />
          ) : null}
          <Text weight="700">{r.value}</Text>
          {r.name ? (
            <Text variant="sm" color="textMuted">
              {r.name}
            </Text>
          ) : null}
        </Row>
      ))}
      <Text variant="xs" color="textMuted">
        {title}
      </Text>
    </View>
  );
}

// ---------- table view (every value reachable without tapping) ----------
export function DataTable({
  head,
  rows,
}: {
  head: string[];
  rows: (string | number)[][];
}) {
  const [open, setOpen] = useState(false);
  const { colors } = useTheme();
  return (
    <View style={{ gap: space[1] }}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(!open)}
        hitSlop={8}
      >
        <Text variant="sm" color="accent" weight="600">
          {open ? t('Masquer les valeurs', 'Hide values') : t('Voir les valeurs', 'Show values')}
        </Text>
      </Pressable>
      {open ? (
        <View style={{ borderTopWidth: 1, borderColor: colors.border }}>
          <Row style={{ paddingVertical: 4 }}>
            {head.map((h, i) => (
              <Text
                key={h}
                variant="xs"
                color="textMuted"
                weight="600"
                style={{
                  flex: i === 0 ? 2 : 1,
                  textAlign: i === 0 ? "left" : "right",
                }}
              >
                {h}
              </Text>
            ))}
          </Row>
          {rows.map((r, ri) => (
            <Row
              key={ri}
              style={{
                paddingVertical: 3,
                borderTopWidth: 1,
                borderColor: colors.border,
              }}
            >
              {r.map((c, i) => (
                <Text
                  key={i}
                  variant="xs"
                  style={{
                    flex: i === 0 ? 2 : 1,
                    textAlign: i === 0 ? "left" : "right",
                    fontVariant: ["tabular-nums"],
                  }}
                >
                  {String(c)}
                </Text>
              ))}
            </Row>
          ))}
        </View>
      ) : null}
    </View>
  );
}

export function ChartCard({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  const { colors, scheme } = useTheme();
  return (
    <View
      style={{
        backgroundColor: colors.surface,
        borderRadius: radius.lg,
        padding: space[4],
        gap: space[2],
        borderWidth: scheme === "dark" ? 1 : 0,
        borderColor: colors.border,
      }}
    >
      <Text weight="700" header>
        {title}
      </Text>
      {subtitle ? (
        <Text variant="xs" color="textMuted">
          {subtitle}
        </Text>
      ) : null}
      {children}
    </View>
  );
}

// ---------- column chart (one series) ----------
export function ColumnChart({
  data,
  color,
  height = 160,
  format = compact,
  describe,
}: {
  data: { label: string; value: number; title: string }[];
  color: string;
  height?: number;
  format?: (v: number) => string;
  describe: (v: number) => string;
}) {
  const { colors } = useTheme();
  const [width, onLayout] = useWidth();
  const [sel, setSel] = useState<number | null>(null);
  const max = Math.max(0, ...data.map((d) => d.value));
  const ticks = niceTicks(max, 3);
  const top = ticks[ticks.length - 1];
  const plotW = Math.max(0, width - PAD.left - PAD.right);
  const plotH = height - PAD.top - PAD.bottom;
  const band = data.length ? plotW / data.length : 0;
  const barW = Math.min(24, Math.max(4, band * 0.6)); // capped, the rest of the band stays air
  const y = (v: number) => PAD.top + plotH - (top ? (v / top) * plotH : 0);
  const shown = sel ?? data.length - 1;
  const labelEvery = Math.ceil(data.length / 6);
  // a tick label is drawn on every k-th bar and on the last one, never on one too close to the last
  const showLabel = (i: number) =>
    i === data.length - 1 ||
    (i % labelEvery === 0 && i <= data.length - 1 - labelEvery);

  return (
    <View onLayout={onLayout} style={{ gap: space[2] }}>
      {data.length ? (
        <Readout
          title={data[shown]?.title ?? ""}
          rows={[{ value: describe(data[shown]?.value ?? 0) }]}
        />
      ) : null}
      {width > 0 ? (
        <Svg width={width} height={height}>
          {ticks.map((t) => (
            <G key={t}>
              <Line
                x1={PAD.left}
                x2={width - PAD.right}
                y1={y(t)}
                y2={y(t)}
                stroke={colors.border}
                strokeWidth={1}
              />
              <SvgText
                x={PAD.left - 6}
                y={y(t) + 4}
                fontSize={AXIS_FONT} fontFamily={AXIS_FAMILY}
                fill={colors.textMuted}
                textAnchor="end"
              >
                {format(t)}
              </SvgText>
            </G>
          ))}
          {data.map((d, i) => {
            const cx = PAD.left + band * i + band / 2;
            const h = PAD.top + plotH - y(d.value);
            const active = i === shown;
            return (
              <G key={d.label + i}>
                <Path
                  d={roundedTopBar(cx - barW / 2, y(d.value), barW, h)}
                  fill={color}
                  opacity={sel == null || active ? 1 : 0.45}
                />
                {showLabel(i) ? (
                  <SvgText
                    x={cx}
                    y={height - 6}
                    fontSize={AXIS_FONT} fontFamily={AXIS_FAMILY}
                    fill={colors.textMuted}
                    textAnchor="middle"
                  >
                    {d.label}
                  </SvgText>
                ) : null}
              </G>
            );
          })}
        </Svg>
      ) : null}
      {/* hit targets: the whole band, bigger than the mark (Views, not SVG, so they work on web too) */}
      {width > 0 ? (
        <View
          style={{
            position: "absolute",
            left: PAD.left,
            right: PAD.right,
            bottom: PAD.bottom,
            height: plotH,
            flexDirection: "row",
          }}
        >
          {data.map((d, i) => (
            <Pressable
              key={d.label + i}
              accessibilityRole="button"
              accessibilityLabel={`${d.title} : ${describe(d.value)}`}
              onPress={() => setSel(sel === i ? null : i)}
              style={{ flex: 1 }}
            />
          ))}
        </View>
      ) : (
        <View style={{ height }} />
      )}
    </View>
  );
}

// ---------- line chart (one or more series on one axis) ----------
export type LineSeries = {
  key: string;
  name: string;
  color: string;
  values: (number | null)[];
  markers?: boolean[];
};

export function LineChart({
  labels,
  titles,
  series,
  height = 180,
  format = compact,
  describe,
  area,
}: {
  labels: string[]; // x tick labels, one per point
  titles: string[]; // readout title per point
  series: LineSeries[];
  height?: number;
  format?: (v: number) => string;
  describe: (v: number) => string;
  area?: boolean;
}) {
  const { colors } = useTheme();
  const [width, onLayout] = useWidth();
  const [sel, setSel] = useState<number | null>(null);
  const n = labels.length;
  const max = Math.max(
    0,
    ...series.flatMap((s) => s.values.filter((v): v is number => v != null)),
  );
  const ticks = niceTicks(max, 3);
  const top = ticks[ticks.length - 1];
  const plotW = Math.max(0, width - PAD.left - PAD.right - 28); // room for the end label
  const plotH = height - PAD.top - PAD.bottom;
  const x = (i: number) =>
    PAD.left + (n <= 1 ? plotW / 2 : (i / (n - 1)) * plotW);
  const y = (v: number) => PAD.top + plotH - (top ? (v / top) * plotH : 0);
  const shown = sel ?? n - 1;
  const labelEvery = Math.ceil(n / 5);
  const showLabel = (i: number) =>
    i === n - 1 || (i % labelEvery === 0 && i <= n - 1 - labelEvery);

  const pick = (e: GestureResponderEvent) => {
    if (n === 0 || plotW === 0) return;
    const px = e.nativeEvent.locationX - PAD.left;
    const i = n <= 1 ? 0 : Math.round((px / plotW) * (n - 1));
    setSel(Math.max(0, Math.min(n - 1, i)));
  };

  const path = (vals: (number | null)[]) => {
    let d = "";
    vals.forEach((v, i) => {
      if (v == null) return;
      d += `${d ? "L" : "M"}${x(i)},${y(v)} `;
    });
    return d;
  };

  return (
    <View onLayout={onLayout} style={{ gap: space[2] }}>
      {n ? (
        <Readout
          title={titles[shown] ?? ""}
          rows={series.map((s) => ({
            value: s.values[shown] == null ? "—" : describe(s.values[shown]!),
            name: series.length > 1 ? s.name : undefined,
            color: series.length > 1 ? s.color : undefined,
          }))}
        />
      ) : null}
      {width > 0 ? (
        <View
          onStartShouldSetResponder={() => true}
          onResponderGrant={pick}
          onResponderMove={pick}
          onResponderTerminationRequest={() => true}
          accessibilityLabel={`${t('Graphique', 'Chart')} : ${series.map((s) => s.name).join(", ")}`}
        >
          <Svg width={width} height={height}>
            {ticks.map((t) => (
              <G key={t}>
                <Line
                  x1={PAD.left}
                  x2={width - PAD.right}
                  y1={y(t)}
                  y2={y(t)}
                  stroke={colors.border}
                  strokeWidth={1}
                />
                <SvgText
                  x={PAD.left - 6}
                  y={y(t) + 4}
                  fontSize={AXIS_FONT} fontFamily={AXIS_FAMILY}
                  fill={colors.textMuted}
                  textAnchor="end"
                >
                  {format(t)}
                </SvgText>
              </G>
            ))}
            {labels.map((l, i) =>
              showLabel(i) ? (
                <SvgText
                  key={i}
                  x={x(i)}
                  y={height - 6}
                  fontSize={AXIS_FONT} fontFamily={AXIS_FAMILY}
                  fill={colors.textMuted}
                  textAnchor="middle"
                >
                  {l}
                </SvgText>
              ) : null,
            )}
            {/* crosshair */}
            {sel != null ? (
              <Line
                x1={x(shown)}
                x2={x(shown)}
                y1={PAD.top}
                y2={PAD.top + plotH}
                stroke={colors.borderInput}
                strokeWidth={1}
              />
            ) : null}
            {series.map((s) => {
              const d = path(s.values);
              const lastIdx = s.values
                .map((v, i) => (v == null ? -1 : i))
                .filter((i) => i >= 0);
              const last = lastIdx[lastIdx.length - 1];
              return (
                <G key={s.key}>
                  {area && series.length === 1 && d && lastIdx.length > 1 ? (
                    <Path
                      d={`${d} L${x(last)},${PAD.top + plotH} L${x(lastIdx[0])},${PAD.top + plotH} Z`}
                      fill={s.color}
                      opacity={0.1}
                    />
                  ) : null}
                  {d ? (
                    <Path
                      d={d}
                      stroke={s.color}
                      strokeWidth={2}
                      fill="none"
                      strokeLinejoin="round"
                      strokeLinecap="round"
                    />
                  ) : null}
                  {s.markers?.map((m, i) =>
                    m && s.values[i] != null ? (
                      <Circle
                        key={i}
                        cx={x(i)}
                        cy={y(s.values[i]!)}
                        r={4}
                        fill={s.color}
                        stroke={colors.surface}
                        strokeWidth={2}
                      />
                    ) : null,
                  )}
                  {last != null ? (
                    <>
                      <Circle
                        cx={x(last)}
                        cy={y(s.values[last]!)}
                        r={4}
                        fill={s.color}
                        stroke={colors.surface}
                        strokeWidth={2}
                      />
                      {series.length <= 4 ? (
                        <SvgText
                          x={x(last) + 8}
                          y={y(s.values[last]!) + 4}
                          fontSize={AXIS_FONT} fontFamily={AXIS_FAMILY}
                          fill={colors.text}
                        >
                          {format(s.values[last]!)}
                        </SvgText>
                      ) : null}
                    </>
                  ) : null}
                  {sel != null && s.values[shown] != null ? (
                    <Circle
                      cx={x(shown)}
                      cy={y(s.values[shown]!)}
                      r={5}
                      fill={s.color}
                      stroke={colors.surface}
                      strokeWidth={2}
                    />
                  ) : null}
                </G>
              );
            })}
          </Svg>
        </View>
      ) : (
        <View style={{ height }} />
      )}
      {series.length > 1 ? (
        <Row wrap gap={3}>
          {series.map((s) => (
            <Row key={s.key} gap={1}>
              <View
                style={{
                  width: 14,
                  height: 2,
                  borderRadius: 1,
                  backgroundColor: s.color,
                }}
              />
              <Text variant="xs" color="textMuted">
                {s.name}
              </Text>
            </Row>
          ))}
        </Row>
      ) : null}
    </View>
  );
}

// ---------- calendar heatmap (sequential: one hue, more ink = more sets) ----------
export function CalendarHeatmap({
  weeks,
  values,
  color,
  today,
  describeDay,
}: {
  weeks: string[]; // Mondays, oldest first
  values: Map<string, number>;
  color: string;
  today: string;
  describeDay: (date: string, v: number) => string;
}) {
  const { colors } = useTheme();
  const [width, onLayout] = useWidth();
  const [sel, setSel] = useState<string | null>(null);
  const labelW = 16;
  const gap = 2;
  const cell = width
    ? Math.max(
        6,
        Math.min(18, Math.floor((width - labelW) / weeks.length) - gap),
      )
    : 0;
  const max = Math.max(1, ...values.values());
  // 4 steps of the same hue; empty days use the neutral track
  const level = (v: number) =>
    v <= 0
      ? 0
      : v <= max * 0.25
        ? 1
        : v <= max * 0.5
          ? 2
          : v <= max * 0.75
            ? 3
            : 4;
  const OPACITY = [1, 0.3, 0.5, 0.75, 1];
  const addDay = (monday: string, k: number) => {
    const [yy, mm, dd] = monday.split("-").map(Number);
    const dt = new Date(yy, mm - 1, dd + k);
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
  };
  const shownDate = sel ?? today;

  return (
    <View onLayout={onLayout} style={{ gap: space[2] }}>
      <Readout
        title={t('Touche un jour pour le détail', 'Tap a day for details')}
        rows={[{ value: describeDay(shownDate, values.get(shownDate) ?? 0) }]}
      />
      {cell > 0 ? (
        <View>
          <Svg width={width} height={7 * (cell + gap)}>
            {["L", "", "M", "", "V", "", "D"].map((l, r) =>
              l ? (
                <SvgText
                  key={r}
                  x={0}
                  y={r * (cell + gap) + cell - 2}
                  fontSize={10} fontFamily={AXIS_FAMILY}
                  fill={colors.textMuted}
                >
                  {l}
                </SvgText>
              ) : null,
            )}
            {weeks.map((w, c) =>
              [0, 1, 2, 3, 4, 5, 6].map((r) => {
                const date = addDay(w, r);
                if (date > today) return null;
                const v = values.get(date) ?? 0;
                const lv = level(v);
                return (
                  <Rect
                    key={date}
                    x={labelW + c * (cell + gap)}
                    y={r * (cell + gap)}
                    width={cell}
                    height={cell}
                    rx={3}
                    fill={lv === 0 ? colors.surface2 : color}
                    opacity={OPACITY[lv]}
                    stroke={date === shownDate ? colors.text : "none"}
                    strokeWidth={date === shownDate ? 1.5 : 0}
                  />
                );
              }),
            )}
          </Svg>
          <View
            style={{
              position: "absolute",
              left: labelW,
              top: 0,
              flexDirection: "row",
            }}
            pointerEvents="box-none"
          >
            {weeks.map((w) => (
              <View key={w} style={{ width: cell + gap }}>
                {[0, 1, 2, 3, 4, 5, 6].map((r) => {
                  const date = addDay(w, r);
                  return date > today ? (
                    <View key={date} style={{ height: cell + gap }} />
                  ) : (
                    <Pressable
                      key={date}
                      accessibilityRole="button"
                      accessibilityLabel={describeDay(
                        date,
                        values.get(date) ?? 0,
                      )}
                      onPress={() => setSel(date)}
                      style={{ width: cell + gap, height: cell + gap }}
                    />
                  );
                })}
              </View>
            ))}
          </View>
        </View>
      ) : null}
      <Row gap={1} style={{ alignSelf: "flex-end" }}>
        <Text variant="xs" color="textMuted">
          {t('Moins', 'Less')}
        </Text>
        {[0, 1, 2, 3, 4].map((lv) => (
          <View
            key={lv}
            style={{
              width: 10,
              height: 10,
              borderRadius: 2,
              backgroundColor: lv === 0 ? colors.surface2 : color,
              opacity: OPACITY[lv],
            }}
          />
        ))}
        <Text variant="xs" color="textMuted">
          {t('Plus', 'More')}
        </Text>
      </Row>
    </View>
  );
}

// ---------- stat tile ----------
export function StatTile({
  label,
  value,
  sub,
}: {
  label: string;
  value: string;
  sub?: string;
}) {
  const { colors, scheme } = useTheme();
  return (
    <View
      accessibilityLabel={`${label} : ${value}${sub ? `, ${sub}` : ""}`}
      style={{
        flex: 1,
        minWidth: 140,
        backgroundColor: colors.surface,
        borderRadius: radius.lg,
        padding: space[3],
        gap: 2,
        borderWidth: scheme === "dark" ? 1 : 0,
        borderColor: colors.border,
      }}
    >
      <Text variant="xs" color="textMuted">
        {label}
      </Text>
      <Text variant="xl">{value}</Text>
      {sub ? (
        <Text variant="xs" color="textMuted">
          {sub}
        </Text>
      ) : null}
    </View>
  );
}
