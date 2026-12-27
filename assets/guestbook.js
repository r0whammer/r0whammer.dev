// Map coordinates are the contour renderer's local units, 2.5 metres each.
(() => {
  const regions = [
    {
      name: 'Harbor', x: 321, y: 205,
      from: [307, 200, 1.02, 0.05], to: [204, 219, 1.24, -0.085],
      path: [[635,141], [505,183], [394,201], [325,231], [275,232]]
    },
    {
      name: 'Ridge', x: -75, y: -246,
      from: [6, -233, 1.04, 0.115], to: [-112, -287, 1.31, -0.082],
      path: [[68,-112], [72,-186], [11,-218], [-76,-199], [-109,-214], [-93,-239], [-54,-259],
             [5,-271], [-14,-296], [-101,-270], [-155,-279], [-92,-315], [-122,-338]],
      sites: [1,3,7,9,11,12]
    },
    {
      name: 'Islands', x: 721, y: -301,
      from: [659, -334, 1.02, -0.11], to: [751, -300, 1.27, 0.036],
      path: [[575,-244], [590,-276], [676,-314], [761,-306], [796,-316], [827,-290]]
    }
  ];
  const clamp = (x, min, max) => Math.max(min, Math.min(x, max));
  const mix = (a,b,t) => a+(b-a)*t;
  const ease = value => {
    const t = clamp(value,0,1);
    return t*t*(3-2*t);
  };

  // The loop makes three eight-second passes. Match its continuous flight
  // between regions, including the climb and rotation at the end of a pass.
  function flight(time, cover) {
    const phase = (time + 2.6) % 24;
    const index = Math.floor(phase/8);
    const u = phase % 8;
    const area = regions[index], next = (index+1)%regions.length;
    const pan = ease(u/5.36), out = ease((u-5.36)/1.43), back = ease((u-6.57)/1.43);
    const move = ease((u-5.66)/2.12), high = out-back;
    const [sx,sy,sz,sr] = area.from.map((v,i) => mix(v,area.to[i],pan));
    const [nx,ny,nz,nr] = regions[next].from;
    const cx = mix(mix(sx,nx,move),340,0.765*high);
    const cy = mix(mix(sy,ny,move),-119,0.33*high);
    const z = cover*(mix(sz,0.747,out)+(nz-0.747)*back);
    const angle = mix(sr,nr,move)+0.085*high;
    const tilt = 0.913-0.056*pan-0.069*high+0.056*back;
    return {area, index, next, u, move, high, cx, cy, z, angle, tilt};
  }
  function projection(cx, cy, z, angle, tilt, width, height) {
    const a = Math.cos(angle), b = Math.sin(angle);
    return ([x,y]) => [width/2+z*((x-cx)*a-(y-cy)*b), height/2+z*tilt*((x-cx)*b+(y-cy)*a)];
  }

  // Lift the actual contour ink beneath the cursor. Sample only a small
  // patch of the frame so the relief stays registered during camera moves.
  const lens = document.createElement('canvas');
  const r = 104;
  lens.width = lens.height = r*2;
  const ink = lens.getContext('2d');
  const falloff = ink.createRadialGradient(r,r,0,r,r,r);
  falloff.addColorStop(0, '#fff');
  falloff.addColorStop(.48, '#ffffffc0');
  falloff.addColorStop(1, '#fff0');
  function survey(ctx, [x,y], source, scale) {
    ink.clearRect(0,0,r*2,r*2);
    ink.drawImage(source, (x-r)*scale, (y-r)*scale, r*2*scale, r*2*scale, 0,0,r*2,r*2);
    ink.fillStyle = '#bfff831a';
    ink.fillRect(0,0,r*2,r*2);
    ink.save();
    ink.globalCompositeOperation = 'destination-in';
    ink.fillStyle = falloff;
    ink.fillRect(0,0,r*2,r*2);
    ink.restore();
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.drawImage(lens,x-r,y-r,r*2,r*2);
    ctx.translate(x,y);
    ctx.beginPath();
    for (let i = 0; i < 32; i++) {
      ctx.moveTo(i%8 === 0 ? 33 : i%4 === 0 ? 39 : 43, 0);
      ctx.lineTo(48,0);
      ctx.rotate(Math.PI/16);
    }
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#e2ffc8b8';
    ctx.stroke();
    ctx.restore();
  }

  // Light nearby legs and waypoints. Bends in the ridge trail
  // count towards the hit area but aren't themselves waypoint markers.
  function highlight(ctx, [x,y], points, sites) {
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#d8ffad';
    ctx.shadowColor = '#b5ff7c';
    ctx.shadowBlur = 9;
    let first = 0, distance = Infinity;
    for (let i = 1; i < points.length; i++) {
      const [a,b] = points[i-1], dx = points[i][0]-a, dy = points[i][1]-b;
      const t = clamp(((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy || 1),0,1);
      distance = Math.min(distance, Math.hypot(x-a-t*dx,y-b-t*dy));
      if (sites && !sites.includes(i)) continue;
      if (distance < 32) {
        ctx.save();
        ctx.globalAlpha *= ease((32-distance)/20);
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (let j = first; j <= i; j++) ctx.lineTo(...points[j]);
        ctx.stroke();
        ctx.restore();
      }
      first = i;
      distance = Infinity;
    }
    for (const [i,[a,b]] of points.entries()) {
      if (sites && !sites.includes(i)) continue;
      const strength = ease((40-Math.hypot(x-a,y-b))/23);
      if (!strength) continue;
      ctx.save();
      ctx.globalAlpha *= strength;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(a-15,b-15,30,30);
      ctx.restore();
    }
    ctx.restore();
  }
  const traceOpacity = u => ease(u/0.39)*(1-ease((u-5.57)/0.74));
  function inspectTrace(ctx, cursor, area, project, u, high) {
    ctx.save();
    if (high) {
      ctx.globalAlpha = high;
      for (const region of regions) highlight(ctx, cursor, [project(region.path.at(-1))]);
    }
    ctx.globalAlpha = traceOpacity(u);
    if (ctx.globalAlpha) highlight(ctx, cursor, area.path.map(project), area.sites);
    ctx.restore();
  }

  window.registerSceneHover('guestbook', (ctx, {x,y}, time, source) => {
    const {width, height} = ctx.canvas;
    const {area, u, high, cx, cy, z, angle, tilt} = flight(time, height/270);
    const project = projection(cx, cy, z, angle, tilt, width, height);
    survey(ctx, [x,y], source, 1);
    inspectTrace(ctx, [x,y], area, project, u, high);
  });

  window.registerScene('guestbook', ({stage, controls, reduced, signal, video, ready}) => {
    const routes = regions.map(() => []);
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 750;
    canvas.tabIndex = 0;
    canvas.setAttribute('aria-label', 'Fictional route map. Pan with arrows. Enter places a waypoint at the crosshair. Backspace undoes.');
    stage.append(canvas);
    const ctx = canvas.getContext('2d');
    ctx.scale(1.5, 1.5);
    controls.innerHTML = `
      <div class="options" role="group" aria-label="Region"></div>
      <div class="options">
        <button type="button" aria-label="Zoom out">−</button>
        <button type="button" aria-label="Zoom in">+</button>
        <button type="button">Undo</button>
        <button type="button">Clear</button>
        <output aria-live="polite"></output>
      </div>
      <p class="hint">Tap to place waypoints. Drag to pan, or use arrows and Enter.</p>`;
    const [minus, plus, undo, clear] = controls.querySelectorAll('button');
    const output = controls.querySelector('output');
    const buttons = regions.map(({name}, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = name;
      b.addEventListener('click', () => select(i));
      controls.firstElementChild.append(b);
      return b;
    });
    const atlas = new Image();
    const zooms = [0.65, 1, 1.5, 2.2, 3.2];
    const time = reduced || video.readyState < 2 ? 0 : Math.floor(video.currentTime*24)/24;
    const cover = 500/270;
    const view = flight(time, cover);
    const {area, index, next, u, move, high} = view;
    let {cx, cy, z, angle, tilt} = view;
    let route, drag, preview, frame, start = -Infinity;
    let showTrace = true;

    function mapDelta(dx,dy) {
      const a = Math.cos(angle), b = Math.sin(angle);
      return [(dx*a+dy*b/tilt)/z, (dy*a/tilt-dx*b)/z];
    }
    function select(i, opening = false) {
      buttons.forEach((b, n) => b.setAttribute('aria-pressed', String(i === n)));
      if (!opening) {
        ({x:cx, y:cy} = regions[i]);
        z = 1.5;
        angle = 0;
        tilt = 1;
        showTrace = false;
      }
      route = routes[i];
      start = -Infinity;
      update();
    }
    function update() {
      const a = Math.abs(Math.cos(angle)), b = Math.abs(Math.sin(angle));
      const halfWidth = (400*a+250*b/tilt)/z, halfHeight = (400*b+250*a/tilt)/z;
      cx = clamp(cx, -536 + halfWidth, 1240 - halfWidth);
      cy = clamp(cy, -832 + halfHeight, 656 - halfHeight);
      minus.disabled = z <= zooms[0];
      plus.disabled = z >= zooms.at(-1);
      undo.disabled = clear.disabled = !route.length;
      const metres = route.reduce((sum, [x,y], i) => {
        if (!i) return 0;
        const [a,b] = route[i-1];
        return sum + Math.hypot(a-x,b-y)*2.5;
      }, 0);
      output.textContent = route.length < 2 ? route.length + (route.length ? ' pin' : ' pins')
        : metres < 1000 ? Math.round(metres) + ' m' : (metres / 1000).toFixed(2) + ' km';
      paint(performance.now());
    }
    // Keep the recorded trace separate from the visitor's own pins and distance.
    const lengths = area.path.map(([x,y],i) =>
      i ? Math.hypot(x-area.path[i-1][0], y-area.path[i-1][1]) : 0);
    const travel = lengths.reduce((a,b) => a+b,0) * (0.107+0.893*ease((u+0.21)/4.86));
    function drawTrace(alpha, project) {
      const opacity = traceOpacity(u);
      ctx.save();
      ctx.globalAlpha = high*alpha;
      ctx.strokeStyle = '#b1cb8c';
      ctx.fillStyle = '#e8f9ce';
      if (high) for (const region of regions) {
        const [x,y] = project(region.path.at(-1));
        ctx.fillRect(x-4,y-4,8,8);
        ctx.strokeRect(x-11,y-11,22,22);
      }
      if (opacity) {
        ctx.globalAlpha = opacity*alpha;
        const points = area.path.map(project);
        const path = new Path2D(), trace = new Path2D();
        let remaining = travel, tip = points[0];
        for (const [i,point] of points.entries()) {
          path.lineTo(...point);
          if (!i) trace.moveTo(...point);
          else if (remaining > 0) {
            const t = Math.min(1,remaining/lengths[i]);
            tip = point.map((v,j) => mix(points[i-1][j],v,t));
            trace.lineTo(...tip);
            remaining -= lengths[i];
          }
        }
        ctx.setLineDash([7*cover,4*cover]);
        ctx.lineDashOffset = -u*1.75*cover;
        ctx.lineWidth = 6;
        ctx.strokeStyle = '#020503';
        ctx.stroke(trace);
        ctx.lineWidth = 1.8;
        ctx.strokeStyle = '#747f62';
        ctx.stroke(path);
        ctx.lineWidth = 2.75;
        ctx.strokeStyle = '#f0f5d8';
        ctx.stroke(trace);
        ctx.setLineDash([]);
        let distance = 0;
        for (let i = 1; i < points.length; i++) {
          distance += lengths[i];
          if (area.sites && !area.sites.includes(i)) continue;
          const [x,y] = points[i], on = travel >= distance-0.1;
          const w = on ? 8.6 : 6.8;
          ctx.strokeStyle = on ? '#eefbd1' : '#a5b395';
          ctx.fillStyle = '#060a04';
          ctx.fillRect(x-w,y-w,2*w,2*w);
          ctx.strokeRect(x-w,y-w,2*w,2*w);
          if (on) {
            ctx.fillStyle = '#d6e8b8';
            ctx.fillRect(x-2.5,y-2.5,5,5);
          }
        }
        ctx.beginPath();
        ctx.arc(...tip,4.8,0,2*Math.PI);
        ctx.fillStyle = '#f2ffda';
        ctx.shadowColor = '#d9ff98';
        ctx.shadowBlur = 11;
        ctx.fill();
        const ping = (u*0.77)%1;
        ctx.globalAlpha *= 0.67*(1-ping);
        ctx.shadowBlur = 0;
        ctx.beginPath();
        ctx.arc(...tip,(7+ping*17)*cover,0,2*Math.PI);
        ctx.lineWidth = cover;
        ctx.strokeStyle = '#d4eeb4';
        ctx.stroke();
      }
      ctx.restore();
    }
    function paint(now) {
      cancelAnimationFrame(frame);
      frame = null;
      ctx.fillStyle = '#030503';
      ctx.fillRect(0,0,800,500);
      if (!atlas.naturalWidth) {
        ctx.fillStyle = '#c5dcae';
        ctx.font = '24px Rowhammer, monospace';
        ctx.fillText('Loading terrain…', 260, 232);
        return;
      }
      ctx.save();
      ctx.translate(400,250);
      ctx.scale(z,z*tilt);
      ctx.rotate(angle);
      ctx.drawImage(atlas,-536-cx,-832-cy,1776,1488);
      ctx.restore();
      const project = projection(cx, cy, z, angle, tilt, 800, 500);
      const k = clamp((now-start)/430,0,1);
      if (showTrace) {
        if (route.length && k === 1) showTrace = false;
        else drawTrace(route.length ? 1-k : 1, project);
      }
      const points = route.map(project);
      if (preview) {
        survey(ctx, preview, canvas, 1.5);
        if (showTrace) inspectTrace(ctx, preview, area, project, u, high);
        if (points.length) highlight(ctx, preview, points);
      }
      ctx.save();
      ctx.shadowColor = '#000';
      ctx.shadowBlur = 4;
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#efffd7';
      ctx.fillStyle = '#efffd7';
      ctx.font = 'bold 22px Rowhammer, monospace';
      const scale = z > 2 ? 100 : 200;
      const end = 30 + scale*z/2.5;
      ctx.fillText(scale + ' m', 30, 454);
      ctx.beginPath();
      ctx.moveTo(30,462); ctx.lineTo(30,471); ctx.lineTo(end,471); ctx.lineTo(end,462);
      ctx.stroke();
      ctx.fillText('N', 754, 44);
      ctx.save();
      ctx.translate(761,67);
      ctx.rotate(Math.atan2(Math.sin(angle),tilt*Math.cos(angle)));
      ctx.fill(new Path2D('M0 -14 l10 28 -10 -8 -10 8 Z'));
      ctx.restore();
      ctx.stroke(new Path2D('M380 250h13m14 0h13M400 230v13m0 14v13'));
      if (points.length > 1) {
        const tip = points.at(-1);
        const last = points.at(-2);
        const trace = new Path2D();
        points.slice(0,-1).forEach(([x,y]) => trace.lineTo(x,y));
        const head = tip.map((v,i) => last[i]+k*(v-last[i]));
        trace.lineTo(...head);
        ctx.setLineDash([10,6]);
        ctx.lineWidth = 6;
        ctx.strokeStyle = '#020800';
        ctx.stroke(trace);
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#edfcd3';
        ctx.stroke(trace);
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.arc(...head,4,0,2*Math.PI);
        ctx.fill();
      }
      // This tentative leg never changes the saved route or its distance.
      if (preview) {
        const [x,y] = preview;
        ctx.save();
        ctx.strokeStyle = '#c3ee9e';
        ctx.lineWidth = 2.5;
        if (points.length) {
          ctx.setLineDash([5,8]);
          ctx.beginPath();
          ctx.moveTo(...points.at(-1));
          ctx.lineTo(x,y);
          ctx.stroke();
          ctx.setLineDash([]);
        }
        ctx.strokeRect(x-10,y-10,20,20);
        ctx.restore();
      }
      for (const [x,y] of points) {
        ctx.fillStyle = '#101708';
        ctx.fillRect(x-6,y-6,12,12);
        ctx.strokeRect(x-6,y-6,12,12);
      }
      if (points.length && k < 1) {
        ctx.globalAlpha = 1-k;
        ctx.beginPath();
        ctx.arc(...points.at(-1),10+32*k,0,2*Math.PI);
        ctx.stroke();
        frame = requestAnimationFrame(paint);
      }
      ctx.restore();
    }
    function add(x,y) {
      const [dx,dy] = mapDelta(x-400,y-250);
      route.push([cx+dx,cy+dy]);
      start = reduced ? -Infinity : performance.now();
      update();
    }
    function trim(length) {
      if (route.length) showTrace = false;
      route.length = Math.max(0,length);
      start = -Infinity;
      update();
    }
    minus.onclick = () => { z = zooms.findLast(v => v < z); update(); };
    plus.onclick = () => { z = zooms.find(v => v > z); update(); };
    undo.onclick = () => trim(route.length-1);
    clear.onclick = () => trim(0);
    function locationOnMap(e) {
      const box = canvas.getBoundingClientRect();
      return [(e.clientX-box.left)*800/box.width, (e.clientY-box.top)*500/box.height];
    }
    function previewPin(point) {
      if (!preview && !point) return;
      preview = point;
      if (!frame && atlas.naturalWidth && !signal.aborted) frame = requestAnimationFrame(paint);
    }
    canvas.onpointerleave = canvas.onpointercancel = () => previewPin(null);
    canvas.onpointerdown = e => {
      if (e.button !== 0 || !e.isPrimary) return;
      previewPin(null);
      canvas.setPointerCapture(e.pointerId);
      drag = {x:e.clientX, y:e.clientY, cx, cy, moved:false};
    };
    canvas.onpointerenter = canvas.onpointermove = e => {
      if (!e.isPrimary) return;
      if (!drag) {
        if (!e.buttons && e.pointerType !== 'touch') previewPin(locationOnMap(e));
        return;
      }
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx,dy) < 5) return;
      drag.moved = true;
      const box = canvas.getBoundingClientRect();
      const [x,y] = mapDelta(dx*800/box.width,dy*500/box.height);
      cx = drag.cx - x;
      cy = drag.cy - y;
      update();
    };
    canvas.onpointerup = e => {
      if (!drag || !e.isPrimary) return;
      if (!drag.moved) add(...locationOnMap(e));
      drag = null;
    };
    canvas.onlostpointercapture = () => { drag = null; };
    canvas.onkeydown = e => {
      previewPin(null);
      const step = e.shiftKey ? 80 : 24;
      let offset;
      switch (e.key) {
        case 'ArrowLeft': offset = mapDelta(-step,0); break;
        case 'ArrowRight': offset = mapDelta(step,0); break;
        case 'ArrowUp': offset = mapDelta(0,-step); break;
        case 'ArrowDown': offset = mapDelta(0,step); break;
        case 'Enter': case ' ': add(400,250); break;
        case 'Backspace': trim(route.length-1); break;
        default: return;
      }
      e.preventDefault();
      if (offset) {
        cx += offset[0];
        cy += offset[1];
        update();
      }
    };
    atlas.onload = () => {
      try { update(); } finally { ready?.(); }
    };
    atlas.onerror = () => {
      controls.querySelector('.hint').textContent = 'Terrain unavailable. Close the map and try again.';
      ctx.clearRect(0,0,800,500);
      ready?.();
    };
    signal.addEventListener('abort', () => {
      cancelAnimationFrame(frame);
      atlas.onload = atlas.onerror = null;
    });
    select(move > 0.5 ? next : index, true);
    atlas.src = 'assets/terrain.webp';
  });
})();
