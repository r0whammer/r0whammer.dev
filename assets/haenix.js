(() => {
  const { PI, sin, cos, sqrt, abs, floor, max, min, hypot } = Math;

  const mix = (x, y, t) => x + (y - x) * t;
  const clip = (t) => max(0, min(1, t));
  const smooth = (a, b, x) => {
    const q = clip((x - a) / (b - a));
    return q * q * (3 - 2 * q);
  };
  function rgb(brightness, opacity = 1) {
    const v = min(255, max(0, brightness)),
      light = clip((v - 116) / 130);
    const r = Math.round(v * (0.836 + 0.115 * light)),
      b = Math.round(v * (0.72 + 0.144 * light));
    return "rgba(" + r + "," + Math.round(v) + "," + b + "," + opacity + ")";
  }
  function path(c, pts) {
    c.beginPath();
    c.moveTo(...pts[0]);
    for (let i = 1; i < pts.length; i++) c.lineTo(...pts[i]);
  }
  function line(c, pts, w, brush) {
    path(c, pts);
    c.lineWidth = w;
    c.strokeStyle = brush;
    c.stroke();
  }
  function patch(c, pts, brush) {
    path(c, pts);
    c.closePath();
    c.fillStyle = brush;
    c.fill();
  }
  function dot(c, x, y, r, brush) {
    c.beginPath();
    c.arc(x, y, r, 0, 2 * PI);
    c.fillStyle = brush;
    c.fill();
  }
  function glow(c, x, y, r, a) {
    const f = c.createRadialGradient(x, y, 0, x, y, r);
    f.addColorStop(0, rgb(241, a));
    f.addColorStop(0.26, rgb(209, 0.54 * a));
    f.addColorStop(1, rgb(168, 0));
    c.fillStyle = f;
    c.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  function rect(c, x, y, w, h, brush) {
    c.fillStyle = brush;
    c.fillRect(x, y, w, h);
  }

  // The movie and the live camera use the same projected corners and wiring.
  // Keep the hit regions attached as the stack drifts and the user turns it.
  const W = 310, D = 223, H = 50;
  const phaseAt = time => (floor(time * 24) / 24 + 8.56) % 12;
  function rack(tau, zoom = 0, pointX = 0, pointY = 0) {
    const yaw = .493 + .065 * sin(tau + .45) + pointX * .235;
    const C = cos(yaw), S = sin(yaw);
    const tilt = .267 + .031 * cos(tau - .68) + pointY * .10;
    const Z = sqrt(1 - tilt * tilt);
    const X = 488 + 3*sin(tau-0.5);
    const Y = 264 + 2*sin(2*tau+0.6);
    const separation = 94 + 4.5 * cos(tau + 0.3);
    const start = [mix(670, 184, zoom), 66], icon = mix(273, 163, zoom);
    const rows = [0, 1, 2].map(row => {
      const v = Y + (row-1)*separation;
      const P = (x,y,z) => [X+(x-W/2)*C-(y-D/2)*S, v+tilt*((x-W/2)*S+(y-D/2)*C)+(z-H/2)*Z];
      const pin = P(W,14,H/2);
      const cable = [start,[699,66],[715,82],[715,pin[1]-14],[701,pin[1]],pin];
      const track = [pin,P(W,14,H/2+4),P(W,22,H/2+9),P(W,D-12,H/2+9),
        P(W,D,H/2+13),P(W-11,D,H/2+13),P(W-17,D,H/2+9),P(291,D,H/2+9)];
      return {P, cable, track};
    });
    return {C, S, tilt, Z, X, Y, separation, start, icon, rows};
  }

  function chassis(c, {P}) {
    path(c, [P(0,0,0),P(W,0,0),P(W,0,H),P(W,D,H),P(0,D,H),P(0,D,0)]);
    c.closePath();
  }

  // Pick the frontmost visible chassis or a short branch before the shared rail.
  function pick(c, view, x, y, scale) {
    c.save();
    c.lineWidth = 23;
    c.lineCap = 'round';
    const onWire = points => {
      path(c, points);
      return c.isPointInStroke(x * scale, y * scale);
    };
    const unit = view.rows.find(row => {
      chassis(c, row);
      return c.isPointInPath(x * scale, y * scale) || onWire(row.cable.slice(-3));
    });
    const shared = !unit && (onWire(view.rows[2].cable) ||
      (abs(y - 66) < 22 && x >= view.icon - 19 && x <= view.start[0]));
    c.restore();
    return unit || (shared ? 'shared' : null);
  }

  function highlight(c, view, focus, film, override = false) {
    if (!focus) return;
    c.save();
    c.lineJoin = 'round';
    const ink = rgb(247, .97);
    const trace = points => {
      line(c, points, 9, rgb(208, .17));
      line(c, points, 2.8, ink);
    };
    if (film) {
      rect(c, 578, 50, 68, 31, rgb(208,.12));
      c.strokeStyle = ink;
      c.lineWidth = 2;
      c.strokeRect(578,50,68,31);
    }
    glow(c, view.icon, 66, 27, .4);
    glow(c, ...view.start, 19, .75);
    for (const [i, row] of view.rows.entries()) {
      if (focus === 'shared' ? i === 2 && override : focus !== row) continue;
      const {P, cable, track} = row;
      trace(cable);
      trace(track);
      glow(c, ...track[0], 19, .8);
      dot(c, ...track[0], 3, ink);
      c.save();
      // On the lower units the rear of the lid disappears under the unit above.
      if (i) {
        chassis(c, view.rows[i-1]);
        c.rect(0, 0, 800, 500);
        c.clip('evenodd');
      }
      chassis(c, row);
      c.fillStyle = rgb(208, focus === row ? .095 : .04);
      c.fill();
      c.strokeStyle = rgb(231, focus === row ? .86 : .43);
      c.lineWidth = 2;
      c.stroke();
      c.transform(view.C, view.tilt*view.S, 0, view.Z, ...P(0,D,0));
      rect(c,165,3,125,44,rgb(194,.12));
      c.lineWidth = 2.5;
      c.strokeStyle = ink;
      c.strokeRect(165,3,125,44);
      c.restore();
    }
    c.restore();
  }

  window.registerSceneHover('haenix', (c, {x,y}, time) => {
    const view = rack(phaseAt(time) * PI / 6);
    highlight(c, view, pick(c, view, x, y, 1), true);
  });

  // The three server faces are drawn once, then projected as the camera moves.
  window.registerScene('haenix', ({stage, controls, signal, reduced, video, ready}) => {
    controls.innerHTML = `
      <div class="nix-setting">
        <span>services.nginx.enable =</span>
        <button type="button" role="switch" aria-label="Enable Nginx on all servers" aria-checked="true">true</button>
      </div>
      <label class="options"><input type="checkbox"> Keep WEB-03 off</label>
      <output></output>`;
    stage.innerHTML = '<canvas width="1120" height="700" aria-hidden="true"></canvas>';

    function createCanvas(width, height) {
      return Object.assign(document.createElement('canvas'), {width, height});
    }

    const width = 800,
      height = 500,
      scale = 1.5;
    const source = createCanvas(width * scale, height * scale),
      g = source.getContext("2d");
    const target = stage.querySelector('canvas'),
      camera = target.getContext("2d");
    g.scale(scale, scale);
    camera.imageSmoothingQuality = "high";

    let seed = 83813;
    const noise = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    function grain(c, w, h, intensity) {
      const pic = c.getImageData(0, 0, w, h),
        px = pic.data;
      for (let i = 0; i < px.length; i += 4) {
        const n = (noise() + noise() + noise() - 1.5) * intensity;
        px[i] += n;
        px[i + 1] += n;
        px[i + 2] += n;
      }
      c.putImageData(pic, 0, 0);
    }


    // Art dimensions in orthogonal rack chassis space. The panels share a material
    // and tooling, but each rack unit has its own display and live indicators.
    const mag = 2;
    function gradient(c, x, y, u, v, stops) {
      const f = c.createLinearGradient(x, y, u, v);
      stops.forEach(([p, b]) => f.addColorStop(p, rgb(b)));
      return f;
    }
    function outline(c, x, y, w, h, b, n = 0.75) {
      c.strokeStyle = rgb(b);
      c.lineWidth = n;
      c.strokeRect(x, y, w, h);
    }
    function perforate(c, x, y, cols, rows, s, r) {
      for (let j = 0; j < rows; j++)
        for (let i = 0; i < cols; i++) {
          const u = x + (i + 0.5 * (j % 2)) * s, v = y + j * s * 0.9;
          dot(c, u, v + 0.33, r + 0.08, rgb(110));
          dot(c, u, v, r, rgb(5));
        }
    }
    function bolt(c, x, y, r) {
      dot(c, x, y, r + 0.55, rgb(120));
      dot(c, x, y - 0.28, r + 0.24, rgb(5));
      dot(c, x, y - 0.28, r - 0.23, rgb(96));
      c.save();
      c.translate(x, y - 0.28);
      c.rotate(PI * noise());
      for (let i = 0; i < 2; i++) {
        c.rotate(PI / 2);
        rect(c, -0.69 * r, -0.52, 1.38 * r, 1.04, rgb(16));
      }
      c.restore();
    }
    function face(w, h, paint) {
      const material = createCanvas(w * mag, h * mag);
      const c = material.getContext("2d",{willReadFrequently:true});
      c.scale(mag, mag);
      paint(c);
      grain(c, material.width, material.height, 22);
      return material;
    }
    function mark(c, x, y, w, brightness) {
      c.save();
      c.translate(x, y);
      c.scale(w / 40, w / 40);
      line(c, [[0,-20],[20,-10],[0,0],[-20,-10],[0,-20]], 2.8, rgb(brightness));
      for (const k of [0, 10]) line(c, [[-20,k],[0,k+10],[20,k]], 2.8, rgb(brightness));
      c.restore();
    }
    const lid = face(W, D, (c) => {
      rect(c, 0, 0, W, D, gradient(c, 0, 23, W, 180, [
        [0,29],[0.17,54],[0.3,37],[0.74,21],[0.84,30],[1,17]
      ]));
      for (let i = 0; i < 1800; i++) {
        const y = noise() * D;
        rect(c, noise() * W, y, noise() * 115, 0.42, rgb(noise() > 0.5 ? 0 : 154, 0.098));
      }
      for (const [x,y,w,h] of [[5,4,W-10,D-9],[19,16,W-38,136],[19,157,W-38,48]]) {
        outline(c, x,y,w,h,9,1.3);
        outline(c, x+1,y+1,w-2,h-2,99,0.92);
      }
      for (const handedness of [-1,1]) {
        const x = handedness < 0 ? 28 : W-94;
        for (let j = 0; j < 3; j++) perforate(c, x, 27+j*40, 14, 9, 4.6, 1.63);
        {
          const u = handedness < 0 ? 11 : W-11;
          for (const v of [9, 62, 136, 213]) bolt(c, u, v, 2.5);
          rect(c, u-2, 158, 4, 37, rgb(10));
          rect(c, u-2, 158, 1.1, 37, rgb(122));
        }
      }
      for (let j = 0; j < 5; j++) {
        perforate(c, 28 + 52*j, 164, 11, 11, 3.98, 1.48);
      }
      // Stamped, removable lid above the fan wall.
      const chamfer = [[119,29],[191,29],[203,41],[203,123],[191,135],
        [119,135],[107,123],[107,41],[119,29]];
      line(c, chamfer.map(([x,y]) => [x,y+1.8]), 1.4, rgb(92));
      line(c, chamfer, 2.8, rgb(10));
      patch(c, chamfer, rgb(12, 0.43));
      mark(c, W/2, 82, 56, 204);
      for (let x = 28; x < W-29; x += 11.7) {
        rect(c,x,D-9,6.3,1.4,rgb(141));
        rect(c,x,D-8,6.3,2.9,rgb(10));
      }
    });
    // Prefilter the holes in the foreshortened lid to avoid a moving moire
    // pattern once projected down to the viewable pixel grid.
    {
      const c = lid.getContext("2d",{willReadFrequently:true});
      const pic = c.getImageData(0,0,lid.width,lid.height);
      const row = lid.width*4, raw = pic.data;
      const tmp = Uint8ClampedArray.from(raw);
      for (let i=4*row; i<raw.length-4*row; i++){
        raw[i] = (tmp[i-4*row]+tmp[i-3*row]*2+tmp[i-2*row]*3+tmp[i-row]*4+tmp[i]*5+
                  tmp[i+row]*4+tmp[i+2*row]*3+tmp[i+3*row]*2+tmp[i+4*row])/25;
      }
      c.putImageData(pic,0,0);
    }
    const side = face(D, H, (c) => {
      rect(c,0,0,D,H,gradient(c,0,0,D,0,[[0,42],[0.48,24],[1,46]]));
      rect(c,0,0,D,4,gradient(c,0,0,0,4,[[0,151],[0.53,48],[1,80]]));
      rect(c,0,H-5,D,5,gradient(c,0,H-5,0,H,[[0,105],[0.26,29],[1,37]]));
      for (let x = 17; x < 204; x+=36.5) perforate(c,x,7,8,3,4,1.5);
      for (let x = 17; x < 204; x+=36.5) perforate(c,x,35,8,3,4,1.5);
      rect(c,3,17,D-6,15,gradient(c,0,17,0,32,[[0,108],[0.16,24],[0.62,54],[1,9]]));
      outline(c,3,17,D-6,15,8,1.2);
      for (let i=8; i<D-15; i+=24) {
        rect(c,i,22,14,5,rgb(104));
        rect(c,i,21,14,5,rgb(5));
      }
      for (const x of [7,D-13]) {
        rect(c,x-4,7,8,36,rgb(49));
        for (const y of [11,H-11]) bolt(c,x,y,2.9);
      }
      outline(c,0.65,0.65,D-1.3,H-1.3,117,1.3);
    });
    const bezel = face(W,H,(c) => {
      const metal = gradient(c,0,0,0,H,[[0,133],[0.04,38],[0.29,61],[0.61,31],[0.96,46],[1,24]]);
      rect(c,0,0,W,H,metal);
      for (const x of [0,W-17]){
        rect(c,x,0,17,H,gradient(c,x,0,x+17,0,[[0,119],[0.1,53],[0.4,81],[0.76,32],[1,134]]));
        rect(c,x+4,13,9,24,rgb(5));
        rect(c,x+6,14,5,21,rgb(69));
        rect(c,x+6,14,1.1,21,rgb(162));
        for(const y of [6.6,H-6.6]) bolt(c,x+8.5,y,3.72);
      }
      // Four hot-swap drive caddies with vent screens and latch handles.
      rect(c,19,2,124,46,rgb(6));
      for(const x of [21,82]) for(const y of [4,26]) {
        rect(c,x,y,59,20,rgb(37));
        outline(c,x,y,59,20,86);
        rect(c,x+1,y+1,57,1,rgb(107));
        rect(c,x+2,y+3,40,14,rgb(64));
        perforate(c,x+4,y+5,10,4,3.7,1.17);
        rect(c,x+41,y+3,14,14,gradient(c,x+41,y,x+55,y,[[0,130],[0.12,50],[0.77,78],[1,104]]));
        rect(c,x+43,y+4,7,11,rgb(9));
        for(let v=0;v<4;v++) rect(c,x+44,y+5+2.64*v,5,0.8,rgb(92));
        rect(c,x+52,y+5,3,9,rgb(1));
      }
      rect(c,145,4,17,42,rgb(18));
      outline(c,145,4,17,42,103);
      dot(c,153.5,12,5.18,rgb(143));
      dot(c,153.5,12,4.21,rgb(14));
      for(const y of [21,30]) {
        rect(c,147,y,13,5.85,rgb(142));
        rect(c,147.95,y+0.83,11.1,4.1,rgb(4));
        rect(c,149,y+3,9,1.42,rgb(74));
      }
      rect(c,150,40,7,1.89,rgb(128));
      // Backlit display under a recessed graphite bezel.
      rect(c,165,3,125,44,rgb(11));
      outline(c,165,3,125,44,99);
      rect(c,169,8,117,34,rgb(6));
      outline(c,169,8,117,34,68);
      for (let i=0;i<14;i++) rect(c,170,9+i*2.4,115,1,rgb(13));
      rect(c,245,13,1,24,rgb(60));
      outline(c,0.68,0.68,W-1.36,H-1.36,124,1.36);
    });

    const backdrop = createCanvas(source.width, source.height);
    {
      const c = backdrop.getContext("2d");
      c.scale(scale, scale);
      const dark = c.createRadialGradient(436, 218, 0, 425, 253, 463);
      dark.addColorStop(0, rgb(22));
      dark.addColorStop(0.68, rgb(9));
      dark.addColorStop(1, rgb(3));
      rect(c, 0, 0, width, height, dark);
      // Survey marks in the optical plane.
      for (let y = 0; y < height; y += 42)
        for (let x = 12; x < width; x += 42) {
          rect(c, x, y, 0.94, 0.94, rgb(51));
          if (x % 126 === 12 && y % 126 === 0) {
            rect(c, x - 4, y, 9, 0.66, rgb(51));
            rect(c, x, y - 4, 0.66, 9, rgb(51));
          }
        }
      for (let i = -29; i < 30; i++) {
        const x = i * 34 + 428;
        line(
          c,
          [
            [x - 330, 500],
            [x + 815, 0],
          ],
          0.72,
          rgb(19),
        );
        line(
          c,
          [
            [x + 481, 500],
            [x - 1221, 0],
          ],
          0.72,
          rgb(19),
        );
      }
      grain(c, backdrop.width, backdrop.height, 9);
    }
    // A luminous trace advances by arc length, across corners and through vias.
    function pulse(points, t, energy) {
      if (energy < 0.01) return;
      const lengths = [0];
      for (let i = 1; i < points.length; i++)
        lengths[i] =
          lengths[i - 1] + hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
      const n = points.length - 1,
        distance = lengths[n] * clip(t);
      function at(u) {
        let i = 1;
        while (i < n && lengths[i] < u) i++;
        const f = clip((u - lengths[i - 1]) / max(0.001, lengths[i] - lengths[i - 1]));
        return points[i].map((v, k) => mix(points[i - 1][k], v, f));
      }
      const pos = at(distance),
        ink = points.filter((_, i) => lengths[i] < distance);
      ink.push(pos);
      line(g, ink, 7.1, rgb(197, 0.2 * energy));
      line(g, ink, 1.96, rgb(236, 0.93 * energy));
      if (t < 1) {
        const glowPower = (1 - smooth(0.91, 1, t)) * energy;
        glow(g, ...pos, 21, 0.84 * glowPower);
        dot(g, ...pos, 2.2, rgb(255, glowPower));
      }
    }

    function paint(now) {
      const tau = (phase + motion) * PI / 6;
      // Start at the film's full frame, then ease into the closer control view.
      const zoom = reduced ? 1 : smooth(.28, 1.2, motion);
      const view = rack(tau, zoom, pointX, pointY);
      const {C, S, tilt, Z, X, Y, separation, rows, start, icon} = view;
      g.drawImage(backdrop,0,0,width,height);
      g.lineJoin = "round";
      g.save();
      g.transform(C,S*tilt,-S,C*tilt,X,Y+separation+35);
      for (let n = -12; n <= 12; n++) {
        const x = n*32;
        line(g,[[x,-385],[x,385]],0.82,rgb(n%4 ? 29:42));
        line(g,[[-385,x],[385,x]],0.82,rgb(n%4 ? 29:42));
      }
      const shade = g.createRadialGradient(0,0,0,0,0,225);
      shade.addColorStop(0,rgb(0));
      shade.addColorStop(0.74,rgb(0,0.77));
      shade.addColorStop(1,rgb(0,0));
      rect(g,-225,-225,450,450,shade);
      g.restore();

      const elapsed = (now - t0) / 1000;
      const trunk = rows[2].cable;
      const power = smooth(-.4,.21,elapsed) - smooth(1.9,3.31,elapsed);
      line(g,trunk,1.52,rgb(165));
      if (fromFilm) pulse(trunk,(elapsed-.13)/1.27,power*.91);
      for (let row=0; row<3; row++) {
        const points = rows[row].cable;
        const delay = arrival(row);
        const changing = prev[row] !== goal[row];
        const energy = fromFilm ? power : changing ? 1-smooth(delay,delay+.47,elapsed) : 0;
        if (row < 2) {
          const spur = points.slice(-3);
          line(g,spur,1.52,rgb(165));
          if (fromFilm) pulse(spur,(elapsed-.49-.36*row)/.19,power*.85);
        }
        const joint = points[3];
        if (!fromFilm && energy > 0) pulse(points,elapsed/delay,energy*.83);
        rect(g,joint[0]-3,joint[1]-3,6,6,rgb(11));
        outline(g,joint[0]-3,joint[1]-3,6,6,175+70*energy,1.4);
      }
      mark(g,icon,66,23,220);
      dot(g,...start,2.5,rgb(228));
      glow(g,...start,14,0.25);
      // Back-to-front painter order. Each chassis uses three planar homographies
      // under orthographic projection. Bezel details, lid and side lights stay
      // attached while the camera moves around the stack.
      for (let row=2; row>=0; row--) {
        const {P, track} = rows[row];
        const top = fn => {
          g.save();
          g.transform(C,tilt*S,-S,tilt*C,...P(0,0,0));
          fn();
          g.restore();
        };
        const front = fn => {
          g.save();
          g.transform(C,tilt*S,0,Z,...P(0,D,0));
          fn();
          g.restore();
        };
        const outer = fn => {
          g.save();
          g.transform(-S,tilt*C,0,Z,...P(W,0,0));
          fn();
          g.restore();
        };
        const u = (elapsed - arrival(row)) / (fromFilm ? .73 : .32);
        const current = Math.abs(goal[row]-prev[row]);
        const active = level(row, elapsed);
        const brightness = 1-abs(2*active-1);
        const moment = current*max(0,1-abs(u-1));
        top(() => {
          g.drawImage(lid,0,0,W,D);
          if(row>0) {
            const shadow = gradient(g,0,0,0,D,[[0,0],[0.68,0],[1,25]]);
            g.globalAlpha = 0.53;
            rect(g,0,0,W,D,shadow);
            g.globalAlpha = 1;
          } else {
            mark(g,W/2,82,56,196+58*active);
            glow(g,W/2,82,64,0.22*moment);
          }
          outline(g,0,0,W,D,182,1.79);
        });
        outer(() => g.drawImage(side,0,0,D,H));
        front(() => {
          g.drawImage(bezel,0,0,W,H);
          const inline = (x,y,w,h,energy) => {
            glow(g,x+w/2,y+h/2,10.7,0.38*energy);
            rect(g,x,y,w,h,rgb(102+148*energy));
            rect(g,x,y,w,h/3,rgb(155+100*energy));
          };
          for (let j=0;j<4;j++) {
            const k = 3+j+row;
            const flicker = smooth(-0.55,0.16,sin((k*4+1)*tau+j*6+row*3.6)-0.47*cos(tau*13+row));
            inline(73.6 + (j%2)*61,9.5+floor(j/2)*22,2.1,7.3,min(1,0.08+0.38*flicker+active*0.4+moment));
          }
          dot(g,153.5,12,2.44,rgb(212));
          glow(g,153.5,12,9,0.51);
          g.font='bold 19px Rowhammer, monospace';
          g.textAlign='center';
          g.textBaseline='middle';
          g.fillStyle=rgb(203+29*active);
          g.fillText("WEB-0"+(row+1),207,25.4,69);
          g.font="bold 18px Rowhammer, monospace";
          g.fillStyle=rgb(141+107*active,1-0.57*brightness);
          g.fillText(active>0.50 ? "ON":"OFF",265,25.6,36);
          glow(g,265,25,22,0.23*active+0.5*brightness);
          inline(254,36,22,1.72,active);
        });
        line(g,track,0.91,rgb(93+34*active));
        if (u>0 && u<2.4 && current>0) pulse(track,u,1-smooth(1.38,2.4,u));
        const pin=track[0];
        glow(g,...pin,18,0.37+0.27*moment+0.19*(fromFilm ? power : current));
        dot(g,...pin,3.25,rgb(15));
        dot(g,...pin,2.06,rgb(204+47*active));
        line(g,[P(0,D,0),P(W,D,0)],1.12,rgb(185+53*moment));
        line(g,[P(0,D,H),P(W,D,H)],1.17,rgb(122+49*active));
        line(g,[P(W,D,H),P(W,0,H)],0.96,rgb(112));
        line(g,[P(W,D,0),P(W,0,0)],1.15,rgb(159));
        line(g,[P(W,0,H),P(W,0,0)],1.04,rgb(144));
      }
      const left = 100*zoom, top = 18*zoom, w = width-left, h = height-62.5*zoom;
      const focus = preview === shared ? 'shared' : preview === override ? rows[2]
        : pointer && pick(g, view, left + pointer.x*w, top + pointer.y*h, scale);
      highlight(g, view, focus, false, override.checked);
      camera.drawImage(source, left*scale, top*scale, w*scale, h*scale, 0, 0, target.width, target.height);
    }

    const shared = controls.querySelector('button');
    const override = controls.querySelector('input');
    const summary = controls.querySelector('output');
    // Trace the setting to the affected displays without toggling a server.
    let preview, pointer;
    for (const input of [shared, override]) {
      const hitArea = input.closest('label') || input;
      hitArea.addEventListener('pointerenter', event => {
        if (event.pointerType === 'touch') return;
        preview = input;
        queue();
      }, {signal});
      hitArea.addEventListener('pointerleave', () => {
        preview = null;
        queue();
      }, {signal});
    }
    // The film switches Nginx off and back on once per 12s. Finish only the
    // current change, then leave the switch and subsequent changes to the user.
    const phase = phaseAt(video.currentTime);
    const off = 1.85, on = 6.12;
    const enabled = Number(phase < off || phase >= on);
    const age = (phase - (enabled ? on : off) + 12) % 12;
    const opened = performance.now();
    let prev = Array(3).fill(1-enabled), goal = Array(3).fill(enabled);
    let t0 = opened - age * 1000, fromFilm = true, motion = 0, last = opened;
    let pointX = 0, pointY = 0, dx = 0, dy = 0, raf = 0;
    const arrival = i => fromFilm ? .68 + i * .35 : .48 + i * .13;
    function level(i, elapsed) {
      const t = elapsed - arrival(i);
      return mix(prev[i], goal[i], fromFilm ? smooth(.72,.95,t) : smooth(.24,.37,t));
    }
    const stateAt = now => goal.map((_, i) => Number(level(i, (now-t0)/1000) > .5));

    function draw(now) {
      raf = 0;
      if (!reduced) motion += min(.08, max(0, (now-last)/1000));
      last = now;
      if (fromFilm) {
        const value = String(Boolean(now-t0 < 115 ? prev[0] : goal[0]));
        if (shared.textContent !== value) {
          shared.textContent = value;
          shared.setAttribute('aria-checked', value);
        }
      }
      pointX += .25 * (dx - pointX);
      pointY += .25 * (dy - pointY);
      paint(now);
      const count = stateAt(now).reduce((a,b) => a + b);
      const status = 'Nginx on ' + count + ' of 3 servers';
      if (summary.textContent !== status) summary.textContent = status;
      if (!reduced && (motion < 1.2 || now-t0 < (fromFilm ? 3310 : 1600) ||
          abs(pointX-dx) + abs(pointY-dy) > .004)) queue();
    }
    function queue() {
      if (!raf && !signal.aborted) raf = requestAnimationFrame(draw);
    }
    function change() {
      const value = Number(shared.getAttribute('aria-checked') === 'true');
      shared.textContent = String(Boolean(value));
      const now = performance.now();
      prev = stateAt(now);
      fromFilm = false;
      goal = [value, value, override.checked ? 0 : value];
      t0 = now - (reduced ? 5000 : 0);
      queue();
    }
    shared.addEventListener('click', () => {
      shared.setAttribute('aria-checked', String(shared.getAttribute('aria-checked') !== 'true'));
      change();
    });
    override.addEventListener('change', change);
    function inspect(e) {
      if (e.pointerType === 'touch') return;
      const bounds = target.getBoundingClientRect();
      pointer = {x: (e.clientX - bounds.left) / bounds.width, y: (e.clientY - bounds.top) / bounds.height};
      if (!reduced) {
        dx = 2 * pointer.x - 1;
        dy = 1 - 2 * pointer.y;
      }
      queue();
    }
    function clear() {
      pointer = null;
      dx = dy = 0;
      queue();
    }
    target.addEventListener('pointerenter', inspect, {signal});
    target.addEventListener('pointermove', inspect, {signal});
    target.addEventListener('pointerleave', clear, {signal});
    target.addEventListener('pointercancel', clear, {signal});
    signal.addEventListener('abort', () => cancelAnimationFrame(raf));
    draw(opened);
    ready();
  });
})();
