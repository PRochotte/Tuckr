// Voice cues that lower the user's music while they are spoken. Android text-to-speech does not ask for
// audio focus, so a silent sound plays alongside it with "duck others" to make music apps lower their volume.
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import * as Speech from 'expo-speech';
import { Platform } from 'react-native';

import { speechLang } from '@/i18n';

let player: AudioPlayer | null = null;

function duck(on: boolean) {
  if (Platform.OS === 'web') return;
  try {
    if (on) {
      if (!player) {
        setAudioModeAsync({ interruptionMode: 'duckOthers', playsInSilentMode: true, shouldPlayInBackground: false }).catch(() => {});
        player = createAudioPlayer(require('../assets/sounds/silence.wav'));
        player.loop = true;
      }
      player.play();
    } else {
      player?.pause();
    }
  } catch {
    // no ducking is better than no voice
  }
}

// Music comes back up once nothing is left in the speech queue.
function release() {
  Speech.isSpeakingAsync()
    .then((busy) => !busy && duck(false))
    .catch(() => duck(false));
}

export function speak(msg: string) {
  duck(true);
  Speech.speak(msg, { language: speechLang(), onDone: release, onStopped: release, onError: release });
}

// Short sounds for the timers: a beep every 10 s of a hold, a gong when a hold or a rest is over.
const cueSources = { beep: require('../assets/sounds/beep.wav'), gong: require('../assets/sounds/gong.wav') };
const cuePlayers: Partial<Record<keyof typeof cueSources, AudioPlayer>> = {};

export function cue(kind: keyof typeof cueSources) {
  if (Platform.OS === 'web') return;
  try {
    if (!player) setAudioModeAsync({ interruptionMode: 'duckOthers', playsInSilentMode: true, shouldPlayInBackground: false }).catch(() => {});
    const p = (cuePlayers[kind] ??= createAudioPlayer(cueSources[kind]));
    // a finished player stays at its end: rewind before replaying
    p.seekTo(0).catch(() => {}).then(() => p.play());
  } catch {
    // a missing sound must not break the timer
  }
}
