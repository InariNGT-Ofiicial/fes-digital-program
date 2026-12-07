/* 大屏投稿 · 网页直传（需邮箱验证码登录；匿名上传为平台明令禁止的能力，故设登录门槛）。
   依赖 index.html 先加载 WorkBuddy Cloud SDK（CDN 全局 WorkBuddyCloud）。 */
(function () {
  "use strict";
  /* 后端配置来自 cloud.config.js（该文件已被 .gitignore 忽略）。
     仓库只提供 cloud.config.example.js：复制成 cloud.config.js 并填入自己的值。
     没有该文件时，大屏投稿与访问统计自动停用，场刊其余功能完全不受影响。 */
  var CFG = window.FES_CLOUD_CONFIG || null;
  if (!CFG || !CFG.endpoint || !CFG.publishableKey) { window.WBUpload = null; return; }
  var MAX_SIZE = 20 * 1024 * 1024, MAX_COUNT = 5;
  var cloud = null;
  if (window.WorkBuddyCloud && WorkBuddyCloud.createWorkBuddyCloud) {
    try { cloud = WorkBuddyCloud.createWorkBuddyCloud(CFG); }
    catch (e) { cloud = null; }
  }
  if (!cloud) { window.WBUpload = null; return; }
  window.WBCloud = cloud; /* 供 visit.js 复用同一 client，避免二次初始化 */

  var panel = null, challenge = null, files = [];
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function uid() { return (crypto.randomUUID ? crypto.randomUUID() : "u" + Date.now() + Math.random().toString(16).slice(2)); }

  function build() {
    if (panel) return;
    panel = document.createElement("div");
    panel.className = "bs-panel";
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-modal", "true");
    panel.setAttribute("aria-label", "大屏投稿上传");
    panel.innerHTML = '<div class="bs-card"><div class="bs-head"><strong>大屏投稿上传</strong><button type="button" class="bs-close" aria-label="关闭">×</button></div><div class="bs-body"></div></div>';
    document.body.appendChild(panel);
    panel.querySelector(".bs-close").addEventListener("click", close);
    panel.addEventListener("click", function (e) { if (e.target === panel) close(); });
  }
  function close() { if (panel) panel.remove(); panel = null; challenge = null; files = []; }
  function body() { return panel.querySelector(".bs-body"); }
  function msg(text, ok) { var p = document.createElement("p"); p.className = "bs-note" + (ok ? " bs-ok" : " bs-err"); p.textContent = text; return p; }
  function busy(btn, on, label) { btn.disabled = on; btn.textContent = on ? "处理中…" : label; }

  function renderLogin() {
    body().innerHTML =
      '<p class="bs-tip">网页直传需要先登录（用于标记投稿人）。填写邮箱获取验证码即可，无需密码。</p>' +
      '<label class="bs-label">邮箱<input type="email" class="bs-input" id="bs-email" inputmode="email" autocomplete="email" placeholder="you@example.com"></label>' +
      '<button type="button" class="bs-primary" id="bs-send">发送验证码</button>';
    body().querySelector("#bs-send").addEventListener("click", function () {
      var btn = this, input = body().querySelector("#bs-email");
      var email = (input.value || "").trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { var m = msg("请填写有效邮箱地址"); var old = body().querySelector(".bs-note"); if (old) old.remove(); body().insertBefore(m, btn); return; }
      busy(btn, true, "发送验证码");
      cloud.auth.signInWithOtp({ email: email }).then(function (started) {
        if (started.error) throw started.error;
        challenge = started.data;
        renderCode(email);
      }).catch(function (e) {
        busy(btn, false, "发送验证码");
        var old = body().querySelector(".bs-note"); if (old) old.remove();
        body().insertBefore(msg("验证码发送失败：" + ((e && e.message) || "请稍后再试，或改用邮箱投稿")), btn);
      });
    });
  }

  function renderCode(email) {
    body().innerHTML =
      '<p class="bs-tip">验证码已发送到 <b>' + esc(email) + '</b>，请查收邮件。</p>' +
      '<label class="bs-label">验证码<input type="text" class="bs-input" id="bs-code" inputmode="numeric" autocomplete="one-time-code" placeholder="6 位数字"></label>' +
      '<button type="button" class="bs-primary" id="bs-verify">登录并选择图片</button>';
    body().querySelector("#bs-verify").addEventListener("click", function () {
      var btn = this;
      var token = (body().querySelector("#bs-code").value || "").trim();
      if (!token) { var old = body().querySelector(".bs-note"); if (old) old.remove(); body().insertBefore(msg("请输入验证码"), btn); return; }
      if (!challenge || !challenge.verify) { close(); open(); return; }
      busy(btn, true, "登录并选择图片");
      challenge.verify({ token: token }).then(function (res) {
        if (res.error) throw res.error;
        challenge = null;
        renderPick();
      }).catch(function (e) {
        busy(btn, false, "登录并选择图片");
        var old = body().querySelector(".bs-note"); if (old) old.remove();
        body().insertBefore(msg("验证码校验失败：" + ((e && e.message) || "请确认后重试")), btn);
      });
    });
  }

  function renderPick() {
    body().innerHTML =
      '<p class="bs-tip">选择要放映的图片（最多 ' + MAX_COUNT + ' 张，单张不超过 20MB）。</p>' +
      '<input type="file" id="bs-file" accept="image/*" multiple class="bs-file">' +
      '<ul class="bs-list" id="bs-list"></ul>' +
      '<button type="button" class="bs-primary" id="bs-up" disabled>开始上传</button>';
    var input = body().querySelector("#bs-file"), up = body().querySelector("#bs-up"), list = body().querySelector("#bs-list");
    input.addEventListener("change", function () {
      files = Array.prototype.slice.call(input.files || []).filter(function (f) { return f.type && f.type.indexOf("image/") === 0; });
      if (files.length > MAX_COUNT) files = files.slice(0, MAX_COUNT);
      list.innerHTML = files.map(function (f, i) {
        var bad = f.size > MAX_SIZE;
        return '<li data-i="' + i + '"' + (bad ? ' class="bs-bad"' : '') + '>' + esc(f.name) + ' · ' + Math.round(f.size / 1024) + ' KB' + (bad ? ' · 超过 20MB' : '') + '</li>';
      }).join("");
      up.disabled = !files.length || files.some(function (f) { return f.size > MAX_SIZE; });
    });
    up.addEventListener("click", function () { doUpload(up); });
  }

  function doUpload(btn) {
    busy(btn, true, "开始上传");
    cloud.auth.getSession().then(function (res) {
      var session = res && res.data;
      if (!session || !session.user || !session.user.id) { busy(btn, false, "开始上传"); renderLogin(); return; }
      var ext = function (f) { var m = (f.name || "").match(/\.([A-Za-z0-9]{1,5})$/); return (m && m[1].toLowerCase()) || (f.type.split("/")[1] || "jpg").replace("jpeg", "jpg"); };
      var items = files.map(function (f, i) {
        return cloud.storage.upload(
          cloud.storage.userPath(session.user.id, "bigscreen/" + Date.now() + "-" + i + "-" + uid().slice(0, 8) + "." + ext(f)),
          f, { contentType: f.type }
        ).then(function (r) {
          var li = body().querySelector('.bs-list li[data-i="' + i + '"]');
          if (li) li.textContent += r.error ? " · 上传失败" : " · 已上传 ✓";
          return !r.error;
        });
      });
      return Promise.all(items).then(function (oks) {
        busy(btn, false, "开始上传");
        var ok = oks.filter(Boolean).length, fail = oks.length - ok;
        var tip = body().querySelector(".bs-final") || body().appendChild(document.createElement("p"));
        tip.className = "bs-final" + (fail ? " bs-err" : " bs-ok");
        tip.textContent = fail ? ("投稿完成 " + ok + " 张，失败 " + fail + " 张；失败的图片请改用邮箱投稿。") : "投稿成功！放映组收稿后会安排在活动现场大屏放映。";
        if (ok) files = [];
      });
    }).catch(function (e) {
      busy(btn, false, "开始上传");
      var old = body().querySelector(".bs-final"); if (old) old.remove();
      body().appendChild(msg("上传出错：" + ((e && e.message) || "请检查网络后重试，或改用邮箱投稿")));
    });
  }

  window.WBUpload = {
    open: function () { build(); cloud.auth.getSession().then(function (res) { (res && res.data) ? renderPick() : renderLogin(); }).catch(function () { renderLogin(); }); },
    ready: true
  };
})();
