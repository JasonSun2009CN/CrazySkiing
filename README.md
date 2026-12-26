# Crazy Skiing

Double-click **[CrazySkiing.html](CrazySkiing.html)** on your Mac. The game runs offline in Chrome or Safari with WebGL 2. Everything needed to play on the Mac is inside that file.

For a first ride, choose **First Light → Guided run**. Steering, jumping, tucking or braking gives you control. For a manual start, choose **Drop in**. Tap the steering keys briefly and let the skis straighten. Ember Pass has the widest piste.

![The revised First Light cornice](previews/ridge.jpg)

## Four descents

| Route | Distance | Gates | Terrain |
| --- | ---: | ---: | --- |
| [First Light](previews/drop.jpg) | 2.4 km | 37 | Alpine cornice, rock shelf, bowl, pine glades and granite chute |
| [Ember Pass](previews/ember.jpg) | 3.2 km | 42 | Sunset piste, moving gondolas and timber chalets |
| [Aurora](previews/aurora.jpg) | 2.8 km | 41 | Moving northern lights above a fjord and a lantern trail through the trees |
| [Snowfall](previews/snowfall.jpg) | 2.0 km | 29 | Hokkaido volcano, falling snow, birches and patches of mist |

Distances refer to progress downhill. Carving adds to the actual distance you travel. The four mountains are fictional.

![Aurora over the fjord](previews/aurora.jpg)

## Freeride and Track

In **Freeride**, choose your own line down to the bottom. In **Track**, select **Start race** and wait for the three-second countdown. Pass between each red or blue pair of flags, including the finish arch. The skier’s centre counts, even when airborne. Each miss adds **3 seconds**. The timer already includes the penalty shown in parentheses. The result screen shows both the adjusted time and the raw time.

A clean unassisted finish can set a local personal best. Guided starts and recovered runs are practice, even if you take over from the guide. **Recover** moves you 22 metres uphill, keeps the clock and any penalties, and prevents double-counting gates. **Restart** starts a clean attempt. With a saved best, Track shows your time difference as you pass each gate. Records are separate for each route and mode and can reset when you change browsers, file locations or launcher ports.

![A timed race with one missed gate](previews/track.jpg)

## Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Choose a route | 1–4 or left and right arrows in the menu | Tap a landscape |
| Switch modes | T in the menu | Tap Freeride or Track |
| Start or resume | Enter | Tap the orange button |
| Carve | A / D or left / right | Drag sideways, release to straighten |
| Tuck for speed | W or up | Hold Tuck |
| Brake | S or down | Hold Brake |
| Jump | Space | Tap Jump |
| Pause | Esc or P | Tap pause |
| Restart at summit | R | Pause then Restart |
| New guided descent | G | Guided run in menu or pause settings |
| Hide speed and distance | H | Settings |
| Sound | M | Speaker icon |
| Full screen | F | Expand icon where supported |

To change mountains mid-run, pause and select **Routes**. The settings panel offers Automatic, Performance or High graphics, reduced camera motion and a frame counter. Automatic adjusts the render resolution as you ski. Try Performance first if the game feels slow.

![A turn through the upper glade](previews/glade.jpg)

## iPhone and iPad

1. Connect the Mac and the iPhone or iPad to the same trusted Wi-Fi network.
2. Double-click **[Play on iPhone or iPad.command](Play%20on%20iPhone%20or%20iPad.command)** on the Mac. A QR code opens in the browser. Allow incoming connections if macOS asks and you want to share over this network.
3. Scan the code with Camera, open the link in Safari and turn the device sideways. Steer with one thumb and press the buttons with the other.
4. Press Control-C in the Terminal window when you are finished. The launcher shares only the game at a random address. Anyone who can reach the link while the launcher runs can load it.

The launcher uses Node.js and the installed project dependencies. For a fresh checkout run `npm ci` first. No public server or account is needed. This is a single-player browser game. Native iOS distribution and multiplayer remain future work.

## Development and testing

- `npm ci` installs dependencies. `npm run build` bundles the page from src and assets and embeds Three.js and font notices. The game contains original scenery and no footage or sound from the recording. See [asset notes and prompts](assets/README.md).
- `npm test` runs the simulation and scoring checks. `node share.mjs --test` checks the mobile launcher over loopback.
- With Chrome installed, run `node tests/run.mjs`, `node tests/touch.mjs` and `node tests/track.mjs` for recovery, touch and timed keyboard checks. The last test drives two full races with an accelerated clock.
- `node tests/guided.mjs first-track ember-track aurora-track snow-track` runs real-time timed descents. Omit the -track suffix for Freeride.
- `node tests/views.mjs 0,0,1.6,4.65,5.5,23 2,0,35` captures specific gameplay moments for visual comparison. Files go in .test-output.
- For desktop WebKit touch emulation install the Playwright WebKit build, then run `node tests/webkit.mjs`. With the local test cache, use `PLAYWRIGHT_BROWSERS_PATH="$PWD/.test-output/browsers" node tests/webkit.mjs`.
- See [next session notes](NEXT_SESSION.md) for what to verify or improve next.
