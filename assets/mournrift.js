// The movie and interactive scene share the same camera and two depth planes.
(() => {
  const lens = 1760, ledge = 10.55, period = 12, tau = Math.PI * 2;
  const {sin, cos, abs, floor, min, max} = Math;

  function camera(canvas, t, panX = 0, panY = 0) {
    // Follow the original dolly arc until the visitor takes over. Tighten
    // the crop at the extremes of a drag to stay inside the image plates.
    const follow = 1 - max(abs(panX), abs(panY));
    const x = .173 * sin(t - .54) * follow + .84 * panX;
    const y = .041 * cos(t - .32) * follow + .31 * panY;
    const z = .216 * cos(t + .20) * follow + .56 * (1 - follow);
    const scale = canvas.width / (1408 + 112 * follow);
    return {x, y, z, scale};
  }
  function plane(ctx, {x, y, z, scale}, distance) {
    const {canvas} = ctx;
    const zoom = distance / (distance - z);
    ctx.setTransform(scale * zoom, 0, 0, scale * zoom,
      canvas.width / 2 + scale * (lens * x * (1/39 - zoom/distance) - 793 * zoom),
      canvas.height / 2 + scale * (lens * y * (1/34 - zoom/distance) - 496 * zoom));
  }
  function glow(ctx, x, y, size, power) {
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, size);
    gradient.addColorStop(0, '#fff2af');
    gradient.addColorStop(.08, '#ffc064');
    gradient.addColorStop(.27, '#ff7f274d');
    gradient.addColorStop(1, '#ff6a0000');
    ctx.globalAlpha = Math.min(1, power);
    ctx.fillStyle = gradient;
    ctx.fillRect(x - size, y - size, size * 2, size * 2);
  }

  const windows = [[1009,502], [1061,453], [1081,463], [1114,440], [1142,443],
                   [1105,380], [1136,378], [1213,442], [1231,442], [1230,454]];
  function flicker(t, a) {
    return .67 + .10*sin(13*t+a) + .10*cos(22*t+1.3*a) + .06*sin(37*t+3*a) +
      .04*sin(55*t+a) - .27*(.5+.5*cos(6*t+2*a))**4 + .081*cos(2*t);
  }

  // Test the silhouettes in the projected layer so they follow the dolly and pan.
  const keep = new Path2D('M978 545 L1004 451 1037 483 1061 393 1080 414 1095 310 ' +
    '1125 216 1155 343 1176 290 1197 406 1226 367 1263 451 1264 490 1100 560Z');
  const moon = new Path2D();
  moon.arc(1068, 266, 128, 0, tau);
  const traveller = new Path2D('M615 645 L635 568 750 545 775 500 809 474 826 441 853 442 ' +
    '895 506 916 627 958 771 923 783 889 701 898 775 769 763 768 718 691 703 697 667Z');
  function horizon(ctx, point, t, preview = false) {
    if (preview || (point && ctx.isPointInPath(keep, point.x, point.y))) {
      for (const [u, v] of windows) {
        glow(ctx, u, v, 43, .37 + .36 * flicker(t + sin(v), u));
        ctx.fillStyle = '#ffe499';
        ctx.fillRect(u - 2, v - 5, 4, 10);
      }
      glow(ctx, 1116, 435, 175, .17);
    } else if (point && ctx.isPointInPath(moon, point.x, point.y)) {
      const halo = ctx.createRadialGradient(1068, 266, 78, 1068, 266, 235);
      halo.addColorStop(0, '#efffe910');
      halo.addColorStop(.31, '#eaffdf30');
      halo.addColorStop(1, '#eaffdf00');
      ctx.globalAlpha = 1;
      ctx.fillStyle = halo;
      ctx.fillRect(833, 31, 470, 470);
    }
  }
  function lantern(ctx, point, t, speed) {
    if (!point || !ctx.isPointInPath(traveller, point.x, point.y)) return;
    glow(ctx, 845, 633, 136, .4 + .23 * flicker(t, .18));
    // Each spark rises from the wick and is swept back across the cloak.
    for (let i = 0; i < 16; i++) {
      const age = (t / tau * (6 + i % 4) + i * .618) % 1;
      const u = 845 + age * (34 * sin(i * 7 + 6 * age) - speed * (85 + 55 * cos(i)));
      const v = 633 - age * (138 + 48 * sin(i));
      glow(ctx, u, v, 8 + i % 6, sin(age * Math.PI) * .93);
    }
  }

  window.registerSceneHover('mournrift', (ctx, point, time) => {
    const t = tau * time / period;
    const view = camera(ctx.canvas, t);
    ctx.globalCompositeOperation = 'lighter';
    plane(ctx, view, 2000);
    horizon(ctx, point, t);
    plane(ctx, view, ledge);
    lantern(ctx, point, t, 1);
  });

  // Mournrift uses the original film's landscape, foreground and cloth simulation.
  // Only load these layers once someone opens the scene.
  window.registerScene('mournrift', ({stage, controls, signal, reduced, video, ready}) => {
    controls.innerHTML = `
      <label class="weather">Wind <input type="range" min="0" max="100" value="42"><span aria-hidden="true">42%</span></label>
      <label class="weather">Snowfall <input type="range" min="0" max="100" value="35"><span aria-hidden="true">35%</span></label>
      <div class="options">
        <button type="button" aria-pressed="false">Light the keep</button>
        <button type="button">Center view</button>
      </div>
      <p class="hint">Drag the scene or use the arrow keys.</p>`;
    const [wind, snow] = controls.querySelectorAll('input');
    const [lights, center] = controls.querySelectorAll('button');
    const canvas = document.createElement('canvas');
    canvas.className = 'valley';
    canvas.tabIndex = 0;
    canvas.width = 896;
    canvas.height = 560;
    canvas.setAttribute('aria-label', 'Valley camera. Use arrow keys to look around and Home to center.');
    const ctx = canvas.getContext('2d', {alpha: false});
    const atlas = new Image();

    // Both clocks start on the paused film frame. Wind changes the rate of
    // the cloth and horizontal drift without changing the snowfall or camera.
    let time = floor(video.currentTime * 24) / 24, windTime = time;
    const clamp = value => Math.max(-1, Math.min(1, value));
    let aimX = 0, aimY = 0, panX = 0, panY = 0, drag;
    let pointer;
    let fire = 0, last, frame = 0, previewKeep = false;
    let loaded = false, visible = true;
    function requestDraw() {
      if (loaded && !frame && visible && !signal.aborted) frame = requestAnimationFrame(paint);
    }
    function aim(a, b) {
      aimX = clamp(a);
      aimY = clamp(b);
      requestDraw();
    }
    for (const input of [wind, snow]) {
      input.addEventListener('input', () => {
        input.nextElementSibling.textContent = input.value + '%';
        requestDraw();
      });
    }
    lights.addEventListener('click', () => {
      lights.setAttribute('aria-pressed', String(lights.getAttribute('aria-pressed') !== 'true'));
      requestDraw();
    });
    // Locate the keep in the valley without changing the fire or the camera.
    lights.addEventListener('pointerenter', event => {
      if (event.pointerType === 'touch') return;
      previewKeep = true;
      requestDraw();
    }, {signal});
    lights.addEventListener('pointerleave', () => {
      previewKeep = false;
      requestDraw();
    }, {signal});
    center.addEventListener('click', () => aim(0, 0));
    canvas.addEventListener('keydown', event => {
      switch (event.key) {
        case 'ArrowLeft': aim(aimX - .2, aimY); break;
        case 'ArrowRight': aim(aimX + .2, aimY); break;
        case 'ArrowUp': aim(aimX, aimY - .2); break;
        case 'ArrowDown': aim(aimX, aimY + .2); break;
        case 'Home': aim(0, 0); break;
        default: return;
      }
      event.preventDefault();
    });
    function hover(event) {
      if (event.pointerType === 'touch') return;
      const box = canvas.getBoundingClientRect();
      pointer = {
        x: (event.clientX - box.left) * canvas.width / box.width,
        y: (event.clientY - box.top) * canvas.height / box.height
      };
      requestDraw();
    }
    function clearHover() {
      pointer = null;
      requestDraw();
    }
    canvas.addEventListener('pointerenter', hover, {signal});
    canvas.addEventListener('pointerleave', clearHover, {signal});
    canvas.addEventListener('pointercancel', clearHover, {signal});
    canvas.addEventListener('pointerup', hover, {signal});
    canvas.addEventListener('pointerdown', event => {
      if (!event.isPrimary || event.button !== 0) return;
      clearHover();
      canvas.setPointerCapture(event.pointerId);
      drag = {id: event.pointerId, x: event.clientX, y: event.clientY, aimX, aimY};
    }, {signal});
    canvas.addEventListener('pointermove', event => {
      if (!drag) return hover(event);
      if (event.pointerId !== drag.id) return;
      aim(drag.aimX + 3 * (drag.x - event.clientX) / canvas.clientWidth,
          drag.aimY + 3 * (drag.y - event.clientY) / canvas.clientHeight);
    }, {signal});
    canvas.addEventListener('lostpointercapture', () => { drag = null; }, {signal});

    const vignette = ctx.createRadialGradient(934,454,198,912,446,891);
    vignette.addColorStop(0, '#00000000');
    vignette.addColorStop(.7, '#00000016');
    vignette.addColorStop(1, '#00000080');
    function valley(speed, density) {
      const t = tau * time / period;
      const view = camera(canvas, t, panX, panY);
      const {scale} = view;
      plane(ctx, view, 2000);
      ctx.drawImage(atlas, 0, 0, 1152, 720, 0, 0, 1586, 992);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const [i, [u, v]] of windows.entries()) {
        const flame = Math.max(0, Math.min(1, fire * 6 - i * .54));
        const power = (.22 + flame * .78) * flicker(t + sin(v), u);
        glow(ctx, u, v, 17 + 9 * flame, power);
        ctx.fillStyle = '#ffb954';
        ctx.fillRect(u - 1.75, v - 5, 3.5, 10);
      }
      glow(ctx, 1116, 435, 175, .31 * fire);
      horizon(ctx, pointer, t, previewKeep);
      ctx.restore();

      // A seamless fog bank crosses the valley at two different depths.
      ctx.save();
      ctx.globalAlpha = .12 + .32 * density;
      for (const level of [0, 1]) {
        const offset = ((windTime / period + level * .21) % 1) * 940;
        for (let u = -offset; u < 1586; u += 940) {
          ctx.drawImage(atlas, 0, 3712, 1152, 192, u, 468 + level * 120, 940, 182);
        }
      }
      ctx.restore();
      snowfall(view, false, speed, density);

      plane(ctx, view, ledge);
      ctx.drawImage(atlas, 0, 728, 1152, 416, 0, 420, 1586, 572);
      // 144 poses, nine per row. The moving fabric overlaps the pinned shoulder.
      const cloth = windTime * 12;
      const pose = floor(cloth) % 144;
      const cape = i => ctx.drawImage(atlas, i % 9 * 128, 1152 + Math.floor(i / 9) * 160,
        128, 160, 604, 478, 208, 260);
      cape(pose);
      ctx.globalAlpha = cloth % 1;
      cape((pose + 1) % 144);
      ctx.globalAlpha = 1;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const wick = flicker(t, .18);
      glow(ctx, 845, 633, 98, wick * .38);
      glow(ctx, 845, 633, 31, wick);
      lantern(ctx, pointer, t, speed);
      ctx.restore();
      snowfall(view, true, speed, density);
      ctx.setTransform(scale, 0, 0, scale, canvas.width/2 - 793*scale, canvas.height/2 - 496*scale);
      ctx.fillStyle = vignette;
      ctx.fillRect(0, 0, 1586, 992);
    }

    // World-space flakes pass both behind and in front of the traveller.
    // A near flake leaves a softer, longer trail than a distant one.
    const layers = [[], []];
    const flake = document.createElement('canvas');
    flake.width = flake.height = 32;
    const brush = flake.getContext('2d');
    const soft = brush.createRadialGradient(16, 16, 0, 16, 16, 16);
    soft.addColorStop(0, '#fcfff6');
    soft.addColorStop(.45, '#edf6e8a6');
    soft.addColorStop(1, '#edf6e800');
    brush.fillStyle = soft;
    brush.fillRect(0, 0, 32, 32);
    // Replay the film renderer's random sequence. At the original 35% setting
    // every flake is in the same place. Extra layers allow heavier weather.
    let seed = 129591;
    const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
    const bands = [[990,15,34], [376,10.8,15], [222,5.8,10.2], [61,2.6,5.8], [16,1.28,2.45]];
    for (let layer = 0; layer < 3; layer++) {
      for (const [count, near, far] of bands) for (let i = 0; i < count; i++) {
        const depth = near + (far-near)*random();
        layers[Number(depth < ledge)].push({
          depth,
          turns: max(1, Math.round((.6+.65*random())*period/(depth*.66))),
          cross: max(1, Math.round((.54+.35*random())*period/(depth*.98))),
          u: random(), v: random(), a: tau*random(), b: tau*random(),
          threshold: (layer + random()) * .35,
          size: .0045 + .0108*random()**1.5, light: .25 + .72*random()
        });
      }
    }
    const wrap = n => n - floor(n) - .5;
    function snowfall({x, y, z, scale}, front, speed, density) {
      ctx.save();
      ctx.setTransform(scale, 0, 0, scale, canvas.width/2, canvas.height/2);
      ctx.strokeStyle = '#eff6e7';
      ctx.lineCap = 'round';
      const t = tau * time / period, w = tau * windTime / period;
      const gust = .19*sin(3*w+1.29) + .16*cos(2*w+.68) + .10*sin(5*w+.44);
      const drift = (-.19/3*cos(3*w+1.29) + .08*sin(2*w+.68) - .02*cos(5*w+.44))*period/tau;
      for (const f of layers[Number(front)]) {
        if (f.threshold >= density) continue;
        const a = f.a + 6*t, b = f.b + 3*t;
        const m = lens / (f.depth - z + .16*cos(f.a + 2*t));
        const u = wrap(f.u - f.cross*windTime/period + (.094*sin(a) + .137*cos(b) - drift)/(f.depth*1.16));
        const v = wrap(f.v + f.turns*time/period + (.037*cos(a) + .067*sin(b))/(f.depth*.752));
        const px = lens*x/39 + (u*f.depth*1.16 - x)*m;
        const py = lens*y/34 + (v*f.depth*.752 - y)*m;
        if (abs(px) > 793 || abs(py) > 496) continue;
        const blur = abs(m - lens/ledge)*.041/3.5, size = f.size*m;
        const diameter = Math.sqrt(size*size + blur*blur + 1.8);
        const dx = ((-f.cross*f.depth*1.16/period-gust)*speed + .29*cos(a) - .23*sin(b))*m/86;
        const dy = (f.turns*f.depth*.752/period - .12*sin(a) + .1*cos(b))*m/86;
        const flutter = .64 + .36*cos(f.b+12*t)**2;
        const fade = min(1, (.5-max(abs(u),abs(v)))/.078);
        const opacity = f.light*1.98*flutter*size*size/(diameter*diameter+.23*Math.hypot(dx,dy)*diameter);
        ctx.globalAlpha = min(1, opacity)*fade*fade*(3-2*fade);
        if (diameter > 6) {
          const r = diameter*.78;
          ctx.drawImage(flake, px - r, py - r, 2 * r, 2 * r);
          continue;
        }
        ctx.lineWidth = diameter*.63;
        ctx.beginPath();
        ctx.moveTo(px - dx/2, py - dy/2);
        ctx.lineTo(px + dx/2, py + dy/2);
        ctx.stroke();
      }
      ctx.restore();
    }

    function paint(now) {
      frame = 0;
      if (signal.aborted) return;
      const dt = last === undefined ? 0 : min(.08, (now - last) / 1000);
      if (last === undefined || dt >= 1 / 31 || reduced) {
        last = now;
        const speed = wind.valueAsNumber / 42;
        const lit = Number(lights.getAttribute('aria-pressed') === 'true');
        const step = reduced ? 1 : 1 - Math.exp(-13 * dt);
        panX += (aimX - panX) * step;
        panY += (aimY - panY) * step;
        fire = reduced ? lit : fire + Math.max(-dt, Math.min(dt, lit - fire));
        if (!reduced) {
          time += dt;
          windTime += dt * speed;
        }
        valley(speed, snow.valueAsNumber / 100);
      }
      if (!reduced) requestDraw();
    }
    const observer = window.IntersectionObserver && new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) requestDraw();
    });
    observer?.observe(stage);
    signal.addEventListener('abort', () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
    }, {once: true});
    atlas.onload = () => {
      if (signal.aborted) return;
      loaded = true;
      stage.prepend(canvas);
      paint(performance.now());
      ready();
    };
    atlas.onerror = () => {
      if (signal.aborted) return;
      controls.textContent = 'The valley could not load. Close the scene and try again.';
      if (video.readyState >= 2) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        stage.replaceChildren(canvas);
      } else {
        const poster = new Image();
        poster.src = video.poster;
        poster.alt = 'A cloaked traveler looking across a snowy valley at a moonlit castle';
        stage.replaceChildren(poster);
      }
      ready();
    };
    atlas.src = 'assets/mournrift-weather.webp';
  });
})();
