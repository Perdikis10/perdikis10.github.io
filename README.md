# perdikis10.github.io

My portfolio. Plain HTML, CSS and JavaScript, with no build step and no libraries.

- `world.js` is the valley: a WebGL2 scene drawn at low resolution, then reduced to five land inks, five sky inks and five fire inks with an ordered dither. `SHOTS` holds the camera positions, `HOURS` the light and the inks from dusk to sunrise.
- `main.js` ties the page to it. Every `[data-shot]` section is a place to stand, and scrolling moves the camera between them. Elements with `data-pool` get a quiet patch of the picture to sit on.
- `valley-dusk.png` is the first frame, shown until the scene is ready or when WebGL is missing.

To run it, serve the folder: `python3 -m http.server`.
