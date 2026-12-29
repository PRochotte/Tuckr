<p align="center">
  <img src="docs/media/icon.png" width="96" alt="Tuckr icon" />
</p>

<h1 align="center">Tuckr</h1>

<p align="center"><b>A calisthenics & running tracker that adapts to you — built because every other app was ugly.</b></p>

<p align="center">
  <a href="https://github.com/PRochotte/Tuckr/actions/workflows/build.yml"><img alt="Build" src="https://github.com/PRochotte/Tuckr/actions/workflows/build.yml/badge.svg" /></a>
  <img alt="Platform" src="https://img.shields.io/badge/platform-Android-3DDC84?logo=android&logoColor=white" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-React%20Native-3178C6?logo=typescript&logoColor=white" />
  <img alt="Min Android" src="https://img.shields.io/badge/Android-7.0%2B-informational" />
  <a href="LICENSE"><img alt="License" src="https://img.shields.io/badge/license-MIT-blue" /></a>
  <a href="https://github.com/PRochotte/Tuckr/releases/latest"><img alt="Release" src="https://img.shields.io/github/v/release/PRochotte/Tuckr" /></a>
</p>

<p align="center"><img src="docs/media/demo.gif" width="260" alt="Demo" /></p>

## Why

I used to track everything in a spreadsheet. The apps I tried either ignored circuits, forgot that I had just taken two weeks off, or simply looked bad. Tuckr is the app I wanted: it knows how my session is built, lets me change it on the fly, and picks my next targets from what I actually did. Everything stays on the phone.

## Features

**Training**
- Sessions split into phases: warm-up, skill, strength, cool-down
- Circuits, supersets, EMOM, AMRAP and pyramids
- Validate a set, rest timer starts, next exercise; add, replace or skip exercises mid-session
- Hold timers with a countdown ring, audio and voice cues
- Home or away: one program, two versions of a session, picked when you start
- Fatigue and pain after each session, one tap each; the band used is kept on every set
- Several programs at once, each on its own weekdays; import a program from a JSON file

**Progression**
- Automatic targets: 2 clean sessions in a row, then +1 rep or +1 s on every set (9/9/9 → 10/10/10)
- Missed targets restart from what you really did, not from where you "should" be
- Stall detection, with a "lighter session" offer from the coach
- Rule-based mini coach: level quiz, tiers per track, monthly test
- Skill trees from easy to hard variations, with a harder-variation offer

**Running**
- Run log with pace, effort (RPE) and the weather (Open-Meteo, opt-in)
- Strava import from the official data export
- Adaptive two-days-a-week plan (see below)

**Stats & export**
- Weekly volume, streaks, muscle load, per-exercise progress charts
- Export to JSON, CSV and PDF; automatic backups to a folder you choose
- 100 % local: no account, no server

## Screenshots

| Session | Skill tree | Running | Stats |
|---|---|---|---|
| <img src="docs/media/screen-workout.png" width="180" /> | <img src="docs/media/screen-progress.png" width="180" /> | <img src="docs/media/screen-running.png" width="180" /> | <img src="docs/media/screen-stats.png" width="180" /> |

## How it works

### Progression

Each exercise stores the lowest target of its sets and how many sets ask one more (10/10/9 after a miss). A session is clean when every set reaches its target at RPE 8 or less. Two in a row raise every set by one; a session that falls short restarts from the work actually done, spread evenly over the sets.

```mermaid
flowchart LR
  A[Session finished] --> B{All targets met, RPE 8 or less?}
  B -- yes --> H{Second clean session in a row?}
  H -- yes --> C[One more rep or second on every set]
  H -- no --> E
  B -- no --> D[Restart from what was done, spread over the sets]
  C --> E{Stalled several sessions?}
  D --> E
  E -- yes --> F[Coach offers a lighter session: -2 reps or -10 s, load -10 %]
  E -- no --> G[Next targets saved]
```

The logic lives in [`src/data/workouts.ts`](src/data/workouts.ts) (`restartFrom`, `setTarget`, `easeStalled`).

### Adaptive running plan

Two days a week: the last one is the long run, the other one alternates intervals and tempo. Nothing is pre-computed: each planned run is derived from the runs you really logged, so a skipped session simply doesn't move the plan forward.

- Long run: about +10 % a week, held when the last one felt very hard (RPE 9+), every 4th is a recovery run at 80 %
- Intervals: one more repeat per session (6 → 10 × 1 min, then 6 → 10 × 90 s)
- Tempo: +3 min per session (15 → 30 min)

See [`src/data/runs.ts`](src/data/runs.ts) (`planRun`).

## Tech stack & architecture

- **Expo SDK 58 / React Native 0.88, TypeScript**: one codebase, Android build without a Mac
- **expo-router**: file-based routes in `src/app`
- **expo-sqlite** with versioned migrations (`src/db`): fast local queries, data stays on the device
- **expo-print / expo-sharing**: PDF export and file sharing without a backend
- **Rule-based coach, no AI service**: works offline and is predictable

```
src/
  app/     screens (tabs, workout, run, tree, program...)
  coach/   level quiz and coach rules
  data/    progression, runs, stats, backup, import (pure logic + SQL)
  db/      schema, migrations, exercise catalogue
  ui/      shared components, charts, exercise figures
  theme/   design tokens (colours, type, accents)
```

## Install

**From a release:** download the APK from [Releases](https://github.com/PRochotte/Tuckr/releases/latest) and open it on your Android phone (allow installs from this source).

**Latest build of main:** every push publishes a signed APK in the [`main-build`](https://github.com/PRochotte/Tuckr/releases/tag/main-build) pre-release. It installs over the previous one and keeps your data. How the key works: [docs/signing.md](docs/signing.md).

**From source:**

```bash
git clone https://github.com/PRochotte/Tuckr.git
cd Tuckr
npm install
npx expo start            # dev server (Expo Go)
npm test                  # migration, import and progression checks
npx expo prebuild -p android && cd android && ./gradlew assembleDebug   # debug APK
```

On Windows, `npm run apk` builds a release APK locally (Java 17 and the Android SDK required), signed with the release key when it is on the PC.

## Roadmap

- Let users build their own skill trees
- Resume gently after a long break (reduce targets based on days since the last session)
- Running goal (e.g. a 10 km target) feeding the plan
- Unit tests for the running plan

## Author

Pierre César — [prochotte.github.io](https://prochotte.github.io)

<details>
<summary>Résumé en français</summary>

**Tuckr** est une app Android de suivi de calisthénie et de course à pied, 100 % locale. Elle gère des séances en phases (échauffement, skill, force, retour au calme) avec circuits, EMOM et AMRAP, un minuteur de repos, et ajuste automatiquement les objectifs de reps ou de secondes à partir de ce que tu as réellement fait. Elle propose un mini coach à règles, des arbres de progression, un plan de course adaptatif sur deux séances par semaine, des statistiques, et des exports JSON, CSV et PDF. Aucune connexion ni compte n'est nécessaire.

Installation : télécharge l'APK dans les [Releases](https://github.com/PRochotte/Tuckr/releases/latest).

</details>
