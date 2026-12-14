# F.U.N. Runner — arcade prototype v0.3

Fast Underground Network Runner

An original, dependency-free browser game inspired by the 1989 polygon arcade racer. This iteration is a playable vertical slice / six-course campaign and deterministic endless mode, not a finished commercial remake.

## Play
Open `index.html` in a desktop browser, or serve this directory with `python -m http.server 8000` and open `http://localhost:8000`. No external assets or packages are required. The standalone HTML contains the entire game.

- Arrow keys or A/D: steer. Forward acceleration is automatic.
- Space or Z / left mouse button: fire.
- X or Shift / right mouse button: use a shockwave.
- Enter / arrow keys or click: menus and service selections.
- P or Esc: pause/resume; M: mute.
- Optional mouse steering in Options. Move pointer left/right of screen center.

Choose Vector, Viper or Bulwark before starting. Collect stars, hit hyperspeed plates, use ramps and shockwaves, reach the finish before time expires. Star targets award an extra shockwave; missing a target does not fail a completed course. Credits buy three levels of each of five upgrades. The vehicle pulls onto a trackside service platform after finishing; the camera elevates, the side panel slides in, and the vehicle mesh shows animated parts being fitted. Upgrades remain attached during future runs; hull is restored for the next course. High score, vehicle and options are saved locally when browser storage is available.

## Source / build
`src/core.js` constants, vehicle stats, upgrade catalog and `TUNING`, the one object that holds every gameplay tuning number; `tracks.js` authored and seeded layouts; `game.js` simulation and state flow; `audio.js` procedural soundtrack, effects and browser speech; `vehicle.js` polygon mesh and assembly animation; `render.js` software-style flat polygon projection and bitmap UI; `main.js` input and 120 Hz fixed simulation.

Run `node build.mjs` to regenerate standalone `index.html` from the modules and HTML template. `npm run build` and `npm test` do the same build and the Node tests. The source is formatted with `npx prettier@3 --write "src/*.js" "tests/*.mjs" build.mjs`; Prettier is not a dependency.

## Verification
`node tests/game.mjs`: 427 assertions for track continuity, deterministic endless generation, training course completion on all vehicles, purchase effects, animation lock, retries and persistence between courses. The same run checks that `index.html` matches the source and that the simulation is deterministic, and prints a results table for two scripted players in `tests/bots.mjs`: `noInputBot` never steers and `lineBot` steers toward the next star. `python tests/browser.py`: Chrome or Chromium smoke test (requires Python Playwright; it finds an installed Chrome or Chromium, or set `CHROME_PATH`); verifies actual rendered flow from menu to vehicle selection, launch, forced finish, service purchase and next course. The browser test injects the standalone HTML to avoid file URL restrictions in the test environment. Manual obstacle and steering balance testing of the remaining courses and listening tests of browser speech/music remain outstanding. No original arcade ROM or game assets included.

## Tunnel model (Phase 1)
- Bends push the craft up the outside wall. Hands-off at cruise speed, the tightest bend of every course carries it to about 80 degrees; the push grows with the square of speed and stops just short of vertical.
- Steering adds to that push or fights it. The angle is no longer clamped: on a straight an unboosted craft stalls on the wall, and a boosted one can go over the ceiling and down the other side.
- The camera stays level in tunnels and shifts toward the craft, which is drawn turned to the surface it rides. `TUNING.camRollFactor` blends back to the old camera that rolls with the craft (0 level, 1 rolling).
- Tunnel stars, pads and obstacles are placed from the natural line, the angle a hands-off craft rides at cruise. Authored lanes are offsets from it. The inside-line speed penalty is gone.
- The hands-off line is not the safe line. The natural line is found by flying each tunnel with no steering, and about half the tunnel obstacles and gates are put on it (a gate's opening sits to one side). Tunnel boost pads are kept at least 37 degrees off it, with the star run that leads to each one, and every third other run is shifted 25 to 40 degrees off it. A test checks that a craft that never steers is hit at least 3 times and collects under 60% of the stars on every course after the first.
- Above vertical, steering fades unless the craft is boosted (`ceilingGrip`), so stronger steering still cannot carry an unboosted craft over the ceiling on a straight.
- All of this is tuned by the `tunnel` and `camera` groups of `TUNING` in `src/core.js`.

## v0.3 changes
- Closed octagonal transport bodies, raised cockpits, integrated fenders, turret mounts and dithered contact shadows. Shared mesh retains all bolt-on parts and pit animations.
- Stronger vehicle tradeoffs: Vector balanced; Viper acceleration/control with weak laser and hull; Bulwark heavy armor/laser at the expense of handling and acceleration.
- Extended six authored layouts with deterministic mirrored and elevation-varied legs; endless sectors remain seeded. This is a length/pace revision, not six wholly new authored layouts.
- Base speed and acceleration increased; finer track geometry, rapidly passing rail/tunnel markings, and warm contrasting road/tunnel surfaces.
- Continuous portal approach and exit: road cross-section blends over 650 units to exactly match the lower vertices of the 16-sided tunnel; physics follows the same road surface.
- All 18 unobstructed base-vehicle runs and six idealized progressively upgraded Viper runs with all boost plates fall in the 30–90 second target. Actual human times and difficulty require playtesting.
