# Backrooms Portfolio — guided by Captain Clark

A 3D portfolio set in the backrooms. Pick a section from the menu (or press 1–6) and
Captain Clark walks you through the halls to that room, then points at a notice
pinned to the wall with the details. Press 0 / Esc or "Back to the lift" to return.

## Make it yours
Edit **`js/content.js`**: your name, role, and every section (About, Experience, Work,
Projects, Skills, Contact) including what Clark says in each room. Nothing else needs to change.

To move a section to a different wall, edit `ROOMS` at the top of `js/main.js`
(`probe` = a point in the room, `dir` = the direction of the wall from that point).

## Run locally
Any static file server works (ES modules need http://, not file://):

    python3 -m http.server 8000

then open http://localhost:8000. Deploy the folder as-is to Netlify, Vercel, GitHub Pages, etc.

## How it works
- `js/clark.js` — Clark's model has no skeleton, so he is animated in the vertex shader:
  legs and knees for the walk cycle, swinging arms, body bob and lean, breathing, head nod,
  a wave and a pointing gesture.
- `js/nav.js` + `js/navgrid.js` — a floor plan of the level (sliced from the model's walls)
  with A* path-finding, so Clark walks through doorways instead of through walls.
- `js/panel.js` — draws each section onto a paper notice that unrolls on the wall.
- The level uses baked, unlit textures; brightness is raised in code (slider in the bottom-right,
  default 1.75×) and the fluorescent panels glow through a light bloom pass.

## Credits
"Backrooms Another Level" by Huuxloc (https://sketchfab.com/rjh41), CC BY 4.0 — keep the on-screen credit.
three.js (MIT), vendored in `vendor/three`.
