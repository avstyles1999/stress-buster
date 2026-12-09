# Stress Buster — Design

## Intent
A playful stress-relief game: upload a photo of someone who's frustrating you, it appears on a cartoon punching bag, and you punch it as fast as you can until the timer runs out. Goal is a satisfying, funny release — not anything that feels genuinely violent or mean.

## Goals (v1)
- Runs on a laptop in Chrome/Edge, mouse + keyboard.
- Feels *juicy*: every punch has visible and audible impact.
- Zero setup: one HTML file, double-click to play.

## Non-goals (v1)
- Mobile/touch support, saved photos, extra weapons, shareable result card (v2 candidates).
- Accounts, servers, leaderboards.

## Anti-goals
- Realistic gore or violence — style stays cartoony.
- Uploading the photo anywhere. It never leaves the browser.

## Approaches considered
- **A. Single self-contained HTML file** (vanilla JS, Canvas 2D, Web Audio synthesized sounds) — **chosen**. No install, no assets, photo stays local; can also be published as a private artifact link.
- B. Vite + Phaser/PixiJS — richer engine, but needs Node tooling; overkill for one swinging bag.
- (Electron desktop app rejected: heavy for something a browser does well.)

## Design
**Screens**
1. **Setup** — title, photo upload (file picker + drag-drop), circular crop preview, round length choice (30s / 60s), "FIGHT!" button.
2. **Round** — gym backdrop, bag on chain with photo mapped onto it, gloves at the bottom, timer clock at top, combo meter, punch counter.
3. **K.O. results** — "K.O.!" slam, bag drops off chain, stats tally (total punches, punches/sec, best combo, "stress released %"), then a ~15s breathing calm-down (expand/contract circle, "breathe in / out"), buttons: Play again / New photo.

**Controls**: click on bag (hit at cursor point) or Spacebar (hit center). No other keys.. Gloves alternate left/right.

**Punch feedback**
- Bag: pendulum physics with damping; impulse direction from hit position; squash-and-stretch on impact.
- Screen shake + ~40ms hit-stop.
- Comic text (POW/BAM/WHAM/...) at hit point, random tilt and color.
- Particle bursts: stars, sweat drops, dust.
- Face damage stages by punch count: dizzy stars orbiting → bandage → swirly eyes overlay.

**Combo / Rage Mode**: combo increments if next punch within ~400ms, else resets. At x10 → "RAGE MODE" banner, fiery glow around screen, bigger effects; x25 escalates further.

**Timer**: big round clock; last 5s flashes red, ticking sound speeds up.

**Audio** (Web Audio, synthesized): punch thud (noise burst + low sine), bell (start/end), crowd cheer (filtered noise swell) on combos and K.O. Mute toggle.

**Tech**: one file `index.html`, vanilla JS, `<canvas>` with requestAnimationFrame loop, devicePixelRatio-aware. No external dependencies.

## Left to the builder
Exact colors, fonts (system/web-safe bold display font), particle counts, physics constants, damage thresholds, and wording of fun messages.
