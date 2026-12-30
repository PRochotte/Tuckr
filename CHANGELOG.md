# Changelog

## v1.1.1

- The program screen shows the away and catch-up versions of each session

## v1.1.0

- Home or away: starting a planned session asks where you are and picks the matching version; both tick the same day of the program
- Program files can give a session an away version, and a catch-up version for the next session at home
- Place kept on each session, band kept on each set, both in the CSV and PDF exports
- Fatigue and pain asked right after the session, saved in one tap each
- Targets go up by one rep or one second after 2 clean sessions in a row, instead of one set per session
- An imported program starts at its own targets, not at the ones of the previous program
- Every push to main publishes a signed APK that installs over the previous one

## v1.0.0

First public release.

- Workouts in phases (warm-up, skill, strength, cool-down) with circuits, supersets, EMOM, AMRAP and pyramids
- Rest timer, add / replace / skip exercises during a session, audio and voice cues
- Automatic progression of reps and sets, with a lighter restart after a missed session
- Rule-based mini coach: level quiz, tiers per track, monthly test, stall detection
- Skill trees with an easier-to-harder path and a harder-variation offer
- Running log with weather, Strava export import and an adaptive two-days-a-week plan
- Stats: weekly volume, streaks, muscle load, per-exercise progress charts
- Export to JSON, CSV and PDF, automatic backups, import of program files
- 100 % local data (SQLite), no account, no network needed
