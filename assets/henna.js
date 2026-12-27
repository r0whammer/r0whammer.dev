// Fictional traffic. Coordinates are the eight endpoints in the original 800 × 500 dock shot.
(() => {
  // Each process has a name, protocol, peer and typical packet size.
  const devices = [
    { kind: "Camera", id: "HB-CAM-017", x: 454, y: 246, jobs: [
      ["stream", "RTP", "HB-NVR-018", 1200],
      ["preview", "RTSP", "HB-PHN-021", 320],
      ["logger", "Syslog", "HB-SW-04", 160]
    ] },
    { kind: "Switch", id: "HB-SW-04", x: 270, y: 207, jobs: [
      ["monitor", "SNMP", "HB-CAM-017", 180],
      ["bridge", "LLDP", "HB-PLC-02", 120],
      ["clock", "NTP", "HB-RTR-018", 90]
    ] },
    { kind: "Wind sensor", id: "HB-WND-02", x: 86, y: 96, jobs: [
      ["wind", "MQTT", "HB-PLC-02", 190],
      ["gusts", "MQTT", "HB-SW-04", 220],
      ["logger", "Syslog", "HB-SW-04", 120]
    ] },
    { kind: "Crane PLC", id: "HB-PLC-02", x: 98, y: 166, jobs: [
      ["hoist", "OPC UA", "HB-SW-04", 440],
      ["weather", "MQTT", "HB-WND-02", 180],
      ["alarms", "Syslog", "HB-SW-04", 240]
    ] },
    { kind: "Phone", id: "HB-PHN-021", x: 164, y: 366, jobs: [
      ["viewer", "RTSP", "HB-CAM-017", 340],
      ["sync", "HTTPS", "HB-API-003", 960],
      ["resolver", "DNS", "HB-RTR-018", 84]
    ] },
    { kind: "West cam", id: "HB-CAM-016", x: 341, y: 290, jobs: [
      ["stream", "RTP", "HB-NVR-018", 1040],
      ["control", "RTSP", "HB-SW-04", 260],
      ["logger", "Syslog", "HB-SW-04", 128]
    ] },
    { kind: "East cam", id: "HB-CAM-018", x: 616, y: 175, jobs: [
      ["stream", "RTP", "HB-NVR-018", 1160],
      ["preview", "RTSP", "HB-PHN-021", 280],
      ["clock", "NTP", "HB-RTR-018", 90]
    ] },
    { kind: "Router", id: "HB-RTR-018", x: 723, y: 137, jobs: [
      ["dhcp", "DHCP", "HB-CAM-018", 440],
      ["dns", "DNS", "HB-PHN-021", 140],
      ["clock", "NTP", "HB-NTP-001", 90]
    ] }
  ];

  const [camera, networkSwitch, sensor, crane, phone, west, east, router] = devices;
  // The nine arcs use the same midpoint lifts as both dock movies.
  const links = [
    [{ x: -12, y: 303 }, phone, 46],
    [phone, networkSwitch, 35],
    [crane, networkSwitch, 44],
    [west, networkSwitch, 24],
    [router, east, 18],
    [{ x: 820, y: 68 }, router, 32],
    [east, camera, 39],
    [camera, networkSwitch, 69],
    [networkSwitch, sensor, 61]
  ];

  // Use the closest point within a 44px tap target. The two permanent
  // callouts in the film lead to the same devices as their markers.
  function hitTest(point) {
    if (!point?.width || !point.height) return;
    const x = point.x * 800 / point.width, y = point.y * 500 / point.height;
    if (x >= 520 && x <= 696 && y >= 276 && y <= 310) return camera;
    if (x >= 310 && x <= 427 && y >= 90 && y <= 124) return networkSwitch;
    let closest, radius = 22;
    for (const device of devices) {
      const distance = Math.hypot((device.x - x) * point.width / 800, (device.y - y) * point.height / 500);
      if (distance <= radius) {
        radius = distance;
        closest = device;
      }
    }
    return closest;
  }

  function traceOverlay(surface, onDock) {
    const overlay = document.createElement("div");
    overlay.className = "hn-traces";
    overlay.setAttribute("aria-hidden", "true");
    // The wide invisible stroke gives curved paths a friendly hover area
    // without changing the weight of the line drawn over the footage.
    const curves = links.map(([a, b, lift]) => {
      const d = `M${a.x} ${a.y} Q${(a.x + b.x) / 2} ${(a.y + b.y) / 2 - 2 * lift} ${b.x} ${b.y}`;
      return `<g><path d="${d}" stroke-width="13" stroke="transparent"/><path d="${d}"/></g>`;
    });
    const dots = devices.map(({x, y}) => `<circle cx="${x}" cy="${y}" r="12"/>`);
    overlay.innerHTML = `<svg viewBox="0 0 800 500" fill="none">${curves.join("")}${dots.join("")}</svg><span></span>`;
    if (onDock) surface.prepend(overlay);
    else surface.after(overlay);
    const paths = [...overlay.querySelectorAll("g")];
    const markers = [...overlay.querySelectorAll("circle")];
    const caption = overlay.lastElementChild;
    let last;

    function paint(target) {
      if (last === target) return;
      last = target;
      overlay.classList.toggle("hn-lit", !!target);
      const endpoints = new Set();
      paths.forEach((path, i) => {
        const [a, b] = links[i];
        const active = target === links[i] || target === a || target === b;
        path.classList.toggle("hn-lit", active);
        if (active) {
          endpoints.add(a);
          endpoints.add(b);
        }
      });
      markers.forEach((dot, i) => {
        dot.classList.toggle("hn-neighbor", endpoints.has(devices[i]));
        dot.classList.toggle("hn-point", target === devices[i]);
      });
      if (!target) {
        caption.textContent = "";
      } else if (Array.isArray(target)) {
        caption.textContent = (target[0].id || "Uplink") + " → " + target[1].id;
      } else {
        caption.textContent = onDock ? "" : target.id + " · " + target.kind;
      }
    }

    function hover(event) {
      if (event.pointerType === "touch") return;
      const box = surface.getBoundingClientRect();
      if (!box.width || !box.height) return;
      const x = event.clientX - box.left, y = event.clientY - box.top;
      const device = onDock ? onDock(event.target) : hitTest({ x, y, width: box.width, height: box.height });
      // Keep the full tap targets, but let the pointer pick a short arc
      // where the surrounding touch areas meet on smaller screens.
      const p = new DOMPoint(x * 800 / box.width, y * 500 / box.height);
      if (device && Math.hypot(device.x - p.x, device.y - p.y) * box.width / 800 < 12) {
        return paint(device);
      }
      const i = paths.findIndex(path => path.firstElementChild.isPointInStroke(p));
      paint(links[i] || device || null);
    }
    const clear = () => paint(null);
    surface.addEventListener("pointermove", hover);
    surface.addEventListener("pointerenter", hover);
    surface.addEventListener("pointerleave", clear);
    surface.addEventListener("pointercancel", clear);
    return paint;
  }

  const previewTraces = traceOverlay(document.querySelector("#henna video.scene"));
  window.registerScene("henna", mount);

  function mount({ stage, controls, signal, video, reduced, ready, point, touch }) {
    previewTraces(null);
    const buttons = new Map();
    const serial = n => String(n).padStart(3, "0");
    let host, highlighted;
    let frames = [], capture = [], packet = 0;
    let layer = 1;

    controls.innerHTML = `
      <div class="hn-subject"><span>Dock network</span><span>${devices.length} devices</span></div>
      <div class="hn-tools" hidden>
        <div class="options hn-tabs" role="group" aria-label="Device details">
          <button type="button" value="scene">‹ Dock</button>
          <button type="button" value="jobs">Processes</button>
          <button type="button" value="packets">Packets</button>
        </div>
        <div class="hn-filter">
          <input type="search" aria-label="Filter processes" placeholder="Filter processes" autocomplete="off" spellcheck="false">
          <select aria-label="Filter packets by process" hidden></select>
          <button type="button" aria-label="Previous packet" hidden>‹</button>
          <button type="button" aria-label="Next packet" hidden>›</button>
        </div>
      </div>
      <p class="hint"></p>
      <button class="hn-open" type="button">Packet analyzer ↓</button>`;
    stage.innerHTML = `
      <div class="hn-view">
        <img src="assets/henna-dock.webp" width="800" height="500" alt="">
        <video class="hn-dock" width="800" height="500" muted playsinline loop disablepictureinpicture aria-hidden="true"></video>
        <div class="hn-scene" role="group" aria-label="Devices on the dock">
          <label class="hn-readout" aria-hidden="true"><strong></strong><span></span></label>
        </div>
        <div class="hn-details" hidden>
          <div class="hn-jobs"></div>
          <div class="hn-traffic" hidden>
            <div class="hn-link"><span></span><i></i><span></span></div>
            <div class="hn-bars" aria-hidden="true"></div>
          </div>
          <output aria-live="polite" aria-atomic="true"></output>
        </div>
      </div>`;
    const [subject, tools, hint, openAnalyzer] = controls.children;
    const [back, processes, packets] = tools.querySelectorAll(".hn-tabs button");
    const [filter, process, previous, next] = tools.querySelector(".hn-filter").children;
    const [photo, dock, scene, details] = stage.querySelector(".hn-view").children;
    const readout = scene.querySelector(".hn-readout");
    const [jobs, traffic, status] = details.children;
    const [link, bars] = traffic.children;

    const analyzer = document.createElement("section");
    analyzer.className = "hn-analyzer";
    analyzer.setAttribute("aria-labelledby", "hn-title");
    analyzer.hidden = true;
    analyzer.innerHTML = `
      <div class="hn-heading">
        <h4 id="hn-title">Packet analyzer</h4>
        <span class="hn-count"></span>
        <input type="search" placeholder="Filter by IP, port or protocol" aria-label="Filter packets by IP, port, protocol, device or process" autocomplete="off" spellcheck="false">
      </div>
      <div class="hn-body">
        <div class="hn-list">
          <div class="hn-columns" aria-hidden="true">
            <span>No.</span><span>Time (s)</span><span>Destination</span><span>Protocol</span><span>Bytes</span>
          </div>
          <div class="hn-rows" role="listbox" aria-label="Captured packets"></div>
        </div>
        <div class="hn-inspector">
          <div class="hn-summary"><strong></strong><span></span></div>
          <p class="hn-route"></p>
          <div class="hn-layers" role="group" aria-label="Packet layer">
            <button type="button">Ethernet</button>
            <button type="button">IPv4</button>
            <button type="button"></button>
          </div>
          <dl></dl>
          <div class="hn-hex"><span></span><code></code></div>
        </div>
      </div>
      <div class="hn-empty" hidden>No matching packets. <button type="button">Clear filters</button></div>`;
    stage.after(analyzer);
    signal.addEventListener("abort", () => analyzer.remove(), { once: true });
    const query = analyzer.querySelector("input");
    const count = analyzer.querySelector(".hn-count");
    const body = analyzer.querySelector(".hn-body");
    const empty = analyzer.querySelector(".hn-empty");
    const rows = analyzer.querySelector(".hn-rows");
    const summary = analyzer.querySelector(".hn-summary");
    const route = analyzer.querySelector(".hn-route");
    const layers = [...analyzer.querySelectorAll(".hn-layers button")];
    const fields = analyzer.querySelector("dl");
    const hex = analyzer.querySelector(".hn-hex");

    function report(left, right) {
      const field = document.createElement("span");
      field.textContent = right;
      status.replaceChildren(left, field);
    }

    function showScene() {
      analyzer.hidden = tools.hidden = details.hidden = true;
      openAnalyzer.hidden = false;
      subject.hidden = scene.hidden = false;
      hint.textContent = "Select a dock device to see its processes.";
      if (!reduced) dock.play().catch(() => {});
      buttons.get(host)?.focus({ preventScroll: true });
    }

    function highlight(device) {
      highlighted = device;
      scene.querySelector(".hn-active")?.classList.remove("hn-active");
      const button = buttons.get(device);
      button.classList.add("hn-active");
      readout.htmlFor = button.id;
      readout.firstElementChild.textContent = device.id;
      readout.lastElementChild.textContent = device.kind;
    }

    function inspect(device, view = "jobs") {
      showTraces(null);
      highlight(device);
      if (host !== device) {
        host = device;
        filter.value = query.value = "";
        layer = 1;
        capture = [];
        frames = Array.from({ length: 48 }, (_, i) => makeFrame(device, i));
        packet = 0;
        process.replaceChildren(new Option("All processes", ""));
        for (const [job] of host.jobs) process.add(new Option(job, job));
      }
      dock.pause();
      openAnalyzer.hidden = subject.hidden = scene.hidden = true;
      tools.hidden = details.hidden = false;
      switchView(view);
      (view === "jobs" ? processes : packets).focus({ preventScroll: true });
    }

    const showTraces = traceOverlay(scene, target => {
      if (target.closest(".hn-readout")) return highlighted;
      const button = target.closest("button");
      if (!button) return;
      const device = devices.find(d => buttons.get(d) === button);
      if (device && device !== highlighted) highlight(device);
      return device;
    });
    for (const device of devices) {
      const button = document.createElement("button");
      button.type = "button";
      button.id = "hn-" + device.id;
      button.value = device.kind;
      button.style.left = (device.x / 800 * 100) + "%";
      button.style.top = (device.y / 500 * 100) + "%";
      button.setAttribute("aria-label", "Inspect " + device.kind + " " + device.id);
      button.append(document.createElement("span"));
      button.onpointerenter = event => {
        if (event.pointerType === "touch") return;
        highlight(device);
        showTraces(device);
      };
      button.onfocus = () => {
        highlight(device);
        if (button.matches(":focus-visible")) showTraces(device);
      };
      button.onblur = () => showTraces(null);
      button.onclick = () => inspect(device);
      scene.append(button);
      buttons.set(device, button);
    }
    buttons.get(camera).setAttribute("data-initial-focus", "");
    back.onclick = showScene;
    openAnalyzer.onclick = event => {
      inspect(highlighted, "packets");
      if (event.detail === 0) query.focus({ preventScroll: true });
      analyzer.scrollIntoView({ block: "nearest" });
    };

    // Simulated Ethernet frames without the FCS. Addresses use TEST-NET-1.
    const addresses = new Map([...devices.map(d => d.id), "HB-NVR-018", "HB-API-003", "HB-NTP-001"]
      .map((id, i) => [id, 17 + i]));
    const services = {
      RTP: 5004, RTSP: 554, Syslog: 514, SNMP: 161, NTP: 123, MQTT: 1883,
      "OPC UA": 4840, HTTPS: 443, DNS: 53, DHCP: 68
    };
    const tcp = new Set(["RTSP", "MQTT", "OPC UA", "HTTPS"]);
    const ip = n => [192, 0, 2, n];
    const mac = n => [2, 0, 0, 0, 0, n];
    const octet = n => n.toString(16).padStart(2, "0").toUpperCase();
    const word = n => [n >> 8, n & 255];

    function packetBytes(job, index) {
      const minimum = { DHCP: 342, NTP: 90, DNS: 74, LLDP: 60 }[job[1]] || 64;
      return Math.max(minimum, Math.round(job[3] * (0.8 + 0.3 * Math.sin(job[3] + index * 5))));
    }

    function makeFrame(device, i) {
      const job = device.jobs[i % device.jobs.length];
      const [name, protocol, peer] = job;
      const src = addresses.get(device.id), dst = addresses.get(peer);
      const transport = protocol === "LLDP" ? "" : tcp.has(protocol) ? "TCP" : "UDP";
      const reply = name === "dns";
      const sourcePort = protocol === "DHCP" ? 67 : reply ? 53 : 49152 + src * 10 + i % device.jobs.length;
      const destPort = reply ? 49152 + dst * 10 + 2 : services[protocol];
      const terms = [device.id, ...job.slice(0, 3), transport, "Ethernet"];
      if (transport) terms.push("IPv4", ip(src).join("."), ip(dst).join("."), sourcePort, destPort);
      return { seq: i + 1, time: (i / 16).toFixed(3), job, bytes: packetBytes(job, i),
        src, dst, sourcePort, destPort, transport, search: terms.join(" ").toLowerCase() };
    }

    // Only preview the indicated byte range. LLDP runs directly over Ethernet.
    function decode(frame, index) {
      const {src, dst, transport, sourcePort, destPort, bytes} = frame;
      if (index === 0) {
        const from = mac(src), to = transport ? mac(dst) : [1, 128, 194, 0, 0, 14];
        const type = transport ? 0x0800 : 0x88cc;
        return {
          fields: [["Source", from.map(octet).join(":")], ["Destination", to.map(octet).join(":")],
            ["EtherType", transport ? "0x0800 · IPv4" : "0x88CC · LLDP"]],
          offset: 0, data: [...to, ...from, ...word(type)]
        };
      }
      if (!transport) {
        return {
          fields: [["Chassis ID", mac(src).map(octet).join(":")], ["Port ID", "eth0"], ["Time to live", "120 s"]],
          offset: 17, data: mac(src)
        };
      }
      if (index === 1) {
        return {
          fields: [["Source", ip(src).join(".")], ["Destination", ip(dst).join(".")],
            ["Total length", (bytes - 14) + " B"], ["Time to live", "64"]],
          offset: 26, data: [...ip(src), ...ip(dst)]
        };
      }
      const ports = [["Source port", sourcePort], ["Destination port", destPort]];
      const data = [...word(sourcePort), ...word(destPort)];
      if (transport === "TCP") {
        return {fields: [...ports, ["Flags", "PSH · ACK"], ["Window", "32,768 B"]], offset: 34, data};
      }
      const length = bytes - 34;
      return {fields: [...ports, ["Length", length + " B"], ["Payload", (length - 8) + " B"]],
        offset: 34, data: [...data, ...word(length)]};
    }

    function renderLayer() {
      const frame = capture[packet];
      const active = frame.transport ? layer : Math.min(1, layer);
      layers[1].textContent = frame.transport ? "IPv4" : "LLDP";
      layers[2].hidden = !frame.transport;
      layers[2].textContent = frame.transport;
      layers.forEach((button, i) => button.setAttribute("aria-pressed", String(i === active)));
      const decoded = decode(frame, active);
      fields.replaceChildren();
      for (const [label, value] of decoded.fields) {
        const term = document.createElement("dt"), description = document.createElement("dd");
        term.textContent = label;
        description.textContent = value;
        fields.append(term, description);
      }
      hex.firstElementChild.textContent = "Bytes " + decoded.offset + "–" + (decoded.offset + decoded.data.length - 1);
      hex.lastElementChild.textContent = decoded.data.map(octet).join(" ");
    }
    layers.forEach((button, i) => button.onclick = () => {
      layer = i;
      renderLayer();
    });

    function showPacket(index) {
      if (!capture.length) return;
      const old = rows.children[packet];
      if (old) {
        old.tabIndex = -1;
        old.setAttribute("aria-selected", "false");
        bars.children[packet].classList.remove("hn-current");
      }
      packet = (index + capture.length) % capture.length;
      const { seq, job, bytes, time } = capture[packet];
      const [source, , destination] = link.children;
      source.textContent = host.id;
      destination.textContent = job[2];
      bars.children[packet].classList.add("hn-current");
      const row = rows.children[packet];
      row.tabIndex = 0;
      row.setAttribute("aria-selected", "true");
      const top = row.offsetTop, bottom = top + row.offsetHeight;
      if (top < rows.scrollTop) rows.scrollTop = top;
      else if (bottom > rows.scrollTop + rows.clientHeight) rows.scrollTop = bottom - rows.clientHeight;
      report("#" + serial(seq) + " " + job[0], job[1] + " · " + bytes + " B");
      summary.firstElementChild.textContent = "#" + serial(seq) + " · " + job[0];
      summary.lastElementChild.textContent = job[1] + " · " + time + " s";
      route.textContent = host.id + " → " + job[2];
      renderLayer();
    }

    // A hover links the chart and list without changing the pinned packet,
    // the decoded fields, or the list's scroll position.
    let preview;
    function previewPacket(index) {
      if (preview === index) return;
      for (const group of [bars, rows]) {
        if (preview !== undefined) group.children[preview].classList.remove("hn-preview");
        if (index !== undefined) group.children[index].classList.add("hn-preview");
      }
      preview = index;
    }
    function packetAt(event) {
      const rect = bars.getBoundingClientRect();
      return Math.min(capture.length - 1, Math.max(0,
        Math.floor((event.clientX - rect.left) / rect.width * capture.length)));
    }
    bars.onpointermove = event => {
      if (event.pointerType !== "touch") previewPacket(packetAt(event));
    };
    for (const region of [bars, rows]) {
      region.onpointerleave = region.onpointercancel = () => previewPacket();
    }

    function showCapture() {
      previewPacket();
      // Keep the same frame if it survives the filter, even when its index changes.
      const selected = capture[packet];
      const terms = query.value.toLowerCase().trim().split(/\s+/);
      capture = frames.filter(frame => (!process.value || frame.job[0] === process.value)
        && terms.every(term => frame.search.includes(term)));
      count.textContent = capture.length + " of " + frames.length + " packets";
      previous.disabled = next.disabled = capture.length < 2;
      body.hidden = traffic.hidden = !capture.length;
      empty.hidden = !!capture.length;
      bars.replaceChildren();
      rows.replaceChildren();
      if (!capture.length) {
        hint.textContent = "Clear filters to see all packets.";
        report(host.id, "No matches");
        return;
      }
      hint.textContent = "Select a bar or a packet below.";
      const peak = Math.max(...capture.map(d => d.bytes));
      for (const [i, frame] of capture.entries()) {
        const bar = document.createElement("i");
        bar.style.height = Math.max(4, 95 * frame.bytes / peak) + "%";
        bars.append(bar);
        const row = document.createElement("button");
        row.type = "button";
        row.setAttribute("role", "option");
        row.setAttribute("aria-label", "Packet " + frame.seq + ", " + frame.time + " seconds, " +
          frame.job[1] + " to " + frame.job[2] + ", " + frame.bytes + " bytes");
        row.setAttribute("aria-selected", "false");
        row.tabIndex = -1;
        for (const value of [serial(frame.seq), frame.time, frame.job[2], frame.job[1], frame.bytes]) {
          const cell = document.createElement("span");
          cell.textContent = value;
          row.append(cell);
        }
        row.onpointerenter = event => {
          if (event.pointerType !== "touch") previewPacket(i);
        };
        row.onclick = () => showPacket(i);
        rows.append(row);
      }
      showPacket(Math.max(0, capture.indexOf(selected)));
    }

    rows.addEventListener("scroll", touch, { signal, passive: true });
    rows.onkeydown = event => {
      const keys = { ArrowUp: packet - 1, ArrowDown: packet + 1, Home: 0, End: capture.length - 1 };
      if (!Object.hasOwn(keys, event.key)) return;
      event.preventDefault();
      showPacket(keys[event.key]);
      rows.children[packet].focus({ preventScroll: true });
    };
    query.oninput = process.onchange = showCapture;
    empty.querySelector("button").onclick = () => {
      query.value = process.value = "";
      showCapture();
      query.focus({ preventScroll: true });
    };
    bars.onclick = event => showPacket(packetAt(event));

    function showJobs() {
      const visible = host.jobs.filter(job => job[0].includes(filter.value.trim().toLowerCase()));
      jobs.replaceChildren(...visible.map(job => {
        const row = document.createElement("button");
        row.type = "button";
        row.value = job[0];
        row.setAttribute("aria-label", "Inspect packets from " + job[0]);
        const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        svg.setAttribute("viewBox", "0 0 100 20");
        svg.setAttribute("aria-hidden", "true");
        const path = document.createElementNS(svg.namespaceURI, "polyline");
        const first = host.jobs.indexOf(job);
        path.setAttribute("points", Array.from({ length: 16 }, (_, i) =>
          i * 6.5 + "," + (18 - packetBytes(job, first + i * host.jobs.length) * 14 / job[3])).join(" "));
        svg.append(path);
        const label = document.createElement("span");
        label.textContent = job[0];
        row.append(label, svg, job[1] + " ›");
        return row;
      }));
      report(host.kind + " · " + host.id, visible.length + (visible.length === 1 ? " process" : " processes"));
      hint.textContent = visible.length ? "Pick a process to analyze its packets." : "Clear the filter to see processes.";
    }
    filter.addEventListener("input", showJobs, { signal });
    jobs.addEventListener("click", event => {
      const row = event.target.closest("button");
      if (!row) return;
      process.value = row.value;
      query.value = "";
      capture = [];
      switchView("packets");
      packets.focus({ preventScroll: true });
    }, { signal });

    previous.onclick = () => showPacket(packet - 1);
    next.onclick = () => showPacket(packet + 1);
    function switchView(view) {
      processes.setAttribute("aria-pressed", String(view === "jobs"));
      packets.setAttribute("aria-pressed", String(view === "packets"));
      jobs.hidden = filter.hidden = view !== "jobs";
      traffic.hidden = process.hidden = previous.hidden = next.hidden = view !== "packets";
      analyzer.hidden = view !== "packets";
      if (view === "packets") {
        showCapture();
      } else showJobs();
    }
    processes.onclick = () => switchView("jobs");
    packets.onclick = () => switchView("packets");

    if (!reduced) {
      dock.addEventListener("playing", () => dock.classList.add("playing"), { once: true, signal });
      dock.src = "assets/henna-dock.mp4";
      // Both eight-second loops have identical traffic and water motion.
      dock.currentTime = video.currentTime;
      signal.addEventListener("abort", () => dock.pause(), { once: true });
    }
    const hit = hitTest(point);
    if (hit) inspect(hit);
    else {
      highlight(camera);
      showScene();
    }

    // The still has the same paths if autoplay is blocked or motion is reduced.
    if (photo.complete) ready();
    else {
      photo.addEventListener("load", ready, { signal });
      photo.addEventListener("error", ready, { signal });
    }
  }
})();
