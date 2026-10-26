import { router, Stack, useLocalSearchParams } from 'expo-router';
import { ChevronRight, Plus } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, View } from 'react-native';

import { addSlot } from '@/data/builder';
import { useDb, useLoad } from '@/data/hooks';
import { createRoutineFromTemplate, listRoutines, newRoutine, routineTemplates, templateGroups, type TemplateGroup } from '@/data/routines';
import { weekdayLong } from '@/data/util';
import { useTheme } from '@/theme/theme';
import { Button, Card, Chip, Row, Screen, SectionTitle, Text } from '@/ui/primitives';
import { t } from '@/i18n';

// Picks the routine for one day of a program: an existing one, a new empty one, or a template.
export default function ChooseRoutine() {
  const { program, day } = useLocalSearchParams<{ program: string; day: string }>();
  const d = Number(day);
  const db = useDb();
  const { colors } = useTheme();
  const { data: routines } = useLoad(listRoutines);
  const [busy, setBusy] = useState(false);
  const [group, setGroup] = useState<TemplateGroup>('fullbody');
  const [gear, setGear] = useState<'all' | 'none' | 'bar'>('all');
  const templates = routineTemplates().filter((tpl) => tpl.group === group && (gear === 'all' || tpl.gear === gear));

  async function choose(routineId: string, thenEdit = false) {
    setBusy(true);
    try {
      await addSlot(db, program, d, routineId);
      if (thenEdit) router.replace(`/routine/${routineId}`);
      else router.back();
    } catch (e) {
      setBusy(false);
      Alert.alert(t('Erreur', 'Error'), (e as Error).message);
    }
  }

  return (
    <Screen edges={['bottom']}>
      <Stack.Screen options={{ title: t(`Routine du ${weekdayLong()[d - 1]?.toLowerCase() ?? ''}`, `${weekdayLong()[d - 1] ?? ''} routine`) }} />
      <Button
        label={t('Nouvelle routine vide', 'New empty routine')}
        icon={<Plus color={colors.onAccent} size={18} />}
        loading={busy}
        onPress={async () => choose(await newRoutine(db), true)}
      />

      {routines?.length ? <SectionTitle>{t('Mes routines', 'My routines')}</SectionTitle> : null}
      {(routines ?? []).map((r) => (
        <Card key={r.id} onPress={() => !busy && choose(r.id)} accessibilityLabel={`${t('Choisir', 'Choose')} ${r.name}`}>
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1 }}>
              <Text weight="700">{r.name}</Text>
              <Text variant="sm" color="textMuted">
                {r.items} {t('exercice', 'exercise')}{r.items > 1 ? 's' : ''}
                {r.est_minutes ? ` · ~${r.est_minutes} min` : ''}
              </Text>
            </View>
            <ChevronRight color={colors.textMuted} size={20} />
          </Row>
        </Card>
      ))}

      <SectionTitle>{t('À partir d’un modèle', 'From a template')}</SectionTitle>
      <Text variant="sm" color="textMuted">
        {t('Crée une nouvelle routine modifiable, adaptée à ton matériel.', 'Creates a new editable routine, adapted to your equipment.')}
      </Text>
      <Row wrap gap={1}>
        {templateGroups().map((g) => (
          <Chip key={g.value} label={g.label} selected={group === g.value} onPress={() => setGroup(g.value)} />
        ))}
      </Row>
      <Row wrap gap={1}>
        <Chip label={t('Tout', 'All')} selected={gear === 'all'} onPress={() => setGear('all')} />
        <Chip label={t('Sans matériel', 'No equipment')} selected={gear === 'none'} onPress={() => setGear('none')} />
        <Chip label={t('Barre et barres parallèles', 'Bar and parallel bars')} selected={gear === 'bar'} onPress={() => setGear('bar')} />
      </Row>
      {templates.length ? null : (
        <Text variant="sm" color="textMuted">
          {t('Aucun modèle avec ce matériel dans cette catégorie.', 'No template with this equipment in this category.')}
        </Text>
      )}
      {templates.map((tpl) => (
        <Card
          key={tpl.key}
          accessibilityLabel={`${t('Modèle', 'Template')} ${tpl.name}`}
          onPress={async () => {
            if (busy) return;
            const { id } = await createRoutineFromTemplate(db, tpl.key);
            choose(id);
          }}>
          <Text weight="700">{tpl.name}</Text>
          <Text variant="sm" color="textMuted">
            {tpl.description}
          </Text>
          <Text variant="xs" color="textMuted">
            {tpl.gear === 'none' ? t('Sans matériel', 'No equipment') : t('Barre', 'Bar')} · {tpl.items.length} {t('exercices', 'exercises')}
            {tpl.format ? ` · ${tpl.format.toUpperCase()}${tpl.minutes ? ` ${tpl.minutes} min` : ''}` : ''}
          </Text>
        </Card>
      ))}
    </Screen>
  );
}
