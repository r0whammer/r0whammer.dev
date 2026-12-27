# [r0whammer.dev](https://r0whammer.dev)

Personal projects. Open `index.html` directly to preview.
No dependencies, JavaScript, external fonts or analytics.

The overview opens by default. Follow `#henna`, `#haenix`, `#verimap`,
`#lemmakit` or `#mournrift` to expand a project. Only one entry is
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

## Motion artwork

The overview uses the 32-second drone reel in `assets/feeds.mp4`
(960 × 600). Four simulated camera views follow a tug, a person on
the quay, a pickup on a mountain road and a train crossing a viaduct.
The pedestrian shot switches from night vision to white-hot thermal.

The Guestbook uses `assets/regions.mp4` (1280 × 360). The 24-second
loop traces routes through contour maps of three fictional regions.

The five project scenes each have a matching poster.

- `henna` follows a camera from its processes to a packet capture and a
  search among 5,120 simulated devices. This loop runs for 15 seconds.
- `haenix` shows one NixOS setting reaching three web servers.
- `verimap` alternates between a wooded site and a furnished room.
  A scan turns each point cloud into a 3D model, then the view moves
  overhead to show the corresponding 2D site map or floor plan.
  The 17-second loop uses simulated data.
- `lemmakit` illustrates two Rust predicates and the corresponding
  logical steps in Lean.
- `mournrift` follows a cloaked traveler overlooking a moonlit castle.
  The scene combines generated scenery with a cloth simulation, drifting
  mist, falling snow and flickering lantern light.

Haenix, LemmaKit and Mournrift run for 12 seconds. Mournrift is 960 × 600
and the other projects are 800 × 500. All seven videos are silent and
play inline. The site collects no location, camera or network data.
The page and Cloudflare policies allow media from this site only.

## Cloudflare Pages

Connect the GitHub repository with production branch `main`, repository root
as the working directory and `public` as the output directory. The build
command copies only the files intended for visitors.

```sh
mkdir -p public && cp -R index.html 404.html style.css assets _headers public/
```

Pages applies `_headers` at deployment. Keep automatic JavaScript injection
and Web Analytics disabled. Configure the apex and www in Pages custom domains.
