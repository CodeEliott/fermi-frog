/* Fermi Frog: the living water of the home screen.
   The pond is one picture. The graphics card redraws it many times a second, and bends it a little: only where a second,
   small picture (the map, design/real/cut.py) says so. The map's red is the water, its green is how much the reeds sway.
   So the lily pads and the roots stay still while the water drifts around them.

   Touch the water: rings spread from the finger. The frog lands on its pad: rings spread around the pad. The frog's reflection
   lies in the water too. Nothing answers a mouse that only passes by.

   Without WebGL, the plain picture under the canvas stays, and everything else works the same. */
(function (root) {
  'use strict';

  const RINGS = 6;       // how many rings can spread at once: the oldest makes room
  const FRAME_MS = 30;   // about 33 pictures a second: calm water does not need more, and the battery lasts
  const SHARP = 1.5;     // never more than this many canvas pixels for one page pixel

  const VERTEX = 'attribute vec2 at; void main() { gl_Position = vec4(at, 0.0, 1.0); }';
  const FRAGMENT = `
    precision highp float;
    uniform sampler2D picture, map, frog;
    uniform vec2 canvas;     // the canvas, in its own pixels
    uniform vec4 box;        // the picture's place in it: left, top, width, height
    uniform vec4 body;       // the frog's square in the picture (left, top, width, height), in shares of the picture
    uniform float mirror;    // the height of the water under the frog, same shares
    uniform float shown;     // the reflection: 1 there, 0 gone
    uniform float time;
    uniform vec4 rings[${RINGS}]; // where (x, y), how old in seconds, how wide it began

    float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float noise(vec2 p) {
      vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
    }

    void main() {
      vec2 uv = (vec2(gl_FragCoord.x, canvas.y - gl_FragCoord.y) - box.xy) / box.zw;
      float tall = box.w / box.z;
      vec4 here = texture2D(map, uv);
      float near = mix(0.3, 1.0, smoothstep(0.4, 0.95, uv.y)); // far water moves less, as the eye expects
      vec2 p = vec2(uv.x, uv.y * tall * 2.6) / near;           // seen at a slant, waves are wide and flat

      vec2 drift = vec2(noise(p * 13.0 + vec2(time * 0.22, time * 0.31)), noise(p * 11.0 + vec2(40.0 - time * 0.17, time * 0.26))) - 0.5;
      drift += 0.5 * (vec2(noise(p * 31.0 - vec2(time * 0.4, 0.0)), noise(p * 29.0 + vec2(7.0, time * 0.45))) - 0.5);
      vec2 bend = drift * vec2(0.0085, 0.0055) * near;

      float light = 0.0;
      for (int i = 0; i < ${RINGS}; i++) {
        float age = rings[i].z;
        if (age < 0.0 || age > 4.0) continue;
        vec2 away = (uv - rings[i].xy) * vec2(1.0, tall / 0.42);
        float far = length(away), wave = far - rings[i].w - age * 0.05;
        float ring = sin(wave * 330.0) * exp(-wave * wave * 3800.0) * exp(-age * 1.15) * smoothstep(0.0, 0.12, age);
        bend += away / max(far, 0.001) * ring * 0.006;
        light += ring;
      }
      // a bent look must stay in the water: next to a lily pad, it would drag the pad's edge along
      bend *= texture2D(map, uv + bend).r * here.r;
      float sway = sin(time * 0.8 + uv.y * 3.0 + uv.x * 5.0) + 0.5 * sin(time * 1.37 + uv.x * 9.0);
      vec3 colour = texture2D(picture, uv + bend + vec2(here.g * sway * 0.0032, 0.0)).rgb;

      vec2 back = (vec2(uv.x, 2.0 * mirror - uv.y) + bend * vec2(2.6, 3.0) - body.xy) / body.zw;
      if (shown > 0.0 && back.x > 0.0 && back.x < 1.0 && back.y > 0.0 && back.y < 1.0) {
        vec4 twin = texture2D(frog, back);
        colour = mix(colour, twin.rgb * vec3(0.38, 0.56, 0.5) + vec3(0.02, 0.07, 0.08), twin.a * here.r * shown * 0.5);
      }
      float bright = smoothstep(0.55, 0.9, dot(colour, vec3(0.3, 0.6, 0.1)));
      colour *= 1.0 + here.r * bright * drift.x * 0.5;                    // the sun's patches come and go
      colour += here.r * light * vec3(0.27, 0.31, 0.28);
      gl_FragColor = vec4(colour, 1.0);
    }`;

  // The next free ring, or the oldest one. `rings` holds { born } in milliseconds, or null.
  function slot(rings) {
    const free = rings.indexOf(null);
    if (free >= 0) return free;
    return rings.reduce((old, ring, i) => (ring.born < rings[old].born ? i : old), 0);
  }

  // A page point, in shares of the picture drawn in `box` (left, top, w, h, in page pixels).
  const share = (point, box) => ({ x: (point.x - box.left) / box.w, y: (point.y - box.top) / box.h });

  /* ---------- in the page ---------- */

  function program(gl) {
    const made = gl.createProgram();
    for (const [type, text] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, text);
      gl.compileShader(shader);
      gl.attachShader(made, shader);
    }
    gl.linkProgram(made);
    if (gl.getProgramParameter(made, gl.LINK_STATUS)) return made;
    console.warn('The water stays still:', gl.getProgramInfoLog(made));
    return null;
  }

  // Makes the water of `scenery` move (the box world.js paints the pond in). Returns:
  // layout(at, wide): the picture's place, from World.pondLayout, or null for a pond that has no map;
  // splash(): rings around the frog's pad; leave(): the frog is gone, and its reflection with it.
  function mount(scenery) {
    const canvas = document.createElement('canvas');
    canvas.className = 'water';
    const gl = canvas.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power' });
    const made = gl && program(gl);
    const rings = new Array(RINGS).fill(null);
    let at = null, home = null, name = '', ready = false, running = false, last = 0, left = 0;
    if (!made) return { layout() {}, splash() {}, leave() {} };

    gl.useProgram(made);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const corner = gl.getAttribLocation(made, 'at');
    gl.enableVertexAttribArray(corner);
    gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
    const u = {};
    ['picture', 'map', 'frog', 'canvas', 'box', 'body', 'mirror', 'shown', 'time', 'rings'].forEach((n) => { u[n] = gl.getUniformLocation(made, n); });
    ['picture', 'map', 'frog'].forEach((n, i) => gl.uniform1i(u[n], i));

    const load = (src) => new Promise((done, fail) => { const img = new Image(); img.onload = () => done(img); img.onerror = fail; img.src = src; });
    function texture(unit, img) {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
      for (const way of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, way, gl.LINEAR);
    }

    function draw(now) {
      const k = canvas.width / canvas.clientWidth, size = at.frog * 1.45;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(u.canvas, canvas.width, canvas.height);
      gl.uniform4f(u.box, at.left * k, at.top * k, at.w * k, at.h * k);
      const corner = share({ x: at.x - size * 0.483, y: at.feet - size * 0.86 }, at); // the frog's feet in its picture: .living in style.css
      gl.uniform4f(u.body, corner.x, corner.y, size / at.w, size / at.h);
      gl.uniform1f(u.mirror, home.pad.y + home.lift);
      gl.uniform1f(u.shown, left ? Math.max(0, 1 - (now - left) / 260) : 1);
      gl.uniform1f(u.time, (now / 1000) % 3600);
      gl.uniform4fv(u.rings, rings.flatMap((ring) => (ring ? [ring.x, ring.y, (now - ring.born) / 1000, ring.wide] : [0, 0, -1, 0])));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    function frame(now) {
      if (!canvas.isConnected) { // another screen: give the graphics card its memory back
        running = false;
        const lose = gl.getExtension('WEBGL_lose_context');
        if (lose && !scenery.isConnected) lose.loseContext();
        return;
      }
      if (now - last >= FRAME_MS && canvas.clientWidth) { last = now; draw(now); canvas.classList.add('on'); }
      requestAnimationFrame(frame);
    }
    function start() {
      if (!at || !ready) return;
      if (!canvas.isConnected) scenery.append(canvas);
      const k = Math.min(root.devicePixelRatio || 1, SHARP);
      const w = Math.round(canvas.clientWidth * k), h = Math.round(canvas.clientHeight * k);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; if (running && w) draw(performance.now()); } // a new size empties a canvas
      if (!running) { running = true; requestAnimationFrame(frame); }
    }
    function ring(x, y, wide) { rings[slot(rings)] = { x, y, wide, born: performance.now() }; }

    scenery.addEventListener('pointerdown', (e) => {
      if (!at) return;
      const corner = scenery.getBoundingClientRect(), spot = share({ x: e.clientX - corner.left, y: e.clientY - corner.top }, at);
      ring(spot.x, spot.y, 0);
    });

    return {
      layout(next, wide) {
        at = next;
        if (!at) { canvas.remove(); name = ''; return; }
        home = root.FermiWorld.HOME[wide ? 'wide' : 'tall'];
        const wanted = 'img/world/home-' + (wide ? 'wide' : 'tall');
        if (name === wanted) { start(); return; }
        name = wanted;
        ready = false;
        canvas.remove();
        Promise.all([wanted + '.webp', wanted + '-map.webp', 'img/puppet/still.webp'].map(load)).then((all) => {
          if (name !== wanted) return; // the window turned while they were loading
          all.forEach((img, i) => texture(i, img));
          ready = true;
          start();
        }, () => {}); // a picture is missing: the plain one stays
      },
      splash() { if (home) ring(home.pad.x, home.pad.y + home.lift, home.across / home.ratio / 2 * 0.93); },
      leave() { left = performance.now(); },
    };
  }

  root.FermiWater = { RINGS, slot, share, mount };
})(typeof globalThis !== 'undefined' ? globalThis : this);
