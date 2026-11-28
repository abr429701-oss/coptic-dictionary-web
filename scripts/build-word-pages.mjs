// يبني صفحات ثابتة لكل كلمة في القاموس + صفحات الحروف + خريطة الموقع.
//   w/<slug>.html       صفحة كلمة واحدة لكل رسم إملائي (id ثابت من data/word_ids.json)
//   w/l-<letter>.html   صفحة حرف: كل الكلمات التي تبدأ به
//   w/index.html        فهرس الحروف
//   w/w.css             تنسيق مشترك لصفحات الكلمات
//   sitemap.xml         كل الصفحات القابلة للفهرسة
//
// التشغيل: node scripts/build-word-pages.mjs data/dictionary.json _site
// لا يعدّل بيانات المصدر ولا أي ملف آخر في _site.

import { readFileSync, writeFileSync, mkdirSync, rmSync } from "node:fs";

const SRC = process.argv[2] || "data/dictionary.json";
const OUT = process.argv[3] || "_site";

const SITE = (process.env.SEO_SITE_URL || "https://copticdictionry.neocities.org").replace(/\/$/, "");
const BASE = (process.env.SEO_BASE_URL || "https://abr429701-oss.github.io/coptic-dictionary-web").replace(/\/$/, "");
const WORDS = `${BASE}/w`;
const BRAND = "ⲭⲏⲙⲓ";
const BRAND_FULL = "ⲭⲏⲙⲓ — القاموس القبطي";
const LOGO = `${BASE}/assets/site-logo-512.png`;

// ---------- أدوات ----------
const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const attr = esc;
const clean = (s) => String(s ?? "").replace(/\s+/gu, " ").trim();
const clip = (s, n) => {
  const t = clean(s);
  if ([...t].length <= n) return t;
  const cut = [...t].slice(0, n - 1).join("");
  return cut.replace(/[\s،,;.\-]+$/u, "") + "…";
};
const arNum = (n) => String(n).replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[d]).replace(/\B(?=(\d{3})+(?!\d))/g, "٬");

// ---------- ترجمة حرفية (Bohairic) للاستخدام في الروابط فقط ----------
const TRANSLIT = {
  "ⲁ": "a", "ⲃ": "b", "ⲅ": "g", "ⲇ": "d", "ⲉ": "e", "ⲍ": "z", "ⲏ": "e", "ⲑ": "th",
  "ⲓ": "i", "ⲕ": "k", "ⲗ": "l", "ⲙ": "m", "ⲛ": "n", "ⲝ": "ks", "ⲟ": "o", "ⲡ": "p",
  "ⲣ": "r", "ⲥ": "s", "ⲧ": "t", "ⲩ": "u", "ⲫ": "f", "ⲭ": "kh", "ⲯ": "ps", "ⲱ": "o",
  "ϣ": "sh", "ϥ": "f", "ϧ": "kh", "ϩ": "h", "ϫ": "j", "ϭ": "c", "ϯ": "ti", "ⲋ": "6", "ⳉ": "x",
};
const MARKS_RE = /[\u0300-\u036f\u2cef-\u2cf1]/gu;
const translit = (text) => {
  const out = [];
  for (const ch of String(text ?? "").normalize("NFC").replace(MARKS_RE, "").toLowerCase()) {
    if (TRANSLIT[ch]) out.push(TRANSLIT[ch]);
    else if (/[a-z0-9]/.test(ch)) out.push(ch);
    else if (/[\s\-_.·]/.test(ch)) out.push("-");
  }
  return out.join("").replace(/-+/g, "-").replace(/^-|-$/g, "") || "word";
};

// أول حرف أساسي (بعد إزالة الحركات)
const baseChar = (text) => {
  const first = [...String(text ?? "").normalize("NFD").replace(MARKS_RE, "")][0] || "";
  return TRANSLIT[first] ? first : "";
};

// ---------- قراءة البيانات ----------
const records = JSON.parse(readFileSync(SRC, "utf8"));

// تجميع الصفوف حسب الرسم الإملائي (id ثابت لكل رسم من data/word_ids.json)
const byWord = new Map();
for (const r of records) {
  const coptic = clean(r.coptic);
  if (!coptic) continue;
  const key = r.id !== undefined && r.id !== "" && r.id !== null ? `id:${r.id}` : `t:${coptic}`;
  let w = byWord.get(key);
  if (!w) byWord.set(key, (w = { key, coptic, id: r.id ?? null, senses: [], seen: new Set() }));
  const sense = {
    meaning: clean(r.meaning),
    en: clean(r.translation_en || r.english),
    fr: clean(r.translation_fr),
    de: clean(r.translation_de),
    greek: clean(r.greek),
    pronunciation: clean(r.pronunciation),
    phonetic: clean(r.phonetic),
    kind: clean(r.kind),
    gender: clean(r.gender),
    origin: clean(r.origin),
    audio: clean(r.audio_url),
  };
  // تجاهل الصفوف الفارغة تمامًا، وتكرار الصف نفسه داخل الكلمة
  if (!sense.meaning && !sense.en && !sense.fr && !sense.de && !sense.greek) continue;
  const sig = [sense.meaning, sense.en, sense.fr, sense.de, sense.greek, sense.kind].join("\u0001");
  if (w.seen.has(sig)) continue;
  w.seen.add(sig);
  w.senses.push(sense);
}

// الكلمات التي فيها معنى واحد على الأقل فقط تُفهرس
const words = [...byWord.values()].filter((w) => w.senses.length > 0);

// روابط فريدة
const usedSlugs = new Set();
for (const w of words) {
  const base = w.id !== null ? `${translit(w.coptic)}-${w.id}` : `${translit(w.coptic)}-t`;
  let slug = base;
  let n = 2;
  while (usedSlugs.has(slug)) slug = `${base}-${n++}`;
  usedSlugs.add(slug);
  w.slug = slug;
}

// الحروف
const letters = new Map();
for (const w of words) {
  const ch = baseChar(w.coptic);
  const key = ch || "*";
  if (!letters.has(key)) letters.set(key, []);
  letters.get(key).push(w);
}
const letterList = [...letters.entries()].map(([ch, list]) => {
  const slug = ch === "*" ? "misc" : `${translit(ch)}-${[...ch][0].codePointAt(0).toString(16)}`;
  list.sort((a, b) => a.coptic.localeCompare(b.coptic, "cop") || a.slug.localeCompare(b.slug));
  return { ch, slug, list, label: ch === "*" ? "رموز وعلامات" : ch };
});
letterList.sort((a, b) => (a.ch === "*" ? 1 : b.ch === "*" ? -1 : a.ch.codePointAt(0) - b.ch.codePointAt(0)));
const letterOf = new Map();
for (const L of letterList) for (let i = 0; i < L.list.length; i++) letterOf.set(L.list[i].slug, { L, i });

// ---------- التنسيق المشترك ----------
const CSS = `@font-face{font-family:'Plex';src:url('../fonts/ibm-plex-sans-arabic-arabic-400-normal.woff2') format('woff2');font-weight:400;font-display:swap}
@font-face{font-family:'Plex';src:url('../fonts/ibm-plex-sans-arabic-arabic-600-normal.woff2') format('woff2');font-weight:600 900;font-display:swap}
@font-face{font-family:'Coptic';src:url('../fonts/noto-sans-coptic-coptic-400-normal.woff2') format('woff2');font-display:swap;unicode-range:U+2C80-2CFF,U+03E2-03EF}
:root{--bg:#f4ecdc;--surface:#fffdf7;--ink:#2c2416;--muted:#6f6450;--faint:#a3967d;--line:rgba(70,52,20,.14);--navy:#20365f;--red:#b54b3c;--gold:#c9a24b}
*{box-sizing:border-box}
body{margin:0;padding:0 18px 40px;background:linear-gradient(180deg,var(--bg),#ece0c9);color:var(--ink);font-family:'Plex',Tahoma,Arial,sans-serif;line-height:1.7}
.wrap{width:min(100%,760px);margin:0 auto}
header.top{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:16px 0;border-bottom:1px solid var(--line)}
.brand{display:flex;align-items:center;gap:10px;color:var(--navy);text-decoration:none;font-weight:700}
.brand img{width:38px;height:38px;border-radius:50%;border:1px solid var(--line);background:var(--surface)}
.brand .cop{font-family:'Coptic',serif;font-size:20px;letter-spacing:1px}
.top a.search{font-size:13px;color:var(--navy);text-decoration:none;border:1px solid var(--line);border-radius:10px;padding:7px 12px;background:var(--surface)}
nav.crumbs{font-size:12px;color:var(--faint);margin:14px 0 0}
nav.crumbs a{color:var(--muted);text-decoration:none}
nav.crumbs span.sep{margin:0 6px}
h1{font-family:'Coptic',serif;font-size:clamp(30px,7vw,46px);line-height:1.25;color:var(--navy);margin:18px 0 4px;letter-spacing:1px;word-break:break-word}
.translit{color:var(--faint);font-family:Arial,sans-serif;font-size:13px;letter-spacing:.5px;margin:0 0 6px}
.pron{margin:0;color:var(--muted);font-style:italic}
.badges{display:flex;flex-wrap:wrap;gap:8px;margin:14px 0 0;padding:0;list-style:none}
.badges li{font-size:12px;font-weight:700;padding:4px 12px;border-radius:999px;background:var(--navy);color:#fff}
.badges li.alt{background:transparent;border:1px solid var(--red);color:var(--red)}
section.senses{margin:22px 0 0}
.sense{background:var(--surface);border:1px solid var(--line);border-radius:16px;padding:16px 18px;margin:0 0 14px}
.sense h2{margin:0 0 10px;font-size:13px;font-weight:700;color:var(--gold);letter-spacing:.5px}
.sense .ar{font-size:20px;font-weight:600;color:var(--ink);margin:0 0 12px}
dl{margin:0;display:grid;grid-template-columns:minmax(84px,110px) minmax(0,1fr);gap:6px 12px;font-size:15px}
dt{color:var(--muted);font-size:13px}
dd{margin:0;color:var(--ink);word-break:break-word}
dd.cop,dd.grk{font-family:'Coptic','Plex',serif;font-size:19px;color:var(--navy)}
dd.grk{font-family:'Plex',serif;font-style:italic;font-size:17px}
audio{width:100%;margin-top:10px}
.actions{display:flex;flex-wrap:wrap;gap:10px;margin:18px 0 0}
.actions a{display:inline-block;padding:11px 18px;border-radius:12px;text-decoration:none;font-weight:700;font-size:14px}
.actions a.primary{background:var(--red);color:#fff}
.actions a.secondary{background:var(--surface);color:var(--navy);border:1px solid var(--line)}
.pager{display:flex;justify-content:space-between;gap:12px;margin:22px 0 0;font-size:14px}
.pager a{color:var(--navy);text-decoration:none;border:1px solid var(--line);border-radius:12px;padding:10px 14px;background:var(--surface)}
.pager span{flex:1}
footer{margin:34px 0 0;padding-top:18px;border-top:1px solid var(--line);color:var(--muted);font-size:13px;text-align:center}
footer p{margin:0 0 8px}
footer a{color:var(--navy)}
ul.words{list-style:none;padding:0;margin:18px 0 0;display:grid;gap:6px}
ul.words li a{display:flex;justify-content:space-between;gap:14px;align-items:baseline;padding:9px 14px;border:1px solid var(--line);border-radius:12px;background:var(--surface);text-decoration:none;color:var(--ink)}
ul.words li a:hover{border-color:var(--navy)}
ul.words .w{font-family:'Coptic',serif;font-size:19px;color:var(--navy)}
ul.words .m{color:var(--muted);font-size:13px;text-align:left;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:55%}
ul.letters{list-style:none;padding:0;margin:18px 0 0;display:flex;flex-wrap:wrap;gap:10px}
ul.letters a{display:flex;align-items:center;gap:8px;padding:10px 14px;border:1px solid var(--line);border-radius:12px;background:var(--surface);text-decoration:none;color:var(--ink)}
ul.letters .l{font-family:'Coptic',serif;font-size:24px;color:var(--navy)}
ul.letters .n{color:var(--faint);font-size:12px}
h1.plain{font-family:'Plex',sans-serif;font-size:clamp(24px,5vw,34px);letter-spacing:0;font-weight:800}
.lede{color:var(--muted);margin:10px 0 0}
`;

const HEAD_COMMON = (o) => `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(o.title)}</title>
<meta name="description" content="${attr(o.description)}">
<link rel="canonical" href="${attr(o.url)}">
<meta name="robots" content="${o.robots || "index, follow, max-image-preview:large"}">
<meta property="og:type" content="${o.ogType || "article"}">
<meta property="og:site_name" content="${attr(BRAND_FULL)}">
<meta property="og:title" content="${attr(o.title)}">
<meta property="og:description" content="${attr(o.description)}">
<meta property="og:url" content="${attr(o.url)}">
<meta property="og:image" content="${attr(LOGO)}">
<meta property="og:locale" content="ar_AR">
<meta name="twitter:card" content="summary">
<meta name="twitter:title" content="${attr(o.title)}">
<meta name="twitter:description" content="${attr(o.description)}">
<meta name="theme-color" content="#f4ecdc">
<link rel="icon" href="../assets/favicon-32.png" sizes="32x32">
<link rel="stylesheet" href="${o.cssHref || "w.css"}">
<script type="application/ld+json">${JSON.stringify(o.jsonld)}</script>
</head>
<body>
<div class="wrap">
<header class="top">
<a class="brand" href="${SITE}/"><img src="../assets/site-logo-192.png" alt="" width="38" height="38"><span class="cop">ⲭⲏⲙⲓ</span><span>القاموس القبطي</span></a>
<a class="search" href="${SITE}/">ابحث في القاموس</a>
</header>
`;

const FOOTER = (total) => `<footer>
<p><strong>ⲭⲏⲙⲓ</strong> — قاموس قبطي بحيري ناطق: ${arNum(total)} كلمة بالعربية والإنجليزية والفرنسية والألمانية واليونانية، مع النطق الصوتي.</p>
<p><a href="${WORDS}/index.html">كل كلمات القاموس</a> · <a href="${SITE}/">الموقع الرئيسي</a></p>
</footer>
</div>
</body>
</html>
`;

const breadcrumbLd = (items) => ({
  "@type": "BreadcrumbList",
  itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, item: it.url })),
});

// ---------- كتابة الملفات ----------
rmSync(`${OUT}/w`, { recursive: true, force: true });
mkdirSync(`${OUT}/w`, { recursive: true });
writeFileSync(`${OUT}/w/w.css`, CSS);

const urls = [];
const total = words.length;

for (const w of words) {
  const { L, i } = letterOf.get(w.slug);
  const first = w.senses[0];
  const arMeanings = w.senses.map((s) => s.meaning).filter(Boolean);
  const enMeanings = w.senses.map((s) => s.en).filter(Boolean);
  const greekAll = w.senses.map((s) => s.greek).filter(Boolean);
  const arLine = arMeanings.slice(0, 3).join("، ");
  const enLine = enMeanings.slice(0, 2).join("; ");

  const gloss = [...w.coptic].length > 20 ? "" : clip(arLine || enLine, 32);
  const title = gloss
    ? `${w.coptic} — ${gloss} | قاموس قبطي عربي`
    : `${w.coptic} | قاموس قبطي عربي — ⲭⲏⲙⲓ`;
  const desc = clip(
    `معنى الكلمة القبطية ${w.coptic}${first.pronunciation ? ` (${first.pronunciation})` : ""}: ${arLine || enLine}` +
      `${enLine ? ` — بالإنجليزية: ${enLine}` : ""}. من قاموس ${BRAND} القبطي الناطق، ${arNum(total)} مدخلًا.`,
    165,
  );

  const url = `${WORDS}/${w.slug}.html`;
  const kinds = [...new Set(w.senses.map((s) => s.kind).filter(Boolean))];
  const genders = [...new Set(w.senses.map((s) => s.gender).filter(Boolean))];
  const origins = [...new Set(w.senses.map((s) => s.origin).filter(Boolean))];
  const audio = w.senses.map((s) => s.audio).find(Boolean);

  const sensesHtml = w.senses
    .map((s, n) => {
      const rows = [];
      if (s.meaning) rows.push(`<dt>المعنى بالعربية</dt><dd class="ar">${esc(s.meaning)}</dd>`);
      if (s.en) rows.push(`<dt>الإنجليزية</dt><dd>${esc(s.en)}</dd>`);
      if (s.fr) rows.push(`<dt>الفرنسية</dt><dd>${esc(s.fr)}</dd>`);
      if (s.de) rows.push(`<dt>الألمانية</dt><dd>${esc(s.de)}</dd>`);
      if (s.greek) rows.push(`<dt>اليونانية</dt><dd class="grk" lang="el">${esc(s.greek)}</dd>`);
      if (s.pronunciation) rows.push(`<dt>النطق</dt><dd>${esc(s.pronunciation)}</dd>`);
      if (s.kind) rows.push(`<dt>النوع</dt><dd>${esc(s.kind)}</dd>`);
      if (s.gender) rows.push(`<dt>الجنس</dt><dd>${esc(s.gender)}</dd>`);
      if (s.origin) rows.push(`<dt>الأصل</dt><dd>${esc(s.origin)}</dd>`);
      const head = w.senses.length > 1 ? `<h2>المعنى ${arNum(n + 1)}</h2>` : `<h2>المعنى</h2>`;
      return `<section class="sense">${head}<dl>${rows.join("")}</dl></section>`;
    })
    .join("\n");

  const audioHtml = audio ? `<section class="sense"><h2>النطق الصوتي</h2><audio controls preload="none" src="${attr(audio)}">لا يدعم متصفحك الصوت.</audio></section>` : "";

  const prev = i > 0 ? L.list[i - 1] : null;
  const next = i < L.list.length - 1 ? L.list[i + 1] : null;
  const pager = `<div class="pager">${prev ? `<a href="${prev.slug}.html" rel="prev">→ ${esc(prev.coptic)}</a>` : "<span></span>"}${next ? `<a href="${next.slug}.html" rel="next">${esc(next.coptic)} ←</a>` : "<span></span>"}</div>`;

  const ld = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "DefinedTerm",
        name: w.coptic,
        url,
        inLanguage: "cop",
        ...(arMeanings.length ? { alternateName: arMeanings.slice(0, 3) } : {}),
        ...(arLine || enLine ? { description: clip([arLine, enLine].filter(Boolean).join(" — "), 300) } : {}),
        inDefinedTermSet: {
          "@type": "DefinedTermSet",
          name: BRAND_FULL,
          url: `${WORDS}/index.html`,
          about: "Bohairic Coptic dictionary",
        },
      },
      breadcrumbLd([
        { name: "ⲭⲏⲙⲓ — القاموس القبطي", url: `${SITE}/` },
        { name: "فهرس الكلمات", url: `${WORDS}/index.html` },
        { name: `حرف ${L.label}`, url: `${WORDS}/l-${L.slug}.html` },
        { name: w.coptic, url },
      ]),
      {
        "@type": "WebPage",
        url,
        name: title,
        inLanguage: "ar",
        isPartOf: { "@type": "WebSite", name: BRAND_FULL, url: `${SITE}/` },
      },
    ],
  };

  const html =
    HEAD_COMMON({ title, description: desc, url, jsonld: ld }) +
    `<nav class="crumbs" aria-label="مسار التصفح"><a href="${SITE}/">الرئيسية</a><span class="sep">/</span><a href="index.html">فهرس الكلمات</a><span class="sep">/</span><a href="l-${L.slug}.html">حرف ${esc(L.label)}</a><span class="sep">/</span><span>${esc(w.coptic)}</span></nav>
<main>
<h1 lang="cop">${esc(w.coptic)}</h1>
<p class="translit" dir="ltr">${esc(translit(w.coptic))}</p>
${first.pronunciation ? `<p class="pron">النطق: ${esc(first.pronunciation)}</p>` : ""}
${kinds.length || genders.length || origins.length ? `<ul class="badges">${kinds.slice(0, 2).map((k) => `<li>${esc(k)}</li>`).join("")}${genders.slice(0, 1).map((g) => `<li class="alt">${esc(g)}</li>`).join("")}${origins.slice(0, 1).map((o) => `<li class="alt">${esc(o)}</li>`).join("")}</ul>` : ""}
<section class="senses">
${sensesHtml}
${audioHtml}
</section>
<div class="actions">
<a class="primary" href="${SITE}/?q=${encodeURIComponent(w.coptic)}">ابحث عن ${esc(w.coptic)} في القاموس</a>
<a class="secondary" href="l-${L.slug}.html">كلمات تبدأ بحرف ${esc(L.label)}</a>
</div>
${pager}
</main>
` +
    FOOTER(total);

  writeFileSync(`${OUT}/w/${w.slug}.html`, html);
  urls.push(url);
}

// صفحات الحروف
for (const L of letterList) {
  const url = `${WORDS}/l-${L.slug}.html`;
  const title = `كلمات قبطية تبدأ بحرف ${L.label} — ${arNum(L.list.length)} كلمة | قاموس ⲭⲏⲙⲓ`;
  const desc = clip(`قائمة ${arNum(L.list.length)} كلمة قبطية تبدأ بحرف ${L.label}، مع المعنى بالعربية والإنجليزية والفرنسية والألمانية والنطق. من قاموس ${BRAND} القبطي.`, 165);
  const ld = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        url,
        name: title,
        inLanguage: "ar",
        isPartOf: { "@type": "WebSite", name: BRAND_FULL, url: `${SITE}/` },
        mainEntity: {
          "@type": "ItemList",
          numberOfItems: L.list.length,
          itemListElement: L.list.slice(0, 100).map((w, n) => ({ "@type": "ListItem", position: n + 1, url: `${WORDS}/${w.slug}.html`, name: w.coptic })),
        },
      },
      breadcrumbLd([
        { name: "ⲭⲏⲙⲓ — القاموس القبطي", url: `${SITE}/` },
        { name: "فهرس الكلمات", url: `${WORDS}/index.html` },
        { name: `حرف ${L.label}`, url },
      ]),
    ],
  };
  const items = L.list
    .map((w) => `<li><a href="${w.slug}.html"><span class="w" lang="cop">${esc(w.coptic)}</span><span class="m">${esc(clip(w.senses[0].meaning || w.senses[0].en || "", 70))}</span></a></li>`)
    .join("\n");
  const html =
    HEAD_COMMON({ title, description: desc, url, jsonld: ld, ogType: "website" }) +
    `<nav class="crumbs" aria-label="مسار التصفح"><a href="${SITE}/">الرئيسية</a><span class="sep">/</span><a href="index.html">فهرس الكلمات</a><span class="sep">/</span><span>حرف ${esc(L.label)}</span></nav>
<main>
<h1 class="plain">كلمات تبدأ بحرف <span lang="cop" style="font-family:'Coptic',serif;color:#20365f">${esc(L.label)}</span></h1>
<p class="lede">${arNum(L.list.length)} كلمة قبطية ${L.ch === "*" ? "تبدأ برموز أو علامات" : "تبدأ بهذا الحرف"}، مرتبة أبجديًا، ولكل كلمة صفحة بالمعاني والنطق.</p>
<ul class="words">
${items}
</ul>
</main>
` +
    FOOTER(total);
  writeFileSync(`${OUT}/w/l-${L.slug}.html`, html);
  urls.push(url);
}

// فهرس الكلمات
{
  const url = `${WORDS}/index.html`;
  const title = `فهرس كلمات القاموس القبطي — ${arNum(total)} كلمة | ⲭⲏⲙⲓ`;
  const desc = clip(`فهرس كامل لكلمات القاموس القبطي: ${arNum(total)} كلمة مرتبة بحسب الحرف الأول، لكل كلمة صفحة بالمعنى العربي والإنجليزي والفرنسي والألماني والنطق.`, 165);
  const ld = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": ["CollectionPage", "DefinedTermSet"],
        url,
        name: title,
        inLanguage: "ar",
        isPartOf: { "@type": "WebSite", name: BRAND_FULL, url: `${SITE}/` },
      },
      breadcrumbLd([
        { name: "ⲭⲏⲙⲓ — القاموس القبطي", url: `${SITE}/` },
        { name: "فهرس الكلمات", url },
      ]),
    ],
  };
  const items = letterList
    .map((L) => `<li><a href="l-${L.slug}.html"><span class="l" lang="cop">${esc(L.label)}</span><span class="n">${arNum(L.list.length)} كلمة</span></a></li>`)
    .join("\n");
  const html =
    HEAD_COMMON({ title, description: desc, url, jsonld: ld, ogType: "website" }) +
    `<nav class="crumbs" aria-label="مسار التصفح"><a href="${SITE}/">الرئيسية</a><span class="sep">/</span><span>فهرس الكلمات</span></nav>
<main>
<h1 class="plain">فهرس كلمات القاموس القبطي</h1>
<p class="lede">${arNum(total)} كلمة قبطية، مرتبة بحسب الحرف الأول. اختر حرفًا لتظهر كل كلماته.</p>
<ul class="letters">
${items}
</ul>
</main>
` +
    FOOTER(total);
  writeFileSync(`${OUT}/w/index.html`, html);
  urls.push(url);
}

// ---------- خريطة الموقع ----------
const homeUrl = `${BASE}/`;
const sitemapUrls = [homeUrl, ...urls];
const xml =
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
  sitemapUrls.map((u) => `  <url><loc>${esc(u)}</loc></url>`).join("\n") +
  `\n</urlset>\n`;
writeFileSync(`${OUT}/sitemap.xml`, xml);

// robots.txt (على نطاق مشروع GitHub Pages لا يُقرأ من الجذر، لكنه لا يضر)
writeFileSync(`${OUT}/robots.txt`, `User-agent: *\nAllow: /\n\nSitemap: ${BASE}/sitemap.xml\n`);

// ---------- فحص ----------
const dup = new Set();
for (const w of words) {
  if (dup.has(w.slug)) throw new Error(`slug مكرر: ${w.slug}`);
  dup.add(w.slug);
}
if (urls.length !== total + letterList.length + 1) throw new Error("عدد الروابط لا يطابق عدد الصفحات");
for (const u of sitemapUrls) if (!/^https:\/\/[^\s"<>]+$/.test(u)) throw new Error(`رابط غير صالح في الخريطة: ${u}`);
if (sitemapUrls.length > 50000) throw new Error("عدد روابط الخريطة يتجاوز 50,000");
if (Buffer.byteLength(xml) > 50 * 1024 * 1024) throw new Error("حجم الخريطة يتجاوز 50 ميجابايت");

console.log(
  `word-pages: words=${total} letters=${letterList.length} pages=${urls.length} sitemap=${sitemapUrls.length} base=${BASE}`,
);
