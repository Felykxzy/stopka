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
  var tower, mv, cuts, parts, texts, rings, score, best, streak, state, camY, camT, last, over_t, hue0, shake, flash, soundOn, ac, fresh;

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
    state = "play"; spawn(); $("msg").classList.add("off");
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
    $("bs").textContent = TX.best + " " + best;
    tone(220, .5, "sawtooth", .1, 55); vib([30, 40, 60]); shake = 8;
  }

  var hold = false;
  function press(e) {
    if (e.target && e.target.id === "snd") return;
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
    var hb = (hue0 + score * 3) % 360;
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, "hsl(" + hb + ",55%,16%)"); g.addColorStop(1, "hsl(" + (hb + 50) % 360 + ",60%,30%)");
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.save();
    if (shake > .2) ctx.translate((Math.random() - .5) * shake, (Math.random() - .5) * shake);
    // звёзды, уходящие вниз при подъёме камеры
    ctx.fillStyle = "rgba(255,255,255,.5)";
    for (var k = 0; k < 40; k++) {
      var sx = ((k * 97) % 100) / 100 * W, sy = (((k * 53) % 100) / 100 * H + camY * 14 * (.3 + (k % 3) * .3)) % H;
      ctx.fillRect(sx, sy, 1.5 + k % 2, 1.5 + k % 2);
    }
    // земля
    var gy = py(0) + BH * S;
    if (gy < H) { ctx.fillStyle = "rgba(0,0,0,.28)"; ctx.fillRect(0, gy, W, H - gy); }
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
  function loop(ts) {
    var dt = last ? Math.min(.05, (ts - last) / 1000) : 0; last = ts;
    step(dt); draw(); requestAnimationFrame(loop);
  }
  reset(); $("m1").textContent = TX.hint; $("m2").textContent = ""; $("msg").classList.remove("off");
  window.__stopka = { get state() { return state; }, get score() { return score; }, get tower() { return tower; }, get mv() { return mv; }, drop: drop };
  requestAnimationFrame(loop);
  if ("serviceWorker" in navigator && /^http/.test(location.protocol)) navigator.serviceWorker.register("sw.js").catch(function () { });
})();
