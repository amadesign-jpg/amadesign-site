/* Water ripple: one small WebGL shader, no library.
   Paints a shaded water surface on a canvas behind real HTML text.
   Pointer movement drops ripples; a slow ambient drop keeps it alive.
   Off: reduced motion, no WebGL, or "Pause motion". Paused off-screen and in hidden tabs.
   Settles: ambient drops run for 12 s after load or the last touch, then the loop stops until the next interaction.
   Phones and tablets (coarse pointer): canvas drawn at 0.6x resolution and 30 fps; taps make drops, scrolling doesn't. */
(function () {
  var stage = document.querySelector('[data-ripple]');
  if (!stage) return;
  var toggle = stage.querySelector('.motion-toggle');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (reduce.matches) return;

  var canvas = document.createElement('canvas');
  canvas.className = 'ripple-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  stage.prepend(canvas);
  var gl = canvas.getContext('webgl', { alpha: false, antialias: false, premultipliedAlpha: false, powerPreference: 'low-power' });
  if (!gl) { canvas.remove(); return; }

  var MAX = 14;
  var coarse = window.matchMedia('(pointer: coarse)').matches;
  var SCALE = coarse ? 0.6 : 1, FPS_GAP = coarse ? 1 / 31 : 0, AMBIENT_FOR = 12;
  var lastActive = 0, lastDraw = -1;
  var vs = 'attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }';
  var fs = [
    'precision mediump float;',
    'uniform vec2 res; uniform float t; uniform vec4 drops[' + MAX + ']; uniform vec3 base;',
    'float h(vec2 q){',
    '  float s = 0.0;',
    '  for (int i = 0; i < ' + MAX + '; i++) {',
    '    vec4 d = drops[i];',
    '    float age = t - d.z;',
    '    if (d.w <= 0.0 || age < 0.0 || age > 7.0) continue;',
    '    float r = distance(q, d.xy);',
    '    float front = r - age * 210.0;',            // wave speed, px/s
    '    float env = exp(-front * front / 9000.0);',  // ring width
    '    float fade = exp(-age * 0.75) / (1.0 + r * 0.004);',
    '    s += d.w * sin(front * 0.075) * env * fade;',
    '  }',
    '  return s;',
    '}',
    'void main(){',
    '  vec2 q = vec2(gl_FragCoord.x, res.y - gl_FragCoord.y);',
    '  float e = 2.0;',
    '  float c = h(q);',
    '  vec2 g = vec2(h(q + vec2(e, 0.0)) - c, h(q + vec2(0.0, e)) - c) / e;',
    '  vec3 n = normalize(vec3(-g * 18.0, 1.0));',
    '  vec3 L = normalize(vec3(-0.45, -0.6, 0.65));',
    '  float diff = dot(n, L) - dot(vec3(0.0,0.0,1.0), L);',
    '  float spec = pow(max(dot(reflect(-L, n), vec3(0.0,0.0,1.0)), 0.0), 40.0) - pow(max(dot(reflect(-L, vec3(0.0,0.0,1.0)), vec3(0.0,0.0,1.0)), 0.0), 40.0);',
    '  vec3 col = base + diff * 0.13 + max(spec, 0.0) * 0.08;',
    '  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);',
    '}'
  ].join('\n');

  function sh(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; }
  var prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, vs));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { canvas.remove(); return; }
  gl.useProgram(prog);
  var buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  var loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  var uRes = gl.getUniformLocation(prog, 'res'), uT = gl.getUniformLocation(prog, 't');
  var uDrops = gl.getUniformLocation(prog, 'drops'), uBase = gl.getUniformLocation(prog, 'base');
  gl.uniform3f(uBase, 242 / 255, 240 / 255, 235 / 255);

  var drops = new Float32Array(MAX * 4), next = 0, dpr = 1, w = 0, hgt = 0;
  var start = performance.now(), running = false, paused = false, visible = true, lastDrop = -10, raf = 0;
  var lastX = -1e4, lastY = -1e4, lastMove = 0;
  function now() { return (performance.now() - start) / 1000; }

  function size() {
    dpr = Math.min(window.devicePixelRatio || 1, 1.5) * SCALE;
    var r = stage.getBoundingClientRect();
    w = Math.max(1, Math.round(r.width * dpr)); hgt = Math.max(1, Math.round(r.height * dpr));
    canvas.width = w; canvas.height = hgt;
    gl.viewport(0, 0, w, hgt);
    gl.uniform2f(uRes, w, hgt);
    wake();
  }
  function drop(x, y, strength) {
    var i = next * 4;
    drops[i] = x * dpr; drops[i + 1] = y * dpr; drops[i + 2] = now(); drops[i + 3] = strength;
    next = (next + 1) % MAX; lastDrop = now();
    wake();
  }
  function frame() {
    raf = 0;
    if (!running) return;
    var t = now();
    if (t - lastDraw >= FPS_GAP) {
      gl.uniform1f(uT, t);
      gl.uniform4fv(uDrops, drops);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      lastDraw = t;
    }
    var ambient = t - lastActive < AMBIENT_FOR;
    // ambient: a slow drop every ~5 s so the surface reads as water, only for a while
    if (ambient && t - lastDrop > 5) drop(w / dpr * (0.55 + Math.random() * 0.35), hgt / dpr * (0.25 + Math.random() * 0.5), 0.8);
    // settle: once ambient time is over and the last ring has faded, stop drawing
    if (!ambient && t - lastDrop > 7) { gl.uniform1f(uT, t); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); return; }
    raf = requestAnimationFrame(frame);
  }
  function wake() { running = !paused && visible && !document.hidden; if (running && !raf) raf = requestAnimationFrame(frame); }
  function sleep() { running = false; if (raf) cancelAnimationFrame(raf); raf = 0; }

  stage.addEventListener('pointermove', function (e) {
    if (paused) return;
    var r = stage.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, t = now();
    if (e.pointerType === 'touch') return; // touch moves scroll the page; taps make drops
    if (Math.hypot(x - lastX, y - lastY) > 28 && t - lastMove > 0.08) { lastActive = t; drop(x, y, 0.55); lastX = x; lastY = y; lastMove = t; }
  });
  stage.addEventListener('pointerdown', function (e) {
    if (paused) return;
    var r = stage.getBoundingClientRect(); lastActive = now(); drop(e.clientX - r.left, e.clientY - r.top, 1.3);
  });

  new IntersectionObserver(function (es) { visible = es[0].isIntersecting; visible ? wake() : sleep(); }).observe(stage);
  document.addEventListener('visibilitychange', function () { document.hidden ? sleep() : wake(); });
  window.addEventListener('resize', size);
  reduce.addEventListener && reduce.addEventListener('change', function () { if (reduce.matches) { paused = true; sleep(); stage.classList.remove('ripple-on'); } });

  if (toggle) {
    toggle.hidden = false;
    toggle.addEventListener('click', function () {
      paused = !paused;
      toggle.setAttribute('aria-pressed', String(paused));
      toggle.querySelector('span').textContent = paused ? 'Play motion' : 'Pause motion';
      stage.classList.toggle('ripple-on', !paused);
      paused ? sleep() : wake();
    });
  }

  size();
  stage.classList.add('ripple-on');
  // opening drop, under the headline
  setTimeout(function () { var r = stage.getBoundingClientRect(); drop(r.width * 0.3, r.height * 0.35, 1.1); }, 350);
})();
