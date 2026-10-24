import * as ImagePicker from 'expo-image-picker';
import { useVideoPlayer, VideoView } from 'expo-video';
import { Camera, Columns2, FolderOpen, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, Platform, Pressable, View } from 'react-native';

import { useDb, useLoad } from '@/data/hooks';
import { formatDay, localDate } from '@/data/util';
import { addVideo, deleteVideo, listVideos, videosSupported, type Video } from '@/data/videos';
import { radius, space, useTheme } from '@/theme/theme';
import { Button, Card, Chip, IconButton, Row, SectionTitle, Text } from './primitives';
import { t } from '@/i18n';

// One player per clip; remounted (by key) when the clip changes.
function Clip({ uri, height }: { uri: string; height: number }) {
  const { colors } = useTheme();
  const player = useVideoPlayer({ uri }, (p) => {
    p.loop = true;
  });
  return (
    <VideoView
      player={player}
      nativeControls
      contentFit="contain"
      style={{ width: '100%', height, borderRadius: radius.md, backgroundColor: colors.surface2 }}
    />
  );
}

const day = (iso: string) => formatDay(localDate(new Date(iso)));
const secs = (ms: number | null) => (ms ? ` · ${Math.round(ms / 1000)} s` : '');

export function ExerciseVideos({ exerciseId, name }: { exerciseId: string; name: string }) {
  const db = useDb();
  const { colors } = useTheme();
  const { data: videos, reload } = useLoad((d) => listVideos(d, exerciseId), [exerciseId]);
  const [shown, setShown] = useState<string | null>(null);
  const [compare, setCompare] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!videosSupported) {
    return (
      <>
        <SectionTitle>{t('Mes vidéos', 'My videos')}</SectionTitle>
        <Text variant="sm" color="textMuted">
          {t('Les vidéos se filment et se regardent dans l’app sur téléphone.', 'Videos are recorded and watched in the phone app.')}
        </Text>
      </>
    );
  }

  const list = videos ?? [];
  const current: Video | undefined = list.find((v) => v.id === shown) ?? list[list.length - 1];

  async function take(fromCamera: boolean) {
    setBusy(true);
    try {
      const perm = fromCamera ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert(t('Autorisation refusée', 'Permission denied'), t('Autorise l’accès dans les réglages du téléphone.', 'Allow access in the phone settings.'));
        return;
      }
      const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['videos'], videoMaxDuration: 120, quality: 1 };
      const res = fromCamera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
      if (res.canceled || !res.assets?.length) return;
      await addVideo(db, exerciseId, res.assets[0].uri, res.assets[0].duration ?? null);
      setShown(null);
      reload();
    } catch (e) {
      Alert.alert(t('Erreur', 'Error'), (e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function remove(v: Video) {
    Alert.alert(t('Supprimer la vidéo ?', 'Delete the video?'), `${name} · ${day(v.recorded_at)}`, [
      { text: t('Annuler', 'Cancel'), style: 'cancel' },
      {
        text: t('Supprimer', 'Delete'),
        style: 'destructive',
        onPress: async () => {
          await deleteVideo(db, v);
          if (shown === v.id) setShown(null);
          reload();
        },
      },
    ]);
  }

  return (
    <>
      <SectionTitle>{t('Mes vidéos', 'My videos')}</SectionTitle>
      <Text variant="sm" color="textMuted">
        {t('Filme-toi de temps en temps pour voir ta technique évoluer. Les vidéos restent sur ce téléphone.', 'Film yourself now and then to see your technique improve. Videos stay on this phone.')}
      </Text>
      <Row>
        <Button label={t('Filmer', 'Record')} size="sm" loading={busy} icon={<Camera color={colors.onAccent} size={16} />} onPress={() => take(true)} style={{ flex: 1 }} />
        <Button label={t('Importer', 'Import')} size="sm" variant="secondary" icon={<FolderOpen color={colors.text} size={16} />} onPress={() => take(false)} style={{ flex: 1 }} />
      </Row>

      {list.length >= 2 ? (
        <Chip label={t('Comparer la première et la dernière', 'Compare first and latest')} selected={compare} onPress={() => setCompare(!compare)} />
      ) : null}

      {compare && list.length >= 2 ? (
        <Card>
          <Row style={{ alignItems: 'flex-start' }}>
            <Columns2 color={colors.accent} size={18} />
            <Text weight="700">{t('Avant / maintenant', 'Before / now')}</Text>
          </Row>
          <Text variant="sm" color="textMuted">
            {day(list[0].recorded_at)}
          </Text>
          <Clip key={`a${list[0].id}`} uri={list[0].uri} height={220} />
          <Text variant="sm" color="textMuted">
            {day(list[list.length - 1].recorded_at)}
          </Text>
          <Clip key={`b${list[list.length - 1].id}`} uri={list[list.length - 1].uri} height={220} />
        </Card>
      ) : current ? (
        <Clip key={current.id} uri={current.uri} height={260} />
      ) : null}

      {[...list].reverse().map((v) => (
        <View
          key={v.id}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: space[2],
            padding: space[2],
            borderRadius: radius.md,
            backgroundColor: !compare && current?.id === v.id ? colors.accentSoft : colors.surface,
          }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${t('Lire la vidéo du', 'Play the video from')} ${day(v.recorded_at)}`}
            onPress={() => {
              setCompare(false);
              setShown(v.id);
            }}
            style={{ flex: 1, paddingVertical: space[2] }}>
            <Text>
              {day(v.recorded_at)}
              {secs(v.duration_ms)}
            </Text>
          </Pressable>
          <IconButton label={t('Supprimer la vidéo', 'Delete the video')} icon={<Trash2 color={colors.textMuted} size={18} />} onPress={() => remove(v)} />
        </View>
      ))}
      {Platform.OS === 'android' && list.length ? (
        <Text variant="xs" color="textMuted">
          {t('Les vidéos ne sont pas dans la sauvegarde JSON : garde aussi une copie dans ta galerie si tu y tiens.', 'Videos are not in the JSON backup: keep a copy in your gallery too if they matter to you.')}
        </Text>
      ) : null}
    </>
  );
}
