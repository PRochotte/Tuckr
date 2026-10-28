import { router } from 'expo-router';
import { Check, Download, RotateCcw, Upload } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, Platform, Pressable, Switch, View } from 'react-native';

import { autoBackup, autoBackupSupported, backupFolderName, exportCsv, exportJson, lastExport, pickBackupFile, pickBackupFolder, resetAll, restoreBackup } from '@/data/backup';
import { exportHistoryPdf } from '@/data/report';
import { getSetting, setSetting } from '@/data/settings';
import { reminderSettings, setupNotifications, syncReminders } from '@/notify';
import { generateDemoHistory } from '@/data/demo';
import { useDb, useLoad, useProfile } from '@/data/hooks';
import { updateProfile } from '@/data/profile';
import { radius, space, useTheme, type ThemeMode } from '@/theme/theme';
import { tokens, type AccentName } from '@/theme/tokens';
import { accentName, Button, Card, Chip, Row, Screen, Segmented, SectionTitle, Text } from '@/ui/primitives';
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
  const { data: last, reload: reloadLast } = useLoad(lastExport);
  const { data: prefs, reload: reloadPrefs } = useLoad(async (d) => ({
    reminders: await reminderSettings(d),
    autoOn: (await getSetting(d, 'auto_backup_on')) !== '0',
    folder: await backupFolderName(d),
    backupError: (await getSetting(d, 'auto_backup_error')) || null,
  }));
  const reload = () => {
    reloadLast();
    reloadPrefs();
  };
  const switchProps = { trackColor: { true: colors.accent, false: colors.borderInput }, thumbColor: colors.surface, ...{ activeThumbColor: colors.surface } };
  async function setReminders(patch: { on?: boolean; time?: string }) {
    if (patch.on && !(await setupNotifications())) {
      setMessage({ ok: false, text: t('Notifications refusées : autorise-les dans les réglages du téléphone.', 'Notifications refused: allow them in the phone settings.') });
      return;
    }
    if (patch.on != null) await setSetting(db, 'reminders_on', patch.on ? '1' : '0');
    if (patch.time) await setSetting(db, 'reminder_time', patch.time);
    await syncReminders(db);
    reloadPrefs();
  }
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

      {Platform.OS !== 'web' ? (
        <>
          <SectionTitle>{t('Rappels', 'Reminders')}</SectionTitle>
          <Card>
            <Row style={{ justifyContent: 'space-between' }}>
              <View style={{ flex: 1 }}>
                <Text weight="600">{t('Rappel les jours d’entraînement', 'Reminder on training days')}</Text>
                <Text variant="sm" color="textMuted">
                  {t('Une notification avec la séance ou la course prévue ce jour-là.', 'A notification with the session or run planned that day.')}
                </Text>
              </View>
              <Switch
                accessibilityLabel={t('Rappels', 'Reminders')}
                value={!!prefs?.reminders.on}
                onValueChange={(on) => setReminders({ on })}
                {...switchProps}
              />
            </Row>
            {prefs?.reminders.on ? (
              <Row wrap>
                {['07:00', '12:00', '17:00', '18:00', '19:00', '20:00'].map((h) => (
                  <Chip key={h} label={h} selected={prefs.reminders.time === h} onPress={() => setReminders({ time: h })} />
                ))}
              </Row>
            ) : null}
          </Card>
        </>
      ) : null}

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
          label={t('Exporter l’historique (PDF)', 'Export history (PDF)')}
          variant="secondary"
          loading={busy === 'pdf'}
          onPress={() =>
            run('pdf', async () => {
              await exportHistoryPdf(db);
              return t('Historique exporté en PDF.', 'History exported as PDF.');
            })
          }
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
        {autoBackupSupported ? (
          <View style={{ gap: space[2], marginTop: space[2] }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <View style={{ flex: 1 }}>
                <Text weight="600">{t('Sauvegarde automatique', 'Automatic backup')}</Text>
                <Text variant="sm" color="textMuted">
                  {t('Chaque semaine, à l’ouverture de l’app. Les 4 dernières sont gardées.', 'Every week, when the app opens. The 4 latest are kept.')}
                </Text>
              </View>
              <Switch
                accessibilityLabel={t('Sauvegarde automatique', 'Automatic backup')}
                value={prefs?.autoOn ?? true}
                onValueChange={async (v) => {
                  await setSetting(db, 'auto_backup_on', v ? '1' : '0');
                  reloadPrefs();
                }}
                {...switchProps}
              />
            </Row>
            <Text variant="sm" color="textMuted">
              {t('Dossier', 'Folder')} :{' '}
              {prefs?.folder ??
                t('dans l’app (choisis plutôt un dossier synchronisé, Drive par exemple, pour la garder si tu perds ton téléphone)', 'inside the app (better pick a synced folder, Drive for example, to keep it if you lose your phone)')}
            </Text>
            {prefs?.backupError ? (
              <Text variant="sm" color="danger">
                {t('Dernier essai échoué', 'Last attempt failed')} : {prefs.backupError}
              </Text>
            ) : null}
            <Row wrap>
              <Button
                label={t('Choisir le dossier', 'Pick the folder')}
                size="sm"
                variant="secondary"
                onPress={() => run('folder', async () => ((await pickBackupFolder(db)) ? t('Dossier enregistré.', 'Folder saved.') : undefined))}
              />
              <Button
                label={t('Sauvegarder maintenant', 'Back up now')}
                size="sm"
                variant="secondary"
                loading={busy === 'auto'}
                onPress={() =>
                  run('auto', async () => {
                    const name = await autoBackup(db, true);
                    if (!name) throw new Error(t('La sauvegarde a échoué : choisis un autre dossier.', 'The backup failed: pick another folder.'));
                    return `${t('Sauvegarde créée', 'Backup created')} : ${name}`;
                  })
                }
              />
            </Row>
          </View>
        ) : null}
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
            'Efface tes séances, programmes, routines, courses, vidéos, progression, records et messages du coach, puis relance le test de niveau. La langue et l’apparence sont conservées.',
            'Erases your sessions, programs, routines, runs, videos, progress, records and coach messages, then restarts the level test. Language and appearance are kept.',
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
