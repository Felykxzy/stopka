(function () {
  "use strict";
  var C = window.StopkaCore, cv = document.getElementById("c"), ctx = cv.getContext("2d");
  var $ = function (i) { return document.getElementById(i); };
  var LANG = /^uk/i.test(navigator.language) ? "uk" : /^ru/i.test(navigator.language) ? "ru" : /^en/i.test(navigator.language) ? "en" : "ru";
  var TX = {
    ru: { hint: "Тапни, чтобы поставить блок", over: "Башня упала", again: "Тапни, чтобы начать заново", best: "РЕКОРД", perfect: "ИДЕАЛЬНО", rec: "Новый рекорд!" },
    en: { hint: "Tap to drop the block", over: "Tower down", again: "Tap to play again", best: "BEST", perfect: "PERFECT", rec: "New best!" },
    uk: { hint: "Тапни, щоб поставити блок", over: "Вежа впала", again: "Тапни, щоб почати знову", best: "РЕКОРД", perfect: "ІДЕАЛЬНО", rec: "Новий рекорд!" }
  }[LANG];
  var GW = 380, BH = 30, BASE = 210;
  var W = 0, H = 0, S = 1, DPR = 1, ox = 0;
  var adT, tower, mv, cuts, parts, texts, rings, score, best, streak, state, camY, camT, last, over_t, hue0, shake, flash, soundOn, ac, fresh;

  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { } return null; }
  best = +ls("best") || 0; soundOn = ls("snd") !== "0";
  $("snd").textContent = soundOn ? "🔊" : "🔇"; $("snd").classList.toggle("off", !soundOn);

  function resize() {
    DPR = Math.min(2.5, window.devicePixelRatio || 1);
    W = window.innerWidth; H = window.innerHeight;
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    S = Math.min(W / GW, H / 720); ox = (W - GW * S) / 2;
  }
  window.addEventListener("resize", resize); resize();

  function hueOf(i) { return (hue0 + i * 9) % 360; }
  function reset() {
    hue0 = Math.floor(Math.random() * 360);
    tower = [{ x: (GW - BASE) / 2, w: BASE, h: hueOf(0) }];
    cuts = []; parts = []; texts = []; rings = [];
    score = 0; streak = 0; camY = 0; camT = 0; shake = 0; flash = 0; over_t = 0;
    state = "play"; spawn(); $("msg").classList.add("off"); clearTimeout(adT); $("ad").classList.remove("on"); $("adc").classList.remove("off");
    $("sc").textContent = "0";
    $("bs").textContent = best ? TX.best + " " + best : "";
  }
  function spawn() {
    var t = tower[tower.length - 1], n = tower.length;
    mv = { x: -t.w * (n % 2 ? 0.3 : 0) - 0, w: t.w, dir: 1, i: n, h: hueOf(n) };
    mv.x = n % 2 ? 0 : GW - mv.w; mv.dir = n % 2 ? 1 : -1;
  }
  function sndOn() {
    if (!soundOn) return false;
    try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === "suspended") ac.resume(); return true; } catch (e) { return false; }
  }
  function tone(f, d, type, v, f2) {
    if (!sndOn()) return;
    var t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
    o.type = type || "sine"; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
    g.gain.setValueAtTime(v || .12, t); g.gain.exponentialRampToValueAtTime(.0001, t + d);
    o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + d + .02);
  }
  var PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
  function note(k) { return 392 * Math.pow(2, PENTA[Math.min(PENTA.length - 1, k)] / 12); }
  function vib(ms) { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { } }

  function burst(x, y, hue, n, sp) {
    for (var i = 0; i < n; i++) {
      var a = Math.random() * 6.283, v = (.3 + Math.random()) * sp;
      parts.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - sp * .3, l: 1, hue: hue });
    }
  }
  function drop() {
    if (state === "over") { if (performance.now() - over_t > 450) { sndOn(); reset(); tone(520, .12, "triangle", .08); } return; }
    sndOn(); $("msg").classList.add("off");
    var t = tower[tower.length - 1], r = C.place(t, mv);
    if (r.miss) {
      cuts.push({ x: mv.x, y: mv.i, w: mv.w, vy: 0, vx: mv.dir * 60, rot: 0, vr: mv.dir * 1.2, h: mv.h });
      end(); return;
    }
    var y = mv.i;
    if (r.perfect) {
      streak++; var w = C.grow(t.w, BASE, streak);
      var nx = t.x - (w - t.w) / 2;
      if (nx < 0) nx = 0; if (nx + w > GW) nx = GW - w;
      tower.push({ x: nx, w: w, h: mv.h });
      rings.push({ x: nx + w / 2, y: y, l: 1, hue: mv.h }); flash = .5;
      texts.push({ x: GW / 2, y: y, l: 1, t: TX.perfect + (streak > 1 ? " ×" + streak : ""), hue: mv.h });
      burst(nx + w / 2, y, mv.h, 10 + Math.min(streak, 8) * 2, 150);
      tone(note(streak - 1), .32, "sine", .14); tone(note(streak - 1) * 2, .22, "triangle", .05);
      vib(streak > 3 ? [8, 20, 8] : 10);
    } else {
      streak = 0;
      tower.push({ x: r.block.x, w: r.block.w, h: mv.h });
      if (r.cut) cuts.push({ x: r.cut.x, y: y, w: r.cut.w, vy: 0, vx: (r.cut.x < r.block.x ? -1 : 1) * 70, rot: 0, vr: (r.cut.x < r.block.x ? -1 : 1) * 1.4, h: mv.h });
      shake = 3; tone(150, .14, "triangle", .16, 70); vib(8);
    }
    score++; var s = $("sc"); s.textContent = score; s.classList.add("pop"); setTimeout(function () { s.classList.remove("pop"); }, 110);
    spawn();
  }
  function end() {
    state = "over"; over_t = performance.now(); streak = 0;
    var rec = score > best; if (rec) { best = score; ls("best", best); }
    $("m1").textContent = rec && score > 0 ? TX.rec : TX.over;
    $("m2").textContent = TX.again; $("msg").classList.remove("off");
    clearTimeout(adT); adT = setTimeout(function () { if (state === "over") { $("ad").classList.add("on"); $("adc").classList.add("off"); } }, 900);
    $("bs").textContent = TX.best + " " + best;
    tone(220, .5, "sawtooth", .1, 55); vib([30, 40, 60]); shake = 8;
  }

  var hold = false;
  function press(e) {
    if (e.target && e.target.closest && e.target.closest("#snd,#ad,#adc,#hubb")) return;
    e.preventDefault(); if (hold) return; hold = true; drop();
  }
  cv.addEventListener("pointerdown", press); document.body.addEventListener("pointerdown", press);
  window.addEventListener("pointerup", function () { hold = false; }); window.addEventListener("pointercancel", function () { hold = false; });
  window.addEventListener("keydown", function (e) { if (e.code === "Space" || e.code === "Enter" || e.code === "ArrowDown") { e.preventDefault(); if (!e.repeat) drop(); } });
  $("snd").addEventListener("click", function () {
    soundOn = !soundOn; ls("snd", soundOn ? "1" : "0"); $("snd").textContent = soundOn ? "🔊" : "🔇"; $("snd").classList.toggle("off", !soundOn);
    if (soundOn) { sndOn(); tone(660, .1, "triangle", .08); }
  });
  document.addEventListener("visibilitychange", function () { last = 0; });

  function step(dt) {
    if (state === "play") {
      var sp = (150 + Math.min(score, 60) * 5.2) * C.speed(score) * 1.15;
      mv.x += mv.dir * sp * dt;
      if (mv.x <= 0) { mv.x = 0; mv.dir = 1; } else if (mv.x + mv.w >= GW) { mv.x = GW - mv.w; mv.dir = -1; }
    }
    cuts.forEach(function (c) { c.vy += 1500 * dt; c.y += c.vy * dt / BH; c.x += c.vx * dt; c.rot += c.vr * dt; });
    cuts = cuts.filter(function (c) { return c.y < tower.length + 40; });
    parts.forEach(function (p) { p.x += p.vx * dt; p.y += p.vy * dt / BH; p.vy += 600 * dt; p.l -= dt * 1.6; });
    parts = parts.filter(function (p) { return p.l > 0; });
    texts.forEach(function (t) { t.l -= dt * .9; }); texts = texts.filter(function (t) { return t.l > 0; });
    rings.forEach(function (r) { r.l -= dt * 2.2; }); rings = rings.filter(function (r) { return r.l > 0; });
    shake *= Math.pow(.001, dt); flash *= Math.pow(.02, dt);
    tm += dt; bgAlt += (tower.length - 1 - bgAlt) * Math.min(1, dt * .45);
    camT = Math.max(0, tower.length - 7);
    camY += (camT - camY) * Math.min(1, dt * 5);
  }
  // Положение блока в пикселях экрана: ряд i лежит над землёй
  var GROUND = .78;
  function px(x) { return ox + x * S; }
  function py(i) { return H * GROUND - (i - camY + 1) * BH * S; }
  function block(x, i, w, h, a) {
    var X = px(x), Y = py(i), ww = w * S, hh = BH * S;
    ctx.fillStyle = "hsla(" + h + ",70%,58%," + (a == null ? 1 : a) + ")";
    rr(X, Y, ww, hh - 1, Math.min(7 * S, hh / 3)); ctx.fill();
    ctx.fillStyle = "hsla(" + h + ",85%,75%," + (a == null ? .55 : a * .55) + ")";
    rr(X, Y, ww, Math.max(3, hh * .22), Math.min(7 * S, hh / 3)); ctx.fill();
  }
  function rr(x, y, w, h, r) {
    r = Math.max(0, Math.min(r, h / 2, w / 2));
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function draw() {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    drawBG();
    ctx.save();
    if (shake > .2) ctx.translate((Math.random() - .5) * shake, (Math.random() - .5) * shake);
    tower.forEach(function (b, i) { if (py(i) < H + 40 && py(i) > -60) block(b.x, i, b.w, b.h); });
    if (state === "play") block(mv.x, mv.i, mv.w, mv.h);
    cuts.forEach(function (c) {
      ctx.save(); var cx = px(c.x + c.w / 2), cy = py(c.y) + BH * S / 2; ctx.translate(cx, cy); ctx.rotate(c.rot); ctx.translate(-cx, -cy);
      block(c.x, c.y, c.w, c.h, .9); ctx.restore();
    });
    rings.forEach(function (r) {
      ctx.strokeStyle = "hsla(" + r.hue + ",90%,80%," + r.l * .8 + ")"; ctx.lineWidth = 3 * S;
      var rad = (1 - r.l) * 90 * S + 10; ctx.beginPath(); ctx.ellipse(px(r.x), py(r.y) + BH * S / 2, rad * 1.6, rad * .5, 0, 0, 6.283); ctx.stroke();
    });
    parts.forEach(function (p) { ctx.fillStyle = "hsla(" + p.hue + ",90%,75%," + Math.max(0, p.l) + ")"; ctx.fillRect(px(p.x) - 2, py(p.y), 4, 4); });
    texts.forEach(function (t) {
      ctx.font = "800 " + Math.round(22 * S) + "px -apple-system,Segoe UI,Roboto,sans-serif"; ctx.textAlign = "center";
      ctx.fillStyle = "hsla(" + t.hue + ",90%,85%," + Math.min(1, t.l * 1.6) + ")";
      ctx.fillText(t.t, px(t.x), py(t.y) - (1 - t.l) * 70 * S - 12);
    });
    ctx.restore();
    if (flash > .02) { ctx.fillStyle = "rgba(255,255,255," + flash * .35 + ")"; ctx.fillRect(0, 0, W, H); }
  }

  // ---------- Небо: плавно меняется с высотой ----------
  // Ключевые точки по высоте башни. Между ними всё перетекает без скачков.
  var KF = [
    { a: 0,   t: [212, 62, 40], b: [22, 88, 70],  sun: 1,  cl: 1,  st: .08, mo: 0,  au: 0,  ne: 0,  pl: 0,  mt: 1 },
    { a: 14,  t: [262, 56, 30], b: [338, 78, 56], sun: .9, cl: .85, st: .3, mo: 0,  au: 0,  ne: 0,  pl: 0,  mt: 1 },
    { a: 30,  t: [244, 58, 14], b: [266, 56, 32], sun: 0,  cl: .25, st: .85, mo: .8, au: .15, ne: 0, pl: 0,  mt: .8 },
    { a: 48,  t: [226, 62, 10], b: [172, 62, 24], sun: 0,  cl: 0,  st: 1,  mo: .9, au: 1,  ne: .15, pl: 0,  mt: .35 },
    { a: 68,  t: [256, 62, 8],  b: [286, 56, 22], sun: 0,  cl: 0,  st: 1,  mo: .3, au: .35, ne: .8, pl: .7, mt: 0 },
    { a: 96,  t: [276, 66, 9],  b: [322, 62, 26], sun: 0,  cl: 0,  st: 1,  mo: 0,  au: 0,  ne: 1,  pl: 1,  mt: 0 },
    { a: 130, t: [204, 72, 8],  b: [242, 62, 24], sun: 0,  cl: 0,  st: 1,  mo: 0,  au: 0,  ne: 1,  pl: .6, mt: 0 }
  ];
  var bgAlt = 0, tm = 0, shoot = null, nextShoot = 4;
  function sm(t) { return t * t * (3 - 2 * t); }
  function mixv(p, q, t) { return p + (q - p) * t; }
  function sky(alt) {
    var i = 0; while (i < KF.length - 2 && alt > KF[i + 1].a) i++;
    var A = KF[i], B = KF[i + 1], t = sm(Math.max(0, Math.min(1, (alt - A.a) / (B.a - A.a))));
    var o = { t: [], b: [] };
    for (var k = 0; k < 3; k++) { o.t[k] = mixv(A.t[k], B.t[k], t); o.b[k] = mixv(A.b[k], B.b[k], t); }
    ["sun", "cl", "st", "mo", "au", "ne", "pl", "mt"].forEach(function (n) { o[n] = mixv(A[n], B[n], t); });
    return o;
  }
  function hsl(c, a) { return "hsla(" + c[0].toFixed(1) + "," + c[1].toFixed(1) + "%," + c[2].toFixed(1) + "%," + (a == null ? 1 : a) + ")"; }
  // экранная высота слоя: level — «этаж» в мире, f — параллакс (дальше = меньше двигается)
  function ly(level, f) { return H * GROUND - (level - camY * f + 1) * BH * S; }
  // слой, который появляется у высоты A: там он на доле pos экрана, потом плывёт вниз медленнее башни
  function ly2(pos, A, f) { return H * pos + (camY - A) * f * BH * S; }
  function glow(x, y, r, col, a) {
    var g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, "hsla(" + col + "," + a + ")"); g.addColorStop(1, "hsla(" + col + ",0)");
    ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function rnd(i) { var x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
  function drawBG() {
    var k = sky(bgAlt), u = Math.min(W, H);
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, hsl(k.t)); g.addColorStop(1, hsl(k.b));
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // туманности
    if (k.ne > .02) {
      var nb = [[.25, 340, 80, 55, 1], [.72, 275, 80, 55, 2], [.5, 190, 75, 50, 3]];
      nb.forEach(function (n, j) {
        var x = W * (n[0] + Math.sin(tm * .05 + j * 2) * .06), y = ly2(.2 + j * .22, 62 + j * 16, .22) + Math.cos(tm * .04 + j) * 20 * S;
        glow(x, y, u * (.7 + j * .12), n[1] + "," + n[2] + "%," + n[3] + "%", k.ne * .26);
      });
    }
    // солнце
    if (k.sun > .02) {
      var sx = W * .68, sy = H * (.5 + Math.min(bgAlt, 30) * .0125) - bgAlt * .0;
      glow(sx, sy, u * .75, "34,100%,70%", k.sun * .5);
      ctx.fillStyle = "hsla(42,100%,86%," + k.sun + ")"; ctx.beginPath(); ctx.arc(sx, sy, u * .085, 0, 6.283); ctx.fill();
    }
    // звёзды
    if (k.st > .02) {
      for (var i = 0; i < 70; i++) {
        var f = .12 + rnd(i + 5) * .35, sxx = rnd(i) * W, syy = ((rnd(i + 99) * H * 1.6 + camY * BH * S * f * 2.2) % (H * 1.1)) - H * .05;
        var tw = .55 + .45 * Math.sin(tm * (1 + rnd(i + 3) * 2) + i), sz = (.8 + rnd(i + 17) * 1.8) * (DPR > 1 ? 1 : 1.1);
        ctx.fillStyle = "rgba(255,255,255," + (k.st * tw * (.35 + rnd(i + 8) * .65)) + ")";
        ctx.fillRect(sxx, syy, sz, sz);
      }
    }
    // падающая звезда
    if (k.st > .5 && state !== "over") {
      if (!shoot && tm > nextShoot) { shoot = { x: W * (.3 + Math.random() * .6), y: H * (.05 + Math.random() * .25), l: 1 }; nextShoot = tm + 5 + Math.random() * 7; }
    }
    if (shoot) {
      shoot.l -= .02; shoot.x -= W * .012; shoot.y += H * .006;
      var gg = ctx.createLinearGradient(shoot.x, shoot.y, shoot.x + 80 * S, shoot.y - 40 * S);
      gg.addColorStop(0, "rgba(255,255,255," + shoot.l + ")"); gg.addColorStop(1, "rgba(255,255,255,0)");
      ctx.strokeStyle = gg; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(shoot.x, shoot.y); ctx.lineTo(shoot.x + 80 * S, shoot.y - 40 * S); ctx.stroke();
      if (shoot.l <= 0) shoot = null;
    }
    // луна
    if (k.mo > .02) {
      var mx = W * .24, my = ly2(.2, 33, .4), mr = u * .06;
      glow(mx, my, mr * 5, "215,60%,80%", k.mo * .22);
      ctx.fillStyle = "hsla(48,40%,92%," + k.mo + ")"; ctx.beginPath(); ctx.arc(mx, my, mr, 0, 6.283); ctx.fill();
      ctx.fillStyle = "hsla(230,30%,70%," + k.mo * .28 + ")";
      ctx.beginPath(); ctx.arc(mx - mr * .3, my - mr * .2, mr * .22, 0, 6.283); ctx.arc(mx + mr * .35, my + mr * .3, mr * .16, 0, 6.283); ctx.fill();
    }
    // северное сияние
    if (k.au > .02) {
      for (var r = 0; r < 3; r++) {
        var base = ly2(.22 + r * .06, 50 + r * 4, .55), col = [150, 175, 285][r], aa = k.au * (.34 - r * .07);
        var ag = ctx.createLinearGradient(0, base - 60 * S, 0, base + 190 * S);
        ag.addColorStop(0, "hsla(" + col + ",90%,65%,0)"); ag.addColorStop(.25, "hsla(" + col + ",90%,62%," + aa + ")"); ag.addColorStop(1, "hsla(" + col + ",90%,55%,0)");
        ctx.fillStyle = ag;
        for (var x = 0; x < W; x += 7) {
          var yy = base + Math.sin(x * .011 + tm * .45 + r * 2) * 38 * S + Math.sin(x * .027 + tm * .8 + r) * 14 * S;
          ctx.fillRect(x, yy - 20 * S, 7.5, 210 * S);
        }
      }
    }
    // планеты
    if (k.pl > .02) {
      var px1 = W * .72, py1 = ly2(.3, 76, .45), pr = u * .13;
      ctx.save(); ctx.globalAlpha = k.pl;
      var pg = ctx.createRadialGradient(px1 - pr * .4, py1 - pr * .4, pr * .1, px1, py1, pr);
      pg.addColorStop(0, "hsl(32,85%,70%)"); pg.addColorStop(.6, "hsl(14,70%,48%)"); pg.addColorStop(1, "hsl(300,50%,22%)");
      ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(px1, py1, pr, 0, 6.283); ctx.fill();
      ctx.strokeStyle = "hsla(45,80%,80%,.55)"; ctx.lineWidth = pr * .12; ctx.beginPath(); ctx.ellipse(px1, py1, pr * 1.7, pr * .42, -.35, 0, 6.283); ctx.stroke();
      ctx.beginPath(); ctx.arc(px1, py1, pr, .1, 3.0); ctx.fillStyle = pg; ctx.fill();
      var qx = W * .18, qy = ly2(.22, 98, .4), qr = u * .05, qg = ctx.createRadialGradient(qx - qr * .3, qy - qr * .3, 1, qx, qy, qr);
      qg.addColorStop(0, "hsl(190,80%,75%)"); qg.addColorStop(1, "hsl(220,60%,25%)");
      ctx.fillStyle = qg; ctx.beginPath(); ctx.arc(qx, qy, qr, 0, 6.283); ctx.fill();
      ctx.restore();
    }
    // облака
    if (k.cl > .02) {
      for (var c = 0; c < 7; c++) {
        var cx = ((rnd(c + 40) * W * 1.4 + tm * (5 + c * 1.5)) % (W * 1.4)) - W * .2, cy = ly2(.55, 3 + c * 5.2, .6);
        if (cy < -60 || cy > H + 60) continue;
        var cw = u * (.16 + rnd(c + 7) * .12), warm = bgAlt < 22 ? 30 : 280;
        ctx.fillStyle = "hsla(" + warm + ",70%,88%," + k.cl * .35 + ")";
        for (var q = 0; q < 4; q++) { ctx.beginPath(); ctx.ellipse(cx + (q - 1.5) * cw * .32, cy + (q % 2) * 3 * S, cw * .26, cw * .11, 0, 0, 6.283); ctx.fill(); }
      }
    }
    // горы у земли (уходят вниз, когда башня растёт)
    if (k.mt > .02) {
      for (var L = 0; L < 2; L++) {
        var gb = ly(L ? 0.2 : 1.1, L ? 1 : .7), col2 = [k.b[0] - 10, Math.min(70, k.b[1]), Math.max(6, k.b[2] * (L ? .4 : .62))];
        ctx.fillStyle = hsl(col2, k.mt * (L ? 1 : .8)); ctx.beginPath(); ctx.moveTo(0, H + 4);
        for (var x2 = 0; x2 <= W + 20; x2 += 20) ctx.lineTo(x2, gb - (Math.sin(x2 * .012 + L * 3) * 26 + Math.sin(x2 * .031 + L) * 12 + 36 + L * -10) * S);
        ctx.lineTo(W, H + 4); ctx.closePath(); ctx.fill();
      }
    }
    // земля
    var gy = ly(0, 1) + BH * S;
    if (gy < H) { ctx.fillStyle = "rgba(6,4,18,.55)"; ctx.fillRect(0, gy, W, H - gy); }
  }
  function loop(ts) {
    var dt = last ? Math.min(.05, (ts - last) / 1000) : 0; last = ts;
    step(dt); draw(); requestAnimationFrame(loop);
  }
  reset(); $("m1").textContent = TX.hint; $("m2").textContent = ""; $("msg").classList.remove("off");
  window.__stopka = { fill: function (n) { var t = tower[tower.length - 1]; for (var i = 0; i < n; i++) tower.push({ x: t.x, w: t.w, h: hueOf(tower.length) }); score = tower.length - 1; bgAlt = score; camY = Math.max(0, tower.length - 7); spawn(); $("sc").textContent = score; },  get state() { return state; }, get score() { return score; }, get tower() { return tower; }, get mv() { return mv; }, drop: drop };
  requestAnimationFrame(loop);
  if ("serviceWorker" in navigator && /^http/.test(location.protocol)) navigator.serviceWorker.register("sw.js").catch(function () { });
})();
