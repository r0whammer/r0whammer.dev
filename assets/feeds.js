// Night vision and white hot share a decoder, clock and camera. The two
// registered images occupy the upper and lower halves of each frame.
(() => {
  const sources = [
    ['assets/cam-tug.mp4', 'assets/cam-tug.webp'],
    ['assets/cam-quay.mp4', 'assets/cam-quay.webp'],
    ['assets/cam-truck.mp4', 'assets/cam-truck.webp'],
    ['assets/cam-train.mp4', 'assets/cam-train.webp']
  ];
  const subjects = ['Tug', 'Walker', 'Truck', 'Train'];
  // Quarter-second samples in the original 640 × 400 view, with 80 × 50
  // extra pixels on each side for panning. Each sample contains the subject
  // center, half-extents, range in metres, bearing and optical magnification.
  const tracks = [
    [
      [343.1,232.5,68.4,40.6,822.8,67.6,4.6],
      [347.6,231.1,68.4,40.6,824.3,67.7,4.6],
      [351.6,229.8,68.4,40.6,825.8,67.8,4.7],
      [355,228.6,68.4,40.6,827.2,67.9,4.7],
      [357.3,227.5,68.4,40.6,828.7,67.9,4.7],
      [358.6,226.7,68.4,40.6,830.1,68,4.7],
      [358.7,225.4,68.9,40.9,831.6,68.1,4.7],
      [357.8,222.9,71,42.2,833,68.2,4.9],
      [356,219.5,74.2,44,834.4,68.3,5.1],
      [353.8,215.7,78,46.3,835.8,68.4,5.4],
      [351.4,212,82,48.7,837.2,68.5,5.7],
      [349.1,208.8,85.7,50.9,838.5,68.6,6],
      [347,206.6,88.7,52.6,839.8,68.7,6.3],
      [345.4,205.8,90.5,53.7,841.1,68.7,6.4],
      [344.3,206.7,90.8,53.9,842.4,68.8,6.4],
      [343.4,208,90.8,53.9,843.7,68.9,6.4],
      [342.8,209.4,90.8,53.9,844.9,69,6.5],
      [342.2,210.7,90.8,53.9,846.2,69.1,6.5],
      [341.4,212,90.8,53.9,847.5,69.2,6.5],
      [340.2,213.3,90.8,53.9,848.7,69.3,6.5],
      [338.6,214.3,90.8,53.9,850,69.3,6.5],
      [336.6,215.2,90.8,53.9,851.2,69.4,6.5],
      [334.3,215.9,90.7,53.8,852.5,69.5,6.5],
      [332,217.6,89.5,53.1,853.8,69.6,6.4],
      [329.9,220.2,87.1,51.7,855.2,69.7,6.2],
      [328.2,223.3,83.9,49.8,856.5,69.8,6],
      [327.4,226.7,80.3,47.6,857.6,69.8,5.7],
      [327.6,229.9,76.5,45.4,854.4,69.6,5.4],
      [328.9,232.5,73.1,43.4,847.5,69.2,5.1],
      [331.3,234.3,70.4,41.8,838.7,68.6,4.9],
      [334.6,234.8,68.7,40.8,830.3,68.1,4.7],
      [338.7,233.9,68.4,40.6,824.3,67.7,4.6]
    ],
    [
      [349.9,199.6,45.9,70,153.4,81.9,12.2],
      [347.5,199.6,46,70.2,153.5,82,12.2],
      [349,202.3,46.2,70.6,153.6,82.2,12.3],
      [351,202.9,46.6,71.3,153.7,82.3,12.4],
      [352.8,204.2,47.2,72.2,153.8,82.4,12.6],
      [355.2,203.6,47.9,73.3,153.8,82.6,12.8],
      [358.7,204.7,48.7,74.6,153.9,82.7,13.1],
      [364.5,205.5,49.6,76,154,82.8,13.3],
      [367.7,205.5,49.1,77.4,154.1,83,13.6],
      [370.6,205.2,47.2,78.8,154.2,83.1,13.9],
      [371.7,203.4,47.4,80.2,154.2,83.2,14.2],
      [374.6,204.6,48.1,81.5,154.2,83.3,14.4],
      [375.8,203.9,48.7,82.6,154.2,83.4,14.6],
      [372.2,202.9,49.2,83.5,154.3,83.5,14.8],
      [366.4,201.7,51.1,84.2,154.3,83.6,14.9],
      [357.3,198.9,54.2,84.6,154.3,83.7,15],
      [349.6,199.4,55,84.7,154.4,83.8,15],
      [342.9,198.3,54.9,84.6,154.4,83.9,15],
      [334.8,197.1,54.7,84.2,154.5,84,15],
      [329.4,195.9,54.2,83.5,154.6,84.1,14.8],
      [325.4,193.7,53.7,82.6,154.7,84.3,14.7],
      [327.5,194.8,53,81.5,154.8,84.4,14.5],
      [329.6,193.7,52.2,80.2,154.9,84.6,14.2],
      [332.1,193.9,51.3,78.8,155.1,84.7,14],
      [334.3,192,50.4,77.4,155.2,84.8,13.7],
      [339.2,193.8,49.6,76,155.3,85,13.4],
      [344.4,194,48.7,74.6,155.4,85.1,13.2],
      [347.5,194.9,47.9,73.3,155.3,84.8,12.9],
      [350.4,194.4,47.2,72.2,154.9,84.2,12.7],
      [352.5,195.8,46.6,71.3,154.4,83.3,12.5],
      [354.5,197.5,46.2,70.6,153.9,82.6,12.3],
      [352.3,198.4,46,70.2,153.5,82,12.2]
    ],
    [
      [350.6,201,56.3,42.7,485,316,8.1],
      [351.8,200.7,55.3,42.9,486.2,316.3,8.1],
      [352.1,200.5,54.2,43.3,487.3,316.5,8.1],
      [351.8,200.2,52.9,43.7,488.6,316.7,8.1],
      [351.2,199.9,51.4,44.2,489.8,316.9,8.1],
      [351.8,199.4,49.7,44.8,491,317,8.1],
      [354.5,199,47.9,45.4,492.3,317.1,8.1],
      [358.4,198.9,46.2,46,493.5,317.2,8.1],
      [362.4,199.2,44.6,46.5,494.7,317.2,8.1],
      [365.5,199.6,43.2,47,495.8,317.3,8.1],
      [366.8,200.1,42.4,47.2,496.9,317.3,8.1],
      [365.7,200.5,42.2,47.2,498.1,317.2,8.1],
      [364.1,200.7,42.7,46.8,499.2,317.2,8.1],
      [362.2,200.9,43.8,46.3,500.4,317.1,8.1],
      [359.7,201,44.9,45.7,501.6,317,8.1],
      [356.4,200.9,46,45.1,502.8,316.9,8.1],
      [352.1,200.6,46.7,44.7,504,316.7,8.1],
      [347.6,200,46.7,44.6,505.3,316.6,8.1],
      [343,199.4,46.1,44.7,506.5,316.5,8.1],
      [337.6,199.2,45,45,507.8,316.4,8.1],
      [332.6,199.2,43.7,45.5,509,316.4,8.1],
      [328.7,199.4,42.4,45.9,510.1,316.3,8.1],
      [326.7,199.6,41.6,46.1,511.2,316.3,8.1],
      [324.6,203.3,40.9,45.7,512.3,316.4,8],
      [313,220.4,39.4,43.1,513.4,316.4,7.4],
      [298,241.4,37.5,39.2,514.4,316.5,6.6],
      [286.2,258.3,35.5,35,515.4,316.6,5.8],
      [280.3,268.1,33.6,31.3,516.3,316.7,5],
      [280.5,271.7,32.2,28.4,517.3,316.8,4.4],
      [285.5,271.1,31.3,26.4,518.1,317,4],
      [293.9,268.5,31.3,25.5,519,317.1,3.9],
      [304.5,265.4,31.9,25.2,519.8,317.3,3.9],
      [316.2,262.6,32.6,25,520.5,317.6,3.9],
      [332.3,256.7,34.1,25.5,521.2,317.8,4.1],
      [362.6,237.8,36.7,26.9,521.8,318,4.6],
      [419.6,191.9,40.3,29,522.5,318.3,5.2],
      [510.4,109.9,44.7,31.5,523.1,318.5,5.9],
      [624.1,0.8,49.4,34.3,523.8,318.8,6.8],
      [721,-97.1,53.7,36.8,524.4,319.1,7.5],
      [773.1,-150.4,56.4,38.4,525,319.4,8]
    ],
    [
      [316.9,197.5,96.7,44.6,617,219.6,5],
      [323.3,199,96.7,44.6,616.2,219.9,5],
      [329.5,200.1,96.7,44.6,615.4,220.1,5],
      [335.2,200.8,96.7,44.6,614.7,220.4,5],
      [340.2,201.2,96.7,44.6,613.9,220.7,5],
      [344.3,201.1,96.7,44.6,613.2,220.9,5],
      [347.4,200.6,96.7,44.6,612.4,221.2,5],
      [349.3,199.8,96.7,44.6,611.7,221.5,5],
      [349.9,198.6,96.7,44.6,611,221.7,5],
      [349.3,197.1,96.7,44.6,610.3,222,5],
      [347.4,195.3,96.7,44.6,609.6,222.3,5],
      [344.3,193.3,96.7,44.6,608.9,222.6,5],
      [340.2,191.3,96.7,44.6,608.3,222.8,5],
      [335.2,189.2,96.7,44.6,607.6,223.1,5],
      [329.5,187.1,96.7,44.6,606.9,223.4,5],
      [323.3,185.2,96.7,44.6,606.3,223.6,5],
      [316.9,183.5,96.7,44.6,605.7,223.9,5],
      [310.5,182.1,96.7,44.6,605.1,224.2,4.9],
      [304.3,181,96.7,44.6,604.4,224.5,4.9],
      [298.6,180.2,96.7,44.6,603.8,224.8,4.9],
      [293.6,179.9,96.7,44.6,603.2,225,4.9],
      [289.5,179.9,96.7,44.6,602.7,225.3,4.9],
      [286.4,180.4,96.7,44.6,602.1,225.6,4.9],
      [284.5,181.2,96.7,44.6,601.5,225.9,4.9],
      [283.9,182.4,96.7,44.6,601,226.2,4.9],
      [284.5,184,96.7,44.6,600.4,226.4,4.9],
      [286.4,185.7,96.7,44.6,600,226.7,4.9],
      [289.5,187.7,96.7,44.6,601.8,226,4.9],
      [293.6,189.8,96.7,44.6,605.4,224.6,4.9],
      [298.6,191.9,96.7,44.6,609.6,222.9,5],
      [304.3,193.9,96.7,44.6,613.6,221.2,5],
      [310.5,195.8,96.7,44.6,616.4,219.9,5]
    ]
  ];
  // At 7.5s a second pickup enters the shot. Keep the two positions
  // separate so the reticle never interpolates across the empty road.
  const convoy = [
    [52.5,460.4,34.9,26.1,476.1,312.8,3.9],
    [70.6,456.2,34.9,26,476.9,313.1,3.9],
    [87.7,452.8,35,26.1,477.6,313.5,3.9],
    [97.1,455.8,36.2,26.9,478.4,313.8,4.1],
    [108.2,455.7,38.6,28.5,479.1,314.1,4.6],
    [135.6,437,42.1,30.9,480,314.5,5.2],
    [188.6,388.1,46.2,33.9,480.9,314.8,5.9],
    [260.5,313.3,50.6,37.2,481.8,315.1,6.8],
    [318.8,244.7,54.5,40.2,482.8,315.4,7.5],
    [345.2,207.1,56.7,42.2,483.9,315.7,8],
    tracks[2][0]
  ];
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const mix = (a, b, f) => a + f * (b - a);
  const canvas = document.querySelector('#top canvas.scene');
  const c = canvas.getContext('2d');
  c.scale(1.5, 1.5);
  const home = () => ({x: 0, y: 0, zoom: 1.25, lock: null});
  const views = subjects.map(home);
  let boxes = [];
  let pointer, hovered;

  function sample(data, time) {
    const f = time * 4, i = Math.floor(f);
    const next = data[(i + 1) % data.length];
    return data[i % data.length].map((v, k) => mix(v, next[k], f - i));
  }

  function limit(view) {
    const margin = 1 - 1 / view.zoom;
    view.x = clamp(view.x, -320 * margin, 320 * margin);
    view.y = clamp(view.y, -200 * margin, 200 * margin);
  }

  function acquire(truck) {
    const v = views[feed];
    // A little extra image around the crop gives the camera room to follow.
    v.lock = {truck, zoom: Math.max(1.5, v.zoom), at: performance.now()};
    refresh();
  }

  function ease(t) {
    const a = clamp(t, 0, 1);
    return a * a * (3 - 2 * a);
  }

  function follow(view, targets, now, time) {
    const [lead, next] = targets;
    let [x, y] = lead;
    let zoom = view.lock.zoom;
    // Widen briefly during the convoy handoff. Pan between the trucks
    // while both are in frame, then settle back at the selected zoom.
    if (feed === 2 && time >= 7.5) {
      const wide = ease((time - 7.7) / 1.05) * ease((10 - time) / .75);
      zoom = mix(zoom, Math.min(zoom, 1.25), wide);
      if (next) {
        const blend = view.lock.truck === 1 ? 1 : ease((time - 8.6) / .65);
        x = mix(x, next[0], blend);
        y = mix(y, next[1], blend);
      }
    }
    const lock = view.lock;
    const amount = reduced ? 1 : 1 - Math.exp(-clamp(now - lock.at, 1, 64) / 80);
    lock.at = now;
    function approach(from, to) {
      return Math.abs(to - from) < .002 ? to : mix(from, to, amount);
    }
    const oldX = view.x, oldY = view.y;
    view.zoom = approach(view.zoom, zoom);
    view.x = approach(view.x, (320 - x) * .8);
    view.y = approach(view.y, (200 - y) * .8);
    limit(view);
    if (view.x !== oldX || view.y !== oldY || view.zoom !== zoom) refresh();
  }

  // Use the last frame actually painted. The overview uses object-fit: cover
  // whereas the expanded canvas has the same aspect ratio as the footage.
  function hit(e) {
    const rect = canvas.getBoundingClientRect();
    const style = getComputedStyle(canvas);
    const scale = style.objectFit === 'cover'
      ? Math.max(rect.width / 640, rect.height / 400) : rect.width / 640;
    const [px, py] = style.objectPosition.split(' ').map(parseFloat);
    const x = e.clientX - rect.left - (rect.width - 640 * scale) * px / 100;
    const y = e.clientY - rect.top - (rect.height - 400 * scale) * py / 100;
    const pad = e.pointerType === 'touch' ? 22 : 8;
    return boxes.find(b => b.feed === feed &&
      Math.abs(x - b.x * scale) <= Math.max(pad, b.w * scale) &&
      Math.abs(y - b.y * scale) <= Math.max(pad, b.h * scale));
  }

  // Recheck the real click target as the shot moves under a still pointer.
  function updateHover() {
    const next = pointer && hit(pointer);
    if (next === hovered) return false;
    hovered = next;
    canvas.classList.toggle('over-subject', !!hovered);
    return true;
  }

  function hover(e) {
    pointer = e && !e.buttons && e.pointerType !== 'touch'
      ? {clientX: e.clientX, clientY: e.clientY} : undefined;
    if (updateHover()) refresh();
  }

  function text(string, x, y, align = 'left') {
    c.textAlign = align;
    c.lineWidth = 2.3;
    c.strokeStyle = '#000a';
    c.strokeText(string, x, y);
    c.fillText(string, x, y);
  }

  function paint(source, index, time, heat, view, now) {
    const targets = [sample(tracks[index], time)];
    let primary = 0;
    if (index === 2 && time >= 7.5) {
      const incoming = sample(convoy, time - 7.5);
      // Follow the selected truck until it exits. By 9.5s only the
      // incoming vehicle is visible, and it continues across the loop.
      if (time >= 9.5) targets[0] = incoming;
      else {
        targets.push(incoming);
        primary = time >= 9.2 ? 1 : view.lock?.truck ?? Number(time >= 9);
      }
    } else if (view.lock) view.lock.truck = undefined;
    const [, , , , range, bearing, optical] = targets[primary];
    if (view.lock) follow(view, targets, now, time);
    const {zoom} = view;
    const left = 320 * (1 - zoom) + view.x * zoom;
    const top = 200 * (1 - zoom) + view.y * zoom;
    const sw = source.videoWidth || source.naturalWidth;
    const sh = (source.videoHeight || source.naturalHeight) / 2;
    function channel(row) {
      c.drawImage(source, -left * sw / (640 * zoom), row * sh - top * sh / (400 * zoom),
                  sw / zoom, sh / zoom, 0, 0, 640, 400);
    }
    if (heat < 1) channel(0);
    if (heat > 0) {
      c.globalAlpha = heat;
      channel(1);
      c.globalAlpha = 1;
    }

    boxes = targets.map(([cx, cy, w, h], truck) => ({
      x: left + (.8 * cx + 64) * zoom, y: top + (.8 * cy + 40) * zoom,
      w: w * .8 * zoom, h: h * .8 * zoom, feed: index,
      truck: targets.length > 1 ? truck : undefined
    }));
    updateHover();
    c.save();
    c.shadowColor = '#000';
    c.shadowBlur = 3;
    for (const [i, box] of boxes.entries()) {
      const over = box === hovered;
      const locked = view.lock && i === primary;
      c.globalAlpha = over || locked ? 1 : i === primary ? .85 : .45;
      if (over) {
        c.fillStyle = '#c8ff9c1c';
        c.fillRect(box.x - box.w, box.y - box.h, box.w * 2, box.h * 2);
      }
      c.strokeStyle = over ? '#d2ffa4' : heat > .5 ? '#fff' : '#e1f4d1';
      c.lineWidth = over ? 3 : locked ? 2.4 : 1.4;
      c.beginPath();
      const length = over ? 22 : locked ? 19 : 12;
      for (const a of [-1, 1]) for (const b of [-1, 1]) {
        const u = box.x + a * box.w, v = box.y + b * box.h;
        c.moveTo(u - a * length, v);
        c.lineTo(u, v);
        c.lineTo(u, v - b * length);
      }
      if (locked) {
        for (const sign of [-1, 1]) {
          c.moveTo(box.x + sign * (box.w + 4), box.y);
          c.lineTo(box.x + sign * (box.w + 13), box.y);
          c.moveTo(box.x, box.y + sign * (box.h + 4));
          c.lineTo(box.x, box.y + sign * (box.h + 13));
        }
      }
      c.stroke();
    }
    c.globalAlpha = 1;
    c.fillStyle = heat > .5 ? '#f1f3ef' : '#d5e6c8';
    c.font = '19px Rowhammer, monospace';
    if (view.lock) text('LOCKED', 23, 375);
    text('CAM 0' + (index + 1), 23, 38);
    text(heat > .5 ? 'WHITE HOT' : 'NV', 23, 63);
    text('RNG ' + Math.round(range) + ' m', 617, 38, 'right');
    text('ZOOM ' + (zoom * .8 * optical).toFixed(1) + '×', 617, 63, 'right');
    text(String(Math.round(bearing)).padStart(3, '0') + '°', 320, 55, 'center');
    for (let j = -9; j <= 9; j++) {
      const deg = Math.round(bearing) + j;
      c.fillRect(320 + (deg - bearing) * 10, 17, 1.3, deg % 5 ? 5 : 11);
    }
    c.fill(new Path2D('M320 27l-4 6h8z'));
    c.restore();
  }

  const clips = [], posters = [];
  let feed = 0, thermal = false, heat = 0;
  let visible = false, reduced = false, interactive = false;
  let frame = 0, lastFrame = -1, lastTime = 0, elapsed = 0;
  let previous, dissolve, dirty = true;

  function schedule() {
    if (visible && !frame) frame = requestAnimationFrame(draw);
  }
  function refresh() {
    dirty = true;
    schedule();
  }

  // Keep the four playheads independent. Pausing a channel never unloads
  // it, so revisiting a subject picks up at the last frame we saw.
  function getClip(index) {
    if (!clips[index]) {
      const clip = document.createElement('video');
      clip.muted = clip.loop = clip.playsInline = true;
      clip.preload = 'auto';
      clip.onloadeddata = clip.onplaying = clip.onseeked = refresh;
      clip.onerror = () => { if (feed === index) poster(index); };
      clip.src = sources[index][0];
      clips[index] = clip;
    }
    return clips[index];
  }
  function poster(index) {
    if (!posters[index]) {
      const still = new Image();
      still.onload = refresh;
      still.src = sources[index][1];
      posters[index] = still;
    }
    return posters[index];
  }
  function playback(onscreen, still) {
    visible = onscreen;
    reduced = still;
    if (reduced) previous = null;
    if (!visible || reduced) clips[feed]?.pause();
    if (!visible) return hover();
    if (reduced) {
      poster(feed);
    } else {
      const clip = getClip(feed);
      if (clip.paused) {
        const index = feed;
        clip.play().catch(() => {
          if (index === feed && clip.readyState < 2) poster(index);
        });
      }
    }
    refresh();
  }

  function select(index) {
    if (feed === index) return;
    clips[feed]?.pause();
    if (!reduced) {
      previous = document.createElement('canvas');
      previous.width = canvas.width;
      previous.height = canvas.height;
      previous.getContext('2d').drawImage(canvas, 0, 0);
      dissolve = null;
    }
    feed = index;
    lastTime = clips[index]?.currentTime || 0;
    lastFrame = -1;
    elapsed = 0;
    if (!interactive) thermal = false;
    heat = Number(thermal);
    playback(visible, reduced);
  }

  function draw(now) {
    frame = 0;
    if (!visible) return;
    const clip = clips[feed];
    const live = !reduced && clip && !clip.error && clip.readyState >= 2;
    const source = live ? clip : posters[feed];
    if (!live && !source?.naturalWidth) return; // Hold the last image while buffering.
    const t = live ? clip.currentTime : 2.5;
    const duration = tracks[feed].length / 4;
    const n = Math.floor(t * 24);
    if (live && !clip.paused) {
      schedule();
      if (!interactive) {
        elapsed += (t - lastTime + duration) % duration;
        if (feed === 1 && elapsed >= 2.625) thermal = true;
        const next = (feed + 1) % subjects.length;
        if (elapsed >= duration - 1.5) getClip(next);
        if (elapsed >= duration && clips[next].readyState >= 2) {
          select(next);
          return;
        }
      }
      lastTime = t;
    }
    if (!dirty && n === lastFrame && heat === Number(thermal) && !previous) return;
    dirty = false;
    lastFrame = n;
    const target = Number(thermal);
    heat = reduced || Math.abs(target - heat) < .02 ? target : mix(heat, target, .38);
    paint(source, feed, t, heat, views[feed], now);
    if (previous && !reduced) {
      dissolve ??= now;
      const alpha = 1 - (now - dissolve) / 240;
      if (alpha > 0) {
        c.globalAlpha = alpha;
        c.drawImage(previous, 0, 0, 640, 400);
        c.globalAlpha = 1;
      } else previous = null;
    }
    if (previous || heat !== target) schedule();
  }

  // This listener runs before the shared click handler moves the canvas.
  canvas.addEventListener('click', e => {
    if (interactive) return;
    const target = hit(e);
    if (target) acquire(target.truck);
  });
  canvas.addEventListener('pointerenter', hover);
  canvas.addEventListener('pointermove', hover);
  canvas.addEventListener('pointerdown', hover);
  canvas.addEventListener('pointerup', hover);
  canvas.addEventListener('pointerleave', () => hover());
  canvas.addEventListener('pointercancel', () => hover());

  function mount({stage, controls, signal}) {
    // Move the live monitor into the stage. No seek, second video or poster.
    hover();
    interactive = true;
    const panel = canvas.parentNode;
    canvas.classList.remove('scene', 'clickable');
    canvas.removeAttribute('aria-hidden');
    canvas.tabIndex = 0;
    canvas.setAttribute('aria-label', 'Simulated aerial camera. Enter toggles target lock. Drag or press arrow keys to pan. Home recenters.');
    stage.append(canvas);
    controls.innerHTML = `
      <div class="options subjects" role="group" aria-label="Camera feed"></div>
      <div class="options">
        <button type="button">White hot</button>
        <button type="button" aria-label="Target lock">Lock</button>
        <button type="button">Recenter</button>
      </div>
      <label class="scan-control">Digital zoom
        <input type="range" min="100" max="360" step="5" value="125">
        <output></output>
      </label>
      <p class="hint" role="status"></p>`;
    const [sensor, lock, reset] = controls.querySelectorAll('button');
    const hint = controls.querySelector('.hint');
    const slider = controls.querySelector('input');
    const output = controls.querySelector('output');
    const cameras = subjects.map((name, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = name;
      button.onclick = () => { select(index); update(); };
      controls.firstElementChild.append(button);
      return button;
    });

    function update() {
      cameras.forEach((b, i) => b.setAttribute('aria-pressed', String(feed === i)));
      sensor.textContent = thermal ? 'Night vision' : 'White hot';
      const view = views[feed];
      const zoom = view.lock?.zoom ?? view.zoom;
      lock.textContent = view.lock ? 'Unlock' : 'Lock';
      lock.setAttribute('aria-pressed', String(!!view.lock));
      const help = view.lock
        ? 'Tracking the ' + subjects[feed].toLowerCase() + '. Drag or use arrows to release.'
        : 'Tap a subject or press Enter to lock. Drag or use arrows to pan.';
      if (hint.textContent !== help) hint.textContent = help;
      slider.value = Math.round(zoom * 100);
      output.textContent = zoom.toFixed(2) + '×';
      slider.setAttribute('aria-valuetext', output.textContent);
      refresh();
    }
    function unlock() {
      const v = views[feed];
      v.lock = null;
      v.zoom = Math.round(v.zoom * 20) / 20;
      limit(v);
      update();
    }
    function pan(dx, dy) {
      const v = views[feed];
      if (v.lock) unlock();
      v.x += dx / v.zoom;
      v.y += dy / v.zoom;
      limit(v);
      refresh();
    }

    let drag;
    canvas.addEventListener('pointerdown', e => {
      if (e.button !== 0 || !e.isPrimary) return;
      canvas.setPointerCapture(e.pointerId);
      drag = {x: e.clientX, y: e.clientY, target: hit(e), moved: false};
    }, {signal});
    canvas.addEventListener('pointermove', e => {
      if (!drag || !e.isPrimary) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) < 5) return;
      drag.moved = true;
      const k = 640 / canvas.getBoundingClientRect().width;
      pan(dx * k, dy * k);
      drag.x = e.clientX;
      drag.y = e.clientY;
    }, {signal});
    canvas.addEventListener('pointerup', e => {
      if (e.isPrimary && drag && !drag.moved && drag.target?.feed === feed) {
        acquire(drag.target.truck);
        update();
      }
    }, {signal});
    canvas.addEventListener('lostpointercapture', () => { drag = null; }, {signal});
    canvas.addEventListener('keydown', e => {
      switch (e.key) {
        case 'ArrowLeft': pan(30, 0); break;
        case 'ArrowRight': pan(-30, 0); break;
        case 'ArrowUp': pan(0, 30); break;
        case 'ArrowDown': pan(0, -30); break;
        case 'Home': reset.click(); break;
        case 'Enter': case ' ': if (!e.repeat) lock.click(); break;
        default: return;
      }
      e.preventDefault();
    }, {signal});
    sensor.onclick = () => { thermal = !thermal; update(); };
    lock.onclick = () => {
      if (views[feed].lock) return unlock();
      acquire();
      update();
    };
    slider.oninput = () => {
      const view = views[feed];
      view.zoom = slider.valueAsNumber / 100;
      if (view.lock) view.lock.zoom = view.zoom;
      limit(view);
      update();
    };
    reset.onclick = () => { views[feed] = home(); update(); };
    signal.addEventListener('abort', () => {
      hover();
      interactive = false;
      elapsed = 0;
      canvas.removeAttribute('tabindex');
      canvas.removeAttribute('aria-label');
      canvas.setAttribute('aria-hidden', 'true');
      canvas.classList.add('scene', 'clickable');
      panel.prepend(canvas);
    });
    playback(visible, reduced);
    update();
  }

  document.fonts?.ready.then(refresh);
  window.registerScene('top', mount, playback);
})();
