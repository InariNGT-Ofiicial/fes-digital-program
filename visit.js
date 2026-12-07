/* 访问统计 · 只写不读。
   口径：一个浏览器一枚匿名 vid（localStorage），按北京时间日粒度统计 PV / UV；
   同一会话内每个主视图只记一次，避免来回切换把 PV 刷高。
   只上报 vid / 视图 / 设备类型三项，不采集 IP、UA 原文、位置或任何个人信息。
   上报失败一律静默，绝不影响场刊任何功能。 */
(function () {
  "use strict";
  var KEY = "fes_vid";
  var cloud = (window.WBCloud && window.WBCloud.database) ? window.WBCloud : null;
  if (!cloud) return; /* SDK 未加载（比如离线打开）就整段跳过 */

  function vid() {
    try {
      var v = localStorage.getItem(KEY);
      if (!v || v.length < 8) {
        v = "v" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
        localStorage.setItem(KEY, v);
      }
      return v;
    } catch (e) {
      return "v" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
    }
  }

  function view() {
    var h = String(location.hash || "").replace(/^#/, "").split("/")[0];
    return h || "home";
  }

  function device() {
    try { return window.matchMedia("(max-width: 720px)").matches ? "m" : "d"; }
    catch (e) { return "u"; }
  }

  function send(v) {
    try {
      cloud.database.from("fes_visits").insert({ vid: vid(), view: v, device: device() })
        .then(function () {}).catch(function () {});
    } catch (e) { /* 静默 */ }
  }

  var seen = {};
  function report(force) {
    var v = view();
    if (!force && seen[v]) return;
    seen[v] = 1;
    send(v);
  }

  report(true);
  window.addEventListener("hashchange", function () { report(false); });
  window.addEventListener("pageshow", function (e) { if (e.persisted) report(false); });
})();
