import { router } from 'expo-router';
import { Check, Download, RotateCcw, Upload } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, Platform, Pressable, Switch, View } from 'react-native';

import { exportCsv, exportJson, lastExport, pickBackupFile, resetAll, restoreBackup } from '@/data/backup';
import { generateDemoHistory } from '@/data/demo';
import { useDb, useLoad, useProfile } from '@/data/hooks';
import { updateProfile } from '@/data/profile';
import { radius, space, useTheme, type ThemeMode } from '@/theme/theme';
import { tokens, type AccentName } from '@/theme/tokens';
import { accentName, Button, Card, Row, Screen, Segmented, SectionTitle, Text } from '@/ui/primitives';
import { locale, t, useLanguage, type Lang } from '@/i18n';



function confirm(title: string, body: string, action = t('Remplacer', 'Replace')): Promise<boolean> {
  if (Platform.OS === 'web') return Promise.resolve(window.confirm(`${title}\n\n${body}`));
  return new Promise((resolve) =>
    Alert.alert(title, body, [
      { text: t('Annuler', 'Cancel'), style: 'cancel', onPress: () => resolve(false) },
      { text: action, style: 'destructive', onPress: () => resolve(true) },
    ]),
  );
}

export default function Settings() {
  const db = useDb();
  const { colors, mode, setMode, accent, setAccent, scheme } = useTheme();
  const { profile, refresh } = useProfile();
  const { data: last, reload } = useLoad(lastExport);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const { lang, exerciseLang, setLanguage } = useLanguage();
  const [switching, setSwitching] = useState(false);
  const changeLanguage = async (ui: Lang, ex: Lang) => {
    setSwitching(true);
    // the app remounts in the new language; come back to this screen
    await setLanguage(ui, ex);
    router.navigate('/settings');
  };

  async function run(key: string, fn: () => Promise<string | void>) {
    setBusy(key);
    setMessage(null);
    try {
      const r = await fn();
      if (r) setMessage({ ok: true, text: r });
      reload();
    } catch (e) {
      setMessage({ ok: false, text: (e as Error).message });
    } finally {
      setBusy(null);
    }
  }

  return (
    <Screen>
      <Text variant="2xl" header>
        {t('Réglages', 'Settings')}
      </Text>

      <SectionTitle>{t('Langue', 'Language')}</SectionTitle>
      <Segmented<Lang>
        label={t('Langue de l’app', 'App language')}
        value={lang}
        onChange={(v) => changeLanguage(v, v === 'en' ? 'en' : exerciseLang)}
        options={[
          { value: 'fr', label: 'Français' },
          { value: 'en', label: 'English' },
        ]}
      />
      <Text weight="600">{t('Noms des exercices', 'Exercise names')}</Text>
      <Segmented<Lang>
        label={t('Noms des exercices', 'Exercise names')}
        value={exerciseLang}
        onChange={(v) => changeLanguage(lang, v)}
        options={[
          { value: 'fr', label: t('En français', 'In French') },
          { value: 'en', label: t('En anglais', 'In English') },
        ]}
      />
      <Text variant="sm" color="textMuted" live>
        {switching
          ? t('Changement de langue…', 'Switching language…')
          : t('Par exemple « Front lever groupé » ou « Tuck front lever ». Tes routines et ton historique suivent automatiquement.', 'For example “Front lever groupé” or “Tuck front lever”. Your routines and history follow automatically.')}
      </Text>

      <SectionTitle>{t('Apparence', 'Appearance')}</SectionTitle>
      <Segmented<ThemeMode>
        label={t('Thème', 'Theme')}
        value={mode}
        onChange={setMode}
        options={[
          { value: 'system', label: 'Auto' },
          { value: 'light', label: t('Clair', 'Light') },
          { value: 'dark', label: t('Sombre', 'Dark') },
        ]}
      />
      <Text weight="600">{t('Couleur principale', 'Accent colour')}</Text>
      <View accessibilityRole="radiogroup" accessibilityLabel={t('Couleur principale', 'Accent colour')} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[3] }}>
        {(Object.keys(tokens.accents) as AccentName[]).map((a) => {
          const c = tokens.accents[a][scheme].accent;
          const on = accent === a;
          return (
            <Pressable
              key={a}
              accessibilityRole="radio"
              accessibilityLabel={accentName(a)}
              accessibilityState={{ checked: on }}
              onPress={() => setAccent(a)}
              style={{ alignItems: 'center', gap: space[1], width: 64 }}>
              <View
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: radius.pill,
                  backgroundColor: c,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderWidth: on ? 3 : 0,
                  borderColor: colors.text,
                }}>
                {on ? <Check color={tokens.accents[a][scheme].onAccent} size={22} /> : null}
              </View>
              <Text variant="xs" color={on ? 'text' : 'textMuted'}>
                {accentName(a)}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <SectionTitle>{t('Séance', 'Workout')}</SectionTitle>
      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <View style={{ flex: 1 }}>
            <Text weight="600">{t('Guidage vocal', 'Voice guidance')}</Text>
            <Text variant="sm" color="textMuted">
              {t('Annonce les exercices, les séries et la fin du repos.', 'Announces exercises, sets and the end of rest.')}
            </Text>
          </View>
          <Switch
            accessibilityLabel={t('Guidage vocal', 'Voice guidance')}
            value={(profile?.audio_autoplay ?? 1) === 1}
            onValueChange={async (v) => {
              await updateProfile(db, { audio_autoplay: v ? 1 : 0 });
              refresh();
            }}
            trackColor={{ true: colors.accent, false: colors.borderInput }}
            thumbColor={colors.surface}
            {...{ activeThumbColor: colors.surface }}
          />
        </Row>
      </Card>

      <SectionTitle>{t('Mes données', 'My data')}</SectionTitle>
      <Card>
        <Text color="textMuted">
          {t('Tout est enregistré sur ce téléphone, sans compte. Exporte régulièrement une sauvegarde pour ne rien perdre si tu changes de téléphone.', 'Everything is stored on this phone, with no account. Export a backup regularly so you lose nothing if you change phones.')}
        </Text>
        <Text variant="sm" color="textMuted">
          {t('Dernière sauvegarde', 'Last backup')} : {last ? new Date(last.created_at).toLocaleString(locale()) : t('jamais', 'never')}
        </Text>
        <Button
          label={t('Exporter une sauvegarde (JSON)', 'Export a backup (JSON)')}
          icon={<Download color={colors.onAccent} size={18} />}
          loading={busy === 'json'}
          onPress={() => run('json', async () => `${t('Sauvegarde créée', 'Backup created')} : ${await exportJson(db)}`)}
        />
        <Button
          label={t('Exporter l’historique (CSV)', 'Export history (CSV)')}
          variant="secondary"
          loading={busy === 'csv'}
          onPress={() => run('csv', async () => `${t('Fichier créé', 'File created')} : ${await exportCsv(db)}`)}
        />
        <Button
          label={t('Restaurer une sauvegarde', 'Restore a backup')}
          variant="secondary"
          icon={<Upload color={colors.text} size={18} />}
          loading={busy === 'import'}
          onPress={() =>
            run('import', async () => {
              const file = await pickBackupFile();
              if (!file) return;
              const sessions = file.tables.workout_sessions?.length ?? 0;
              const date = new Date(file.exported_at).toLocaleDateString(locale());
              const ok = await confirm(
                t('Remplacer les données ?', 'Replace your data?'),
                t(`La sauvegarde du ${date} contient ${sessions} séances. Tes données actuelles seront remplacées.`, `The backup from ${date} holds ${sessions} sessions. Your current data will be replaced.`),
              );
              if (!ok) return;
              await restoreBackup(db, file);
              await refresh();
              return t('Sauvegarde restaurée.', 'Backup restored.');
            })
          }
        />
        {message ? (
          <Text variant="sm" color={message.ok ? 'success' : 'danger'} live>
            {message.text}
          </Text>
        ) : null}
      </Card>
      <Card>
        <Text weight="600">{t('Tout réinitialiser', 'Reset everything')}</Text>
        <Text variant="sm" color="textMuted">
          {t(
            'Efface tes séances, programmes, routines, progression, records et messages du coach, puis relance le test de niveau. La langue et l’apparence sont conservées.',
            'Erases your sessions, programs, routines, progress, records and coach messages, then restarts the level test. Language and appearance are kept.',
          )}
        </Text>
        <Button
          label={t('Tout réinitialiser', 'Reset everything')}
          variant="danger"
          icon={<RotateCcw color={colors.onAccent} size={18} />}
          loading={busy === 'reset'}
          onPress={() =>
            run('reset', async () => {
              const ok = await confirm(
                t('Tout effacer ?', 'Erase everything?'),
                t(
                  'Toutes tes données seront supprimées de ce téléphone. Exporte une sauvegarde avant si tu veux pouvoir revenir en arrière.',
                  'All your data will be deleted from this phone. Export a backup first if you want to be able to go back.',
                ),
                t('Tout effacer', 'Erase everything'),
              );
              if (!ok) return;
              await resetAll(db);
              await refresh();
              router.replace('/onboarding');
            })
          }
        />
      </Card>
      {__DEV__ ? (
        <Card>
          <Text weight="600">{t('Développement', 'Development')}</Text>
          <Text variant="sm" color="textMuted">
            {t('Ajoute 20 séances fictives réparties sur 10 semaines pour tester les graphiques. Visible seulement en mode développement.', 'Adds 20 made-up sessions over 10 weeks to test the charts. Only visible in development mode.')}
          </Text>
          <Button
            label={t('Générer un historique de démo', 'Generate demo history')}
            variant="secondary"
            loading={busy === 'demo'}
            onPress={() =>
              run('demo', async () => {
                await generateDemoHistory(db);
                return t('Historique de démo ajouté.', 'Demo history added.');
              })
            }
          />
          <Button label={t('Voir toutes les illustrations', 'See all illustrations')} variant="ghost" onPress={() => router.push('/dev/figures')} />
        </Card>
      ) : null}
    </Screen>
  );
}
