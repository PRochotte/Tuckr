# Video script — Tuckr (60-90 s)

Screen-record your phone during a real session. Portrait, 1080x2400, sound off (text overlays carry the story).

| # | Time | On screen (what you do) | Overlay text |
|---|---|---|---|
| 1 | 0-3 s | Hook: the rest ring already counting down in the middle of a set | "I tracked my workouts in Excel. Then I built this." |
| 2 | 3-15 s | Open a circuit session, validate a set of the first exercise | "Circuits, EMOM, AMRAP — built in" |
| 3 | 15-25 s | Rest timer runs, next exercise appears; add an exercise on the fly | "Validate. Rest. Next. Change anything mid-session." |
| 4 | 25-38 s | Session summary: targets for next time (10/9/9 → 10/10/9) | "Targets adapt to what you really did" |
| 5 | 38-48 s | Open a skill tree, tap the next variation | "Skill trees, easy to hard" |
| 6 | 48-60 s | Running tab: next planned run, then a logged run with weather | "A running plan that follows your real runs" |
| 7 | 60-72 s | Stats tab: weekly volume, an exercise progress chart | "Your progress, on your phone only" |
| 8 | 72-80 s | Settings > export (JSON / PDF) | "100 % local. Export anytime." |
| 9 | 80-90 s | Logo + GitHub link | "Tuckr — open source · github.com/PRochotte/Tuckr" |

## 15 s version (for `docs/media/demo.gif`)

| Time | On screen | Overlay |
|---|---|---|
| 0-3 s | Rest ring counting down | "Validate. Rest. Next." |
| 3-8 s | Validate a set, next exercise appears | "Circuits built in" |
| 8-12 s | Summary with next targets | "Targets adapt to you" |
| 12-15 s | Skill tree | "Tuckr" |

Convert to GIF: `ffmpeg -i demo.mp4 -vf "fps=12,scale=360:-1" -loop 0 docs/media/demo.gif`
