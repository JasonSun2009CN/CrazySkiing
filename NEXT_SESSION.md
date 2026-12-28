# Crazy Skiing · next session

Saved on 28 December 2026 with a single open lake and directional stops. Double-click **[CrazySkiing.html](CrazySkiing.html)** to play, watch the [32-second gameplay preview](previews/lakeshore.mp4) or [compare the lake before and after](previews/lake.html).

Local fallback builds on this Mac are in `.test-output/checkpoints`. The playable page contains all of its assets.

| Checkpoint | SHA-256 |
| --- | --- |
| `open-lake.html` from 28 December | `dde8d1cde684eba4e96cc8f9ccfac7b3a4f22b86950f039220dea1628d732bb3` |
| `lakeshore.html` from 27 December | `163a393619afa522f2ac94936b67ebb87b75a297cf56f4acb24206969e3fd927` |
| `four-mountains.html` from 26 December | `e75736b0f368cfcd51800b0aed856703263da151ce31819831dd6c9434402726` |

## What matters to the player

- The goal is a convincing first-person ski descent, with the sense of scale, lighting, edge pressure, ski tips and powder in the supplied recording. Keep it light enough for the 2020 Intel 13-inch MacBook Pro with 16 GB RAM. Preserve the simple Mac launch and iPhone/iPad option.
- The screen recording begins partway through the clip. There is a scrub at about 0.33 s. Compare from roughly 0.53 s in the recording. The opening frames before the scrub repeat later. In the current guided First Light run, the lip is at about 4.3 s of skiing and the landing is at 5.33 s, excluding any Track countdown.
- Keep the short wind-shaped cornice and uneven landing shelf. Avoid a long straight raised spine. Compare [the upper line](previews/ridge.jpg), [takeoff](previews/drop.jpg) and [forest](previews/glade.jpg) with the recording before adjusting the shape. Local comparison sheets are in `.test-output/ref/open1.jpg` and `open2.jpg`.
- The owner prefers focused game development without the general UI design skill. Future ambitions include commercial release and racing against other players or computer opponents. The current build is offline, single-player and browser based.

## What is working

The four descents total 10.4 km. All have Freeride, a guided demonstration, Track with a countdown and flags, hit and miss feedback, +3 s per miss, recovery and local best times. There are 149 flag pairs in the default layouts. Aurora has animated sky curtains, stars, fjord scenery and lanterns. Ember Pass has moving gondolas. Snowfall has birches, mist and drifting flakes.

### One open lake and two stopping directions · 28 December

- Keep the large lake visible from the summit all the way to the [snowy shore](previews/approach.jpg). The player asked to remove the small lake because it looked worse and caused stalls. The separate pond, island, surrounding terrain and extra reflection pass are gone on all four courses. `src/basin.js` defines the one shore used for placing scenery, shaping the last snow tile in `src/grid.js`, shading the shallows and placing the skier. The last row ends at the water.
- `src/scenery.js` draws mountains and water together. `src/lake.js` projects the view rays onto the water, using the original fjord on Aurora. The near shore adds ripples, sunlight, ice and underwater rock detail. Reflections use the sky and distant scenery. There is no extra camera for reflections of the skier or local trees. The fjord skyline and distant waterline each use two colour channels for height. Dropping either to eight bits creates steps in the distant mountains during the [Aurora camera turn](previews/aurora-stop.jpg).
- In `src/course.js`, steering updates `lastTurn` and `turnAt`. At the line `brakeSide` in `src/finish.js` checks the last 0.26 s, then the edges, heading and most recent turn up to two seconds back. With no direction it turns towards the middle. The arms, hips, skis, trails, powder and camera path follow the same sign. Compare [left](previews/left-stop.jpg) and [right](previews/lakeshore.jpg), then the camera on the [left](previews/left-bank.jpg) and [right](previews/right-bank.jpg). Keep the athlete in view and the arch clear, including after a miss.
- All 33 tests passed with `ALL_WIDTHS=1 npm test`, including 1,008 camera paths with late steering, narrow passes, missed gates and jumps. Two Brave runs matched the original 95 km/h view at 195 m left. After steering in opposite directions within the last eight metres, [both stopped with a time of 01:48.58](previews/brake-directions.jpg). The 35 × 6 m Snowfall touch test cleared all 55 gates in 01:41.55 in Chrome and desktop WebKit, including a change of orientation at the finish. The keyboard test reproduced the December 27 scores. The mobile launcher's loopback test passed.
- The First Light view at 195 m left went from 884,230 triangles and 114 draw calls with the separate pond to 304,506 and 45. In real-time, headless Brave guided runs on this Mac, Automatic at 1440 × 900 and Performance at 876 × 548 both reported about 60 fps for the last 400 m and the stop on First Light. The 95th percentile frame interval on this approach was 17 ms. The longest interval during the stop was 33 ms. Aurora Track cleared 41/41 gates in 02:15.79, also around 60 fps at the lake. The first audio start can take about half a second before skiing. The preview uses a controlled 30 fps clock. Check actual iPhone and iPad performance separately.

### Lakeshore update · 27 December

- The final 150 m ease into a runout. In both modes, scoring stops on the line, then a separate motion carries the skier roughly 35 m to a [sideways stop](previews/lakeshore.jpg) about 0.9 m from the water. The camera overtakes the skier and [looks uphill](previews/finish.jpg). The shot can be skipped and respects reduced motion. Keep the water and snow elevations consistent with `course.shore(x)` and preserve the clear camera path.
- In **Track → Gate setup**, spacing is 35–150 m and width is 6–24 m. The first gate adjusts to keep the last on the timing line. Individual widths follow gate numbers and the finish has its own key. Keep the physical and scoring widths in sync. Each mountain saves its setup. Personal bests use the v3 course ID, mode, spacing and ordered widths. v2 records remain in storage for the previous terrain.
- The home screen says “I know this is fun, but why not try skiing for real?”
- All 25 simulation tests passed with the extended gate checks. The collision sweep covered 175,087 gate openings over all integer spacings and all distinct corridor widths. The tight Snowfall course cleared 55/55 gates at 01:41.55 in Chrome and desktop WebKit with a controlled clock. The Chrome keyboard test gave 01:52.91 plus a 3 s miss for 01:55.91, then 01:52.17 with all 37 gates. The launcher passed its loopback test.
- A real-time guided First Light Track run in headless Chrome on this Intel Mac averaged about 60 fps, including the finish. There was an occasional long frame. The preview is a controlled 30 fps capture and should not be used to measure performance. Physical iPhone and iPad testing remains open.

## Next improvements, in order

1. **Opening realism.** Watch the first 8 seconds at normal speed, including full manual steering. Soften the remaining straight edges of the rock shelf and the transition where snow meets the rocks. Vary wind drift and add subtle loose snow blowing off the lip. Check the angle of the pole baskets and the shadows of the skis against the sun when carving. Preserve the timing and landing effect.
2. **Forest and frame pacing.** Close trees still use crossed textured surfaces with separate trunks. Improve close branch depth, blend the transition between distant and near trees, and check shadow continuity. Shader preparation now runs before the menu appears. Profile the first turn, terrain tiles, water reflections and actor shadow on the Intel Mac in a regular browser window.
3. **Physical iOS playtest.** Launch the QR command on a trusted local network. Check landscape safe areas, simultaneous steering and braking, graphics settings, heat and frame rate after a complete run on an iPhone and iPad. Compare Automatic and Performance. The game is not an App Store build.
4. **Race polish.** Try a first-time player on Ember Pass and tune the early turns if necessary. Compare the current ski spray, body lean and ski contact during the stop with footage of real stops. Consider a replay of the best line. Keep the clock tied to the exact crossing. Re-run the keyboard, custom gate and camera tests after changing gate placement or timing.
5. **Future competition.** Start with a local computer rival or replay ghost using the seeded course and fixed timestep. Network racing, a server, public deployment, store packaging, performance certification and commercial release checks remain separate decisions.

## Where to resume

Use the [build and test commands](README.md#development-and-testing). The core is `src/course.js` for the 120 Hz physics and lines, `src/environment.js` for terrain objects, and `src/race.js` for scoring. The finish path is in `src/finish.js`, the athlete in `src/rider.js`, the shadow and spray in `src/skid.js`, and the open lake in `src/lake.js` and `src/scenery.js`. The gate editor is in `src/settings.js`. The menu and controller are in `src/game.js`, `src/index.html` and `src/style.css`. Edit the source and run `npm run build` to refresh the offline file.
