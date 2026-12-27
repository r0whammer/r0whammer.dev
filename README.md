# [r0whammer.dev](https://r0whammer.dev)

Personal projects. Open `index.html` directly to preview. The demos use
plain JavaScript and locally hosted artwork. No build tools are required.
The project list, videos and links also work with JavaScript disabled.

The overview opens by default. Follow `#henna`, `#haenix`, `#verimap`
or `#mournrift` to expand a project. Only one entry is
open at a time. Select the open title or the small wordmark to return
to the overview. The URL fragment also handles direct links and
browser history.

The [Guestbook](https://github.com/r0whammer/r0whammer.dev/discussions/1)
stays visible below the projects at `#guestbook`. Anyone can read
the public thread. Visitors sign in to GitHub to leave a reply.

The selectors `:target` and `:has()` in `style.css` control two grid
tracks per entry. One shrinks as the other grows. The scroll margin
accounts for the previous panel collapsing above the new selection.
Reduced motion skips the transitions and uses still WebP posters.

To add a project, copy an `.entry` under `#projects` in `index.html`.
Assign a unique ID and link the compact row to it. Update the copy,
destination, video and poster. Keep the video and poster the same size.

## Interactive scenes

Select a scene or its button to try it. Done or Escape restores the loop.
The overview keeps playing on the same canvas while the controls open.
The other scenes pause at the selected frame and resume from there on
close. Henna opens the selected dock device or the full dock view.
The remaining demos use the movie time to initialize the scene. After
45 seconds without input, the controls close unless the visitor is using
keyboard focus or a search field. The examples use local, simulated data.

- **Overview** — Tap a bracketed subject to track it. With the controls
  open, Lock or Enter also works. Acquisition eases to at least 1.5× so
  there’s room to follow. Switch sensors or adjust zoom (1× to 3.6×)
  without losing lock. Drag or use arrow keys to pan freely and release
  the lock. Home restores the centered 1.25× crop. Each feed remembers
  its playback position, lock, pan and zoom for the current page visit.
- **Henna** — Select a highlighted device directly in the movie, or use
  Inspect devices to see all eight points on the dock. Hover a device
  to highlight its connections, or hover a path to identify both ends.
  In the open dock view, Tab highlights the same connections. Click, tap
  or press Enter or Space to inspect a device.
  Open Packet analyzer for the highlighted device, or choose a process
  to follow just its traffic. Each device has 48 simulated frames. Filter
  by protocol, process, device ID, address or port. For example, try
  `tcp 554` on the camera. Hover a bar or row to highlight its counterpart
  without changing the selection. Select a bar or row, then switch
  layers to inspect decoded fields and a hexadecimal byte range.
  Up and Down step through rows. Home and End jump to the first and last
  matches. Dock returns to the same point on the quay. All samples are
  generated locally. The demo never reads network traffic.
- **Haenix** — Hover a server to trace its connection back to the shared
  setting. Hover the setting to see which servers it affects. Toggle
  Nginx for three servers and override WEB-03.
- **VeriMap** — Hover the scan to light up nearby points and surfaces.
  Switch between indoor and outdoor scans, adjust the scan
  slider and rotate the model or 2D plan by dragging or using arrow keys.
  Home resets the view.
- **Mournrift** — Hover the moon, keep or traveler to bring out the
  moonlight, windows or lantern sparks. Adjust wind and snow, light the
  keep and drag or use arrow keys to move the camera. Home centers it.
- **Guestbook** — Hover the terrain to inspect contour lines, waypoints
  and route segments. Tap to mark waypoints, drag to pan or use the arrow
  keys and Enter. Distances follow straight segments in the fictional
  terrain. Each region keeps a separate route while the demo is open.
  Only the GitHub link takes visitors to the public discussion.

`assets/scenes.js` manages playback, focus and teardown. Each scene script
registers a mount function with `window.registerScene`. It receives a
display area, controls, the original scene, a reduced-motion flag and an
abort signal for stopping work on exit. Call `ready()` after the first
draw to release the frozen frame. The optional third argument to
`registerScene` controls playback for a canvas scene. For hover effects
over a movie or poster, `window.registerSceneHover` supplies a transparent
canvas context, the pointer in source pixels, the frame time in seconds
and the displayed image or video. Keep these scripts under `assets/` and
load them with `defer` after the shared script.

The original Rowhammer monospace is served locally in two WOFF2 weights.
To edit the glyphs, see `tools/rowhammer.py`. The site uses the generated
files directly.

## GitHub activity

`assets/activity.js` reads the latest default branch commit when a visitor
opens Henna, Haenix or VeriMap. It uses the existing public GitHub link
in the expanded project. For GitHub merge commits the title comes from
the pull request. Mournrift links to its own site.

The browser contacts GitHub’s public REST API directly, without a token,
cookies or referrer. GitHub receives the visitor’s IP address. Results
stay in memory for ten minutes. Only the selected project refreshes while
the page is visible. If the request fails, visitors can still open the
commit history. The CSP in `index.html` and `_headers` limits requests
to `https://api.github.com/repos/r0whammer/`.

## Motion artwork

The overview follows a tug, a person on the quay, a pickup climbing
a mountain road and a train crossing a viaduct. Each `cam-*.mp4` frame
contains two synchronized 1024 × 640 views, night vision above white hot.
Each matching WebP contains both channels at 2.5 seconds. The shots
run for eight seconds, except for the ten-second convoy handoff.
The player loads the current shot on demand and prepares the next one
near the end of an automatic pass. `assets/feeds.js` interpolates the
tracking coordinates between quarter-second samples and draws the
instruments independently of the image crop. Two tracks cover the
convoy handoff so either visible pickup can be selected. Without JavaScript, `assets/feeds.mp4`
plays the full 34-second sequence at 960 × 600.

The Guestbook uses `assets/regions.mp4` (1280 × 360). The 24-second
loop traces routes through contour maps of three fictional regions.

The four project scenes each have a matching poster.

- `henna.mp4` alternates between the camera’s process activity and packet
  capture. The eight devices and nine paths stay visible in both views.
  `henna-dock.mp4` uses the same eight-second loop without the camera
  labels. Both use the same 800 × 500 coordinates and playhead on entry.
  The WebP posters preserve the paths with reduced motion.
- `haenix` shows one NixOS setting reaching three web servers.
- `verimap` alternates between a wooded site and a furnished room.
  A scan turns each point cloud into a 3D model, then the view moves
  overhead to show the corresponding 2D site map or floor plan.
  The 17-second loop uses simulated data.
- `mournrift` follows a cloaked traveler overlooking a moonlit castle.
  The scene combines generated scenery with a cloth simulation, drifting
  mist, falling snow and flickering lantern light.

Haenix and Mournrift run for 12 seconds. Mournrift is 960 × 600
and the other projects are 800 × 500. All videos are silent and
play inline. The site collects no location, camera or network data.
The page and Cloudflare policies allow scripts and media from this site only.

## Cloudflare Pages

Connect the GitHub repository with production branch `main`, repository root
as the working directory and `public` as the output directory. The build
command copies only the files intended for visitors.

```sh
mkdir -p public && cp -R index.html 404.html style.css assets _headers public/
```

The top-level `404.html` uses root-relative paths so nested missing URLs
can load the artwork and navigation. Its CSS runs one search pass over
the tug poster. Reduced motion shows the last frame immediately.

Pages applies `_headers` at deployment. Keep automatic JavaScript injection
and Web Analytics disabled. Configure the apex and www in Pages custom domains.
