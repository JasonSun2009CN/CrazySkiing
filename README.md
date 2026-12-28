# Crazy Skiing

Double-click **[CrazySkiing.html](CrazySkiing.html)** on your Mac. The game runs offline in Chrome or Safari with WebGL 2. Everything needed to play on the Mac is inside that file.

For a first ride, choose **First Light → Guided run**. Steering, jumping, tucking or braking gives you control. For a manual start, choose **Drop in**. Tap the steering keys briefly and let the skis straighten. Ember Pass has the widest piste.

Watch the [32-second in-game preview](previews/lakeshore.mp4) for a left stop on First Light and a right stop under the northern lights in Track. [Drag the divider](previews/lake.html) to compare the old and new views in Brave.

![The revised First Light cornice](previews/ridge.jpg)

## Four descents

| Route | Distance | Default gates | Terrain |
| --- | ---: | ---: | --- |
| [First Light](previews/drop.jpg) | 2.4 km | 37 | Alpine cornice, rock shelf, bowl, pine glades and granite chute |
| [Ember Pass](previews/ember.jpg) | 3.2 km | 42 | Sunset piste, moving gondolas and timber chalets |
| [Aurora](previews/aurora.jpg) | 2.8 km | 41 | Moving northern lights above a fjord and a lantern trail through the trees |
| [Snowfall](previews/snowfall.jpg) | 2.0 km | 29 | Hokkaido volcano, falling snow, birches and patches of mist |

Distances refer to progress downhill. Carving adds to the actual distance you travel. The four mountains are fictional. Every route in both modes ends on the snowy shore of a lake.

![Aurora over the fjord](previews/aurora.jpg)

## Freeride and Track

In **Freeride**, choose your own line down to the bottom. In **Track**, select **Start race** and wait for the three-second countdown. Pass between each red or blue pair of flags, including the finish arch. The skier’s centre counts, even when airborne. Each miss adds **3 seconds**. The timer already includes the penalty shown in parentheses. The result screen shows both the adjusted time and the raw time.

A clean unassisted finish can set a local personal best. Guided starts and recovered runs are practice, even if you take over from the guide. **Recover** moves you 22 metres uphill, keeps the clock and any penalties, and prevents double-counting gates. **Restart** starts a clean attempt. With a saved best, Track shows your time difference as you pass each gate.

![A timed race with one missed gate](previews/track.jpg)

### Set up a timed course

1. Pick a mountain and choose **Track → Gate setup**. Drag a slider or type a whole number in metres.
2. Set **Distance between gates** from **35 to 150 m**. The last gate stays on the timing line. The first gate moves to leave room for the start, and the panel shows its position and the new gate count.
3. With **All gates** selected, set **Distance between flags** from **6 to 24 m**. For a narrower turn or a wider finish, use **Edit width for** to choose a gate by number and downhill position. The finish is listed separately. Set a gate back to the default width to remove its special setting.
4. Choose **Apply** to save the current mountain's setup in this browser. **Reset → Apply** restores its original course. Close the panel to cancel changes.

Individual edits follow gate numbers if you change the spacing. Applying a shorter list drops edits for gates that no longer exist. The finish keeps its own width. Each route, mode and exact flag layout has a separate personal best. The redesigned final slope starts a fresh set of records, leaving earlier records in browser storage. Changing browser, file location or launcher port can open a separate set of settings and records.

![Choosing a separate width for the finish gate](previews/gates.jpg)

### Finish at the lake

You ski all the way to the open lake you can see from the mountain. On Aurora, the lights on the far shore stay in view as you [brake by the fjord](previews/aurora-stop.jpg). See [First Light at 95 km/h with 195 m left](previews/approach.jpg).

Choose your stop by steering **left** or **right** just before the line. Use **A / D**, the arrow keys or a sideways drag. A short release still counts. If you approach straight with no recent turn, the skier turns towards the centre of the runout. The camera overtakes on the same side, then turns uphill. [See the stops side by side](previews/brake-directions.jpg) or compare the [left turn](previews/left-stop.jpg) and [left camera](previews/left-bank.jpg) with the [right turn](previews/lakeshore.jpg) and [right camera](previews/right-bank.jpg).

Crossing the timing line locks the result. The skier glides another 35 metres, turns the skis sideways and brakes just short of the water. The shot ends with a [low view of the skier](previews/finish.jpg), even after a missed finish gate. Choose **Skip** for the result immediately. **Settings → Reduce camera motion** uses a steadier view.

![Sideways stop beside the lake](previews/lakeshore.jpg)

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
| Skip the finish shot | Space, Enter or Esc | Tap Skip |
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
- `npm test` runs simulation, scoring, gate layout, lake boundary, terrain seam and camera checks. Use `ALL_WIDTHS=1 npm test` to check obstacle clearance across every distinct course width and spacing. `node share.mjs --test` checks the mobile launcher over loopback.
- With Chrome installed, run `node tests/run.mjs`, `node tests/touch.mjs` and `node tests/track.mjs` for recovery, touch and timed keyboard checks. The last test drives two full races with an accelerated clock.
- `node tests/layout.mjs` checks the gate editor and persistence on different screen sizes. `node tests/custom.mjs` drives a 35 m × 6 m Snowfall race using touch controls and rotates the viewport during the finish shot. Both accept `--webkit` for desktop WebKit.
- `node tests/guided.mjs first-track ember-track aurora-track snow-track` runs real-time timed descents. Omit the -track suffix for Freeride. The log reports frame pacing over the final 400 m and during the stop. Add `--low` for Performance or `--brave` to use Brave in the standard macOS location.
- `node tests/views.mjs 0,0,1.6,4.65,5.5,23 2,0,35 0f,1.9,3.4 2tf,5.8` captures specific gameplay moments for visual comparison. Add `t` after the route index for Track and `f` for seconds after the finish.
- `node tests/approach.mjs` drives the offline game to 95 km/h with 195 m left, captures the approach and checks that the finish plays. Use `--left` or `--right` for a steering input in the final eight metres. It accepts `--low`, `--brave` or `--webkit`. The optional `--before` comparison needs the archived 27 December build on this Mac.
- `node tests/film.mjs` captures 20 seconds of First Light and 12 seconds of Aurora Track using Chrome and FFmpeg. Frames and in-game audio are sampled with a controlled clock. The clip and test images are written to `.test-output`.
- For desktop WebKit touch emulation install the Playwright WebKit build, then run `node tests/webkit.mjs`. With the local test cache, use `PLAYWRIGHT_BROWSERS_PATH="$PWD/.test-output/browsers" node tests/webkit.mjs`.
- See [next session notes](NEXT_SESSION.md) for what to verify or improve next.
