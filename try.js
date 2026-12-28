/* One stroke on the front page. Same numbers as the game's power bar (golf_physics.gd / game.gd), a little slower, like the lesson. */
(function () {
  var d = document, box = d.getElementById('try'), cv = box.querySelector('canvas'), g = cv.getContext('2d');
  var say = box.querySelector('.try-say'), bar = box.querySelector('.bar'), roll = box.querySelector('.roll'), trail = box.querySelector('.trail');
  var hit = box.querySelector('.hitb'), done = box.querySelector('.done'), word = box.querySelector('.word');
  var calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var LOW = -15, HIGH = 120, WANT = 90, WIN = 9, GOOD = 18, PERFECT = 6, UP = 120 / 2.4 * .8, DOWN = UP * .65;
  var T = {
    aim: ['Drag left or right. Point at the flag.', 'ลากซ้ายขวา เล็งไปที่ธง'], ready: ['Good! Now tap HIT.', 'ตรงแล้ว! แตะปุ่มตี'],
    up: ['Tap HIT in the green', 'แตะ ตี ในช่องเขียว'], down: ['Once more in the gold', 'แตะอีกครั้งในช่องทอง'], fly: ['', ''],
    PERFECT: ['PERFECT!', 'เพอร์เฟกต์!'], NICE: ['NICE!', 'สวย!'], OK: ['OFF YOU GO!', 'ไปเลย!'],
    ace: ['HOLE IN ONE!', 'โฮลอินวัน!'], close: ['%s m from the flag. Lovely shot!', 'ห่างธง %s เมตร สวยมาก!'], far: ['%s m from the flag. One more?', 'ห่างธง %s เมตร ลองอีกลูกไหม?']
  };
  function L(k) { return T[k][d.documentElement.lang === 'th' ? 1 : 0]; }
  var last = ['aim', null];
  function tell(k, n) { last = [k, n]; say.textContent = L(k).replace('%s', n); say.classList.remove('pop'); void say.offsetWidth; say.classList.add('pop'); }
  new MutationObserver(function () { say.textContent = L(last[0]).replace('%s', last[1]); }).observe(d.documentElement, { attributes: true, attributeFilter: ['lang'] });

  /* the picture is 1080 x 640; the ball lies at B, the hole at H. Ground: y = 300 + K / (yards + D0) */
  var B = { x: 742, y: 520 }, H = { x: 790, y: 345 }, PIN = 60, D0 = 15.4, K = 3393;
  function gy(yd) { return 300 + K / (yd + D0); }
  function gx(yd, aim) { return B.x + (aim - B.x) * (B.y - gy(yd)) / (B.y - H.y); }
  function px(yd) { return K / 2 / (yd + D0); }      /* pixels per yard out there */
  var tee = new Image(), kai = new Image(), S = {"w": 379, "h": 513, "l": 46, "t": 0, "bx": 0.6424, "by": 0.8087, "f": [72, 75, 78, 81, 84, 87, 90, 93, 96, 99, 101, 102, 103, 104, 105, 106, 107, 108, 109, 110, 111, 112, 113, 114, 115, 116, 117, 118, 119, 120, 122, 125, 128, 131, 134, 137, 140, 143, 146]}, KS = 430 / 600;

  var st = 'aim', aim = 872, val = 0, power = 0, err = 0, t0 = 0, now = 0, ball = { yd: 0, h: 0, side: 0 }, path = [], bits = [], zoom = 0, frame = 0, best = null, end = null, seen = true, raf = 0;
  function pct(v) { return (v - LOW) / (HIGH - LOW) * 100; }
  function zone(c, a, b) { var z = bar.querySelector(c); z.style.left = pct(a) + '%'; z.style.width = pct(b) - pct(a) + '%'; }
  zone('.green', WANT - WIN, WANT + WIN); zone('.gold', -PERFECT, PERFECT);

  function go(s) {
    st = s; t0 = performance.now(); box.dataset.st = s;
    bar.className = 'bar ' + s; bar.dataset.on = s === 'up' || s === 'down' ? 1 : 0;
    hit.hidden = !(s === 'aim' || s === 'up' || s === 'down'); done.hidden = s !== 'end'; kick();
  }
  function aimed() { return Math.abs(aim - H.x) < 20; }
  function setAim(x) {
    var was = aimed(); aim = Math.max(690, Math.min(innerWidth <= 760 ? 880 : 960, x));
    if (aimed() !== was) { tell(aimed() ? 'ready' : 'aim'); hit.classList.toggle('go', aimed()); }
    kick();
  }
  function bar_now() { var t = (performance.now() - t0) / 1000; return st === 'up' ? Math.min(HIGH, Math.max(0, (t - .6) * UP)) : Math.max(LOW, power - DOWN * t); }   /* the clock, not the last picture */
  function tap() {
    if (st === 'up' || st === 'down') val = bar_now();
    if (st === 'aim') { if (aimed()) aim = H.x; val = 0; hit.classList.remove('go'); tell('up'); go('up'); }
    else if (st === 'up') { if (val < 12) return; power = Math.abs(val - WANT) <= 2.5 ? WANT : val; tell('down'); go('down'); }
    else if (st === 'down') { if (val > power - 12) return; swing(val); }
  }
  function swing(v) {
    err = Math.abs(v) <= PERFECT ? 0 : v;                       /* early (still > 0) goes left, late goes right */
    var straight = aim === H.x, yd = PIN * power / WANT, side = -err / GOOD * 6;
    var ace = straight && !err && power === WANT;
    var near = straight && !err && Math.abs(power - WANT) <= WIN;
    if (near && !ace) yd = PIN + (power - WANT) * .3;
    end = { yd: yd, side: side, ace: ace, rate: !err ? 'PERFECT' : Math.abs(err) <= GOOD ? 'NICE' : 'OK' };
    tell('fly'); path = []; go('swing');
  }
  function finish() {
    var dx = (gx(end.yd, aim) - gx(end.yd, H.x)) / px(end.yd) + end.side, m = Math.sqrt(dx * dx + Math.pow(end.yd - PIN, 2)) * .9144;
    if (end.ace) { m = 0; tell('ace'); burst(70); } else { var n = m < 10 ? m.toFixed(1) : Math.round(m); tell(m < 8 ? 'close' : 'far', n); if (m < 4) burst(36); }
    go('end');
  }
  function burst(n) { if (calm) return; var c = ['#ffb21e', '#ffd34d', '#3cc46a', '#ff5747', '#fff', '#3baef0']; while (n--) bits.push({ x: H.x, y: H.y - 50, u: (Math.random() - .5) * 340, v: -120 - Math.random() * 260, r: 3 + Math.random() * 4, c: c[n % 6], a: Math.random() * 6 }); }
  function again() { ball = { yd: 0, h: 0, side: 0 }; path = []; bits = []; zoom = 0; frame = 0; aim = 872; tell('aim'); go('aim'); hit.focus({ preventScroll: true }); }

  function now_() { return ball; }
  function step(dt) {
    var t = (now - t0) / 1000;
    if (st === 'up') { val = bar_now(); if (val >= HIGH) { val = power = HIGH; tell('down'); go('down'); } }
    else if (st === 'down') { val = bar_now(); if (val <= LOW) { val = LOW; swing(LOW); } }
    else if (st === 'swing') {
      var f = 78 + t * 30, i = 0;                                /* the clip's own speed; the ball leaves at frame 114 */
      while (i < S.f.length - 1 && S.f[i + 1] <= f) i++;
      frame = i;
      var u = t - (114 - 78) / 30;
      if (u >= 0) {
        if (!path.length) { word.textContent = L(end.rate); word.style.color = end.rate === 'PERFECT' ? '#ffd34d' : '#fff'; word.classList.remove('show'); void word.offsetWidth; word.classList.add('show'); }
        var FLY = 2.3, land = Math.max(end.yd - 4, end.yd * .9), k = Math.min(u / FLY, 1), r = Math.max(0, Math.min((u - FLY) / 1.5, 1));
        if (u < FLY) ball = air(land, k);
        else { var q = 1 - Math.pow(1 - r, 2.4); ball.yd = land + (end.yd - land) * q; ball.side = end.side; ball.h = r < .3 ? .9 * Math.sin(r / .3 * Math.PI) : r < .5 ? .3 * Math.sin((r - .3) / .2 * Math.PI) : 0; }
        path = [1];                                               /* the gold line is worked out afresh, so a slow phone draws the same one */
        var k0 = u < FLY ? Math.max(0, k - .75) : .25 + .75 * Math.min(1, (u - FLY) / .6);
        for (var m = 0; m <= 28 && k0 < 1; m++) path.push(spot(air(land, k0 + (k - k0) * m / 28)));
        if (!calm) { var z = Math.min(1, u / 2.4); zoom = z * z * (3 - 2 * z); }
        if (r >= 1) finish();
      }
    }
    for (var j = bits.length; j--;) { var b = bits[j]; b.x += b.u * dt; b.y += b.v * dt; b.v += 420 * dt; b.a += dt * 5; if (b.y > 660) bits.splice(j, 1); }
  }
  function air(land, k) { return { yd: land * k, h: 17 * k * (1 - k) * Math.max(.6, power / WANT), side: end.side * k * k }; }
  function spot(q) { var ball = q || now_(); return { x: gx(ball.yd, aim) + ball.side * px(ball.yd), y: gy(ball.yd) - ball.h * px(ball.yd), g: gy(ball.yd), r: Math.max(2.6, 7.5 * D0 / (ball.yd + D0)) }; }

  var W = 0, Hh = 0, dpr = 1;
  function size() { dpr = Math.min(devicePixelRatio || 1, 2); W = box.clientWidth; Hh = box.clientHeight; cv.width = W * dpr; cv.height = Hh * dpr; kick(); }
  function view() {
    var phone = innerWidth <= 760, h = phone ? Hh - 150 : Hh, s = Math.max(W / 1080, h / 640), fx = phone ? 716 : 540, X, Y;
    X = Math.min(0, Math.max(W - 1080 * s, W / 2 - fx * s)); Y = h - 640 * s;
    if (zoom) { var z = 1 + .4 * zoom, cx = H.x, cy = H.y + 20, tx = X + cx * s, ty = Y + cy * s; tx += (W / 2 - tx) * .75 * zoom; ty += (h * .52 - ty) * zoom; s *= z; X = Math.min(0, Math.max(W - 1080 * s, tx - cx * s)); Y = Math.min(0, Math.max(h - 640 * s, ty - cy * s)); }
    return { s: s, x: X, y: Y, b: h };
  }
  function draw() {
    var v = view(); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = '#0f3d26'; g.fillRect(0, 0, W, Hh);
    g.setTransform(dpr * v.s, 0, 0, dpr * v.s, dpr * v.x, dpr * v.y); g.imageSmoothingQuality = 'high';
    if (tee.naturalWidth) g.drawImage(tee, 0, 0, 1080, 640);
    if (st === 'aim' || st === 'up' || st === 'down') {
      var on = aimed(), a = Math.atan2(H.y - B.y, aim - B.x);
      g.lineCap = 'round'; g.setLineDash([2, 13]); g.lineWidth = 5; g.strokeStyle = on ? '#ffd34d' : '#fff'; g.beginPath(); g.moveTo(B.x + 16 * Math.cos(a), B.y + 16 * Math.sin(a)); g.lineTo(aim, H.y + 4); g.stroke(); g.setLineDash([]);
      var p = 1 + (calm ? 0 : .08 * Math.sin(now / 160));
      g.lineWidth = 4; g.beginPath(); g.ellipse(aim, H.y + 3, 30 * p, 9 * p, 0, 0, 7); g.fillStyle = on ? 'rgba(255,211,77,.45)' : 'rgba(255,255,255,.35)'; g.fill(); g.stroke();
      if (st === 'aim' && !on) { var o = calm ? 0 : 5 * Math.sin(now / 200); g.lineWidth = 6; [-1, 1].forEach(function (q) { var x = aim + q * (48 + o); g.beginPath(); g.moveTo(x, H.y - 7); g.lineTo(x + q * 9, H.y + 3); g.lineTo(x, H.y + 13); g.stroke(); }); }
    }
    var b = spot(), i;
    if (kai.naturalWidth) {
      var gx0 = B.x - S.bx * 430, gy0 = B.y - S.by * 430, sh = g.createRadialGradient(0, 0, 4, 0, 0, 62);
      sh.addColorStop(0, 'rgba(8,30,8,.5)'); sh.addColorStop(1, 'rgba(8,30,8,0)');
      g.save(); g.translate(gx0 + .4 * 430, gy0 + .825 * 430); g.scale(1, .2); g.fillStyle = sh; g.fillRect(-62, -62, 124, 124); g.restore();
      if (!(ball.yd > 0)) lie(b);
      g.drawImage(kai, frame % 8 * S.w, (frame / 8 | 0) * S.h, S.w, S.h, gx0 + S.l * KS, gy0 + S.t * KS, S.w * KS, S.h * KS);
    } else lie(b);
    for (i = 2; i < path.length; i++) { g.strokeStyle = 'rgba(255,214,77,' + (.15 + .75 * i / path.length) + ')'; g.lineWidth = 1.5 + path[i].r * .9; g.lineCap = 'round'; g.beginPath(); g.moveTo(path[i - 1].x, path[i - 1].y); g.lineTo(path[i].x, path[i].y); g.stroke(); }
    if (ball.yd > 0 && !(st === 'end' && end.ace)) lie(b);
    bits.forEach(function (c) { g.save(); g.translate(c.x, c.y); g.rotate(c.a); g.fillStyle = c.c; g.fillRect(-c.r, -c.r / 2, c.r * 2, c.r); g.restore(); });
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (v.b < Hh) { var q = g.createLinearGradient(0, v.b - 90, 0, v.b); q.addColorStop(0, 'rgba(15,61,38,0)'); q.addColorStop(1, '#0f3d26'); g.fillStyle = q; g.fillRect(0, v.b - 90, W, 91); g.fillStyle = '#0f3d26'; g.fillRect(0, v.b, W, Hh - v.b); }
    else { q = g.createLinearGradient(0, Hh - 90, 0, Hh); q.addColorStop(0, 'rgba(15,61,38,0)'); q.addColorStop(1, '#0f3d26'); g.fillStyle = q; g.fillRect(0, Hh - 90, W, 90); }
    roll.style.left = trail.style.width = pct(Math.max(LOW, Math.min(HIGH, val))) + '%';
  }
  function lie(b) {
    g.fillStyle = 'rgba(8,30,8,.4)'; g.beginPath(); g.ellipse(b.x + b.r * .4, b.g + b.r * .5, b.r * 1.2, b.r * .45, 0, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.strokeStyle = '#1f2a44'; g.lineWidth = Math.max(.6, b.r * .14); g.beginPath(); g.arc(b.x, b.y, b.r, 0, 7); g.fill(); g.stroke();
  }
  function loop(n) { raf = 0; var dt = Math.min(.05, (n - now) / 1000); now = n; step(dt); draw(); if (seen && (st !== 'end' || bits.length) && !(calm && st === 'aim')) raf = requestAnimationFrame(loop); }
  function kick() { if (!raf) raf = requestAnimationFrame(loop); }

  var from = null;
  cv.addEventListener('pointerdown', function (e) { if (st === 'aim') { from = [e.clientX, aim]; cv.setPointerCapture(e.pointerId); } else if (st === 'up' || st === 'down') tap(); });
  cv.addEventListener('pointermove', function (e) { if (from && st === 'aim') setAim(from[1] + (e.clientX - from[0]) / view().s); });
  ['pointerup', 'pointercancel'].forEach(function (k) { cv.addEventListener(k, function () { from = null; }); });
  hit.addEventListener('pointerdown', function (e) { if (e.button === 0) tap(); });
  hit.addEventListener('click', function (e) { if (e.detail === 0) tap(); });          /* keyboard and screen readers */
  hit.addEventListener('keydown', function (e) { if (st === 'aim' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); setAim(aim + (e.key === 'ArrowLeft' ? -12 : 12)); } });
  box.querySelector('.again').addEventListener('click', again);
  new IntersectionObserver(function (e) { seen = e[e.length - 1].isIntersecting;  if (seen) { if (!tee.src) { tee.onload = kai.onload = kick; tee.src = box.dataset.dir + 'tee.webp'; kai.src = box.dataset.dir + 'swing.webp'; } if (st === 'up' || st === 'down') { val = 0; tell('up'); go('up'); } kick(); } }, { rootMargin: '300px' }).observe(box);
  /* the floating play button must not lie over HIT */
  new IntersectionObserver(function (e) { d.body.classList.toggle('hitting', e[e.length - 1].isIntersecting); }, { rootMargin: '-25% 0px -25% 0px' }).observe(box);
  addEventListener('resize', size); size(); tell('aim'); go('aim');
})();
