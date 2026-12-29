import { router, useLocalSearchParams } from 'expo-router';
import { TrendingUp, Trophy } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { useDb, useLoad } from '@/data/hooks';
import { PAIN_AREAS, painLabel, saveSessionNotes, type PainArea, type Summary } from '@/data/workouts';
import { space, useTheme } from '@/theme/theme';
import { HarderOffer } from '@/ui/HarderOffer';
import { Button, Card, Chip, Field, Row, Screen, Text } from '@/ui/primitives';
import { t } from '@/i18n';

const unitText = (u: string) => (u === 'seconds' ? 's' : u === 'reps' ? t('rép.', 'reps') : u);

export default function SummaryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const db = useDb();
  const { data } = useLoad(
    (d) =>
      d.getFirstAsync<{ routine_name: string; started_at: string; ended_at: string | null; xp_earned: number; sets: number; notes: string | null; pain: string | null; fatigue: number | null; summary: string | null }>(
        'select routine_name, started_at, ended_at, xp_earned, notes, pain, fatigue, summary, (select count(*) from set_logs where workout_session_id = w.id) as sets from workout_sessions w where id = ?',
        id,
      ),
    [id],
  );
  const summary = data?.summary ? (JSON.parse(data.summary) as Summary) : null;
  // what was changed here wins over what is saved; fatigue and pain are saved as soon as they are tapped
  const [edits, setEdits] = useState<{ notes?: string; pain?: PainArea[]; fatigue?: number }>({});
  const [savedNotes, setSavedNotes] = useState<string | null>(null);
  const shown = {
    notes: edits.notes ?? data?.notes ?? '',
    pain: edits.pain ?? (data?.pain == null ? null : (data.pain.split(',').filter(Boolean) as PainArea[])),
    fatigue: edits.fatigue ?? data?.fatigue ?? null,
  };
  const saved = edits.notes != null && savedNotes === edits.notes;
  async function save(change: typeof edits) {
    setEdits({ ...edits, ...change });
    const next = { ...shown, ...change };
    await saveSessionNotes(db, id, next.notes, next.pain, next.fatigue);
    setSavedNotes(next.notes);
  }
  const minutes = data?.ended_at ? Math.max(1, Math.round((Date.parse(data.ended_at) - Date.parse(data.started_at)) / 60000)) : null;

  return (
    <Screen edges={['bottom']}>
      <Card tone="accent" style={{ alignItems: 'center', paddingVertical: space[6] }}>
        <Text variant="sm" color="accentStrong">
          {t('Séance terminée', 'Workout finished')}
        </Text>
        <Text variant="2xl" center>
          {data?.routine_name ?? ''}
        </Text>
        <Text color="textMuted">
          {data?.sets ?? 0} {(data?.sets ?? 0) > 1 ? t('séries', 'sets') : t('série', 'set')}
          {minutes ? ` · ${minutes} min` : ''} · +{data?.xp_earned ?? summary?.xp ?? 0} XP
        </Text>
      </Card>

      <Card>
        <Text weight="700">{t('Comment ça s’est passé ?', 'How did it go?')}</Text>
        <Text variant="sm" color="textMuted">
          {t('Fatigue, de 1 (frais) à 10 (vidé)', 'Fatigue, from 1 (fresh) to 10 (drained)')}
        </Text>
        <Row wrap gap={1}>
          {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
            <Chip key={n} label={String(n)} selected={shown.fatigue === n} onPress={() => save({ fatigue: n })} />
          ))}
        </Row>
        <Text variant="sm" color="textMuted">
          {t('Une douleur pendant la séance ?', 'Any pain during the session?')}
        </Text>
        <Row wrap gap={1}>
          <Chip label={t('Aucune', 'None')} selected={shown.pain?.length === 0} onPress={() => save({ pain: [] })} />
          {PAIN_AREAS.map((a) => (
            <Chip
              key={a}
              label={painLabel(a)}
              selected={!!shown.pain?.includes(a)}
              onPress={() => save({ pain: shown.pain?.includes(a) ? shown.pain.filter((x) => x !== a) : [...(shown.pain ?? []), a] })}
            />
          ))}
        </Row>
        <Field label={t('Notes (sommeil, énergie, sensations…)', 'Notes (sleep, energy, feelings…)')} value={shown.notes} onChangeText={(notes) => setEdits({ ...edits, notes })} />
        <Button label={saved ? t('Notes enregistrées', 'Notes saved') : t('Enregistrer les notes', 'Save the notes')} size="sm" variant="secondary" disabled={edits.notes == null || saved} onPress={() => save({})} />
      </Card>

      {summary?.unlocks.map((u) => (
        <Card key={`${u.trackName}${u.tier}`}>
          <Row>
            <Trophy color={colors.success} size={22} />
            <View style={{ flex: 1 }}>
              <Text weight="700">
                {t(`Palier ${u.tier} débloqué`, `Tier ${u.tier} unlocked`)} · {u.trackName}
              </Text>
              <Text color="textMuted">{u.tierName}</Text>
            </View>
          </Row>
        </Card>
      ))}

      {summary?.mastered.map((m) => <HarderOffer key={m.exerciseId} exerciseId={m.exerciseId} name={m.name} />)}

      {summary?.prs.length ? (
        <Card>
          <Text weight="700">Records battus</Text>
          {summary.prs.map((p, i) => (
            <Text key={i} color="textMuted">
              {p.name} : {p.value} {unitText(p.unit)}
            </Text>
          ))}
        </Card>
      ) : null}

      {summary?.progressed.length ? (
        <Card>
          <Row>
            <TrendingUp color={colors.accent} size={20} />
            <Text weight="700">{t('Objectifs ajustés pour la prochaine fois', 'Targets adjusted for next time')}</Text>
          </Row>
          {summary.progressed.map((p, i) => (
            <Text key={i} color="textMuted">
              {p.name} : {p.from} → {p.to} {unitText(p.unit)}
            </Text>
          ))}
        </Card>
      ) : null}

      {summary?.atTop.length ? (
        <Card>
          <Text weight="700">{t('Séance propre : encore une et ça monte', 'Clean session: one more and it goes up')}</Text>
          {summary.atTop.map((a, i) => (
            <Text key={i} color="textMuted">
              {a.name} : {a.target} {unitText(a.unit)}
            </Text>
          ))}
        </Card>
      ) : null}

      {summary?.stalled?.length ? (
        <Card>
          <Text weight="700">{t('Ça stagne', 'Stalling')}</Text>
          {summary.stalled.map((s) => (
            <Text key={s.exerciseId} color="textMuted">
              {t(
                `${s.name} : pas de progrès depuis ${s.sessions} séances. Le coach te propose une séance plus légère ou une variante.`,
                `${s.name}: no progress for ${s.sessions} sessions. The coach suggests a lighter session or a variation.`,
              )}
            </Text>
          ))}
          <Button label={t('Voir le coach', 'See the coach')} size="sm" variant="secondary" onPress={() => router.push('/coach')} />
        </Card>
      ) : null}

      {summary && !summary.progressed.length && !summary.mastered.length && !summary.atTop.length ? (
        <Card>
          <Text color="textMuted">{t('Objectifs inchangés : il faut réussir toutes les séries, à RPE 8 maximum, 2 séances de suite pour monter.', 'Targets unchanged: hit every set at RPE 8 or less, 2 sessions in a row, to move up.')}</Text>
        </Card>
      ) : null}

      <Button label={t('Retour à l’accueil', 'Back to home')} size="lg" onPress={() => router.replace('/')} />
    </Screen>
  );
}
