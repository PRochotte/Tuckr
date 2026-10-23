import { router } from 'expo-router';
import { Check, Download, Upload } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, Platform, Pressable, Switch, View } from 'react-native';

import { exportCsv, exportJson, lastExport, pickBackupFile, restoreBackup } from '@/data/backup';
import { generateDemoHistory } from '@/data/demo';
import { useDb, useLoad, useProfile } from '@/data/hooks';
import { updateProfile } from '@/data/profile';
import { radius, space, useTheme, type ThemeMode } from '@/theme/theme';
import { tokens, type AccentName } from '@/theme/tokens';
import { ACCENT_NAMES, Button, Card, Row, Screen, Segmented, SectionTitle, Text } from '@/ui/primitives';



function confirm(title: string, body: string): Promise<boolean> {
  if (Platform.OS === 'web') return Promise.resolve(window.confirm(`${title}\n\n${body}`));
  return new Promise((resolve) =>
    Alert.alert(title, body, [
      { text: 'Annuler', style: 'cancel', onPress: () => resolve(false) },
      { text: 'Remplacer', style: 'destructive', onPress: () => resolve(true) },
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
        Réglages
      </Text>

      <SectionTitle>Apparence</SectionTitle>
      <Segmented<ThemeMode>
        label="Thème"
        value={mode}
        onChange={setMode}
        options={[
          { value: 'system', label: 'Auto' },
          { value: 'light', label: 'Clair' },
          { value: 'dark', label: 'Sombre' },
        ]}
      />
      <Text weight="600">Couleur principale</Text>
      <View accessibilityRole="radiogroup" accessibilityLabel="Couleur principale" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[3] }}>
        {(Object.keys(tokens.accents) as AccentName[]).map((a) => {
          const c = tokens.accents[a][scheme].accent;
          const on = accent === a;
          return (
            <Pressable
              key={a}
              accessibilityRole="radio"
              accessibilityLabel={ACCENT_NAMES[a]}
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
                {ACCENT_NAMES[a]}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <SectionTitle>Séance</SectionTitle>
      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <View style={{ flex: 1 }}>
            <Text weight="600">Guidage vocal</Text>
            <Text variant="sm" color="textMuted">
              Annonce les exercices, les séries et la fin du repos.
            </Text>
          </View>
          <Switch
            accessibilityLabel="Guidage vocal"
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

      <SectionTitle>Mes données</SectionTitle>
      <Card>
        <Text color="textMuted">
          Tout est enregistré sur ce téléphone, sans compte. Exporte régulièrement une sauvegarde pour ne rien perdre si tu changes de téléphone.
        </Text>
        <Text variant="sm" color="textMuted">
          Dernière sauvegarde : {last ? new Date(last.created_at).toLocaleString('fr-FR') : 'jamais'}
        </Text>
        <Button
          label="Exporter une sauvegarde (JSON)"
          icon={<Download color={colors.onAccent} size={18} />}
          loading={busy === 'json'}
          onPress={() => run('json', async () => `Sauvegarde créée : ${await exportJson(db)}`)}
        />
        <Button
          label="Exporter l’historique (CSV)"
          variant="secondary"
          loading={busy === 'csv'}
          onPress={() => run('csv', async () => `Fichier créé : ${await exportCsv(db)}`)}
        />
        <Button
          label="Restaurer une sauvegarde"
          variant="secondary"
          icon={<Upload color={colors.text} size={18} />}
          loading={busy === 'import'}
          onPress={() =>
            run('import', async () => {
              const file = await pickBackupFile();
              if (!file) return;
              const sessions = file.tables.workout_sessions?.length ?? 0;
              const ok = await confirm('Remplacer les données ?', `La sauvegarde du ${new Date(file.exported_at).toLocaleDateString('fr-FR')} contient ${sessions} séances. Tes données actuelles seront remplacées.`);
              if (!ok) return;
              await restoreBackup(db, file);
              await refresh();
              return 'Sauvegarde restaurée.';
            })
          }
        />
        {message ? (
          <Text variant="sm" color={message.ok ? 'success' : 'danger'} live>
            {message.text}
          </Text>
        ) : null}
      </Card>
      {__DEV__ ? (
        <Card>
          <Text weight="600">Développement</Text>
          <Text variant="sm" color="textMuted">
            Ajoute 20 séances fictives réparties sur 10 semaines pour tester les graphiques. Visible seulement en mode développement.
          </Text>
          <Button
            label="Générer un historique de démo"
            variant="secondary"
            loading={busy === 'demo'}
            onPress={() =>
              run('demo', async () => {
                await generateDemoHistory(db);
                return 'Historique de démo ajouté.';
              })
            }
          />
          <Button label="Voir toutes les illustrations" variant="ghost" onPress={() => router.push('/dev/figures')} />
        </Card>
      ) : null}
    </Screen>
  );
}
