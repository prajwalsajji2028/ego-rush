# Ego Rush

A first-person **5v5 and 3v3 football game** for desktop browsers, built with **Three.js** and a **60 Hz realistic football physics engine**. Play online over WebSockets or instantly against AI squads on static hosting (Vercel).

## Features

- **Realistic 3D Football Physics**: `9.81 m/s²` gravity, quadratic aerodynamic drag with drag-crisis transition, 3D **Magnus spin** (sidespin curl, topspin dip, backspin loft), low-spin knuckleball vortex flutter, spin-coupled turf bounce & rolling resistance, cylindrical goalpost/crossbar ricochets, soft goal nets, and goalkeeper parries.
- **Free-Body Ball & Foot-Control Circle**: The ball is an independent rigid body—keep it inside your `1.48 m` control circle to dribble, shield, scoop out of corners, and sprint without losing control.
- **Run-Up Strikes & Live 3D Trajectory Preview**: Hold `LMB` while standing or running to preview the 3D shot trajectory in real time and release to smash stationary or moving balls in stride.
- **Strike-Point Selector (`Hold Alt + Mouse`) & Mid-Air Steering**: Pick the exact point of contact on the ball (standing or running) to control curl, topspin dip, or loft, and steer airborne balls with your mouse according to your selected shot mode (`Drive`, `Curve`, `Knuckle`, `Free Kick`).
- **Slide Tackles, Ragdoll Knockdowns & Free Kicks**: Defend with clean ball-first slide tackles (`LMB` on prompt or `Ctrl + LMB`) with stand-up recovery; off-the-ball fouls in the attacking half award Free Kicks with a jumping 3-man defensive wall.
- **5v5, 3v3 & Solo Practice**: Auto-matchmaking for **Quick 5v5** and **Quick 3v3**, private room lobbies, and untimed **Solo Practice** on an expanded `60 × 92 m` pitch.
- **Rigged 3D Character Mesh & First-Person Body**: Anatomically rigged `mesh.obj` players with keyframed Jog, Sprint, Kick, Slide Tackle, Stand-Up, Jump, Dive, and Ragdoll animations—including visible first-person legs and hands.
- **Team Comms & Copyright-Free EDM Soundtrack**: Team-only tactical pings (`F`), live text chat (`Enter`, `All`/`Team`), quick callouts (`H / J / K`), Push-to-Talk voice (`Hold B`), and a procedural 128 BPM Melodic EDM Web Audio soundtrack with independent volume & mute settings.

## Controls

| Input | Action |
|---|---|
| `W A S D` + Mouse | Move and aim |
| `Shift + W` | Dash & sprint |
| `Ctrl` / `Space` | Crouch / Jump |
| `LMB` (Hold & Release) | Charge shot with live 3D trajectory preview (or Run-Up Strike) |
| `LMB` (on opponent prompt) / `Ctrl + LMB` | Slide tackle (ball-first prevents fouls) |
| `RMB` | Pass toward teammate |
| `Hold Alt + Mouse` (`Backspace` reset) | Select ball strike point (works standing or running) |
| Mouse Wheel or `1 / 2 / 3 / 4` | Drive / Curve / Knuckle / Free Kick |
| `Space + LMB / RMB` | Header / Volley |
| `Q + A/D` / `S` / `E` | Sidestep / Drag back / Rainbow flick |
| `F` | Tactical team ping (AI teammates move into region & continue playing) |
| `C` / `X` | Call for pass / Overdrive (at 100%) |
| `Enter` / `Hold B` / `H J K` | In-game chat (`Tab`: All/Team) / Push-to-Talk voice / Quick callouts |
| `R` / `V` / `G` (Solo Practice) | Reset ball / Next spot / Toggle AI keeper |
| `Tab` / `Esc` | Scoreboard / Menu |

## Local Development

```bash
npm ci
npm run dev      # Dev server + WebSocket match server on http://localhost:5173
npm start        # Production build + preview server on http://localhost:5173
```

## Deploying to Vercel

1. Import the repository in **Vercel** (`vercel.json` is preconfigured with `npm run build` → `dist/`).
2. Visitors can immediately play **Quick 5v5**, **Quick 3v3**, and **Solo Practice** via built-in local AI auto-matchmaking with zero backend setup.
3. *(Optional — Online Multiplayer)*: Deploy the standalone WebSocket server (`npm run server`, listening on `PORT`, with `/health` and `ALLOW_ORIGIN=*`) on Render, Railway, or Fly.io, then set `VITE_WS_URL=wss://<your-ws-host>/match` in Vercel's Environment Variables to enable cross-player online matchmaking, private rooms, and voice/text chat.

## Tests

```bash
npm test                  # Run simulation & server unit tests
node scripts/scrimmage.mjs # Simulate a full 5v5 AI match
npm run build             # Verify production Vite bundle
```
