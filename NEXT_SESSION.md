# Crazy Skiing · next session

Saved on 26 December 2026 after the four-mountain update. Double-click **[CrazySkiing.html](CrazySkiing.html)** to play. A byte-for-byte fallback of this build is in `.test-output/checkpoints/four-mountains.html` on this Mac. Keep the fallback before rebuilding. The SHA-256 of this checkpoint is `e75736b0f368cfcd51800b0aed856703263da151ce31819831dd6c9434402726`.

## What matters to the player

- The goal is a convincing first-person ski descent, with the sense of scale, lighting, edge pressure, ski tips and powder in the supplied recording. Keep it light enough for the 2020 Intel 13-inch MacBook Pro with 16 GB RAM. Preserve the simple Mac launch and iPhone/iPad option.
- The screen recording begins partway through the clip. There is a scrub at about 0.33 s. Compare from roughly 0.53 s in the recording. The opening frames before the scrub repeat later. In the current guided First Light run, the lip is at about 4.3 s of skiing and the landing is at 5.33 s, excluding any Track countdown.
- Keep the short wind-shaped cornice and uneven landing shelf. Avoid a long straight raised spine. Compare [the upper line](previews/ridge.jpg), [takeoff](previews/drop.jpg) and [forest](previews/glade.jpg) with the recording before adjusting the shape. Local comparison sheets are in `.test-output/ref/open1.jpg` and `open2.jpg`.
- The owner prefers focused game development without the general UI design skill. Future ambitions include commercial release and racing against other players or computer opponents. The current build is offline, single-player and browser based.

## What is working

The four descents total 10.4 km. All have Freeride, a guided demonstration, Track with a countdown and flags, hit and miss feedback, +3 s per miss, recovery and local best times. There are 149 flag pairs across the four courses. Aurora has animated sky curtains, stars, fjord scenery and lanterns. Ember Pass has moving gondolas. Snowfall has birches, mist and drifting flakes.

All 16 simulation tests passed. The Chrome guided races cleared 37, 42, 41 and 29 gates respectively. Chrome keyboard tests on the saved page produced 01:52.78 raw plus one 3 s miss for 01:55.78, then 01:52.55 with all 37 gates. The local launcher test passed. Touch emulation passed in Chrome and desktop WebKit, including starting and pausing Track on all four mountains in WebKit. Physical iOS devices still need a playtest. Headless Chrome averaged roughly 60 frames per second in guided tests, with occasional long frames. Recheck frame pacing in normal browser play after the visual changes.

## Next improvements, in order

1. **Opening realism.** Watch the first 8 seconds at normal speed, including full manual steering. Soften the remaining straight edges of the rock shelf and the transition where snow meets the rocks. Vary wind drift and add subtle loose snow blowing off the lip. Check the angle of the pole baskets and the shadows of the skis against the sun when carving. Preserve the timing and landing effect.
2. **Forest and frame pacing.** Close trees still use crossed textured surfaces with separate trunks. Improve close branch depth, blend the transition between distant and near trees, and check shadow continuity. Profile the first turn and the switch between terrain tiles on Intel graphics. Prewarm expensive shaders or spread mesh creation over frames if the first descent stutters.
3. **Physical iOS playtest.** Launch the QR command on a trusted local network. Check landscape safe areas, simultaneous steering and braking, graphics settings, heat and frame rate after a complete run on an iPhone and iPad. Compare Automatic and Performance. The game is not an App Store build.
4. **Race polish.** Try a first-time player on Ember Pass and tune the early turns if necessary. Add a short runout past the arch, improve the finish presentation and consider an optional replay of the player's best line. Keep the clock tied to the exact crossing. Re-run the keyboard tests after changing gate placement.
5. **Future competition.** Start with a local computer rival or replay ghost using the seeded course and fixed timestep. Network racing, a server, public deployment, store packaging, performance certification and commercial release checks remain separate decisions.

## Where to resume

Use the [build and test commands](README.md#development-and-testing). The core is `src/course.js` for the 120 Hz physics and lines, `src/environment.js` for terrain objects, and `src/race.js` for scoring. Rendering is split across world, scenery, terrain, vegetation, resort, weather, gates, camera, skier and effects. The menu and controller are in `src/game.js`, `src/index.html` and `src/style.css`. Edit the source and run `npm run build` to refresh the offline file.
