/* ===== تبرع / Donate — صفحة مستقلة: أزرار النسخ + تبديل اللغة =====
   منطق النسخ منقول من js/donate.js (نفس الرسائل ونفس الـ fallback) لكن بلا لوحة
   عائمة: مفيش فتح/قفل ولا #donate — الأزرار بتشتغل على الصفحة نفسها. */
(function () {
  "use strict";
  var COPIED = { ar: "تم النسخ", en: "Copied", fr: "Copié", de: "Kopiert" };
  var FAILED = { ar: "تعذّر النسخ — انسخ يدويًا", en: "Copy failed — please copy manually", fr: "Copie impossible", de: "Kopieren fehlgeschlagen" };
  var toastEl = null;
  var toastTimer = 0;

  /* ===== تتبّع استخدام صفحة التبرع (beacon خفيف، بلا أي بيانات شخصية) =====
     حدث واحد fire-and-forget لكل زيارة/نقرة/نسخة ناجحة إلى POST /donate-hit
     على وركر البوت (منصة web فقط): لا انتظار، لا إعادة محاولة، لا أي أثر
     مرئي للمستخدم، ولا يُرسَل أي قيمة منسوخة — التفصيل هو اسم الحقل فقط
     (مثل usd_account_number). Content-Type نصي عادي حتى لا يحتاج الطلب
     preflight — العقد يضمن CORS * على الـ POST نفسه فقط. */
  var BEACON_URL = "https://coptic-dictionary-bot.abr429701.workers.dev/donate-hit";

  function beacon(event, detail) {
    try {
      if (typeof fetch !== "function") return;
      var body = { platform: "web", event: event, ts: Date.now() };
      if (detail) body.detail = detail;
      fetch(BEACON_URL, {
        method: "POST",
        headers: { "Content-Type": "text/plain" },
        body: JSON.stringify(body),
        keepalive: true
      }).catch(function () {});
    } catch (e) {}
  }

  /* اسم الحقل فقط من التسمية الإنجليزية الظاهرة (لا القيمة المنسوخة أبدًا):
     usd_account_number ، gbp_sort_code ، eur_iban ، instapay_address … */
  function fieldLabel(btn) {
    try {
      var field = btn.closest ? btn.closest(".dn-field") : null;
      if (!field) return "unknown";
      var en = field.querySelector('.dn-k .dn-l[data-l="en"]');
      var slug = en ? String(en.textContent || "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "") : "";
      var scope = "";
      var card = field.closest(".dn-cc");
      if (card) {
        var cur = card.querySelector(".dn-cur");
        if (cur) scope = String(cur.textContent || "").trim().toLowerCase();
      } else if (field.closest(".dn-route")) {
        scope = "instapay";
      }
      if (slug && scope && slug.indexOf(scope + "_") !== 0) return scope + "_" + slug;
      return slug || scope || "unknown";
    } catch (e) { return "unknown"; }
  }

  function lang() {
    var l = document.documentElement.lang || "ar";
    return COPIED[l] ? l : "en";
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
      if (ok) { mark(btn); showToast(COPIED[lang()]); beacon("copy_click", fieldLabel(btn)); }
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

  function setLang(l) {
    if (!COPIED[l]) l = "ar";
    document.documentElement.lang = l;
    document.documentElement.dir = l === "ar" ? "rtl" : "ltr";
    var bs = document.querySelectorAll(".dn-lang button[data-lang]");
    for (var i = 0; i < bs.length; i++) {
      var on = bs[i].getAttribute("data-lang") === l;
      bs[i].classList.toggle("on", on);
      bs[i].setAttribute("aria-pressed", on ? "true" : "false");
    }
    try { localStorage.setItem("khmi-lang", l); } catch (e) {}
  }

  document.addEventListener("click", function (event) {
    var t = event.target;
    if (!t || !t.closest) return;
    var copyBtn = t.closest("[data-copy]");
    if (copyBtn) {
      event.preventDefault();
      copy(copyBtn.getAttribute("data-copy") || "", copyBtn);
      return;
    }
    /* روابط الدفع: beacon فقط — لا منع ولا تأخير، الرابط يفتح كالمعتاد. */
    if (t.closest('a[href*="ipn.eg"]')) { beacon("instapay_click"); return; }
    if (t.closest('a[href*="ko-fi.com"]')) { beacon("kofi_click"); return; }
    var langBtn = t.closest(".dn-lang button[data-lang]");
    if (langBtn) setLang(langBtn.getAttribute("data-lang"));
  });

  /* نفس لغة الصفحة الرئيسية المحفوظة (khmi-lang) */
  try {
    var saved = localStorage.getItem("khmi-lang");
    if (saved && COPIED[saved]) setLang(saved);
  } catch (e) {}

  beacon("pageview");
})();
