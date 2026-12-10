/* ===== مفتاح كارت "كلمة اليوم" =====
   عشان الكارت يرجع زي ما كان: خلي القيمة دي true وبس. الماركب والسكربت بتاعه زي ما هما. */
var SHOW_WORD_OF_DAY = false;
(function () {
  if (SHOW_WORD_OF_DAY) return;
  document.documentElement.classList.add("no-wotd");
})();

/* ===== مفتاح "عمليات البحث الأخيرة" =====
   عشان البلوك يرجع: خلي القيمة دي true وبس. */
var SHOW_RECENT_SEARCHES = false;
(function () {
  if (SHOW_RECENT_SEARCHES) return;
  document.documentElement.classList.add("no-recent");
})();

/* ===== تبرع / Donate — فتح اللوحة + أزرار النسخ ===== */
(function () {
  "use strict";
  var overlay = document.getElementById("donatePanel");
  if (!overlay) return;

  var card = overlay.querySelector(".dn-card");
  var closeBtn = document.getElementById("donateClose");
  var openers = [document.getElementById("donateButton"), document.getElementById("donateMenuBtn")];
  var lastFocus = null;
  var toastEl = null;
  var toastTimer = 0;
  var COPIED = { ar: "تم النسخ", en: "Copied", fr: "Copié", de: "Kopiert" };
  var FAILED = { ar: "تعذّر النسخ — انسخ يدويًا", en: "Copy failed — please copy manually", fr: "Copie impossible", de: "Kopieren fehlgeschlagen" };

  function lang() {
    var l = document.documentElement.lang || "ar";
    return COPIED[l] ? l : "en";
  }

  function open() {
    if (!overlay.hidden) return;
    lastFocus = document.activeElement;
    var drawer = document.getElementById("menuPanel");
    var drawerClose = document.getElementById("menuClose");
    if (drawer && drawer.classList.contains("is-open") && drawerClose) drawerClose.click();
    overlay.hidden = false;
    document.body.classList.add("dn-open");
    window.setTimeout(function () { if (closeBtn) closeBtn.focus(); }, 30);
  }

  function close() {
    if (overlay.hidden) return;
    overlay.hidden = true;
    document.body.classList.remove("dn-open");
    if (lastFocus && typeof lastFocus.focus === "function") lastFocus.focus();
    lastFocus = null;
  }

  function showToast(text) {
    if (!toastEl) {
      toastEl = document.createElement("div");
      toastEl.className = "dn-toast";
      toastEl.setAttribute("role", "status");
      toastEl.setAttribute("aria-live", "polite");
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = text;
    toastEl.classList.add("show");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () { toastEl.classList.remove("show"); }, 1800);
  }

  function mark(btn) {
    btn.classList.add("is-done");
    window.setTimeout(function () { btn.classList.remove("is-done"); }, 1600);
    var sound = document.getElementById("copySound");
    if (sound) { try { sound.currentTime = 0; sound.play().catch(function () {}); } catch (e) {} }
  }

  function legacyCopy(text, done) {
    var area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.top = "-1000px";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    var ok = false;
    try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
    document.body.removeChild(area);
    done(ok);
  }

  function copy(text, btn) {
    var finish = function (ok) {
      if (ok) { mark(btn); showToast(COPIED[lang()]); }
      else showToast(FAILED[lang()]);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        function () { finish(true); },
        function () { legacyCopy(text, finish); }
      );
    } else {
      legacyCopy(text, finish);
    }
  }

  openers.forEach(function (btn) {
    if (!btn) return;
    btn.addEventListener("click", function (event) {
      event.preventDefault();
      open();
    });
  });

  if (closeBtn) closeBtn.addEventListener("click", close);

  overlay.addEventListener("click", function (event) {
    var copyBtn = event.target.closest("[data-copy]");
    if (copyBtn) {
      event.preventDefault();
      copy(copyBtn.getAttribute("data-copy") || "", copyBtn);
      return;
    }
    if (event.target === overlay) close();
  });

  document.addEventListener("keydown", function (event) {
    if (overlay.hidden) return;
    if (event.key === "Escape") { close(); return; }
    if (event.key !== "Tab" || !card) return;
    var items = card.querySelectorAll('a[href],button:not([disabled])');
    if (!items.length) return;
    var first = items[0];
    var last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  });

  /* رابط مباشر: /#donate يفتح اللوحة */
  if (window.location.hash === "#donate") open();
  window.addEventListener("hashchange", function () {
    if (window.location.hash === "#donate") open();
  });
})();
