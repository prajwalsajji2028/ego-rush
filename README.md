# Ego Rush

A first-person 5v5 football game for desktop browsers. Three.js renders the enclosed training pitch and the animated practice mannequins. A Node WebSocket server simulates play at 60 ticks per second and sends snapshots 30 times per second.

## Play

Use a current desktop browser with WebGL 2, a keyboard and a mouse. Install dependencies with `npm ci`, then launch the built game with `npm start`. Open [the local game](http://localhost:5173/). For development use `npm run dev`.

**Quick Match** puts you into a running public game or starts one immediately. **Create Room** opens a private lobby. Friends on the same network open the network URL printed in the terminal, choose **Join Room**, and enter your room code. Each side gets four human or bot outfielders and one AI keeper. If someone leaves, a bot takes over. Rooms and scores stay in memory until the last player leaves. The server is for local play or a trusted LAN. Public internet play requires a hosted server with WebSocket support.

**Solo Practice** starts immediately on the same 44 × 68 m pitch with an open goal. It runs locally without joining a room. You can dribble freely or work on finishing. There is no timer. The next attempt starts automatically after a goal, a save or 2.7 seconds of loose ball time. The shot and goal counters last until you end practice.

| Practice key | Action |
|---|---|
| T | Reset at the current spot with full stamina and Overdrive. |
| V | Cycle through centre, left wing, right wing, long range and midfield. |
| G | Toggle the AI goalkeeper and reset the ball. |
| Esc | Pause, resume or end practice. |

## Controls

| Input | Action |
|---|---|
| WASD and mouse | Move and aim. Run into a loose ball to take possession. |
| Shift + W | Dash, then sprint. Ease off to recover stamina. |
| S with the ball | Stop and pull back. |
| Ctrl / Space | Crouch / jump |
| Left mouse | Hold to charge, release to shoot. Look higher for lift. |
| Right mouse | Pass toward a teammate in your view. |
| Wheel or 1, 2, 3 | Drive, Curve, Knuckle |
| Space + left / right mouse | Attempt a header / volley on an incoming loose ball. |
| Q with A or D | Quick sidestep |
| E | Rainbow flick |
| C | Call for a pass in 5v5. The call lasts two seconds. |
| X | Overdrive at 100% |
| Hold R | Face and track the ball |
| Tab / Esc | Scoreboard / match menu in 5v5. The online match keeps running. |

Outfielders accelerate up to 5.1 m/s on foot or 4.5 m/s with the ball before sprinting. Bot teammates spread out, run onto passes and look for shooting opportunities. Defend by marking opponents, intercepting passes and blocking shots. Contact between outfielders leaves possession with the ball carrier.

For a curve, sweep left or right during the charge. Final aim sets the initial heading. Sweep, strafing, speed and charge determine spin. A special shot on cooldown becomes a drive. Shots and passes pressed up to 150 ms before reception are buffered for a first touch.

## Performance and tests

Auto changes 3D resolution to target 60 FPS while keeping the HUD at full size. The model uses three mesh densities based on distance. Settings include a live FPS and ping counter. Results vary with browser acceleration, display resolution, thermal limits and other applications.

- `npm test` runs the simulation checks.
- `node scripts/scrimmage.mjs` simulates a full bot match and reports passing, shooting and scoring totals.
- `npm run test:practice` checks the practice controls, goals, pause and return to 5v5 using Playwright with the server running.
- With the server running, `npx playwright install chromium` followed by `npm run test:browser` runs a two-client test. It uses Chromium with Vulkan for the Intel Linux test machine. Set GAME_URL to use a different local port.
- `npm run build` makes the client bundle. Serving only the static files omits the match server.

The original SketchUp archive is preserved in the project folder. The live game uses procedurally modeled mannequins and a sphere. Archived art studies are excluded from the browser bundle. [Artwork prompts](ART.md) and [screenshots](screenshots/) are available in the project.
