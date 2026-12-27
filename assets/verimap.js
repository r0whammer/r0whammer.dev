// VeriMap · simulated scans. The same scene supplies the 3D returns and 2D plan.

// Lift the returns in a small patch of the displayed frame. Sampling the
// frame keeps the light on the geometry through the orbit and plan wipe.
const lightVeriMap = (c, { x, y }, source) => {
  const r = 108;
  c.save();
  c.beginPath();
  c.rect(Math.round(x) - r, Math.round(y) - r, 2 * r, 2 * r);
  c.clip();
  c.drawImage(source, 0, 0, 800, 500);
  c.globalCompositeOperation = 'color-dodge';
  c.fillStyle = '#6b8653';
  c.fill();
  c.globalCompositeOperation = 'destination-in';
  const glow = c.createRadialGradient(x, y, 0, x, y, r);
  glow.addColorStop(0, '#fff');
  glow.addColorStop(0.3, '#fffd');
  glow.addColorStop(1, '#fff0');
  c.fillStyle = glow;
  c.fill();
  c.restore();
};

window.registerSceneHover('verimap', (ctx, point, time, source) => lightVeriMap(ctx, point, source));

window.registerScene('verimap', ({ stage, controls, signal, reduced, video, ready }) => {
  const { cos, sin, PI, abs, min, max, floor, ceil, hypot, sqrt, exp } = Math,
    tau = 2 * PI;

  const clamp = (t) => max(0, min(1, t));

  // Shared model for the scan returns and the map. World Y is up, with
  // rooms in metres and a 1:6 horizontal and vertical scale for the landscape.
  function model(seed) {
    const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    const data = [],
      tris = [],
      edges = [];
    function sample(x, y, z, v, size = 1) {
      const e = 0.013;
      data.push(
        x + (rnd() - 0.5) * e,
        y + (rnd() - 0.5) * e,
        z + (rnd() - 0.5) * e,
        v * (0.5 + 0.66 * rnd()),
        size,
      );
    }
    function line(x, y, z, a, b, c, v = 137, size = 1) {
      const len = hypot(x - a, y - b, z - c),
        n = ceil(len * 56);
      for (let k = 0; k < n; k++) {
        const t = k / n;
        sample(x + t * (a - x), y + t * (b - y), z + t * (c - z), v, size);
      }
      edges.push(x, y, z, a, b, c, v, size);
    }
    function tri(a, b, c, val, pitch = 0.036, returns = val * 1.15) {
      tris.push(...a, ...b, ...c, val);
      if (!pitch) return;
      const x = b[0] - a[0],
        y = b[1] - a[1],
        z = b[2] - a[2];
      const u = c[0] - a[0],
        v = c[1] - a[1],
        w = c[2] - a[2];
      const count = floor(
        (0.5 * hypot(y * w - z * v, z * u - x * w, x * v - y * u)) / (pitch * pitch) + rnd(),
      );
      for (let j = 0; j < count; j++) {
        let s = rnd(),
          t = rnd();
        if (s + t > 1) {
          s = 1 - s;
          t = 1 - t;
        }
        sample(a[0] + x * s + u * t, a[1] + y * s + v * t, a[2] + z * s + w * t, returns);
      }
    }
    function face(a, b, c, d, val, pitch = 0.036, returns = val * 1.15) {
      tri(a, b, c, val, pitch, returns);
      tri(c, d, a, val, pitch, returns);
    }
    // Close the back faces too, so we can orbit a full 360 degrees.
    function box(x, y, z, w, h, d, v = 130, step = 0.034, edge = 0.92) {
      const X = x + w,
        Y = y + h,
        Z = z + d;
      const a = [x, Y, z],
        b = [X, Y, z],
        c = [X, Y, Z],
        e = [x, Y, Z],
        f = [X, y, Z],
        g = [X, y, z],
        k = [x, y, Z];
      const m = [x, y, z];
      face(a, b, g, m, v * 0.44, step, v * 0.68);
      face(a, e, k, m, v * 0.48, step, v * 0.76);
      face(a, b, c, e, v * 0.77, step, v * 1.09);
      face(c, b, g, f, v * 0.41, step, v * 0.62);
      face(c, e, k, f, v * 0.54, step, v * 0.84);
      if (edge > 0) {
        for (const [p, q] of [
          [a, b],
          [b, c],
          [c, e],
          [e, a],
          [c, f],
          [e, k],
          [b, g],
          [a, m],
        ])
          line(...p, ...q, v * edge * 1.06, 0.79);
      }
    }
    function hoop(x, y, z, r, v) {
      for (let a = 0; a < 2 * PI; a += 0.014 / r) sample(x + r * cos(a), y, z + r * sin(a), v, 0.87);
    }
    return {
      rnd,
      box,
      line,
      face,
      tri,
      sample,
      hoop,
      finish() {
        return {
          points: new Float32Array(data),
          mesh: new Float32Array(tris),
          edges: new Float32Array(edges),
        };
      },
    };
  }

  // A surveyed upland site. Both the relief and the topographic plan sample
  // this height field, stream, cabin, footpath and tree inventory.
  const mix = (a, b, t) => a + t * (b - a);
  const smooth = (value) => {
    const t = clamp(value);
    return t * t * (3 - 2 * t);
  };
  const river = (z) => 1.19 + 0.42 * sin(1.65 * z - 1.02) + 0.045 * sin(z * 3.5 - 2.2);
  const width = (z) => 0.193 + 0.041 * cos(z * 4) + 0.019 * sin(10 * z);
  const crossing = 0.83;
  const track = [
    [-1.05, -0.08],
    [-1.05, 0.26],
    [-0.96, 0.46],
    [-0.82, 0.64],
    [-0.56, 0.77],
    [-0.22, 0.86],
    [0.08, 0.86],
    [0.4, 0.83],
    [2.28, 0.83],
    [2.51, 0.78],
    [2.75, 0.67],
    [3, 0.55],
  ];
  const height = (x, z) => {
    const side = abs(x - river(z)) - width(z);
    if (side < 0) return -0.105;
    const hill =
      0.22 +
      0.85 * exp(-0.91 * ((x + 2.9) ** 2 + 1.22 * (z + 2.14) ** 2)) +
      0.48 * exp(-1.8 * ((x - 2.78) ** 2 + 0.57 * (z + 1.72) ** 2)) +
      0.14 * sin(2.2 * x + 0.67 * z) +
      0.07 * cos(3 * z - x * 2) +
      0.024 * sin(7 * x - 4 * z) +
      0.044 * sin(4 * x + 6 * z) +
      0.014 * cos(x * 11 + z * 15) +
      0.009 * sin(x * 32 + z * 17);
    // A level ledge for the building, and a worn approach to the footbridge.
    const bench = smooth(max(abs(x + 1.03) - 0.94, abs(z + 0.86) - 0.88) * 1.9);
    const approach = smooth((abs(z - 0.855) + max(-x - 1.15, 0, z - 1.33) - 0.12) * 2.15);
    return mix(-0.105, mix(0.166, mix(0.135, hill, bench), approach), smooth(side / 0.44) ** 0.65);
  };
  function outside({ box, face, tri, line, rnd }) {
    const trees = [],
      stones = [];
    const pool = -0.101;
    function rock(x, z, r) {
      let y = height(x, z);
      const m = 5 + floor(rnd() * 3),
        h = r * (0.66 + 0.71 * rnd()),
        k = rnd() * 3;
      const a = [x - 0.2 * r, y + h, z],
        ring = [];
      for (let i = 0; i < m; i++) {
        const t = k + (i * tau) / m;
        ring.push([x + r * cos(t), y + 0.18 * rnd() * h - 0.015, z + r * sin(t)]);
      }
      for (let i = 0; i < m; i++) tri(a, ring[i], ring[(i + 1) % m], 46 + 44 * rnd(), 0.031);
      if (r > 0.06) stones.push([x, z, r]);
    }
    // Faceted, shaded relief. The stream banks and exposed edge of the cut
    // have a different material from the water and from the grass.
    const nx = 150,
      nz = 100;
    const p = (i, j) => {
      const x = (i * 6) / nx - 3,
        z = (j * 4) / nz - 2;
      return [x, height(x, z), z];
    };
    const base = -0.32;
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < nz; j++) {
        const a = p(i, j),
          b = p(i + 1, j),
          c = p(i + 1, j + 1),
          d = p(i, j + 1),
          y = a[1],
          x = a[0],
          z = a[2];
        const dx = (b[1] - y) * 25,
          dz = (d[1] - y) * 25;
        const light = (1 - 0.67 * dx + 0.36 * dz) / sqrt(1 + dx * dx + dz * dz);
        const v = y < -0.1 ? 22 + rnd() * 5 : 20 + max(light, -0.21) * 41 + 23 * y + 9 * rnd();
        face(a, b, c, d, v, 0.036, v * 1.49);
        if (j === nz - 1) face(d, c, [c[0], base, 2], [d[0], base, 2], 22, 0.055);
        if (j === 0) face(a, b, [b[0], base, -2], [a[0], base, -2], 18, 0.055);
        if (i === 0) face(a, d, [-3, base, d[2]], [-3, base, a[2]], 16, 0.055);
        if (i === nx - 1) face(b, c, [3, base, c[2]], [3, base, b[2]], 13, 0.055);
        if (i % 6 === 0 && y > pool) line(...a, ...d, v * 1.18, 0.46);
        if (j % 6 === 0 && y > pool) line(...a, ...b, v * 1.18, 0.46);
      }
    for (const k of [-2, 2]) {
      for (let i = 0; i < nx; i++) line(...p(i, k > 0 ? nz : 0), ...p(i + 1, k > 0 ? nz : 0), 144, 0.94);
      for (let j = 0; j < nz; j++) line(...p(k > 0 ? nx : 0, j), ...p(k > 0 ? nx : 0, j + 1), 130, 0.91);
    }
    for (const [a, b] of [
      [-3, 2],
      [3, 2],
      [3, -2],
      [-3, -2],
    ])
      line(a, base, b, a, height(a, b), b, 147, 0.95);
    line(-3, base, -2, 3, base, -2, 133);
    line(-3, base, -2, -3, base, 2, 133);
    line(-3, base, 2, 3, base, 2, 144);
    line(3, base, 2, 3, base, -2, 130);
    for (const side of [-1, 1]) {
      for (let i = 0; i < 150; i++) {
        const z = -2 + (i * 4) / 150,
          X = (q) => river(q) + side * (width(q) - 0.021);
        line(X(z), pool + 0.018, z, X(z + 0.027), pool + 0.018, z + 0.027, 170, 0.92);
        if (rnd() < 0.29) rock(X(z) + side * 0.049, z, 0.023 + rnd() * 0.058);
        if (rnd() < 0.48)
          line(
            river(z) + side * rnd() * 0.112,
            pool + 0.012,
            z,
            river(z + 0.069) + side * 0.075,
            pool + 0.012,
            z + 0.064,
            81,
            0.55,
          );
      }
    }
    for (let q = 0; q < track.length - 1; q++) {
      const a = track[q],
        b = track[q + 1],
        len = hypot(a[0] - b[0], a[1] - b[1]);
      const nx = (a[1] - b[1]) / len,
        nz = (b[0] - a[0]) / len;
      const pt = (u, v) => {
        const x = mix(a[0], b[0], u) + nx * v,
          z = mix(a[1], b[1], u) + nz * v;
        return [x, height(x, z) + 0.015, z];
      };
      const n = ceil(len / 0.041);
      for (let k = 0; k < n; k++) {
        const u = k / n,
          v = (k + 1) / n;
        if (pt(u, 0)[0] > 0.67 && pt(u, 0)[0] < 2.19) continue;
        face(pt(u, -0.122), pt(u, 0.122), pt(v, 0.122), pt(v, -0.122), 114 + rnd() * 18, 0.025);
        for (const s of [-0.12, 0.12]) line(...pt(u, s), ...pt(v, s), 169, 0.7);
      }
    }
    // Footbridge: abutments, beams, ties, balusters and handrails.
    for (const q of [-0.135, 0.135]) {
      const z = crossing + q;
      box(0.62, 0.142, z, 1.65, 0.047, 0.022, 146);
      box(0.62, 0.356, z, 1.65, 0.023, 0.025, 198);
      for (let i = 0; i <= 4; i++) box(0.62 + i * 0.404, 0.168, z, 0.022, 0.2, 0.022, 175);
    }
    for (let i = 0; i < 21; i++)
      box(0.62 + i * 0.078, 0.188, crossing - 0.165, 0.071, 0.029, 0.33, 153 + (i % 3) * 10, 0.021, 0.83);
    // Timber lodge, with a gable end toward the bridge.
    const cx = -1.05,
      front = -0.23,
      back = -1.52,
      L = cx - 0.86,
      R = cx + 0.86,
      bottom = 0.14,
      eave = 0.84,
      peak = 1.49;
    box(L - 0.03, bottom - 0.025, back - 0.05, R - L + 0.06, 0.106, front - back + 0.08, 95);
    box(L, 0.212, back, R - L, 0.638, front - back, 112);
    for (let i = 0; i < 13; i++) {
      const y = 0.225 + i * 0.049;
      line(L, y, front + 0.006, R, y, front + 0.006, 118, 0.56);
      line(R + 0.006, y, front, R + 0.006, y, back, 87, 0.55);
    }
    tri([L, eave, back], [R, eave, back], [cx, peak, back], 72);
    tri([L, eave, front], [R, eave, front], [cx, peak, front], 84);
    for (let i = -8; i <= 8; i++) {
      const x = cx + 0.086 * i;
      line(x, eave, front + 0.005, x, peak - 0.065 * abs(i), front + 0.005, 114, 0.59);
    }
    for (const s of [-1, 1]) {
      const X = cx + s * 0.979;
      const a = [X, 0.797, front + 0.125],
        b = [cx, peak + 0.056, front + 0.125],
        c = [cx, peak + 0.056, back - 0.105],
        d = [X, 0.797, back - 0.105];
      face(a, b, c, d, s > 0 ? 73 : 52, 0.026, 156);
      for (let i = 0; i < 17; i++) {
        const z = mix(a[2], d[2], i / 17);
        line(cx, peak + 0.061, z, X, 0.805, z, s > 0 ? 148 : 98, 0.78);
      }
      for (const [p, q] of [
        [a, b],
        [b, c],
        [c, d],
        [d, a],
      ])
        line(...p, ...q, 224, 1.22);
    }
    box(-0.64, 1.02, -1.28, 0.21, 0.56, 0.216, 110);
    box(-0.666, 1.57, -1.31, 0.26, 0.066, 0.27, 158);
    box(-1.2, 0.196, front + 0.009, 0.31, 0.531, 0.04, 55, 0.019, 3.35);
    for (let i = 0; i < 3; i++)
      box(-1.291, 0.199 - 0.023 * i, front + 0.068 + i * 0.074, 0.482, 0.039, 0.078, 174);
    for (const x of [-1.73, -0.7]) {
      box(x, 0.374, front + 0.021, 0.325, 0.277, 0.027, 238, 0.021);
      box(x + 0.146, 0.374, front + 0.049, 0.029, 0.277, 0.012, 56, 0.02, 0.65);
      box(x, 0.5, front + 0.049, 0.325, 0.028, 0.012, 56, 0.02, 0.65);
      for (const u of [x, x + 0.1625, x + 0.325])
        line(u, 0.375, front + 0.059, u, 0.648, front + 0.059, 43, 1.1);
      line(x, 0.51, front + 0.065, x + 0.325, 0.51, front + 0.065, 36, 1.24);
    }
    for (const z of [-0.71, -1.3]) {
      box(R + 0.007, 0.375, z, 0.032, 0.303, 0.282, 184, 0.02);
      line(R + 0.047, 0.38, z + 0.14, R + 0.047, 0.681, z + 0.14, 42);
    }
    box(cx - 0.106, 0.955, front + 0.012, 0.21, 0.203, 0.035, 218);
    line(cx, 0.96, front + 0.061, cx, 1.15, front + 0.061, 36);
    // Irregular tapered whorls of needles leave gaps between the branches.
    function pine(x, z, h, r) {
      const y = height(x, z) - 0.02;
      trees.push([x, z, r, h]);
      box(x - 0.024, y, z - 0.024, 0.048, h * 0.63, 0.049, 110, 0.042, 1);
      const light = 60 + 38 * rnd(),
        turn = rnd() * 9;
      for (let j = 0; j < 8; j++) {
        const start = y + h * (0.18 + j * 0.096),
          wide = r * (1 - j * 0.107),
          m = 13;
        const tip = [x, start + h * (0.35 - j * 0.022), z],
          rim = [];
        for (let i = 0; i < m; i++) {
          const a = turn + j + (i * tau) / m,
            rad = wide * (0.66 + 0.52 * rnd());
          rim.push([x + cos(a) * rad, start + h * (rnd() * 0.075 - 0.045), z + sin(a) * rad]);
        }
        for (let i = 0; i < m; i++) {
          const v = light + j * 4 + 34 * sin(j + turn + (i * tau) / m) + rnd() * 22;
          tri(tip, rim[i], rim[(i + 1) % m], v * 0.82, 0.038, v * 1.31);
          if (i % 2 === 0) line(...rim[i], ...rim[(i + 1) % m], v * 1.34, 0.62);
        }
      }
    }
    const positions = [
      [-2.55, -1.36, 1.71],
      [-2.54, -0.51, 1.37],
      [-2.71, 0.14, 0.94],
      [-2.3, 0.42, 1.18],
      [-2.62, 1.46, 1.29],
      [-1.98, 1.66, 0.85],
      [-1.59, 1.27, 0.68],
      [-0.42, 1.69, 0.6],
      [0.2, -1.59, 1.65],
      [0.52, -1, 1.22],
      [0.23, -0.53, 0.96],
      [0.42, 0.02, 0.72],
      [2.41, -1.63, 1.54],
      [2.74, -0.89, 0.86],
      [2.1, -0.71, 1.31],
      [2.52, -0.05, 1.1],
      [1.84, 0.06, 0.84],
      [2.67, 1.6, 0.97],
      [2.22, 1.44, 0.6],
    ];
    for (const [x, z, h] of positions) pine(x, z, h, h * (0.15 + 0.068 * rnd()));
    for (let i = 0; i < 38; i++) {
      const x = rnd() * 5.75 - 2.875,
        z = rnd() * 3.82 - 1.91;
      if ((x < -2.01 || z > 1.13 || (x > 1.66 && z < 0.32)) && abs(river(z) - x) > 0.27)
        rock(x, z, 0.04 + rnd() * 0.11);
    }
    return { trees, stones, track, river, width, height, crossing };
  }

  // Furnishings, window, books and palm. Geometry is in metres.
  function room({ box, line, hoop, sample, rnd, face }) {
    function planter(x, z, r, h) {
      const pt = (a, k) => [
        x + r * (0.72 + k * 0.28) * cos(a),
        0.027 + k * h,
        z + r * (0.72 + k * 0.28) * sin(a),
      ];
      for (let j = 0; j < 24; j++) {
        const a = (tau * j) / 24,
          b = (tau * (j + 1)) / 24;
        face(pt(a, 0), pt(b, 0), pt(b, 1), pt(a, 1), 66 + 28 * sin(a), 0);
        line(...pt(a, 1), ...pt(b, 1), 184, 1.14);
      }
    }
    planter(2.03, 0.85, 0.202, 0.423);
    // Floor, floorboards, two cutaway walls with a recessed window.
    for (let i = 0; i < 30; i++)
      box(-2.8, -0.04, -2.25 + i * 0.15, 5.6, 0.038, 0.148, 53 + rnd() * 24, 0.046, 0.68);
    for (let i = 0; i < 146; i++)
      for (let j = 0; j < 70; j++) {
        const x = -2.8 + i * 0.0385,
          y = j * 0.04;
        if (x > -0.04 && x < 2.21 && y > 0.84 && y < 2.5) continue;
        sample(x, y, -2.25, 67 + 18 * rnd(), 0.81);
      }
    box(-2.84, 0, -2.25, 0.04, 2.8, 4.5, 64, 0.045);
    for (const x of [-2.8, 2.8]) line(x, 0, -2.25, x, 2.8, -2.25, 178);
    line(-2.8, 2.8, -2.25, 2.8, 2.8, -2.25, 143);
    line(-2.8, 0, 2.25, -2.8, 2.8, 2.25, 178);
    box(-2.8, 0, -2.25, 5.6, 0.13, 0.047, 149);
    box(-2.8, 0, -2.25, 0.047, 0.13, 4.5, 128);
    for (const x of [-0.075, 1.02, 2.13]) box(x, 0.78, -2.26, 0.07, 1.76, 0.085, 208);
    for (const y of [0.8, 1.59, 2.49]) box(-0.075, y, -2.26, 2.28, 0.064, 0.09, 226);
    box(-0.15, 0.76, -2.26, 2.43, 0.076, 0.23, 190);
    for (let i = 0; i < 7; i++) box(-0.08, 2.46 - i * 0.073, -2.2, 2.28, 0.018, 0.08, 152);
    // A set of shelves with vertical books, stacked folios and storage boxes.
    for (const x of [-2.49, -1.71, -0.91]) box(x, 0, -2.21, 0.055, 2.24, 0.39, 164);
    for (let i = 0; i <= 5; i++) box(-2.49, 0.05 + i * 0.43, -2.21, 1.64, 0.053, 0.405, 170);
    for (let j = 0; j < 5; j++)
      for (let k = 0; k < 2; k++) {
        const left = -2.43 + k * 0.79,
          y = 0.112 + j * 0.43;
        if (!j) {
          box(left + 0.06, y, -2.19, 0.55, 0.3, 0.4, 112);
          box(left + 0.23, y + 0.17, -1.782, 0.18, 0.038, 0.01, 201);
        } else if ((j + k) % 3 === 1) {
          for (let n = 0; n < 3; n++)
            box(left + 0.07 + n * 0.023, y + n * 0.076, -2.11, 0.4, 0.072, 0.33, 147 + rnd() * 70);
        } else
          for (let i = 0; i < 5 + k; i++)
            box(
              left + 0.03 + i * 0.096,
              y,
              -2.11,
              0.077,
              0.18 + rnd() * 0.16,
              0.27 + rnd() * 0.047,
              112 + rnd() * 113,
              0.022,
            );
      }
    // A tufted sofa with armrests against the other wall.
    for (const z of [-0.61, 1.76]) for (const x of [-2.58, -1.84]) box(x, 0, z, 0.085, 0.18, 0.085, 91);
    box(-2.7, 0.135, -0.8, 0.99, 0.27, 2.81, 113);
    box(-2.68, 0.31, -0.8, 0.19, 0.54, 2.81, 117);
    for (let i = 0; i < 3; i++) {
      const z = -0.608 + i * 0.805;
      box(-2.46, 0.414, z, 0.83, 0.175, 0.78, 161, 0.024);
      box(-2.56, 0.51, z, 0.22, 0.46, 0.78, 185, 0.022);
    }
    for (const z of [-0.8, 1.81]) box(-2.67, 0.3, z, 1.06, 0.39, 0.187, 158);
    for (const y of [1.22, 2.24]) box(-2.801, y, -0.56, 0.068, 0.046, 2.04, 175);
    for (const z of [-0.56, 0.44, 1.46]) box(-2.801, 1.23, z, 0.068, 1.02, 0.046, 186);
    for (let i = 0; i < 1550; i++) {
      const z = rnd() * 1.94 - 0.49;
      sample(-2.76, 1.27 + (0.45 + 0.33 * sin(z * 6) + 0.08 * sin(z * 16)) * rnd(), z, 111);
    }
    // A low table and rug.
    box(-1.55, 0.01, -0.64, 2.89, 0.017, 2.44, 97, 0.04);
    for (let k = 0; k < 2; k++) {
      const off = 0.055 * k;
      line(-1.42 + off, 0.04, 1.72 - off, 1.23 - off, 0.04, 1.72 - off, 144);
      line(1.23 - off, 0.04, 1.72 - off, 1.23 - off, 0.04, -0.53 + off, 144);
    }
    for (const x of [-0.86, -0.13]) for (const z of [-0.16, 1.25]) box(x, 0.024, z, 0.061, 0.38, 0.061, 155);
    box(-0.946, 0.413, -0.267, 0.981, 0.06, 1.685, 192, 0.025);
    box(-0.68, 0.482, 0.62, 0.31, 0.04, 0.41, 225);
    box(-0.64, 0.532, 0.64, 0.28, 0.032, 0.37, 191);
    for (let y = 0.47; y < 0.61; y += 0.015) hoop(-0.4, y, 0.035, 0.062, 198);
    // Desk below the window, monitor, keyboard and chair.
    for (const x of [0.047, 1.88]) for (const z of [-2.081, -1.41]) box(x, 0, z, 0.068, 0.77, 0.077, 176);
    box(-0.03, 0.74, -2.16, 2.07, 0.086, 0.909, 196);
    box(0.35, 0.826, -1.91, 0.51, 0.04, 0.3, 134);
    box(0.552, 0.842, -1.8, 0.102, 0.282, 0.089, 187);
    box(0.13, 1.014, -1.84, 0.98, 0.554, 0.063, 174);
    box(0.164, 1.05, -1.77, 0.907, 0.485, 0.01, 66);
    box(0.28, 0.822, -1.535, 0.659, 0.037, 0.21, 168);
    for (let i = 0; i < 5; i++) {
      const x = 0.864 + 0.321 * cos((tau * i) / 5),
        z = -0.804 + 0.321 * sin((tau * i) / 5);
      line(x, 0.057, z, 0.864, 0.152, -0.804, 157);
    }
    box(0.803, 0.064, -0.852, 0.116, 0.419, 0.115, 174);
    box(0.549, 0.46, -1.11, 0.65, 0.088, 0.59, 162);
    box(0.549, 0.542, -0.58, 0.65, 0.63, 0.097, 123);
    // Potted palm with curled leaves.
    for (let y = 0.01; y < 0.46; y += 0.014) hoop(2.03, y, 0.85, 0.15 + 0.12 * y, 167);
    for (let i = 0; i < 35; i++) {
      const t = rnd() * tau,
        r = 0.21 + rnd() * 0.39,
        h = 0.32 + 1.05 * rnd(),
        p = cos(t),
        q = sin(t);
      const leaf = (u, s) => {
        const v = 0.05 * s * sin(u * PI);
        return [2.03 + p * u * r - v * q, 0.44 + h * u * (1.79 - u) + 0.01 * v, 0.85 + q * u * r + v * p];
      };
      for (let j = 0; j < 10; j++) {
        const u = j / 10,
          v = (j + 1) / 10;
        face(leaf(u, -1), leaf(v, -1), leaf(v, 1), leaf(u, 1), 107 + 23 * sin(t) + 22 * u, 0);
        line(...leaf(u, 0), ...leaf(v, 0), 185, 0.6);
      }
      for (let j = 0; j < 56; j++) {
        const u = j / 55;
        for (let m = -2; m <= 2; m++) {
          const v = 0.019 * m * sin(u * PI);
          sample(
            2.03 + p * u * r - v * q,
            0.44 + h * u * (1.79 - u),
            0.85 + q * u * r + v * p,
            155 + rnd() * 54,
            0.93,
          );
        }
      }
    }

    // Reflective returns from the window surround and curtain wall.
    for (const [x, y, w, h] of [
      [-2.8, 0, 5.6, 0.81],
      [-2.8, 0.81, 2.76, 1.69],
      [2.2, 0.81, 0.6, 1.69],
      [-2.8, 2.5, 5.6, 0.3],
    ]) {
      face([x, y, -2.26], [x + w, y, -2.26], [x + w, y + h, -2.26], [x, y + h, -2.26], 43, 0);
    }
    for (let i = 0; i < 49; i++) {
      const u = -0.51 + i * 0.039;
      const v = u + 0.039;
      const y = (z) => 1.55 + 0.19 * sin(5 * z) + 0.072 * sin(12 * z);
      face([-2.782, 1.27, u], [-2.782, y(u), u], [-2.782, y(v), v], [-2.782, 1.27, v], 94, 0);
      line(-2.774, y(u), u, -2.774, y(v), v, 156, 0.85);
    }
    for (const z of [-1.8, -1.1, -0.4, 0.3, 1, 1.7]) line(-2.794, 0.17, z, -2.794, 2.77, z, 94);
  }

  // Top-down drawings in the same X/Z coordinates as the two reconstructions.
  function plan(inside, terrain) {
    const bright = '#ecf9d3',
      ink = '#bddb99',
      dim = '#769065',
      paper = '#101a12',
      mid = '#364831';

    const X = inside ? 2.8 : 3,
      Z = inside ? 2.25 : 2,
      unit = 150,
      margin = 0.12;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(2 * unit * (X + margin));
    canvas.height = Math.round(2 * unit * (Z + margin));
    const c = canvas.getContext('2d');
    c.scale(unit, unit);
    c.translate(X + margin, Z + margin);
    c.lineJoin = 'round';
    function box(x, y, w, h, fill, edge, weight = 0.018) {
      if (fill) {
        c.fillStyle = fill;
        c.fillRect(x, y, w, h);
      }
      if (edge) {
        c.lineWidth = weight;
        c.strokeStyle = edge;
        c.strokeRect(x, y, w, h);
      }
    }
    function line(pts, col = ink, width = 0.019, close = false, fill = null) {
      c.strokeStyle = col;
      c.lineWidth = width;
      c.beginPath();
      pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
      if (close) c.closePath();
      if (fill) {
        c.fillStyle = fill;
        c.fill();
      }
      c.stroke();
    }
    function circle(x, y, r, col = ink, w = 0.018, fill = null) {
      c.lineWidth = w;
      c.strokeStyle = col;
      c.beginPath();
      c.arc(x, y, r, 0, tau);
      if (fill) {
        c.fillStyle = fill;
        c.fill();
      }
      c.stroke();
    }
    box(-X, -Z, 2 * X, 2 * Z, paper);
    c.save();
    c.beginPath();
    c.rect(-X, -Z, 2 * X, 2 * Z);
    c.clip();
    if (inside) {
      // Window, door swing and the cut at the wall line.
      for (let i = -2.8; i < 2.8; i += 0.225)
        line(
          [
            [i, -2.25],
            [i, 2.25],
          ],
          '#23331e',
          0.008,
        );
      for (let i = 0; i < 13; i++)
        for (let j = 0; j < 10; j++) box(-2.75 + 0.45 * i, -2.25 + 0.45 * j, 0.012, 0.012, '#60834c');
      box(-X, -Z, 0.077, 4.5, ink);
      box(-X, -Z, 2.77, 0.077, ink);
      box(2.19, -Z, 0.61, 0.077, ink);
      box(-0.03, -Z, 2.22, 0.077, mid, ink, 0.012);
      line(
        [
          [0.013, -2.213],
          [2.18, -2.213],
        ],
        bright,
        0.013,
      );
      box(1.06, -Z, 0.06, 0.077, ink);
      box(X - 0.075, -Z, 0.075, 4.5, ink);
      box(-X, 2.18, 4.28, 0.075, ink);
      box(2.42, 2.18, 0.39, 0.075, ink);
      c.strokeStyle = ink;
      c.lineWidth = 0.014;
      c.beginPath();
      c.arc(2.42, 2.18, 0.94, PI, PI * 1.5);
      c.stroke();
      box(2.399, 1.24, 0.035, 0.94, ink);
      box(-2.49, -2.165, 1.64, 0.385, mid, ink);
      for (let j = 0; j < 15; j++)
        line(
          [
            [-2.41 + 0.103 * j, -2.14],
            [-2.41 + 0.103 * j, -1.815],
          ],
          dim,
          0.01,
        );
      box(-2.7, -0.8, 1.086, 2.815, mid, bright, 0.024);
      for (let j = 0; j < 3; j++) {
        const z = -0.607 + j * 0.799;
        box(-2.48, z, 0.857, 0.78, '#1e301f', ink);
        box(-2.55, z, 0.182, 0.78, mid, ink, 0.014);
      }
      for (let z of [-0.79, 1.81]) box(-2.61, z, 0.991, 0.187, mid, bright);
      box(-1.53, -0.64, 2.845, 2.423, '#182619', dim, 0.012);
      box(-1.477, -0.587, 2.738, 2.316, null, dim, 0.013);
      box(-0.95, -0.267, 0.98, 1.684, mid, ink, 0.025);
      box(-0.68, 0.62, 0.31, 0.41, paper, ink);
      box(-0.61, 0.66, 0.256, 0.33, mid, ink, 0.012);
      circle(-0.4, 0.035, 0.07);
      box(-0.03, -2.135, 2.07, 0.9, mid, bright, 0.022);
      box(0.37, -1.988, 0.496, 0.236, paper, ink, 0.014);
      box(0.14, -1.84, 0.98, 0.072, dim, ink, 0.012);
      box(0.28, -1.534, 0.651, 0.211, paper, ink);
      circle(1.071, -1.427, 0.065, ink, 0.014, paper);
      box(0.55, -1.11, 0.65, 0.59, paper, ink, 0.021);
      box(0.57, -0.6, 0.61, 0.088, mid, ink);
      for (let j = 0; j < 13; j++) {
        const a = j * 2.4,
          r = 0.265 + 0.135 * cos(j) * cos(j);
        const leaf = (t, w) => [2.03 + t * cos(a) - w * sin(a), 0.85 + t * sin(a) + w * cos(a)];
        line([leaf(0, 0), leaf(0.22, -0.046), leaf(r, 0), leaf(0.22, 0.046)], dim, 0.014, true, mid);
      }
      circle(2.03, 0.85, 0.073, ink, 0.021, paper);
    } else {
      const { height, river, width, trees, stones, track, crossing } = terrain;
      // Marching squares. Intersect each cell with the relevant elevation levels.
      const step = 0.0625,
        field = [];
      for (let i = 0; i <= 96; i++) {
        field[i] = [];
        for (let j = 0; j <= 64; j++) field[i][j] = height(-X + i * step, -Z + j * step);
      }
      for (let i = 0; i < 96; i++)
        for (let j = 0; j < 64; j++) {
          const x = -X + i * step,
            z = -Z + j * step;
          const v = [field[i][j], field[i + 1][j], field[i + 1][j + 1], field[i][j + 1]];
          const corners = [
            [x, z],
            [x + step, z],
            [x + step, z + step],
            [x, z + step],
          ];
          box(x, z, step + 0.003, step + 0.003, 'rgba(121,152,89,' + min(0.45, max(0.02, v[0] * 0.46)) + ')');
          for (let n = ceil(min(...v) * 16); n <= floor(max(...v) * 16); n++) {
            const pts = [];
            for (let s = 0; s < 4; s++) {
              const t = (s + 1) % 4;
              if (v[s] < n / 16 === v[t] < n / 16) continue;
              const k = (n / 16 - v[s]) / (v[t] - v[s]);
              pts.push(corners[s].map((a, q) => a + k * (corners[t][q] - a)));
            }
            if (pts.length > 1) line(pts, n % 3 === 0 ? '#90a27c' : '#586e4b', n % 3 === 0 ? 0.014 : 0.01);
          }
        }
      function bank(side) {
        return Array.from({ length: 161 }, (_, i) => {
          const z = i / 40 - 2;
          return [river(z) + side * width(z), z];
        });
      }
      line(bank(1).concat(bank(-1).reverse()), ink, 0.018, true, '#0c170f');
      for (const s of [-0.73, 0.73]) line(bank(s), dim, 0.011);
      for (const [x, z, r] of stones) circle(x, z, r * 0.71, dim, 0.012, paper);
      for (const [x, z, r] of trees) {
        const pts = [];
        for (let i = 0; i < 24; i++) {
          const angle = (i * tau) / 24;
          const d = r * (i % 2 ? 0.69 : 1);
          pts.push([x + d * cos(angle), z + d * sin(angle)]);
        }
        line(pts, '#abc28d', 0.013, true, '#243922');
        circle(x, z, r * 0.47, dim, 0.012);
        line(
          [
            [x - 0.047, z],
            [x + 0.047, z],
          ],
          ink,
          0.015,
        );
        line(
          [
            [x, z - 0.047],
            [x, z + 0.047],
          ],
          ink,
          0.015,
        );
      }
      line(track, ink, 0.202);
      line(track, '#172419', 0.157);
      c.setLineDash([0.055, 0.056]);
      line(track, ink, 0.015);
      c.setLineDash([]);
      box(0.62, crossing - 0.161, 1.654, 0.322, '#25351c', bright, 0.021);
      for (let i = 1; i < 16; i++)
        line(
          [
            [0.62 + i * 0.103, 0.68],
            [0.62 + i * 0.103, 0.985],
          ],
          ink,
          0.01,
        );
      box(-1.3, -0.25, 0.5, 0.265, paper, ink, 0.019);
      for (let j = 0; j < 2; j++)
        line(
          [
            [-1.3, -0.074 - j * 0.082],
            [-0.8, -0.074 - j * 0.082],
          ],
          ink,
          0.012,
        );
      box(-1.91, -1.52, 1.72, 1.29, mid, bright, 0.034);
      for (let j = 0; j < 15; j++) {
        const x = -1.86 + 0.116 * j;
        line(
          [
            [x, -1.479],
            [x, -0.277],
          ],
          dim,
          0.011,
        );
      }
      line(
        [
          [-1.05, -1.52],
          [-1.05, -0.23],
        ],
        bright,
        0.017,
      );
      box(-0.65, -1.28, 0.21, 0.21, paper, bright, 0.018);
    }
    c.restore();
    box(-X, -Z, 2 * X, 2 * Z, null, ink, 0.021);
    return canvas;
  }

  // Use an orthographic projection so plan measurements agree with the model.
  function build(inside) {
    const geo = model(3913);
    const terrain = inside ? room(geo) : outside(geo);
    return {
      ...geo.finish(),
      terrain,
      inside,
      X: inside ? 2.8 : 3,
      Z: inside ? 2.25 : 2,
      base: inside ? 0 : -0.32,
    };
  }

  // Each 8.5 s pass starts as a cloud, then tilts into its floor plan.
  // During the 650 ms wipe, use the pass visible at the centre of the frame.
  const time = reduced || video.readyState < 2 ? 0.71 : floor(video.currentTime * 24) / 24;
  const pass = floor((time + 1.15 + 0.325) / 8.5);
  const phase = time + 1.15 - pass * 8.5;
  const indoor = pass % 2 === 1;
  const fade = (a, b) => smooth((phase - a) / (b - a));
  const filmHeight = 327 + 8 * fade(0.1, 3.8) - 6 * fade(6.4, 8.7);

  function camera(scene, yaw, pitch, framing) {
    const sa = sin(yaw),
      ca = cos(yaw),
      sb = sin(pitch),
      cb = cos(pitch);
    const { X, Z, mesh } = scene;
    // Match the film's silhouette bounds, including the tips of the trees.
    let low = Infinity,
      high = -Infinity;
    for (let i = 0; i < mesh.length; i += 10)
      for (let j = i; j < i + 9; j += 3) {
        const y = sb * (mesh[j] * sa + mesh[j + 2] * ca) - cb * mesh[j + 1];
        low = min(low, y);
        high = max(high, y);
      }
    const span = X * abs(ca) + Z * abs(sa);
    const scale = mix(
      min(243 / span, filmHeight / (high - low), 83),
      min(337 / span, 402 / (high - low), 102),
      framing,
    );
    const x0 = mix(462, 400, framing),
      y0 = 244 - framing - scale * (low + high) * 0.5;
    function project(x, y, z) {
      return [x0 + (x * ca - z * sa) * scale, y0 + scale * (sb * (x * sa + z * ca) - cb * y)];
    }
    return { sa, ca, sb, cb, scale, x0, y0, project };
  }

  // Depth-test scan returns, drafted edges and surface triangles in the same space.
  const resolution = stage.clientWidth <= 415 ? 0.8 : 1;
  const W = 800 * resolution,
    H = 500 * resolution,
    N = W * H;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  const im = ctx.createImageData(W, H),
    pixels = new Uint32Array(im.data.buffer);
  const zMap = new Float32Array(N),
    zDot = new Float32Array(N);
  const shade = new Uint16Array(N),
    dots = new Uint16Array(N);
  const ink = Uint32Array.from({ length: 512 }, (_, i) => {
    const g = min(255, i),
      r = min(255, 0.856 * i + 0.00018 * i * i),
      b = min(255, 2 + 0.724 * i + 0.00036 * i * i);
    return (255 << 24) | (b << 16) | (g << 8) | r;
  });
  function projectModel(model, camera) {
    const { mesh, edges } = model,
      { ca, sa, cb, sb } = camera;
    const cx = resolution * camera.x0,
      cy = resolution * camera.y0,
      s = resolution * camera.scale;
    const sx = s * ca,
      sz = -s * sa,
      tx = s * sa * sb,
      ty = -s * cb,
      tz = s * ca * sb;
    const dx = sa * cb,
      dy = sb,
      dz = ca * cb;
    zMap.fill(-100);
    shade.fill(0);
    for (let k = 0; k < mesh.length; k += 10) {
      const x = mesh[k],
        y = mesh[k + 1],
        z = mesh[k + 2];
      const X = cx + sx * x + sz * z,
        Y = cy + tx * x + ty * y + tz * z,
        Z = dx * x + dy * y + dz * z;
      const u = mesh[k + 3] - x,
        v = mesh[k + 4] - y,
        w = mesh[k + 5] - z;
      const a = mesh[k + 6] - x,
        b = mesh[k + 7] - y,
        c = mesh[k + 8] - z;
      const px = sx * u + sz * w,
        py = tx * u + ty * v + tz * w,
        pz = dx * u + dy * v + dz * w;
      const qx = sx * a + sz * c,
        qy = tx * a + ty * b + tz * c,
        qz = dx * a + dy * b + dz * c;
      const det = px * qy - qx * py;
      if (abs(det) < 0.002) continue;
      const left = max(0, ceil(X + min(0, px, qx))),
        right = min(W - 1, floor(X + max(0, px, qx)));
      const top = max(0, ceil(Y + min(0, py, qy))),
        bottom = min(H - 1, floor(Y + max(0, py, qy)));
      const ux = qy / det,
        uy = -qx / det,
        vx = -py / det,
        vy = px / det;
      for (let j = top; j <= bottom; j++) {
        let i = j * W + left,
          l = (left - X) * ux + (j - Y) * uy,
          r = (left - X) * vx + (j - Y) * vy;
        for (let a = left; a <= right; a++, i++, l += ux, r += vx) {
          if (l < -0.00001 || r < -0.00001 || l + r > 1.00001) continue;
          const dep = Z + pz * l + qz * r;
          if (dep > zMap[i]) {
            zMap[i] = dep;
            shade[i] = mesh[k + 9];
          }
        }
      }
    }
    for (let i = 0; i < edges.length; i += 8) {
      const x = edges[i],
        y = edges[i + 1],
        z = edges[i + 2];
      const X = cx + sx * x + sz * z,
        Y = cy + tx * x + ty * y + tz * z,
        Z = dx * x + dy * y + dz * z;
      const a = edges[i + 3] - x,
        b = edges[i + 4] - y,
        c = edges[i + 5] - z;
      const ex = sx * a + sz * c,
        ey = tx * a + ty * b + tz * c,
        ez = dx * a + dy * b + dz * c;
      const n = ceil(max(abs(ex), abs(ey)) * 1.1),
        k = edges[i + 7],
        val = edges[i + 6];
      for (let h = 0; h <= n; h++) {
        const u = h / n || 0,
          px = X + u * ex,
          py = Y + u * ey,
          dep = Z + u * ez;
        if (px < 3 || px >= W - 3 || py < 3 || py >= H - 3) continue;
        for (let j = 0; j <= 1; j++)
          for (let l = 0; l <= 1; l++) {
            const a = (px | 0) + l,
              b = (py | 0) + j,
              v = (px - a) * (px - a) + (py - b) * (py - b);
            if (v > k * k * 1.6) continue;
            const idx = a + W * b;
            if (zMap[idx] > dep + 0.037) continue;
            const f = clamp(1.28 - v / (k * k * 1.25));
            if (zMap[idx] < dep - 0.07 && shade[idx] === 0) zMap[idx] = dep;
            shade[idx] = max(shade[idx], val * f);
          }
      }
    }
    return { model, ca, sa, sb, cb, sx, sz, tx, ty, tz, dx, dy, dz, cx, cy, s };
  }

  // Reuse the depth buffer when only the scan progress changes.
  let projection;
  function surface(model, camera, progress) {
    const { points } = model;
    const { ca, sa, sb, cb } = camera;
    if (
      !projection ||
      projection.model !== model ||
      projection.ca !== ca ||
      projection.sa !== sa ||
      projection.sb !== sb ||
      projection.cx !== resolution * camera.x0 ||
      projection.cy !== resolution * camera.y0 ||
      projection.s !== resolution * camera.scale
    ) {
      projection = projectModel(model, camera);
    }
    const { sx, sz, tx, ty, tz, dx, dy, dz, cx, cy, s } = projection;
    const bound = scanPlane(progress);
    const pts = progress < 1;
    pixels.fill(0);
    if (pts) {
      zDot.fill(-100);
      dots.fill(0);
      for (let i = 0; i < points.length; i += 5) {
        const x = points[i],
          y = points[i + 1],
          z = points[i + 2];
        const m = x - 0.43 * z + 0.1 * y - bound;
        if (m < -0.25) continue;
        const X = (cx + sx * x + sz * z) | 0,
          Y = (cy + tx * x + ty * y + tz * z) | 0;
        if (X < 3 || Y < 3 || X >= W - 3 || Y >= H - 3) continue;
        const d = dx * x + dy * y + dz * z;
        const beam = max(0, 1 - abs(m) * 6);
        const v = points[i + 3] * 1.04 + beam * 127;
        const radius = points[i + 4];
        const center = X + Y * W;
        for (let j = -1; j <= 1; j++)
          for (let l = -1; l <= 1; l++) {
            const q = j * j + l * l;
            if (q > 1) continue;
            const p = center + j * W + l;
            if (d < zDot[p] - 0.055) continue;
            const g = v * max(0.025, 1.2 - q / (1.25 * radius + beam * 0.66));
            dots[p] = d > zDot[p] + 0.055 ? g : max(dots[p], g);
            zDot[p] = max(d, zDot[p]);
          }
      }
    }
    // Recover the world-space scan plane from the depth at each fragment.
    const du = (ca + 0.43 * sa) / s,
      dv = (sb * (sa - 0.43 * ca) - 0.1 * cb) / s,
      dd = dx - 0.43 * dz + 0.1 * dy;
    for (let y = 2; y < H - 2; y++) {
      const row = (y - cy) * dv - bound;
      for (let x = 2, i = y * W + 2; x < W - 2; x++, i++) {
        const d = zMap[i],
          solid = d > -99;
        if (!solid && (!pts || !dots[i])) continue;
        let v = shade[i];
        if (solid) {
          const gap = max(zMap[i - 1], zMap[i + 1], zMap[i - W], zMap[i + W]) - d;
          if (gap > 0.095) v *= 0.66;
          const edge = d - min(zMap[i - 1], zMap[i + 1], zMap[i - W], zMap[i + W]);
          if (edge > 0.148) v += 46;
          // Local depth comparisons darken creases, feet and contacts.
          if (y > 22 && y < H - 22 && x > 22 && x < W - 22) {
            let occlusion = 0;
            for (let n = 1; n <= 2; n++) {
              const a = n * 3,
                b = a * W;
              occlusion +=
                clamp((zMap[i + a] - d) / (0.11 * n) - 0.34) +
                clamp((zMap[i - a] - d) / (0.11 * n) - 0.34) +
                clamp((zMap[i + b] - d) / (0.11 * n) - 0.34) +
                clamp((zMap[i - b] - d) / (0.11 * n) - 0.34);
            }
            v *= 1 - min(0.58, occlusion * 0.085);
          }
        }
        let alpha = 255;
        if (pts) {
          const de = solid ? d : zDot[i],
            q = row + (x - cx) * du + de * dd;
          const k = clamp(3.6 * q + 0.45);
          const power = clamp(1 - abs(q) * 6);
          if (!solid && q < -0.17) continue;
          if (!solid) alpha = 255 * k;
          v = v * (1 - k) + k * (8 + dots[i]) + power * power * (q < 0.006 && q > -0.024 ? 236 : 86);
        }
        const val = ink[min(500, max(4, v)) | 0];
        pixels[i] = (val & 0xffffff) | ((alpha | 0) << 24);
      }
    }
    ctx.putImageData(im, 0, 0);
    return canvas;
  }

  const scanPlane = (t) => (t - 0.5) * 8.4;
  function trace(c, scene, project, alpha) {
    if (!alpha) return;
    const route = scene.inside
      ? [[1.86, 2.2], [1.78, 1.73], [1.49, 1.38], [1.2, 1.12], [0.75, 0.63],
         [0.55, 0.38], [0.59, 0.22], [0.76, 0.03], [0.84, -0.15]]
      : scene.terrain.track;
    const points = route.map(([x, z]) => project(x, scene.base, z));
    const lengths = points.map(([x, y], i) => i ? hypot(x - points[i-1][0], y - points[i-1][1]) : 0);
    let remaining = lengths.reduce((a, b) => a + b, 0) * fade(6.06, 8.11);
    let tip = points[0];
    c.save();
    c.globalAlpha = alpha;
    c.beginPath();
    c.moveTo(...tip);
    for (let i = 1; i < points.length && remaining > 0; i++) {
      const t = clamp(remaining / lengths[i]);
      tip = points[i].map((v, j) => mix(points[i-1][j], v, t));
      c.lineTo(...tip);
      remaining -= lengths[i];
    }
    c.strokeStyle = '#d5fba9';
    c.lineWidth = 2.5;
    c.shadowColor = '#ceff7d';
    c.shadowBlur = 7;
    c.stroke();
    c.fillStyle = '#e1efce';
    c.beginPath();
    c.arc(...tip, 4.2, 0, tau);
    c.fill();
    c.lineWidth = 1.7;
    c.beginPath();
    c.arc(...tip, 10 + 2 * sin(8 * phase), 0, tau);
    c.stroke();
    c.restore();
  }
  function draw(scene, angle, elevation, reveal, flat, framing) {
    const cam = camera(scene, angle, elevation, framing);
    const { X, Z, base, inside } = scene;
    const { x0, y0, scale, ca, sa, cb, sb, project } = cam;
    const c = view.getContext('2d');
    c.fillStyle = '#020502';
    c.fillRect(0, 0, 800, 500);
    c.lineWidth = 0.94;
    for (let j = -14; j <= 14; j++) {
      const n = j * 0.5;
      c.strokeStyle = j % 2 === 0 ? '#64805446' : '#64805426';
      c.beginPath();
      c.moveTo(...project(-7, base, n));
      c.lineTo(...project(7, base, n));
      c.moveTo(...project(n, base, -7));
      c.lineTo(...project(n, base, 7));
      c.stroke();
    }
    if (flat < 1 || reveal < 1) {
      c.save();
      c.globalAlpha = 1 - 0.78 * flat * (1 - framing);
      c.drawImage(surface(scene, cam, reveal), 0, 0, 800, 500);
      c.globalCompositeOperation = 'screen';
      c.globalAlpha = mix(0.27 * (1 - flat), 0.3, framing);
      c.filter = 'blur(2px)';
      c.drawImage(canvas, 0, 0, 800, 500);
      c.restore();
    }
    if (flat > 0) {
      c.save();
      c.globalAlpha = flat;
      c.transform(ca * scale, sa * sb * scale, -sa * scale, ca * sb * scale, x0, y0 - base * scale * cb);
      if (reveal < 1) {
        const edge = scanPlane(reveal);
        c.beginPath();
        c.moveTo(-6, -3);
        c.lineTo(edge - 0.43 * 3, -3);
        c.lineTo(edge + 0.43 * 3, 3);
        c.lineTo(-6, 3);
        c.closePath();
        c.clip();
      }
      scene.plan ??= plan(inside, scene.terrain);
      c.drawImage(scene.plan, -X - 0.12, -Z - 0.12, 2 * X + 0.24, 2 * Z + 0.24);
      c.restore();
    }
    c.save();
    c.translate(400, 250);
    c.scale(1.6, 1);
    const vignette = c.createRadialGradient(0, 0, 196, 0, 0, 308);
    vignette.addColorStop(0, '#0000');
    vignette.addColorStop(1, '#000');
    c.fillStyle = vignette;
    c.fillRect(-250, -250, 500, 500);
    c.restore();
    if (indoor === inside) trace(c, scene, project, (1 - framing) * fade(5.94, 6.34));
    // The compass follows the orbit in both views.
    c.save();
    c.translate(63, 62);
    c.font = 'bold 21px Rowhammer, monospace';
    c.fillStyle = '#e1efce';
    c.textAlign = 'center';
    c.fillText('N', 0, -21);
    c.rotate(angle);
    c.beginPath();
    c.moveTo(0, -15);
    c.lineTo(10, 14);
    c.lineTo(0, 8);
    c.lineTo(-10, 14);
    c.closePath();
    c.fill();
    c.restore();
    c.font = 'bold 23px Rowhammer, monospace';
    c.fillStyle = '#d1e7b9';
    c.textAlign = 'center';
    c.fillText(inside ? '5.6 × 4.5 m' : '36 × 24 m', 400, 482);
  }

  controls.innerHTML = `
  <div class="options">
    <select aria-label="Scan location">
      <option value="site">Outdoor</option>
      <option value="room">Indoor</option>
    </select>
    <button type="button" aria-pressed="true">3D</button>
    <button type="button" aria-pressed="false">2D</button>
  </div>
  <div class="scan-control">
    <label for="verimap-scan">Scan</label>
    <input id="verimap-scan" type="range" min="0" max="100">
    <output for="verimap-scan"></output>
  </div>
  <p class="hint">Drag or use arrow keys to rotate.</p>`;
  const sceneSelect = controls.querySelector('select');
  const [three, two] = controls.querySelectorAll('button');
  const range = controls.querySelector('input'),
    percent = controls.querySelector('output');
  const view = document.createElement('canvas');
  view.width = 800;
  view.height = 500;
  view.tabIndex = 0;
  view.setAttribute('role', 'application');
  view.setAttribute('aria-keyshortcuts', 'ArrowLeft ArrowRight ArrowUp ArrowDown Home');
  stage.append(view);

  // Keep hover separate so moving across a stationary scan neither renders
  // the mesh again nor starts the transition to the interactive framing.
  const light = document.createElement('canvas');
  light.width = view.width;
  light.height = view.height;
  light.setAttribute('aria-hidden', 'true');
  Object.assign(light.style, { position: 'absolute', inset: '0', pointerEvents: 'none' });
  stage.append(light);
  const overlay = light.getContext('2d');
  let hover;
  function showLight(point) {
    if (hover) overlay.clearRect(0, 0, light.width, light.height);
    hover = point;
    if (hover) lightVeriMap(overlay, hover, view);
  }
  function inspect(e) {
    if (e.pointerType === 'touch' || e.buttons) return;
    const bounds = view.getBoundingClientRect();
    const x = ((e.clientX - bounds.left) / bounds.width) * view.width;
    const y = ((e.clientY - bounds.top) / bounds.height) * view.height;
    if (x >= 0 && x < view.width && y >= 0 && y < view.height) showLight({ x, y });
  }

  const scenes = {};
  sceneSelect.value = indoor ? 'room' : 'site';
  // Show the finished drawing on the first visit to the plan, and remember
  // separate reveal positions so switching views never destroys an edit.
  let modelProgress = clamp((phase + 0.16) / 3.19),
    planProgress = 1;
  const defaultYaw = 0.45,
    defaultPitch = 0.46;
  let yaw = 0.315 + 0.548 * fade(-0.74, 5.13),
    pitch = indoor ? 0.376 + 0.066 * fade(0, 4.61) : 0.432 + 0.118 * fade(0, 4.4);
  let planYaw = 0,
    blend = clamp((phase - 4.32) / 2.01),
    topDown = phase >= 5.745;
  let last = 0,
    queued = null,
    interactionStart;

  function updateControls() {
    // The scan travels a little past both edges of the model in the clip.
    range.value = Math.round(100 * (topDown ? planProgress : clamp((modelProgress - 0.075) / 0.85)));
    percent.value = range.value.padStart(3, '\u2007') + '%';
    range.setAttribute('aria-valuetext', range.value + '%');
    two.setAttribute('aria-pressed', String(topDown));
    three.setAttribute('aria-pressed', String(!topDown));
    const scene = sceneSelect.value === 'room' ? 'Desk and sofa' : 'Cabin and footbridge';
    view.setAttribute(
      'aria-label',
      scene + ' in ' + (topDown ? '2D' : '3D') + '. Drag or use arrow keys to rotate. Home resets the view.',
    );
  }
  function queue() {
    if (interactionStart === undefined) interactionStart = last = performance.now();
    if (queued === null) queued = requestAnimationFrame(frame);
  }
  function frame(now) {
    queued = null;
    const opening = interactionStart === undefined;
    const dt = min(64, max(0, now - last));
    last = now;
    if (!opening) blend = reduced ? Number(topDown) : clamp(blend + ((topDown ? 1 : -1) * dt) / 520);
    const framing = opening ? 0 : reduced ? 1 : smooth((now - interactionStart) / 340);
    const t = smooth(blend);
    const scene = (scenes[sceneSelect.value] ??= build(sceneSelect.value === 'room'));
    draw(
      scene,
      mix(yaw, planYaw, t),
      mix(pitch, PI / 2, t),
      mix(modelProgress, planProgress, t),
      mix(fade(5.65, 6.37), clamp((t - 0.66) / 0.34), framing),
      framing,
    );
    if (hover) showLight(hover);
    if (!opening && (blend !== Number(topDown) || framing < 1)) queue();
  }
  function rotate(dx, dy) {
    if (topDown) planYaw += dx || -dy;
    else {
      yaw += dx;
      pitch = max(0.12, min(1.45, pitch + dy));
    }
    queue();
  }
  function changeView(planView) {
    if (planView === topDown) return;
    topDown = planView;
    // Interpolate the shortest arc even if the visitor has spun a full orbit.
    const delta = yaw - planYaw;
    yaw = planYaw + Math.atan2(sin(delta), cos(delta));
    updateControls();
    queue();
  }
  function reset() {
    yaw = defaultYaw;
    pitch = defaultPitch;
    planYaw = 0;
    updateControls();
    queue();
  }
  three.addEventListener('click', () => changeView(false), { signal });
  two.addEventListener('click', () => changeView(true), { signal });
  sceneSelect.addEventListener('change', reset, { signal });
  range.addEventListener(
    'input',
    () => {
      if (topDown) planProgress = range.valueAsNumber / 100;
      else {
        const progress = range.valueAsNumber / 100;
        modelProgress = progress === 0 || progress === 1 ? progress : 0.075 + 0.85 * progress;
      }
      updateControls();
      queue();
    },
    { signal },
  );
  view.addEventListener(
    'keydown',
    (e) => {
      switch (e.key) {
        case 'ArrowLeft':
          rotate(-0.17, 0);
          break;
        case 'ArrowRight':
          rotate(0.17, 0);
          break;
        case 'ArrowUp':
          rotate(0, 0.1);
          break;
        case 'ArrowDown':
          rotate(0, -0.1);
          break;
        case 'Home':
          reset();
          break;
        default:
          return;
      }
      e.preventDefault();
    },
    { signal },
  );
  let drag;
  view.addEventListener('pointerenter', inspect, { signal });
  view.addEventListener('pointerup', inspect, { signal });
  view.addEventListener('pointerleave', () => showLight(), { signal });
  view.addEventListener('pointercancel', () => showLight(), { signal });
  view.addEventListener(
    'pointerdown',
    (e) => {
      if (!e.isPrimary || e.button !== 0) return;
      showLight();
      view.setPointerCapture(e.pointerId);
      drag = { x: e.clientX, y: e.clientY, id: e.pointerId };
    },
    { signal },
  );
  view.addEventListener(
    'pointermove',
    (e) => {
      if (!drag) return inspect(e);
      if (drag.id !== e.pointerId) return;
      if (topDown) {
        // Turn the map around its centre, keeping the same bearing under
        // the pointer. Small movements near the axis should not spin it.
        const box = view.getBoundingClientRect();
        const x = box.left + box.width / 2, y = box.top + box.height / 2;
        if (hypot(drag.x - x, drag.y - y) > 12 && hypot(e.clientX - x, e.clientY - y) > 12) {
          rotate(Math.atan2(e.clientY - y, e.clientX - x) - Math.atan2(drag.y - y, drag.x - x), 0);
        }
      } else {
        rotate(((drag.x - e.clientX) * 5) / view.clientWidth, ((e.clientY - drag.y) * 2) / view.clientHeight);
      }
      drag.x = e.clientX;
      drag.y = e.clientY;
    },
    { signal },
  );
  view.addEventListener('lostpointercapture', () => (drag = null), { signal });
  signal.addEventListener('abort', () => {
    cancelAnimationFrame(queued);
    light.remove();
  }, { once: true });
  // Hold the original pose, even halfway through the tilt, until the first input.
  try {
    updateControls();
    frame(performance.now());
  } finally {
    ready?.();
  }
});
