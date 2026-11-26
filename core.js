/* Правила игры без экрана, чтобы их можно было проверить тестами. */
(function (g) {
  "use strict";
  var PERFECT = 4; // допуск в пикселях игрового поля
  // Кладём движущийся блок на башню. Возвращает новый блок, обрезок и признак «идеально».
  function place(top, mv) {
    var d = mv.x - top.x, ad = Math.abs(d);
    if (ad >= top.w) return { miss: true, cut: { x: mv.x, w: mv.w } };
    if (ad <= PERFECT) return { perfect: true, block: { x: top.x, w: top.w }, cut: null };
    var w = top.w - ad;
    var x = d > 0 ? mv.x : top.x;
    var cut = d > 0 ? { x: top.x + top.w, w: ad } : { x: mv.x, w: ad };
    return { block: { x: x, w: w }, cut: cut };
  }
  // Идеальная серия возвращает ширину, но не больше исходной.
  function grow(w, base, streak) {
    if (streak < 3) return w;
    return Math.min(base, w + Math.min(12, 3 + streak));
  }
  function speed(n) { return Math.min(1.9, 0.62 + n * 0.022); }
  g.StopkaCore = { place: place, grow: grow, speed: speed, PERFECT: PERFECT };
  if (typeof module !== "undefined") module.exports = g.StopkaCore;
})(typeof window !== "undefined" ? window : globalThis);
