// The CSS accordion, outbound links and movies all work independently of this script.
(() => {
  const labels = {
    top: 'Switch feeds',
    henna: 'Inspect devices',
    haenix: 'Configure servers',
    verimap: 'Explore scan',
    mournrift: 'Shape the storm',
    guestbook: 'Plot a route',
  };
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const movies = document.querySelectorAll('.scene');
  const players = new WeakMap();
  const visible = new Set();
  let open;
  let timeout;
  let hover;

  function selected(id) {
    const project = document.querySelector('.entry:target');
    return id === 'guestbook' || id === (project?.id || 'top');
  }

  // Don't decode loops behind collapsed panels or off screen.
  function sync() {
    if (hover && (document.hidden || !selected(hover.id) || open?.id === hover.id)) hover.clear();
    for (const video of movies) {
      const onscreen = selected(video.closest('[id]').id) && visible.has(video) && !document.hidden;
      if (players.has(video)) {
        players.get(video)(onscreen, motion.matches);
        continue;
      }
      if (!(video instanceof HTMLVideoElement)) continue;
      const show = onscreen && !motion.matches && video !== open?.video;
      if (show && video.paused) video.play().catch(() => {}); // Poster if autoplay is blocked.
      if (!show && !video.paused) video.pause();
    }
  }

  if ('IntersectionObserver' in window) {
    // Collapsed panels can touch the viewport with zero visible area.
    const threshold = .001;
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.intersectionRatio >= threshold) visible.add(entry.target);
        else visible.delete(entry.target);
      }
      sync();
    }, {threshold});
    for (const video of movies) {
      if (video instanceof HTMLVideoElement) video.autoplay = false;
      observer.observe(video);
    }
  } else {
    movies.forEach(video => visible.add(video));
  }

  function idle() {
    if (!open) return;
    if (open.panel.matches(':focus-within') && document.activeElement.matches(':focus-visible, input[type="search"]')) {
      touch();
      return;
    }
    close();
  }

  function touch() {
    clearTimeout(timeout);
    if (open) timeout = setTimeout(idle, 45000);
  }

  const sizes = new WeakMap();
  function resize(panel, before) {
    if (motion.matches || !before || !panel.animate) return;
    sizes.get(panel)?.cancel();
    const after = panel.offsetHeight;
    if (Math.abs(after - before) > 2) {
      sizes.set(panel, panel.animate([{height: before + 'px'}, {height: after + 'px'}],
        {duration: 320, easing: 'cubic-bezier(.35,0,.16,1)'}));
    }
  }

  // Keep the movie's last painted frame over the demo until its first draw.
  // The original video remains paused at this point for the return trip.
  function freeze(video) {
    if (video.readyState < 2) {
      const poster = new Image();
      poster.src = video.poster;
      poster.alt = '';
      return poster;
    }
    const frame = document.createElement('canvas');
    frame.width = video.videoWidth;
    frame.height = video.videoHeight;
    frame.getContext('2d').drawImage(video, 0, 0);
    return frame;
  }

  const travel = {duration: 340, easing: 'cubic-bezier(.35,0,.16,1)'};
  function moveFrom(element, from) {
    if (motion.matches || !element.animate || !from.width) return;
    const to = element.getBoundingClientRect();
    if (!to.width || !to.height) return;
    const x = from.left - to.left + (from.width - to.width) / 2;
    const y = from.top - to.top + (from.height - to.height) / 2;
    const scale = Math.min(from.width / to.width, from.height / to.height);
    element.animate([{transform: `translate(${x}px, ${y}px) scale(${scale})`},
                     {transform: 'none'}], travel);
  }

  // Fade the last interactive frame over the returning movie. The camera
  // moves its actual canvas back, so it doesn't need a second layer.
  function leave(panel, stage, from) {
    if (motion.matches || !stage.animate || !from.width) return;
    panel.querySelector('.departing')?.remove();
    stage.inert = true;
    stage.className = 'departing';
    for (const animation of stage.getAnimations()) animation.cancel();
    const bounds = panel.getBoundingClientRect();
    const box = {
      left: from.left - bounds.left + 'px', top: from.top - bounds.top + 'px',
      width: from.width + 'px', height: from.height + 'px'
    };
    panel.append(stage);
    const fade = stage.animate([{...box, opacity: 1}, {...box, opacity: 0}],
      {duration: 300, fill: 'both', easing: 'ease-in'});
    fade.onfinish = () => stage.remove();
  }

  function close(restoreFocus = false) {
    if (!open) return;
    const {panel, button, controller, stage, controls, id, video} = open;
    const before = panel.offsetHeight;
    const from = stage.getBoundingClientRect();
    open = null;
    clearTimeout(timeout);
    controller.abort();
    panel.classList.remove('interacting');
    stage.remove();
    controls.remove();
    button.textContent = labels[id];
    button.setAttribute('aria-expanded', 'false');
    if (restoreFocus) button.focus({preventScroll: true});
    resize(panel, before);
    if (selected(id)) {
      if (!players.has(video)) leave(panel, stage, from);
      moveFrom(video, from);
    }
    sync();
  }

  function start(id, panel, button, video, mount, keyboard, click) {
    close();
    panel.querySelector('.departing')?.remove();
    if (!players.has(video)) video.pause();
    const from = video.getBoundingClientRect();
    const before = panel.offsetHeight;
    const controller = new AbortController();
    const {signal} = controller;
    const controls = document.createElement('div');
    controls.className = 'controls';
    controls.setAttribute('role', 'group');
    controls.setAttribute('aria-label', labels[id]);
    const stage = document.createElement('div');
    stage.className = 'stage';
    panel.querySelector('.description').after(controls);
    panel.append(stage);
    panel.classList.add('interacting');
    button.setAttribute('aria-expanded', 'true');
    button.textContent = 'Done';
    open = {id, panel, button, video, controller, stage, controls};
    sync();
    try {
      const cover = players.has(video) || motion.matches ? null : freeze(video);
      let revealed = false;
      function ready() {
        if (revealed || !cover || signal.aborted) return;
        revealed = true;
        requestAnimationFrame(() => {
          if (signal.aborted) return;
          if (!cover.animate) return cover.remove();
          const fade = cover.animate([{opacity: 1}, {opacity: 0}],
            {delay: 100, duration: 260, fill: 'forwards'});
          fade.onfinish = () => cover.remove();
        });
      }
      // Capture the click in the original movie's bounds, before the panel resized.
      const point = click && {x: click.clientX - from.left, y: click.clientY - from.top,
        width: from.width, height: from.height};
      mount({stage, controls, signal, reduced: motion.matches, video, touch, ready, point});
      if (cover) {
        cover.className = 'handoff';
        cover.setAttribute('aria-hidden', 'true');
        stage.append(cover);
      }
      resize(panel, before);
      moveFrom(stage, from);
    } catch (error) {
      close(true);
      console.error('Could not open ' + id, error);
      return;
    }

    for (const type of ['pointerdown', 'pointermove', 'click', 'input', 'keydown', 'focusin']) {
      panel.addEventListener(type, touch, {signal, passive: true});
    }
    touch();
    if (keyboard) {
      const first = stage.querySelector('[data-initial-focus]') || controls.querySelector('button, input, select');
      first?.focus({preventScroll: true});
    }
  }

  // The transparent overlay shares the movie's CSS crop and mask. Map the
  // pointer back into the original frame, including any letterboxing.
  function moviePoint(video, pointer, layer) {
    const box = video.getBoundingClientRect();
    const style = getComputedStyle(video);
    layer.style.transform = style.transform;
    const [px, py] = style.objectPosition.split(' ').map(parseFloat);
    const fit = style.objectFit === 'cover' ? Math.max : Math.min;
    const scale = fit(box.width/video.width, box.height/video.height);
    const x = (pointer.clientX - box.left - (box.width-video.width*scale)*px/100)/scale;
    const y = (pointer.clientY - box.top - (box.height-video.height*scale)*py/100)/scale;
    if (x >= 0 && x <= video.width && y >= 0 && y <= video.height) return {x, y};
  }

  window.registerSceneHover = (id, draw) => {
    const video = document.getElementById(id).querySelector('video.scene');
    const layer = document.createElement('canvas');
    layer.className = 'scene-hover';
    layer.setAttribute('aria-hidden', 'true');
    layer.width = video.width;
    layer.height = video.height;
    let ctx, pointer, poster, frame, lastTime;

    function clear() {
      if (!pointer) return;
      cancelAnimationFrame(frame);
      layer.remove();
      hover = pointer = frame = null;
    }
    function refresh() {
      lastTime = null;
      if (pointer && !frame) frame = requestAnimationFrame(paint);
    }
    function paint() {
      frame = video.paused ? null : requestAnimationFrame(paint);
      // All four loops run at 24 fps. Keep tracking a moving subject even
      // if the cursor is still, without repainting duplicate frames.
      const still = video.readyState < 2;
      const time = still ? 0 : Math.floor(video.currentTime*24)/24;
      if (time === lastTime) return;
      lastTime = time;
      const point = moviePoint(video, pointer, layer);
      ctx.clearRect(0, 0, layer.width, layer.height);
      if (!point) return;
      if (still && !poster) {
        poster = new Image();
        poster.onload = refresh;
        poster.src = video.poster;
      }
      if (still && !poster.naturalWidth) return;
      ctx.save();
      draw(ctx, point, time, still ? poster : video);
      ctx.restore();
    }
    function track(event) {
      if (event.pointerType === 'touch' || !selected(id) || open?.id === id) return;
      if (!pointer) {
        hover?.clear();
        hover = {id, clear, refresh};
        ctx ||= layer.getContext('2d');
        video.after(layer);
      }
      pointer = event;
      refresh();
    }
    video.addEventListener('pointerenter', track);
    video.addEventListener('pointermove', track);
    video.addEventListener('pointerleave', clear);
    video.addEventListener('pointercancel', clear);
    video.addEventListener('playing', refresh);
    video.addEventListener('loadeddata', refresh);
  };
  window.addEventListener('blur', () => hover?.clear());
  window.addEventListener('resize', () => hover?.refresh());
  window.addEventListener('scroll', () => hover?.refresh(), {passive: true});

  window.registerScene = (id, mount, playback) => {
    const root = document.getElementById(id);
    const panel = root.querySelector('.feature') || root;
    const video = panel.querySelector('.scene');
    if (playback) players.set(video, playback);
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'launch';
    button.textContent = labels[id];
    button.setAttribute('aria-expanded', 'false');
    panel.querySelector('.actions').prepend(button);
    button.addEventListener('click', e => {
      if (open?.id === id) close(true);
      else start(id, panel, button, video, mount, e.detail === 0);
    });
    video.classList.add('clickable');
    if (playback) sync();
    video.addEventListener('click', event => {
      if (selected(id) && open?.id !== id) start(id, panel, button, video, mount, false, event);
    });
  };

  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !open || event.defaultPrevented) return;
    const target = document.activeElement;
    if (!open.panel.contains(target) && target !== document.body) return;
    if (target.matches('input[type="search"]') && target.value) {
      event.preventDefault();
      target.value = '';
      target.dispatchEvent(new Event('input', {bubbles: true}));
      return;
    }
    close(true);
  });
  window.addEventListener('hashchange', () => {
    if (open && !selected(open.id)) close();
    sync();
  });
  document.addEventListener('visibilitychange', sync);
  motion.addEventListener('change', () => {
    hover?.clear();
    close();
    for (const movie of movies) if (movie instanceof HTMLVideoElement) movie.load();
    sync();
  });
  sync();
})();
