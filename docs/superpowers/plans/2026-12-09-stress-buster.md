# Stress Buster Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A single-file browser game where the player uploads a photo, it appears on a cartoon punching bag, and they punch it (click / spacebar) until a timer expires, ending with a K.O. stats screen and a breathing calm-down.

**Architecture:** One `index.html` with inline CSS and two inline scripts: `<script id="sb-logic">` holds pure, DOM-free game logic exposed as `globalThis.SBLogic` (unit-tested in Node by extracting that script); the second script holds screens, canvas rendering, input, effects and audio. A requestAnimationFrame loop drives a Canvas 2D scene.

**Tech Stack:** Vanilla JS (ES2020), Canvas 2D, Web Audio API, Node 22 `node:test` + `node:vm` for logic tests. No dependencies.

**Spec:** `docs/superpowers/specs/2026-12-09-stress-buster-design.md`

## Global Constraints
- Single file `index.html`, opens by double-click in Chrome/Edge; no external requests (no CDNs, fonts, images, audio files).
- Photo never leaves the browser (FileReader/object URL only; no fetch/XHR anywhere).
- Controls: **mouse click** and **Spacebar** only. No other keys.
- Round lengths: 30s and 60s. Last 5s: timer flashes red, ticking speeds up.
- Combo window 400ms; Rage Mode at combo ≥ 10, escalated at ≥ 25.
- Calm-down breathing ≈ 15s, skippable.
- Style: cartoony, bright; no gore.
- Git: project is not a repo; do not init or commit unless the user asks.

## Review Focus
1. **Holding Spacebar** — key auto-repeat must not fire punches; one press = one punch (`if (e.repeat) return`). Space must not scroll the page or re-click a focused button (`preventDefault`, blur buttons on round start). Test in Task 3.
2. **Wrong or odd upload** — a non-image file shows a friendly error and keeps FIGHT disabled; very tall/wide photos center-crop to a square; huge photos (e.g. 6000px) are downscaled to 512px before use. Tests in Task 1 (`cropSquare`) and manual check in Task 2.
3. **Tab hidden / laptop lag mid-round** — frame `dt` is clamped to 50ms so the bag physics never explodes; timer uses wall-clock so the round still ends on time. Test in Task 1 (`stepPendulum` with large dt stays bounded).
4. **Audio blocked before a user gesture** — AudioContext is created/resumed on the FIGHT click; if Web Audio is unavailable the game still runs silently. Manual check in Task 5.
5. **Window resize mid-round** — canvas re-fits (devicePixelRatio-aware) and the bag stays centered. Manual check in Task 3.

---

### Task 1: Page skeleton + pure game logic with tests

**Files:**
- Create: `index.html` (doctype, `<title>Stress Buster</title>`, empty `<div id="app">`, `<script id="sb-logic">`, empty main `<script>`)
- Create: `tests/logic.test.mjs`
- Create: `package.json` (`{"type":"module","scripts":{"test":"node --test tests/"}}`)

**Interfaces — Produces (`globalThis.SBLogic`):**
- `comboStep(state: {count, best, lastT}, t: number /*ms*/) -> {count, best, lastT}` — count+1 if `t - lastT <= 400`, else 1; `best = max(best, count)`. Initial state `{count:0,best:0,lastT:-Infinity}`.
- `rageLevel(count) -> 0 | 1 | 2` — 0 if <10, 1 if 10–24, 2 if ≥25.
- `damageStage(punches) -> 0|1|2|3` — thresholds 15 (dizzy), 40 (bandage), 80 (swirly eyes).
- `timeLeft(startMs, nowMs, durationSec) -> seconds (float, ≥0)`; `isFinalSeconds(left) -> left > 0 && left <= 5`.
- `stepPendulum(s: {angle, vel}, dt /*sec*/, opts={gravity:9.8, length:1.6, damping:1.8}) -> {angle, vel}` — clamps `dt` to 0.05 internally; semi-implicit Euler: `vel += (-(g/L)*sin(angle) - damping*vel)*dt; angle += vel*dt`; angle clamped to ±1.1 rad.
- `applyImpulse(s, hitX /*-1..1 relative to bag center*/, strength /*0..1*/) -> {angle, vel}` — `vel += -dir * (1.5 + 2.5*strength)` where `dir = sign(hitX)`, or a random ±1 when `hitX === 0` (spacebar). A hit on the left pushes the bag right (positive vel).
- `computeStats({punches, durationSec, bestCombo}) -> {punches, pps, bestCombo, stressReleased}` — `pps` rounded to 1 decimal; `stressReleased = clamp(round(pps*10 + bestCombo), 0, 100)`; 0 punches → 0.
- `cropSquare(w, h) -> {sx, sy, size}` — centered square, `size = min(w,h)`.
- `fitSize(w, h, max=512) -> {w, h}` — scale down preserving ratio if either side > max; never upscales.
- `pickWord(rng: () => number) -> string` from `["POW!","BAM!","WHAM!","BOOM!","SMACK!","KAPOW!","THWACK!","OOF!"]`.

- [ ] **Step 1: Write failing tests** in `tests/logic.test.mjs`. Loader: read `index.html`, regex-extract the contents of `<script id="sb-logic">…</script>`, run with `vm.runInNewContext(code, ctx)`, use `ctx.SBLogic`. Tests:
  - `comboStep`: hits at 0,300,650 → count 3; next at 1200 → count 1, best 3.
  - `rageLevel`: 9→0, 10→1, 24→1, 25→2.
  - `damageStage`: 0→0, 14→0, 15→1, 40→2, 80→3.
  - `timeLeft(0, 25000, 30)` → 5; `timeLeft(0, 40000, 30)` → 0; `isFinalSeconds(5)` true, `(5.1)` false, `(0)` false.
  - `stepPendulum`: from `{angle:0.8, vel:0}` stepping 600× dt=1/60 → `|angle| < 0.02`; one step with dt=5 → `|angle| <= 1.1` and finite.
  - `applyImpulse({angle:0,vel:0}, -0.5, 1).vel > 0`; `hitX = 0.5` → vel < 0.
  - `computeStats({punches:0,durationSec:30,bestCombo:0})` → stressReleased 0, pps 0; `{punches:150,durationSec:30,bestCombo:40}` → pps 5, stressReleased 90; `{punches:600,…30,bestCombo:100}` → 100.
  - `cropSquare(4000,1000)` → `{sx:1500, sy:0, size:1000}`; `cropSquare(800,2400)` → `{sx:0, sy:800, size:800}`.
  - `fitSize(6000,3000)` → `{w:512,h:256}`; `fitSize(300,200)` → `{w:300,h:200}`.
  - `pickWord(() => 0)` → `"POW!"`.
- [ ] **Step 2: Run** `npm test` — Expected: FAIL (SBLogic undefined).
- [ ] **Step 3: Implement** the functions above in the `sb-logic` script, assigning `globalThis.SBLogic = {...}`.
- [ ] **Step 4: Run** `npm test` — Expected: all PASS.

---

### Task 2: Setup screen (upload, crop preview, duration, FIGHT)

**Files:** Modify `index.html` (markup, CSS, main script)

**Interfaces:**
- Consumes: `SBLogic.cropSquare`, `SBLogic.fitSize`.
- Produces: `state.faceCanvas: HTMLCanvasElement` (square, ≤512px, center-cropped photo); `state.durationSec: 30|60`; `showScreen(name: "setup"|"round"|"results")`; `startRound()` (stub here, filled in Task 3).

- [ ] **Step 1: Build markup/CSS** — `#screen-setup`: big cartoony title "STRESS BUSTER", tagline, drop zone (dashed, glows on dragover) with hidden `<input type=file accept="image/*">`, circular preview, segmented 30s/60s toggle (default 30), "FIGHT!" button disabled until a photo loads, small note "Your photo never leaves this device." Bright gradient background, bold system display font stack (`"Impact","Arial Black",sans-serif`).
- [ ] **Step 2: Implement `loadPhoto(file: File): Promise<void>`** — reject non-`image/*` or decode failure with inline message "That doesn't look like a photo — try a JPG or PNG."; on success draw cropped+downscaled image into `state.faceCanvas`, show preview, enable FIGHT. Wire click-to-browse and drag-drop.
- [ ] **Step 3: Manual check** — open `index.html`: upload a JPG (preview circular), a very wide panorama (centered crop), a `.txt` (error, FIGHT stays disabled), drag-drop works, 60s toggle selectable.

---

### Task 3: Round scene — canvas, bag physics, gloves, timer, input

**Files:** Modify `index.html`

**Interfaces:**
- Consumes: `state.faceCanvas`, `state.durationSec`, `SBLogic.stepPendulum/applyImpulse/comboStep/rageLevel/timeLeft/isFinalSeconds`.
- Produces: `punch(hitX: number /*-1..1*/, hitY: number /*-1..1*/, source: "mouse"|"key")` — the single entry point every effect/audio task hooks into via `onPunch` listeners array `state.punchListeners: Array<(info) => void>` where `info = {x, y /*canvas px*/, hitX, combo, rage, punches}`; `onRoundEnd` callbacks `state.endListeners`; `state.round = {startMs, punches, combo:{count,best,lastT}, bag:{angle,vel}, squash}`.

- [ ] **Step 1: Canvas + loop** — full-window canvas sized by `devicePixelRatio`, refit on `resize`; rAF loop computing `dt` (ms→s) and calling `update(dt)` / `draw()`.
- [ ] **Step 2: Draw scene** — gym backdrop (brick wall, floor, spotlight), ceiling chain, red leather bag (rounded capsule with highlight + stitching) rotating around its chain pivot by `bag.angle`, photo drawn circular via `clip()` on the upper bag, squash-and-stretch from `squash` (decays toward 0). Two gloves at the bottom; the punching glove (alternating L/R) lunges toward the hit point for ~120ms.
- [ ] **Step 3: HUD** — big round timer clock at top (ring depletes, seconds number); punch counter; combo meter bar (fills toward 25). In final 5s the clock pulses red.
- [ ] **Step 4: Input** — `mousedown` on canvas → `punch` with hit point clamped into the bag's bounds; `keydown` Space → `preventDefault()`, ignore `e.repeat`, `punch(0,0,"key")`. Input ignored outside the round. On round start, blur the focused element.
- [ ] **Step 5: Round end** — when `timeLeft` hits 0, stop accepting punches, fire `endListeners`, then `showScreen("results")` (results built in Task 6; until then log stats).
- [ ] **Step 6: Manual check** — bag swings opposite to hit side and settles; holding Space gives exactly one punch; Space doesn't scroll; resize window mid-round keeps bag centered; round ends at 30s.

---

### Task 4: Juice — shake, hit-stop, comic text, particles, damage, Rage Mode

**Files:** Modify `index.html`

**Interfaces:** Consumes `state.punchListeners`, `SBLogic.pickWord`, `SBLogic.damageStage`, `SBLogic.rageLevel`.

- [ ] **Step 1: Screen shake + hit-stop** — each punch adds shake (amplitude scaled by rage level) decaying over ~200ms; freeze physics/effects updates for 40ms after a hit (timer keeps running).
- [ ] **Step 2: Comic text** — word from `pickWord(Math.random)` at hit point, random tilt ±20°, random bright fill + thick black outline, pop-in scale then fade over ~600ms. Max ~12 alive.
- [ ] **Step 3: Particles** — per hit: 6–10 star shapes, 3–5 sweat drops, a dust puff; gravity + fade; pool capped at 300.
- [ ] **Step 4: Face damage overlays** by `damageStage(punches)`: 1 → stars orbiting above the face; 2 → plus crossed bandage on the face; 3 → plus swirly-eye overlay. Face squishes horizontally on hit.
- [ ] **Step 5: Rage Mode** — entering level 1 shows "RAGE MODE!" banner and fiery orange edge glow (pulsing radial gradient); level 2 → "MAXIMUM RAGE!!" and red flicker, bigger particles/text. Glow fades when combo drops.
- [ ] **Step 6: Manual check** — rapid clicking reaches Rage Mode at 10; stopping >400ms removes it; damage stages appear at 15/40/80 punches; frame rate stays smooth during spam.

---

### Task 5: Audio (synthesized) + mute

**Files:** Modify `index.html`

**Interfaces:** Produces `sfx = {init(), punch(rage), bell(), cheer(), tick(fast:boolean), setMuted(bool)}`; all no-ops if Web Audio unavailable or not initialised.

- [ ] **Step 1: Implement** — `init()` creates/resumes AudioContext on the FIGHT click. `punch`: short noise burst through lowpass + sine thud dropping 150→50Hz, slight random pitch; `bell`: two detuned metallic sines with long decay, played at start and end; `cheer`: band-passed noise swell ~1.5s on entering Rage Mode and at K.O.; `tick`: short click each second in final 5s, twice per second (fast) in final 3s.
- [ ] **Step 2: Mute toggle** — 🔊/🔇 button top-right on all screens; remembers choice in `localStorage` key `sb-muted`.
- [ ] **Step 3: Manual check** — sounds play after FIGHT; mute silences instantly; no console errors.

---

### Task 6: K.O. results screen + breathing calm-down

**Files:** Modify `index.html`

**Interfaces:** Consumes `state.endListeners`, `SBLogic.computeStats`, `sfx.bell/cheer`.

- [ ] **Step 1: K.O. sequence on round end** — bell + cheer; chain snaps and bag drops off-screen with a bounce; giant "K.O.!" slams in (scale overshoot + shake) on the canvas (~1.5s).
- [ ] **Step 2: Results overlay** — stats from `computeStats`, each number counting up: Total punches, Punches/sec, Best combo, Stress released (big % meter filling). One fun line by stressReleased: <30 "Warm-up done.", <70 "That felt good, didn't it?", ≥70 "Absolutely demolished. Feel better?".
- [ ] **Step 3: Calm-down** — "Now breathe…" circle that expands 4s ("Breathe in") / contracts 4s ("Breathe out"), ~2 cycles (≈15s total), with "Skip" link. Then buttons "Play again" (same photo, same duration → round) and "New photo" (→ setup).
- [ ] **Step 4: Manual check** — full loop: setup → round → K.O. → stats → calm-down → Play again works twice in a row with state fully reset (punches, combo, damage, bag position, particles).

---

### Task 7: Final verification

- [ ] **Step 1:** `npm test` → all pass.
- [ ] **Step 2:** `grep -nE "fetch\(|XMLHttpRequest|https?://" index.html` → no network calls/external URLs.
- [ ] **Step 3:** Walk through every Review Focus item and every manual check above in Chrome; DevTools console shows no errors.
