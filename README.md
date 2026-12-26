# Crazy Skiing · First Light

Double-click **CrazySkiing.html** on your Mac. The entire game fits in this file and runs offline in a WebGL 2 browser. Chrome was tested on this Mac. Headphones help bring out the wind and the sound of the ski edges.

**Guided run** takes you over the ridge, through the bowl and between the trees in about 44 seconds. You can take control at any time by steering. **Drop in** puts you in control from the start. Start with short taps, let the skis straighten and look for gaps between the trunks. A small steering assist helps on the narrow opening ridge. The glade requires active steering.

![The opening ridge](previews/ridge.jpg)

## Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Carve | A / D or left / right | Drag the snow sideways, release to straighten |
| Tuck for speed | W or up | Hold Tuck |
| Slow down or stop | S or down | Hold Brake |
| Jump | Space | Tap Jump |
| Pause | Esc or P | Tap pause |
| Restart at summit | R | Pause then Restart |
| New guided descent | G | Open settings from pause |
| Hide speed and distance | H | Settings |
| Sound | M | Speaker icon |
| Full screen | F | Expand icon if available |

Enter starts or resumes. After a crash, **Try again** sets you back 22 metres in the clearing. Only complete, unguided runs without recoveries count for your personal best. Times use browser storage where available and may reset if you change browser, file location or launcher port.

## iPhone and iPad

1. Join the same trusted Wi-Fi network as your Mac.
2. On the Mac, double-click **Play on iPhone or iPad.command**. A QR code opens in the browser. Allow incoming connections if macOS prompts you and you want to share the game over that network.
3. Scan the code with Camera, open it in Safari and turn your device sideways. Drag with one thumb and use the buttons with the other.
4. Press Control-C in the Terminal window to stop serving the page. The launcher serves only the game at a random URL. Anyone who can reach that URL while the launcher runs can load the game.

If you cannot connect, check that both devices can reach each other on the network. The launcher needs Node.js and the installed dependencies, which are present in this working folder. On a fresh checkout, run `npm ci` first.

## Graphics

Automatic adjusts the number of pixels drawn according to frame time. Pause and use the sliders icon for Performance, High, reduced camera motion or the frame counter. The snow and skier are 3D meshes. The distant range uses a panorama, trees use intersecting textured planes, and the ground shadows are precomputed. Very close branches can appear flat.

![A turn through the glade](previews/glade.jpg)

## Development

- `npm ci` installs dependencies. `npm run build` rebuilds the offline page from src and assets, including the Three.js and font notices.
- `npm test` checks the course simulation. `node share.mjs --test` checks local serving over loopback.
- With Chrome installed, run `node tests/run.mjs`, `node tests/guided.mjs`, `node tests/touch.mjs` and `node tests/preview.mjs` for browser checks. They save screenshots in .test-output. Mobile emulation does not measure physical iOS performance.
- src/course.js contains the seeded course, controls, guide and 120 Hz physics. src/world.js draws the terrain, panorama and trees. src/skier.js models the first-person gear. src/effects.js handles spray and synthesized sound. src/game.js manages input, camera and game states.
- The [asset notes](assets/README.md) record the original scenery prompts. The game contains no frames or audio from the reference clip.

This build has one single-player descent. The guide uses the same steering inputs as the player. Computer rivals, network play, a native iOS package and storefront distribution are future work.
