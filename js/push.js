/* ⲭⱨⲙⲓ — إشعارات الويب (Web Push): تسجيل الجهاز، تشغيل/إيقاف، وشرح الحالة.
   يعمل مع Worker خارجي (PUSH_API) أو مع الخادم المحلي أثناء التجربة (نفس الأصل). */
const PUSH_API = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? "" : "https://khmi-push.abraammerzik56.workers.dev";
const VAPID_PUBLIC = "";        // المفتاح العام في الإنتاج؛ فاضي = يُجلب من /v1/public-key

const STR = {
  ar: {
    title: "خليك أول اللي يعرف",
    intro: "هنبعتلك أول ما نضيف كلمة جديدة أو ينزل تحديث، حتى لو الموقع مقفول.",
    enable: "فعّل الإشعارات",
    disable: "إيقاف الإشعارات",
    on: "الإشعارات مفعّلة",
    onHint: "هيوصلك أي جديد على الموقع زي إشعار أي تطبيق.",
    working: "جاري التشغيل…",
    promptTitle: "خليك أول اللي يعرف",
    promptBody: "هنبعتلك أول ما نضيف كلمة جديدة أو ينزل تحديث، حتى لو الموقع مقفول.",
    later: "مش دلوقتي",
    denied: "الإشعارات مقفولة للموقع من إعدادات المتصفح. دوس على أيقونة القفل جنب عنوان الموقع، واسمح بالإشعارات، وبعدين جرّب تاني.",
    iosInstall: "على الآيفون لازم تضيف الموقع على الشاشة الرئيسية الأول (زر المشاركة ← إضافة إلى الشاشة الرئيسية)، وبعدها تشغّل الإشعارات من هنا.",
    unsupported: "المتصفح ده مش بيدعم الإشعارات.",
    failed: "تعذّر تشغيل الإشعارات. جرّب تاني.",
    off: "تم إيقاف الإشعارات.",
    pushed: "وصلك إشعار جديد",
  },
  en: {
    title: "Be the first to know",
    intro: "We'll message you the moment a new word lands or an update ships, even if the site is closed.",
    enable: "Turn on notifications",
    disable: "Turn off notifications",
    on: "Notifications are on",
    onHint: "You'll get every new post like any app notification.",
    working: "Turning on…",
    promptTitle: "Be the first to know",
    promptBody: "We'll message you the moment a new word lands or an update ships, even if the site is closed.",
    later: "Not now",
    denied: "Notifications are blocked for this site in your browser. Tap the lock icon next to the address, allow notifications, then try again.",
    iosInstall: "On iPhone, add the site to your Home Screen first (Share → Add to Home Screen), then turn notifications on here.",
    unsupported: "This browser doesn't support notifications.",
    failed: "Couldn't turn notifications on. Try again.",
    off: "Notifications turned off.",
    pushed: "New notification",
  },
  fr: {
    title: "Soyez le premier informé",
    intro: "Nous vous écrivons dès qu'un mot est ajouté ou qu'une mise à jour sort, même si le site est fermé.",
    enable: "Activer les notifications",
    disable: "Désactiver",
    on: "Notifications activées",
    onHint: "Vous recevrez chaque nouveauté comme une notification d'application.",
    working: "Activation…",
    promptTitle: "Soyez le premier informé",
    promptBody: "Nous vous écrivons dès qu'un mot est ajouté ou qu'une mise à jour sort, même si le site est fermé.",
    later: "Plus tard",
    denied: "Les notifications sont bloquées pour ce site dans votre navigateur. Touchez l'icône de cadenas à côté de l'adresse, autorisez les notifications, puis réessayez.",
    iosInstall: "Sur iPhone, ajoutez d'abord le site à l'écran d'accueil (Partager → Sur l'écran d'accueil), puis activez les notifications ici.",
    unsupported: "Ce navigateur ne prend pas en charge les notifications.",
    failed: "Impossible d'activer les notifications. Réessayez.",
    off: "Notifications désactivées.",
    pushed: "Nouvelle notification",
  },
  de: {
    title: "Erfahre es als Erster",
    intro: "Wir schreiben dir, sobald ein neues Wort dazukommt oder ein Update erscheint, auch wenn die Seite geschlossen ist.",
    enable: "Benachrichtigungen einschalten",
    disable: "Ausschalten",
    on: "Benachrichtigungen sind an",
    onHint: "Jede Neuigkeit kommt wie eine App-Benachrichtigung an.",
    working: "Wird eingeschaltet…",
    promptTitle: "Erfahre es als Erster",
    promptBody: "Wir schreiben dir, sobald ein neues Wort dazukommt oder ein Update erscheint, auch wenn die Seite geschlossen ist.",
    later: "Später",
    denied: "Benachrichtigungen sind für diese Seite im Browser blockiert. Tippe auf das Schloss neben der Adresse, erlaube Benachrichtigungen und versuche es erneut.",
    iosInstall: "Auf dem iPhone zuerst zum Home-Bildschirm hinzufügen (Teilen → Zum Home-Bildschirm), dann hier einschalten.",
    unsupported: "Dieser Browser unterstützt keine Benachrichtigungen.",
    failed: "Einschalten fehlgeschlagen. Bitte erneut versuchen.",
    off: "Benachrichtigungen ausgeschaltet.",
    pushed: "Neue Benachrichtigung",
  },
};

const lang = () => (document.documentElement.lang || "ar").slice(0, 2);
const tr = (key) => (STR[lang()] || STR.ar)[key] || STR.ar[key] || key;

const supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const isStandalone = window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
/* متصفح جوه تطبيق (فيسبوك لايت، انستجرام، واتساب، ويب فيو...) ميقدرش يشترك، فمفيش داعي لأي طلب إشعارات */
const inAppBrowser = /FBAN|FBAV|FB_IAB|FBIOS|Instagram|Line\/|MicroMessenger|Snapchat|TikTok|musical_ly|Twitter|GSA\/|; wv\)/i.test(navigator.userAgent || "");
const capable = supported && window.isSecureContext && !inAppBrowser && !(isIOS && !isStandalone);

function b64urlToBytes(value) {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (value.length % 4)) % 4);
  const raw = atob(padded);
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

function deviceInfo() {
  const ua = navigator.userAgent;
  const platform = /Android/i.test(ua) ? "Android" : isIOS ? "iOS" : /Windows/i.test(ua) ? "Windows" : /Mac OS X/i.test(ua) ? "macOS" : /Linux/i.test(ua) ? "Linux" : "أخرى";
  const browser = /Edg\//.test(ua) ? "Edge" : /OPR\//.test(ua) ? "Opera" : /Firefox\//.test(ua) ? "Firefox" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "متصفح";
  return { platform, browser, lang: lang(), standalone: isStandalone };
}

async function api(path, body) {
  const response = await fetch(`${PUSH_API}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json().catch(() => ({}));
}

let apiReady = null;
async function probeApi() {
  if (apiReady !== null) return apiReady;
  try {
    const response = await fetch(`${PUSH_API}/v1/public-key`, { cache: "no-store" });
    if (!response.ok) throw new Error("bad status");
    const data = await response.json();
    apiReady = Boolean(data && data.key);
  } catch { apiReady = false; }
  return apiReady;
}

async function registration() {
  if (!supported) return null;
  try {
    const reg = await withTimeout(navigator.serviceWorker.register("sw.js", { scope: "./" }), 6000);
    if (!reg) return null;
    await withTimeout(navigator.serviceWorker.ready, 6000);
    return reg;
  } catch { return null; }
}

async function currentSubscription() {
  const reg = await registration();
  if (!reg) return null;
  try { return await reg.pushManager.getSubscription(); } catch { return null; }
}

async function enablePush() {
  if (!supported) return { ok: false, reason: "unsupported" };
  if (Notification.permission === "denied") return { ok: false, reason: "denied" };
  const permission = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
  if (permission !== "granted") return { ok: false, reason: "denied" };
  const reg = await registration();
  if (!reg) return { ok: false, reason: "failed" };
  let key = VAPID_PUBLIC;
  if (!key) {
    try {
      const response = await fetch(`${PUSH_API}/v1/public-key`, { cache: "no-store" });
      if (!response.ok) throw new Error("bad status");
      key = (await response.json()).key;
    } catch { apiReady = false; return { ok: false, reason: "failed" }; }
  }
  if (!key) return { ok: false, reason: "failed" };
  const work = (async () => {
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64urlToBytes(key) });
    const json = sub.toJSON();
    await api("/v1/subscribe", { endpoint: json.endpoint, keys: json.keys, device: deviceInfo() });
    return { ok: true };
  })();
  const finished = await withTimeout(work, 12000);
  return finished || { ok: false, reason: "failed" };
}

async function disablePush() {
  const reg = await registration();
  const sub = reg ? await reg.pushManager.getSubscription() : null;
  if (sub) {
    try { await api("/v1/unsubscribe", { endpoint: sub.endpoint }); } catch {}
    try { await sub.unsubscribe(); } catch {}
  }
  knownSub = false;
  return { ok: true };
}

/* ---------- الواجهة ---------- */
function card() { return document.getElementById("pushCard"); }

function renderCard(state) {
  const el = card();
  if (!el) return;
  buildCard(el, state);
  /* البطاقة المستقلة (صفحات التحميل) تختفي لما الجهاز يكون مشترك؛ مفتاح الإيقاف يفضل في لوحة الجرس */
  if (el.dataset && el.dataset.standalone === "1") { el.hidden = state === "on"; syncModal(); }
}
function buildCard(el, state) {
  el.hidden = false;
  el.replaceChildren();
  const head = document.createElement("div");
  head.className = "push-head";
  const bell = document.createElement("span");
  bell.className = "push-bell";
  bell.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/></svg>';
  const title = document.createElement("strong");
  title.textContent = tr("title");
  head.append(bell, title);
  el.append(head);

  const note = document.createElement("p");
  note.className = "push-note";

  if (!supported) {
    note.textContent = isIOS && !isStandalone ? tr("iosInstall") : tr("unsupported");
    el.append(note);
    return;
  }
  if (isIOS && !isStandalone) {
    note.textContent = tr("iosInstall");
    el.append(note);
    return;
  }
  if (state === "on") {
    note.textContent = tr("onHint");
    const status = document.createElement("div");
    status.className = "push-status on";
    status.textContent = `✓ ${tr("on")}`;
    const off = document.createElement("button");
    off.type = "button";
    off.className = "push-btn ghost";
    off.textContent = tr("disable");
    off.addEventListener("click", async () => {
      off.disabled = true;
      await disablePush();
      try { localStorage.setItem("khmi-push-on", "0"); } catch {}
      knownSub = false;
      renderCard("off");
      syncPrompt();
    });
    el.append(note, status, off);
    return;
  }
  if (Notification.permission === "denied") {
    note.textContent = tr("denied");
    el.append(note);
    return;
  }
  note.textContent = tr("intro");
  const button = document.createElement("button");
  button.type = "button";
  button.className = "push-btn";
  button.textContent = tr("enable");
  button.addEventListener("click", async () => {
    if (button.disabled) return;
    button.disabled = true;
    button.textContent = tr("working");
    let result;
    try { result = await enablePush(); } catch { result = { ok: false, reason: "failed" }; }
    if (result && result.ok) { knownSub = true; renderCard("on"); hidePrompt(); syncModal(); return; }
    if (result && result.reason === "denied") { renderCard("blocked"); return; }
    /* فشل أو انتهاء وقت: نرجّع الزرار ونقول للمستخدم إيه اللي حصل */
    button.disabled = false;
    button.textContent = tr("enable");
    note.textContent = tr("failed");
  });
  el.append(note, button);
}

/* "مش دلوقتي" = غياب يوم واحد بس، مش إخفاء دايم */
const SNOOZE_KEY = "khmi-push-snooze";
const SNOOZE_MS = 24 * 60 * 60 * 1000;
function snoozed() {
  try { return Number(localStorage.getItem(SNOOZE_KEY) || 0) > Date.now(); } catch { return false; }
}
function snoozeFor() {
  try { localStorage.setItem(SNOOZE_KEY, String(Date.now() + SNOOZE_MS)); } catch {}
}

function showPrompt() {
  if (document.getElementById("pushPrompt")) return;
  const bar = document.createElement("div");
  bar.id = "pushPrompt";
  bar.className = "push-prompt";
  const text = document.createElement("div");
  text.className = "push-prompt-text";
  const strong = document.createElement("strong");
  strong.textContent = tr("promptTitle");
  const small = document.createElement("span");
  small.textContent = tr("promptBody");
  text.append(strong, small);
  const actions = document.createElement("div");
  actions.className = "push-prompt-actions";
  const yes = document.createElement("button");
  yes.type = "button";
  yes.className = "push-btn";
  yes.textContent = tr("enable");
  yes.addEventListener("click", async () => {
    if (yes.disabled) return;
    yes.disabled = true;
    yes.textContent = tr("working");
    let result;
    try { result = await enablePush(); } catch { result = { ok: false, reason: "failed" }; }
    if (result && result.ok) { knownSub = true; renderCard("on"); hidePrompt(); syncModal(); return; }
    yes.disabled = false;
    yes.textContent = tr("enable");
    small.textContent = tr(result && result.reason === "denied" ? "denied" : "failed");
  });
  const no = document.createElement("button");
  no.type = "button";
  no.className = "push-btn ghost";
  no.textContent = tr("later");
  no.addEventListener("click", () => { snoozeFor(); hidePrompt(); });
  /* الإذن مقفول: الشريط بيقول السبب والخطوات بدل ما يستخبى، ومفيش زرار بيوعد بحاجة مش هتحصل */
  if (Notification.permission === "denied") { yes.hidden = true; small.textContent = tr("denied"); }
  actions.append(yes, no);
  bar.append(text, actions);
  document.body.append(bar);
  requestAnimationFrame(() => bar.classList.add("show"));
}

function hidePrompt() {
  const bar = document.getElementById("pushPrompt");
  if (!bar) return;
  bar.classList.remove("show");
  setTimeout(() => bar.remove(), 220);
}

function toast(message) {
  const el = document.createElement("div");
  el.className = "push-toast";
  el.textContent = message;
  document.body.append(el);
  requestAnimationFrame(() => el.classList.add("show"));
  setTimeout(() => { el.classList.remove("show"); setTimeout(() => el.remove(), 250); }, 3200);
}

let knownSub = null;
async function refresh() {
  if (!(await probeApi())) { const el = card(); if (el) el.hidden = true; return null; }
  const sub = await currentSubscription();
  knownSub = Boolean(sub);
  try { localStorage.setItem("khmi-push-on", sub ? "1" : "0"); } catch {}
  if (sub) { try { localStorage.removeItem(WANT_KEY); } catch {} }
  renderCard(sub ? "on" : "off");
  syncPrompt();
  return sub;
}

navigator.serviceWorker?.addEventListener("message", (event) => {
  if (event.data && event.data.type === "khmi-push") {
    toast(tr("pushed"));
    if (typeof window.__khmiReloadNotifications === "function") window.__khmiReloadNotifications();
  }
});

async function start() {
  /* جهاز مش قادر يشترك: مفيش شريط ومفيش مودال، ولا رسالة كمان */
  if (!capable) { hidePrompt(); syncModal(); return; }
  /* الشريط بيتسلّح على طول، وقرار ظهوره في syncPrompt حسب الحالة الحقيقية */
  setTimeout(() => { promptArmed = true; syncPrompt(); }, 5000);
  setTimeout(() => { modalArmed = true; syncModal(); }, 1500);
  if (!(await probeApi())) { const el = card(); if (el) el.hidden = true; return; }
  const sub = await refresh();
  if (!supported || (isIOS && !isStandalone)) return;
  if (sub) return;
  if (Notification.permission === "granted" && wantsPush()) { await primePush(); }
}

/* الشريط الطاير: لغير المشتركين بس، ويختفي طول ما لوحة الجرس مفتوحة عشان م يغطّيش البطاقة اللي جواها */
let promptArmed = false;
function panelOpen() {
  const win = document.getElementById("notificationsWindow");
  if (win && !win.hidden) return true;
  const btn = document.getElementById("notificationsButton");
  return Boolean(btn && btn.getAttribute("aria-expanded") === "true");
}
function syncPrompt() {
  if (!promptArmed) return;
  const el = card();
  if (el && el.dataset.standalone === "1") { hidePrompt(); return; }  /* صفحات التحميل: المودال هو الطلب الوحيد */
  if (!capable) { hidePrompt(); return; }
  if (knownSub === null || knownSub) { hidePrompt(); return; }  /* الحالة الحقيقية من المتصفح، مش فلاج مخزّن */
  if (snoozed()) { hidePrompt(); return; }
  if (panelOpen()) { hidePrompt(); return; }
  showPrompt();
}
document.addEventListener("click", () => { setTimeout(syncPrompt, 60); }, true);
try {
  const win = document.getElementById("notificationsWindow");
  if (win) new MutationObserver(syncPrompt).observe(win, { attributes: true, attributeFilter: ["hidden"] });
  const bell = document.getElementById("notificationsButton");
  if (bell) new MutationObserver(syncPrompt).observe(bell, { attributes: true, attributeFilter: ["aria-expanded"] });
} catch {}

/* ---------- التشغيل من ضغطة زر التحميل ---------- */
const WANT_KEY = "khmi-push-want";

function withTimeout(promise, ms) {
  return Promise.race([Promise.resolve(promise).catch(() => null), new Promise((resolve) => setTimeout(() => resolve(null), ms))]);
}

function wantsPush() {
  try { return localStorage.getItem(WANT_KEY) === "1"; } catch { return false; }
}

/* يطلب الإذن في نفس الليمسة، ولو اتقبل يشترك على طول. لو الصفحة سابت قبل ما يخلص، الفلاج يفضل ويكمّل في الزيارة الجاية */
async function primePush() {
  if (!capable) return false;
  try { localStorage.setItem(WANT_KEY, "1"); } catch {}
  let permission = Notification.permission;
  if (permission === "default") {
    const answer = await withTimeout(Notification.requestPermission(), 6000);
    permission = answer || Notification.permission;
  }
  if (permission !== "granted") { try { localStorage.removeItem(WANT_KEY); } catch {} return false; }
  const result = await withTimeout(enablePush(), 8000);
  if (result && result.ok) {
    try { localStorage.removeItem(WANT_KEY); } catch {}
    try { localStorage.setItem("khmi-push-on", "1"); } catch {}
    knownSub = true;
    renderCard("on");
    syncModal();
    hidePrompt();
    return true;
  }
  return false;
}

/* كل زر تحميل يعدّي من هنا: بنوقف التنقل لحظة، ناخد الإذن، وبعدها نسلّم الضغطة لصفحة التحميل زي ما هي */
function wireDownloadButtons() {
  const selector = window.__KHMI_DL;
  if (!selector || !capable) return;
  document.addEventListener("click", (event) => {
    if (window.__khmiReplay) return;
    const el = event.target && event.target.closest ? event.target.closest(selector) : null;
    if (!el) return;
    if (knownSub || Notification.permission === "denied") return;
    event.preventDefault();
    event.stopImmediatePropagation();
    void (async () => {
      try { await primePush(); } catch {}
      window.__khmiReplay = true;
      try { el.click(); } finally { setTimeout(() => { window.__khmiReplay = false; }, 0); }
    })();
  }, true);
}

/* ---------- مودال متوسّط لصفحات التحميل: البطاقة في النص على خلفية معتمة ---------- */
const MODAL_CSS = `
.push-modal{position:fixed;inset:0;z-index:300;display:grid;place-items:center;padding:18px;
  background:rgba(8,13,26,.58);-webkit-backdrop-filter:blur(5px);backdrop-filter:blur(5px);
  opacity:0;transition:opacity .24s ease}
.push-modal.in{opacity:1}
.push-modal[hidden]{display:none!important}
.push-modal .push-card{margin:0!important;width:min(100%,340px);max-width:340px;
  transform:translateY(12px) scale(.96);transition:transform .28s cubic-bezier(.2,.9,.26,1);
  box-shadow:0 34px 80px -34px rgba(0,0,0,.8),0 2px 6px rgba(0,0,0,.25)}
.push-modal.in .push-card{transform:none}
.push-modal-close{position:absolute;top:16px;inset-inline-end:16px;width:40px;height:40px;border-radius:50%;
  display:grid;place-items:center;padding:0 0 2px;font-size:24px;line-height:1;cursor:pointer;
  border:1px solid rgba(255,255,255,.4);background:rgba(255,255,255,.16);color:#fff}
.push-modal-close:hover{background:rgba(255,255,255,.26)}
`;
let modalArmed = false;
let modalDismissed = false; /* الإغلاق لصفحة العرض الحالية بس، وأي تحميل جديد يرجّع الطلب */
function mountModal() {
  const el = card();
  if (!el || el.dataset.standalone !== "1" || document.getElementById("pushModal")) return;
  const style = document.createElement("style");
  style.textContent = MODAL_CSS;
  document.head.appendChild(style);
  const wrap = document.createElement("div");
  wrap.id = "pushModal";
  wrap.className = "push-modal";
  wrap.hidden = true;
  wrap.setAttribute("role", "dialog");
  wrap.setAttribute("aria-modal", "true");
  const close = document.createElement("button");
  close.type = "button";
  close.className = "push-modal-close";
  close.setAttribute("aria-label", tr("later"));
  close.innerHTML = "&times;";
  el.parentNode.insertBefore(wrap, el);
  wrap.append(close, el);
  const dismiss = () => {
    modalDismissed = true;
    wrap.classList.remove("in");
    setTimeout(() => { wrap.hidden = true; }, 230);
  };
  wrap.addEventListener("click", (event) => { if (event.target === wrap) dismiss(); });
  close.addEventListener("click", dismiss);
  document.addEventListener("keydown", (event) => { if (event.key === "Escape" && !wrap.hidden) dismiss(); });
}
function syncModal() {
  const el = card();
  if (!el || el.dataset.standalone !== "1") return;
  const wrap = document.getElementById("pushModal");
  if (!wrap) return;
  const show = capable && modalArmed && !knownSub && !modalDismissed && el.childElementCount > 0;
  if (show) {
    if (wrap.hidden) {
      wrap.hidden = false;
      el.hidden = false;
      requestAnimationFrame(() => wrap.classList.add("in"));
    }
  } else if (!wrap.hidden) {
    wrap.classList.remove("in");
    wrap.hidden = true;
  }
}

window.__khmiPush = { enable: enablePush, disable: disablePush, refresh, currentSubscription, prime: primePush };
try {
  new MutationObserver(() => { void refresh(); }).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
} catch {}
mountModal();
wireDownloadButtons();
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
else start();
