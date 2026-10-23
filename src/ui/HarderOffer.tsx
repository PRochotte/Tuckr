import { router } from 'expo-router';
import { Award, Check } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { useDb, useLoad } from '@/data/hooks';
import { acceptHarder, declineHarder, harderOptions } from '@/data/variations';
import { space, useTheme } from '@/theme/theme';
import { ExerciseFigure } from './ExerciseFigure';
import { Button, Card, Row, Text } from './primitives';
import { t } from '@/i18n';

const unitText = (u: string) => (u === 'seconds' ? 's' : t('rép.', 'reps'));

// Mastered exercise: switch to a harder variation in every routine, or keep it with a higher range.
export function HarderOffer({ exerciseId, name, bare, onDone }: { exerciseId: string; name: string; bare?: boolean; onDone?: () => void }) {
  const db = useDb();
  const { colors } = useTheme();
  const { data: options } = useLoad((d) => harderOptions(d, exerciseId), [exerciseId]);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const doable = (options ?? []).filter((o) => o.doable).slice(0, 2);
  const missing = (options ?? []).filter((o) => !o.doable);

  const run = async (fn: () => Promise<string>) => {
    setBusy(true);
    try {
      setDone(await fn());
      onDone?.();
    } finally {
      setBusy(false);
    }
  };

  const body = done ? (
    <Row style={{ alignItems: 'flex-start' }}>
      <Check color={colors.success} size={22} />
      <Text style={{ flex: 1 }} live>
        {done}
      </Text>
    </Row>
  ) : (
    <View style={{ gap: space[2] }}>
      {/* inside a coach message the title and explanation are already shown */}
      {bare ? null : (
      <Row style={{ alignItems: 'flex-start' }}>
        <Award color={colors.success} size={22} />
        <View style={{ flex: 1 }}>
          <Text weight="700">{t(`Tu maîtrises : ${name}`, `You've mastered: ${name}`)}</Text>
          <Text color="textMuted">
            {options && !options.length
              ? t('C’est la dernière étape de son arbre. Tu peux continuer à monter la fourchette.', 'This is the last step of its tree. You can keep raising the range.')
              : t('Haut de la fourchette deux séances de suite. On passe à plus dur ?', 'Top of the range two sessions in a row. Ready for something harder?')}
          </Text>
        </View>
      </Row>
      )}
      {doable.map((o, i) => (
        <Row key={o.id} gap={2}>
          <ExerciseFigure exerciseId={o.id} size={48} />
          <Button
            label={t(`Passer à ${o.name}`, `Switch to ${o.name}`)}
            variant={i === 0 ? 'primary' : 'secondary'}
            disabled={busy}
            style={{ flex: 1 }}
            accessibilityHint={t('Remplace l’exercice dans toutes tes routines', 'Replaces the exercise in all your routines')}
            onPress={() =>
              run(async () => {
                const n = await acceptHarder(db, exerciseId, o.id);
                return n
                  ? t(`${o.name} remplace ${name} dans ${n} routine${n > 1 ? 's' : ''}, avec une fourchette plus basse pour démarrer.`, `${o.name} replaces ${name} in ${n} routine${n > 1 ? 's' : ''}, starting with a lower range.`)
                  : t(`${o.name} est déjà dans tes routines : rien n’a été remplacé.`, `${o.name} is already in your routines: nothing was replaced.`);
              })
            }
          />
        </Row>
      ))}
      {missing.length ? (
        <Text variant="sm" color="textMuted">
          {t('Aussi possible avec plus de matériel', 'Also possible with more equipment')} : {missing.map((o) => o.name).join(', ')}
        </Text>
      ) : null}
      <Button
        label={t('Pas encore : monter les répétitions', 'Not yet: raise the reps')}
        variant="ghost"
        disabled={busy}
        accessibilityHint={t('Garde l’exercice, la fourchette monte et la proposition reviendra', 'Keeps the exercise, raises the range, and the offer will come back')}
        onPress={() =>
          run(async () => {
            const r = await declineHarder(db, exerciseId);
            return r
              ? t(`On garde ${name}. Prochain objectif : ${r.target} ${unitText(r.unit)} par série. Je te reproposerai la suite quand tu tiendras le nouveau haut.`, `Keeping ${name}. Next target: ${r.target} ${unitText(r.unit)} per set. I'll offer the next step again once you hold the new top.`)
              : t(`${name} n’est plus dans tes routines.`, `${name} is no longer in your routines.`);
          })
        }
      />
      {options && options.length ? (
        <Button label={t('Voir l’arbre de progression', 'See the progression tree')} variant="ghost" size="sm" onPress={() => router.push(`/exercise/${exerciseId}`)} />
      ) : null}
    </View>
  );
  return bare ? body : <Card>{body}</Card>;
}
