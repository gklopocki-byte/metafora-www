#!/usr/bin/env node
/* PRERENDER – osobne strony dla Google i botów AI (wariant A, Z-261130-05); od 6.12.2026 także wersja angielska (Z-261206-06).
   Uruchamia PRAWDZIWY assets/site.js w bezgłowym Chrome, zapisuje wyrenderowaną treść widoków i składa z niej pliki:
     /projekt/<id>/index.html   – każdy widoczny projekt z assets/projekty.js (bez x:1)
     /pracownia/ /proces/ /woodgood/ /zespol/ /media/ /filmy/ /kontakt/   – widoki stałe
     /404.html, sitemap.xml, llms.txt, blok <noscript> w index.html (linki dla botów bez JS)
     wersja EN (tylko gdy tools/en/config.json: "aktywne": true): /en/index.html, /en/<widok>/, /en/projekt/<id>/, /en/404.html,
       /en/polityka-prywatnosci.html, assets/en-slownik.js; przełącznik PL|EN i hreflang na obu wersjach; sitemap z adresami EN
   Użycie (po każdej synchronizacji galerii):   node tools/obrazy.mjs && node tools/prerender.mjs
     --check        nic nie zapisuje; kończy się kodem 1, gdy strony są nieaktualne wobec projekty.js / warianty.js / site.js / index.html / słownika
     --tylko=<id>   odśwież tylko jeden projekt (bez sitemap/llms; tylko wersja polska)
     --slownik      wersja EN: zbierz wszystkie teksty strony i uzupełnij tools/en/slownik.json (nowe wpisy puste, zmienione polskie teksty -> „nieaktualne”); poza słownikiem nic nie jest zapisywane
     --slownik-plik=<plik>   użyj innego słownika (np. testowego z oznaczeniem „[EN]”)
   Brak tłumaczenia któregokolwiek tekstu EN = lista braków, kod 4 i ŻADEN plik nie jest zapisany (PL też nie). Opis: tools/EN.md
   Wymaga: npm install --prefix tools (puppeteer-core, sharp) oraz Google Chrome (CHROME_PATH, jeśli w innym miejscu).
   Nic nie kasuje: strony projektów, które przestały być widoczne, są PRZENOSZONE do _tymczasowa/_stare/. */
import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { nk, esc as escE, makeTr, trTemplate, trPolityka, loadConfig, loadDict, dictPath, dictJs, dictTsv, dictJson, mergeDict, lintEntry, wordCount } from "./en-lib.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SITE = "https://metaforaarchitekci.pl";
const args = process.argv.slice(2);
const CHECK = args.includes("--check");
const ONLY = (args.find(a => a.startsWith("--tylko=")) || "").slice(8);
const SLOWNIK = args.includes("--slownik");
const DFILE = (args.find(a => a.startsWith("--slownik-plik=")) || "").slice(15) || null;
const T0 = Date.now();
const rd = f => fs.readFileSync(path.join(ROOT, f), "utf8");
const exists = f => fs.existsSync(path.join(ROOT, f));
const sha = s => crypto.createHash("sha1").update(s).digest("hex");
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const pad = n => String(n).padStart(2, "0");
const now = new Date();
const TODAY = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
const STAMP = `${String(now.getFullYear()).slice(2)}${pad(now.getMonth() + 1)}${pad(now.getDate())}${pad(now.getHours())}${pad(now.getMinutes())}`;

/* ── wersja EN: konfiguracja i słownik ── */
const CFG = loadConfig(ROOT);
const EN_ON = !!CFG.aktywne || SLOWNIK;                     // budujemy EN (w trybie --slownik tylko zbieramy teksty)
const SHOW_EN = !!CFG.aktywne;                              // przełącznik i hreflang na stronach
const DICT_F = DFILE ? path.resolve(DFILE) : dictPath(ROOT);
const DICT = EN_ON ? loadDict(DICT_F) : { doc: { pozycje: [], nieaktualne: [] }, map: new Map() };
const dictDocUse = SLOWNIK ? { pozycje: [], nieaktualne: [] } : DICT.doc;      // w trybie zbierania słownik jest pusty, żeby zobaczyć WSZYSTKIE teksty
const trN = makeTr(SLOWNIK ? new Map() : DICT.map);

/* ── blok <noscript> w index.html (znaczniki, żeby skrypt mógł go podmieniać) ── */
const NS_A = "<!--PRERENDER:START-->", NS_B = "<!--PRERENDER:END-->";
const nsRe = new RegExp(NS_A + "[\\s\\S]*?" + NS_B, "g");
const indexRaw = rd("index.html");
/* szablon = index.html bez bloku noscript i bez tego, co sam dopisuje ten skrypt (przełącznik PL|EN, hreflang, og:locale:alternate) – dzięki temu przebieg jest powtarzalny */
const tplClean = h => h.replace(/<!--LANG:START-->[\s\S]*?<!--LANG:END-->/g, "").replace(/\n<link rel="alternate" hreflang="[^"]*" href="[^"]*">/g, "").replace(/\n<meta property="og:locale:alternate" content="[^"]*">/g, "");
const tplIndex = tplClean(indexRaw.replace(nsRe, ""));
const VER = (tplIndex.match(/assets\/site\.js\?v=([0-9a-z]+)/) || [])[1] || "";
const STATE_F = "tools/prerender-stan.json";
const state = exists(STATE_F) ? JSON.parse(rd(STATE_F)) : { wejscie: "", strony: {} };

/* ── dane: lista widocznych projektów (tak samo jak site.js: bez x) ── */
function loadProjects() {
  const sandbox = { window: {} };
  new Function("window", rd("assets/projekty.js"))(sandbox.window);
  return sandbox.window.PROJEKTY.filter(p => !p.x);
}
const visible = loadProjects();
const ids = visible.map(p => p.s);
const SV = { "o-nas": "pracownia", proces: "proces", woodgood: "woodgood", zespol: "zespol", media: "media", filmy: "filmy", kontakt: "kontakt" };
const viewDirs = Object.values(SV);
/* widoki działające pod własnym adresem, ale niewystawiane w sitemap / llms.txt / noscript (treść jest w Mediach) */
const LISTED = Object.entries(SV).filter(([h]) => h !== "filmy");

/* polityka w postaci źródłowej (bez przełącznika i hreflang, które dopisuje ten skrypt) */
const polBase = () => rd("polityka-prywatnosci.html").replace(/<!--LANG:START-->[\s\S]*?<!--LANG:END-->/g, "").replace(/\n<link rel="alternate" hreflang="[^"]*" href="[^"]*">/g, "");
const inputSig = () => sha([rd("assets/projekty.js"), rd("assets/warianty.js"), rd("assets/site.js"), tplIndex, rd("tools/prerender.mjs"), ids.join(","),
  ...(CFG.aktywne ? ["EN", rd("tools/en-lib.mjs"), polBase(), JSON.stringify(DICT.doc.pozycje.map(e => [e.pl, e.en]))] : [])].join("\u0000"));

/* ═══ tryb --check ═══ */
if (CHECK) {
  const problems = [];
  if (state.wejscie !== inputSig()) problems.push("dane wejściowe (projekty.js / warianty.js / site.js / index.html / prerender.mjs" + (CFG.aktywne ? " / słownik EN" : "") + ") zmieniły się od ostatniego prerenderu");
  const missing = ids.filter(id => !exists(`projekt/${id}/index.html`));
  if (missing.length) problems.push(`brak stron projektów: ${missing.join(", ")}`);
  const vm = viewDirs.filter(d => !exists(`${d}/index.html`));
  if (vm.length) problems.push(`brak stron widoków: ${vm.join(", ")}`);
  if (!exists("404.html")) problems.push("brak 404.html");
  if (!exists("sitemap.xml")) problems.push("brak sitemap.xml");
  const have = exists("projekt") ? fs.readdirSync(path.join(ROOT, "projekt"), { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name) : [];
  const orphan = have.filter(d => !ids.includes(d));
  if (orphan.length) problems.push(`strony ukrytych/usuniętych projektów (przeniesie je zwykły przebieg): ${orphan.join(", ")}`);
  if (!indexRaw.includes(NS_A)) problems.push("index.html bez bloku <noscript> (uruchom prerender)");
  if (CFG.aktywne) {
    const empty = DICT.doc.pozycje.filter(e => e.en === "");
    if (empty.length) problems.push(`słownik EN: ${empty.length} pozycji bez tłumaczenia (np. ${empty.slice(0, 3).map(e => "„" + e.pl.slice(0, 40) + "”").join(", ")}) – publikacja EN zatrzymana`);
    const bad = DICT.doc.pozycje.map(e => [e, lintEntry(e)]).filter(x => x[1].length);
    if (bad.length) problems.push(`słownik EN: ${bad.length} pozycji z błędami zapisu (np. ${bad[0][0].id}: ${bad[0][1][0]})`);
    const enMissing = ids.filter(id => !exists(`en/projekt/${id}/index.html`)).concat(viewDirs.filter(d => !exists(`en/${d}/index.html`)), ["en/index.html", "en/404.html", "en/polityka-prywatnosci.html", "assets/en-slownik.js"].filter(f => !exists(f)));
    if (enMissing.length) problems.push(`brak stron EN: ${enMissing.slice(0, 8).join(", ")}${enMissing.length > 8 ? "…" : ""}`);
  }
  if (problems.length) { console.error("PRERENDER NIEAKTUALNY:\n - " + problems.join("\n - ") + "\nUruchom: node tools/prerender.mjs" + (CFG.aktywne ? "  (po uzupełnieniu słownika: node tools/prerender.mjs --slownik)" : "")); process.exit(1); }
  console.log(`PRERENDER AKTUALNY: ${ids.length} projektów + ${viewDirs.length} widoków + 404${CFG.aktywne ? " + wersja EN (" + DICT.doc.pozycje.length + " pozycji słownika)" : ""} (sprawdzono w ${Date.now() - T0} ms)`);
  process.exit(0);
}

/* ═══ serwer statyczny + przeglądarka ═══ */
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css", ".json": "application/json", ".jpg": "image/jpeg", ".webp": "image/webp", ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".txt": "text/plain; charset=utf-8", ".xml": "application/xml", ".mp4": "video/mp4", ".ico": "image/x-icon" };

/* szablon wersji EN: ten sam index.html, <html lang="en">, teksty szablonu ze słownika, słownik przed site.js */
function makeEnTemplate() {
  const { Tt } = trN.mk("szablon strony");
  let h = trTemplate(tplIndex, trN, "szablon strony");
  h = h.replace('<html lang="pl">', '<html lang="en">').replace('content="pl_PL"', 'content="en_US"');
  h = h.replace(/"jobTitle":"architekt"/g, `"jobTitle":${JSON.stringify(Tt("architekt", null, "JSON-LD jobTitle"))}`);
  h = h.replace('href="polityka-prywatnosci.html"', 'href="en/polityka-prywatnosci.html"');
  h = h.replace(/(<script src="assets\/site\.js)/, `<script src="assets/en-slownik.js?v=${VER}"></script>\n$1`);
  if (!/en-slownik\.js/.test(h)) throw new Error("szablon index.html: brak <script …site.js> (nie wstawiono słownika EN)");
  return h;
}
const tplEn = EN_ON ? makeEnTemplate() : "";

const server = http.createServer((req, res) => {
  let u = decodeURIComponent(req.url.split("?")[0]);
  if (u === "/__pre.html") { res.writeHead(200, { "content-type": MIME[".html"] }); return res.end(tplIndex.replace("<body>", '<body data-view="">')); }
  if (u === "/__pre-en.html") { res.writeHead(200, { "content-type": MIME[".html"] }); return res.end(tplEn.replace("<body>", '<body data-view="">')); }
  if (EN_ON && u === "/assets/en-slownik.js") { res.writeHead(200, { "content-type": MIME[".js"] }); return res.end(dictJs(dictDocUse)); }
  if (u.endsWith("/")) u += "index.html";
  const f = path.join(ROOT, u);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end("404"); }
  res.writeHead(200, { "content-type": MIME[path.extname(f)] || "application/octet-stream" });
  fs.createReadStream(f).pipe(res);
});
await new Promise(r => server.listen(0, "127.0.0.1", r));
const PORT = server.address().port;

const { default: puppeteer } = await import("puppeteer-core");
const chromePath = process.env.CHROME_PATH || ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/google-chrome", "/usr/bin/chromium"].find(p => fs.existsSync(p));
if (!chromePath) { console.error("Brak Chrome. Ustaw CHROME_PATH."); process.exit(2); }
const browser = await puppeteer.launch({ executablePath: chromePath, headless: true, args: ["--no-sandbox"] });
const errors = [];
const SEEN = new Map();       // klucz słownika -> Set(miejsca użycia) – ze wszystkich stron (przeglądarka + Node)
const MISS = new Set();       // teksty bez tłumaczenia (wersja EN)

async function capture(hash, n, lang = "pl") {
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900 });
  await page.setRequestInterception(true);
  page.on("request", rq => ["image", "media", "font", "stylesheet"].includes(rq.resourceType()) ? rq.abort() : rq.continue());
  page.on("pageerror", e => errors.push(`${lang}:${hash}: ${e.message}`));
  page.on("console", m => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) errors.push(`${lang}:${hash}: ${m.text()}`); });
  await page.evaluateOnNewDocument(() => {
    window.__cap = {};
    const d = Object.getOwnPropertyDescriptor(Element.prototype, "innerHTML");
    Object.defineProperty(Element.prototype, "innerHTML", { get: d.get, configurable: true, set(v) { if (["view", "nav", "mnavL", "footG"].includes(this.id)) window.__cap[this.id] = v; return d.set.call(this, v); } });
  });
  await page.goto(`http://127.0.0.1:${PORT}/${lang === "en" ? "__pre-en" : "__pre"}.html?n=${n}#${hash}`, { waitUntil: "domcontentloaded" });
  const out = await page.evaluate(() => {
    const M = window.__metafora, cap = window.__cap;
    const map = html => { const t = document.createElement("template"); t.innerHTML = html; t.content.querySelectorAll('a[href^="#"]').forEach(a => { if (a.getAttribute("href") !== "#main") a.setAttribute("href", M.staticHref(a.getAttribute("href"))); }); return t.innerHTML; };
    const v = document.createElement("div"); v.innerHTML = cap.view || "";
    const ps = [...v.querySelectorAll("p")].map(p => p.textContent.replace(/\s+/g, " ").trim()).filter(t => t.length > 60 && !t.endsWith("↗"));
    return {
      view: map(cap.view || ""), nav: map(cap.nav || ""), mnavL: map(cap.mnavL || ""), footG: map(cap.footG || ""),
      title: document.title, desc: (document.querySelector('meta[name="description"]') || {}).content || "",
      h1: (v.querySelector("h1") || {}).textContent || "", firstP: ps[0] || "", bodyCls: document.body.classList.contains("hero-on") ? "hero-on" : "",
      dl: [...v.querySelectorAll(".p-dl > div")].map(d => [d.querySelector("dt").textContent, d.querySelector("dd").innerHTML.replace(/<br\s*\/?>/g, "\n").replace(/<[^>]+>/g, "")]),
      imgs: v.querySelectorAll("img").length, SV: M.SV, lab: M.lab,
      proj: M.P.map(p => ({ s: p.s, t: p.t, k: p.k, D: p.D, T: p.T, typ: p.typ, w: p.w, y: p.y, c: p.img[0][0], st: p.st })),
      wm: window.WARIANTY || {},
      dn: Object.fromEntries([...document.querySelectorAll("#nav>ul>li>ul.sub a")].map(a => [a.getAttribute("href").slice(1), a.textContent])),
      tr: window.__tr ? { seen: [...window.__tr.seen].map(([k, s]) => [k, [...s]]), miss: [...window.__tr.miss] } : null,
    };
  });
  await page.close();
  if (out.tr) { for (const [k, c] of out.tr.seen) { let g = SEEN.get(k); if (!g) SEEN.set(k, g = new Set()); c.forEach(x => g.add(x)); } out.tr.miss.forEach(k => MISS.add(k)); }
  return out;
}

/* ═══ składanie strony ═══ */
const abs = u => SITE + u;
const clip = (s, n) => { s = s.replace(/\s+/g, " ").trim(); if (s.length <= n) return s; const c = s.slice(0, n - 1); return c.slice(0, c.lastIndexOf(" ") > n * 0.6 ? c.lastIndexOf(" ") : n - 1).replace(/[,;:–-]\s*$/, "") + "…"; };
const sub = (html, re, to) => { if (!re.test(html)) throw new Error("szablon index.html: brak " + re); return html.replace(re, to); };
/* przełącznik PL | EN w górnym menu (wstawiany tylko, gdy wersja EN jest aktywna); site.js poprawia adresy przy zmianie widoku */
const langNav = (alt, cur) => `<nav class="lang" id="lang" aria-label="Język / Language"><a href="${alt.pl}" lang="pl" hreflang="pl" data-l="pl" title="Polski"${cur === "pl" ? ' aria-current="true"' : ""}>PL</a><a href="${alt.en}" lang="en" hreflang="en" data-l="en" title="English"${cur === "en" ? ' aria-current="true"' : ""}>EN</a></nav>`;

function build(tpl, m) {
  const L = m.lang || "pl", pfx = L === "en" ? "/en" : "";
  let h = tpl;
  if (m.dataView !== null) h = h.replace(/href="#start"/g, `href="${pfx}/"`);
  h = sub(h, /<title>[\s\S]*?<\/title>/, `<title>${esc(m.title)}</title>`);
  h = sub(h, /<meta name="description" content="[^"]*">/, `<meta name="description" content="${esc(clip(m.desc, 160))}">`);
  h = sub(h, /<meta property="og:title" content="[^"]*">/, `<meta property="og:title" content="${esc(m.title)}">`);
  h = sub(h, /<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="${esc(m.ogDesc || m.desc)}">`);
  if (m.url) {
    h = sub(h, /<meta property="og:url" content="[^"]*">/, `<meta property="og:url" content="${m.url}">`);
    h = sub(h, /<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="${m.url}">` + (SHOW_EN && m.alt ? `\n<link rel="alternate" hreflang="pl" href="${m.alt.plAbs}">\n<link rel="alternate" hreflang="en" href="${m.alt.enAbs}">\n<link rel="alternate" hreflang="x-default" href="${m.alt.plAbs}">` : ""));
    if (L === "en" && SHOW_EN || SHOW_EN && m.alt) h = sub(h, /(<meta property="og:locale" content="[^"]*">)/, `$1\n<meta property="og:locale:alternate" content="${L === "en" ? "pl_PL" : "en_US"}">`);
  } else { // 404: bez canonical i og:url
    h = sub(h, /<meta property="og:url" content="[^"]*">\n/, "");
    h = sub(h, /<link rel="canonical" href="[^"]*">\n/, "");
  }
  if (m.img) {
    h = sub(h, /<meta property="og:image" content="[^"]*">/, `<meta property="og:image" content="${m.img.url}">`);
    h = sub(h, /<meta property="og:image:width" content="[^"]*">/, `<meta property="og:image:width" content="${m.img.w}">`);
    h = sub(h, /<meta property="og:image:height" content="[^"]*">/, `<meta property="og:image:height" content="${m.img.h}">`);
    h = sub(h, /<meta property="og:image:alt" content="[^"]*">/, `<meta property="og:image:alt" content="${esc(m.img.alt)}">`);
  }
  const imgUrl = m.img ? m.img.url : (h.match(/<meta property="og:image" content="([^"]*)">/) || [])[1];
  h = sub(h, /<meta name="twitter:card" content="[^"]*">/, `<meta name="twitter:card" content="summary_large_image">\n<meta name="twitter:title" content="${esc(m.title)}">\n<meta name="twitter:description" content="${esc(clip(m.ogDesc || m.desc, 200))}">\n<meta name="twitter:image" content="${imgUrl}">`);
  if (m.robots) h = /<meta name="robots" content="[^"]*">/.test(h) ? h.replace(/<meta name="robots" content="[^"]*">/, `<meta name="robots" content="${m.robots}">`) : sub(h, /<\/title>/, `</title>\n<meta name="robots" content="${m.robots}">`); /* 6.12: szablon bez noindex – 404 dostaje znacznik */
  if (m.jsonld) h = sub(h, /<\/head>/, `<script type="application/ld+json">${JSON.stringify(m.jsonld).replace(/</g, "\\u003c")}</script>\n</head>`);
  if (m.dataView !== null) h = sub(h, /<body>/, `<body${m.bodyCls ? ` class="${m.bodyCls}"` : ""} data-view="${esc(m.dataView)}">`);
  h = sub(h, /(<nav class="nav" id="nav" aria-label="[^"]*">)<\/nav>/, `$1${m.nav}</nav>`);
  h = sub(h, /<div id="mnavL"><\/div>/, `<div id="mnavL">${m.mnavL}</div>`);
  h = sub(h, /<div class="in" id="view"><\/div>/, `<div class="in" id="view">${m.view}</div>`);
  h = sub(h, /<div class="foot-g" id="footG"><\/div>/, `<div class="foot-g" id="footG">${m.footG}</div>`);
  if (SHOW_EN) h = sub(h, /<div class="hdr-r">/, `<div class="hdr-r">${langNav(m.alt ? { pl: m.alt.pl, en: m.alt.en } : { pl: "/", en: "/en/" }, L)}`);
  // adresy względne szablonu → bezwzględne od korzenia (bez <base>)
  h = h.replace(/\b(href|src)="(?![a-z][a-z0-9+.-]*:|\/|#)([^"]*)"/gi, '$1="/$2"');
  return h;
}

const lintRel = (html, where) => {
  const bad = html.match(/\b(?:href|src|poster|data-th|srcset)="(?!https?:|mailto:|tel:|\/|#|data:)[^"]+"/g);
  if (bad) throw new Error(`${where}: adresy względne w statycznym HTML: ${[...new Set(bad)].slice(0, 5).join(" | ")}`);
};
const bread = items => ({ "@type": "BreadcrumbList", itemListElement: items.map(([name, url], i) => ({ "@type": "ListItem", position: i + 1, name, item: url })) });
const ORG = { "@type": "Organization", name: "Metafora Architekci Sp. z o.o.", url: SITE + "/" };

/* zapis dopiero po wszystkich kontrolach (kolejka) – przy braku tłumaczenia nic nie powstaje */
const QUEUE = [];
const written = [], unchanged = [];
function writePage(rel, html) { QUEUE.push([rel, html]); }
function flushQueue() {
  for (const [rel, html] of QUEUE) {
    const f = path.join(ROOT, rel);
    fs.mkdirSync(path.dirname(f), { recursive: true });
    if (fs.existsSync(f) && fs.readFileSync(f, "utf8") === html) { unchanged.push(rel); continue; }
    fs.writeFileSync(f, html); written.push(rel);
  }
}
const pageInfo = {};   // url → {hash(treści), h1, rel}
function touch(url, html) {
  const h = sha(html), old = state.strony[url];
  state.strony[url] = { hash: h, lastmod: old && old.hash === h ? old.lastmod : TODAY };
}

/* odpowiedniki PL/EN tej samej podstrony */
const plPath = p => p;                                   // np. "/projekt/x/" lub "/"
const enPath = p => "/en" + p;
const altOf = p => SHOW_EN ? { pl: plPath(p), en: enPath(p), plAbs: SITE + plPath(p), enAbs: SITE + enPath(p) } : null;

/* ═══ przebieg ═══ */
let projData = null, projPL = null;
const LANGS = SLOWNIK ? ["en"] : (CFG.aktywne ? ["pl", "en"] : ["pl"]);
const PAGES = [];   // { lang, kind, path (adres bez /en), url, title, h1 }
const shells = {};
let n = 0;

for (const lang of LANGS) {
  const en = lang === "en", pfx = en ? "/en" : "", tpl = en ? tplEn : tplIndex;
  const { T: TN, Tt: TTn } = en ? trN.mk("prerender") : { T: s => s, Tt: s => s };
  const targets = [];
  for (const [hash, dir] of Object.entries(SV)) targets.push({ kind: "view", hash, dir });
  for (const id of ids) targets.push({ kind: "proj", hash: "p-" + id, id });
  if (SLOWNIK) { /* dodatkowe widoki do zebrania tekstów: wszystkie filtry, Indeks i strona główna */
    targets.unshift({ kind: "extra", hash: "start" }, { kind: "extra", hash: "prace" }, { kind: "extra", hash: "indeks" });
    for (const d of ["architektura", "wnetrza", "design", "grafika", "sztuka"]) targets.push({ kind: "extra", hash: "prace/" + d }, { kind: "extra", hash: "indeks/" + d });
    for (const t of ["domy", "mieszkaniowe", "przemysl", "mieszkalne", "hotelowe", "biura", "meble", "oswietlenie", "produkt", "branding", "identyfikacja", "plakat", "druk", "malarstwo", "fotografia", "scenografia"]) targets.push({ kind: "extra", hash: "prace/x/" + t });
  }
  let startCap = null;
  for (const t of targets) {
    if (ONLY && !(t.kind === "proj" && t.id === ONLY) || (ONLY && en)) continue;
    const c = await capture(t.hash, ++n, lang);
    if (t.hash === "start") startCap = c;
    if (t.kind === "extra") continue;
    if (!c.h1) throw new Error(`${lang}:${t.hash}: brak <h1> w wyrenderowanej treści`);
    if (!c.view || c.view.length < 500) throw new Error(`${lang}:${t.hash}: pusta treść`);
    shells[lang] = shells[lang] || { nav: c.nav, mnavL: c.mnavL, footG: c.footG, lab: c.lab };
    projData = c.proj; if (!en) projPL = c.proj;
    const base = { nav: c.nav, mnavL: c.mnavL, footG: c.footG, view: c.view, bodyCls: c.bodyCls, dataView: t.hash, lang };
    if (t.kind === "proj") {
      const p = c.proj.find(x => x.s === t.id), pth = `/projekt/${t.id}/`, url = `${SITE}${pfx}${pth}`;
      const nn = pad(p.c), dim = (c.wm[t.id] || {})[nn] || [1672, 941];
      const imgUrl = `${SITE}/p/${t.id}/${nn}.jpg`;
      const au = (c.dl.find(r => r[0] === c.lab.au) || [0, ""])[1];
      const creators = au.split(/\s*[,;\n·]\s*|\s+(?:i|and)\s+/).map(x => x.trim()).map(x => x.replace(/[\u00a0\u2011]/g, m => m === "\u2011" ? "-" : " ").trim()).filter(x => x.length > 3).map(x => { const r = x.match(/^(architekt|architect|arch\.|inż\.|projektant|designer)\s+(.+)$/i); return r ? { "@type": "Person", name: r[2], jobTitle: r[1].replace(/^arch\.$/i, "architekt") } : { "@type": "Person", name: x }; });
      const kind = (c.dl.find(r => r[0] === c.lab.typ) || [0, p.typ || ""])[1];
      const year = (String(p.y || "").match(/\d{4}/g) || []).pop();
      const graph = [{
        "@type": "CreativeWork", "@id": url + "#projekt", name: p.t, url, inLanguage: lang, description: clip(c.desc, 200),
        image: imgUrl, ...(year ? { dateCreated: year } : {}), ...(kind ? { about: kind } : {}),
        ...(p.w ? { contentLocation: { "@type": "Place", name: p.w } } : {}),
        creator: creators.length ? (creators.length === 1 ? creators[0] : creators) : { "@type": "Organization", name: "Metafora Architekci" },
        publisher: ORG, mainEntityOfPage: url,
      }, bread([["Metafora Architekci", SITE + pfx + "/"], [TTn("Prace", null, "JSON-LD"), SITE + pfx + "/#prace"], [p.t, url]])];
      const html = build(tpl, { ...base, title: c.title, desc: c.desc, ogDesc: clip(c.desc, 200), url, alt: altOf(pth), img: { url: imgUrl, w: dim[0], h: dim[1], alt: `${p.t} – Metafora Architekci` }, jsonld: { "@context": "https://schema.org", "@graph": graph } });
      lintRel(html, t.hash);
      const rel = `${en ? "en/" : ""}projekt/${t.id}/index.html`;
      writePage(rel, html); touch(url, html); pageInfo[url] = { rel, h1: c.h1, title: p.t, kind: "proj", lang }; PAGES.push({ lang, kind: "proj", path: pth, url });
    } else {
      const pth = `/${t.dir}/`, url = `${SITE}${pfx}${pth}`;
      const desc = c.firstP ? clip(c.firstP, 300) : c.desc;
      const graph = [{ "@type": t.hash === "kontakt" ? "ContactPage" : "WebPage", "@id": url + "#strona", name: c.title, url, inLanguage: lang, description: clip(desc, 300), isPartOf: { "@type": "WebSite", name: "Metafora Architekci", url: SITE + pfx + "/" }, publisher: ORG },
        bread([["Metafora Architekci", SITE + pfx + "/"], [c.h1, url]])];
      const html = build(tpl, { ...base, title: c.title, desc, ogDesc: clip(desc, 300), url, alt: altOf(pth), jsonld: { "@context": "https://schema.org", "@graph": graph } });
      lintRel(html, t.hash);
      const rel = `${en ? "en/" : ""}${t.dir}/index.html`;
      writePage(rel, html); touch(url, html); pageInfo[url] = { rel, h1: c.h1, title: c.title, kind: "view", lang }; PAGES.push({ lang, kind: "view", path: pth, url, hash: t.hash });
    }
  }
  if (ONLY) continue;

  /* ── 404 ── */
  const sh = shells[lang];
  const links = [["/", TTn("Strona główna", null, "404")], ["/#prace", TTn("Prace", null, "404")], ["/#indeks", TTn("Indeks", null, "404")], ["/pracownia/", TTn("Pracownia", null, "404")], ["/kontakt/", TTn("Kontakt", null, "404")]];
  const v404 = `<div class="pg-h"><h1>${TN("Nie znaleziono strony", null, "404")}</h1></div><div class="pg-b"><p>${TN("Tego adresu nie ma na stronie albo został zmieniony. Wróć na stronę główną lub przejdź do jednej z podstron:", null, "404")}</p><p>${links.map(([u, t]) => `<a href="${pfx}${u}">${esc(t)}</a>`).join(" · ")}</p></div>`;
  const h404 = build(tpl, { ...sh, view: v404, title: TTn("Nie znaleziono strony", null, "404") + " · Metafora Architekci", desc: TTn("Nie znaleziono strony. Wróć na stronę główną Metafora Architekci lub przejdź do prac, pracowni albo kontaktu.", null, "404"), robots: "noindex,nofollow", url: null, bodyCls: "", dataView: "404", lang, alt: SHOW_EN ? { pl: "/", en: "/en/" } : null });
  lintRel(h404, "404");
  writePage(`${en ? "en/" : ""}404.html`, h404);

  if (en) {
    /* ── strona główna EN (SPA /en/ z blokiem noscript) ── */
    const c = startCap || await capture("start", ++n, "en");
    const labels = Object.fromEntries(Object.entries(SV).map(([h, d]) => [h, TTn({ "o-nas": "Pracownia", proces: "Proces", woodgood: "WoodGood", zespol: "Zespół", media: "Media", filmy: "Filmy", kontakt: "Kontakt" }[h], null, "noscript")]));
    const byD = {};
    for (const p of projData || []) (byD[p.D || "inne"] = byD[p.D || "inne"] || []).push(p);
    const dzN = { architektura: "Architektura", wnetrza: "Wnętrza", design: "Design", grafika: "Grafika", sztuka: "Sztuka" };
    const nsEn = `${NS_A}<noscript><div class="pg-h"><h1>${esc(TTn("Metafora Architekci – pracownia architektoniczna, Wrocław", null, "meta"))}</h1></div><div class="pg-b"><p>${esc(TTn("Projektujemy domy jednorodzinne, wnętrza, zabudowę mieszkaniową, budynki usługowe i produkty; specjalizujemy się w budynkach z drewna CLT. Strona wymaga włączonego JavaScriptu – poniżej bezpośrednie adresy podstron.", null, "noscript"))}</p>` +
      `<p>${LISTED.map(([h, d]) => `<a href="/en/${d}/">${esc(labels[h])}</a>`).join(" · ")}</p>` +
      Object.entries(byD).map(([d, l]) => `<h2>${esc(TTn(dzN[d] || d, null, "noscript"))}</h2><ul>${l.map(p => `<li><a href="/en/projekt/${p.s}/">${esc(p.t)}</a></li>`).join("")}</ul>`).join("") +
      `<p>${esc(TTn("Kontakt", null, "noscript"))}: <a href="mailto:biuro@metaforaarchitekci.pl">biuro@metaforaarchitekci.pl</a>, <a href="tel:+48606355220">+48 606 355 220</a>, ${TN("ul. Legnicka 55/10, 54-203 Wrocław", null, "=adres")}.</p></div></noscript>${NS_B}`;
    const url = SITE + "/en/";
    const desc = c.desc, title = c.title;
    const graph = [{ "@type": "WebPage", "@id": url + "#strona", name: title, url, inLanguage: "en", description: clip(desc, 300), isPartOf: { "@type": "WebSite", name: "Metafora Architekci", url, inLanguage: "en" }, publisher: ORG }];
    const hEn0 = build(tplEn, { nav: "", mnavL: "", footG: "", view: "", title, desc, ogDesc: desc, url, lang: "en", dataView: null, alt: altOf("/"), jsonld: { "@context": "https://schema.org", "@graph": graph } });
    const hEn = sub(hEn0, /<div class="in" id="view"><\/div>/, `<div class="in" id="view">${nsEn}</div>`);
    lintRel(hEn, "en/index");
    writePage("en/index.html", hEn); touch(url, hEn); pageInfo[url] = { rel: "en/index.html", h1: title, title, kind: "home", lang }; PAGES.push({ lang, kind: "home", path: "/", url });

    /* ── polityka prywatności EN (z polityka-prywatnosci.html) ── */
    let pol = trPolityka(polBase(), trN);
    pol = pol.replace('<html lang="pl">', '<html lang="en">').replace(/(href|src)="(?!https?:|mailto:|tel:|\/|#|data:)([^"]*)"/g, (m, a, v) => `${a}="/${v === "index.html" ? "en/" : v}"`).replace(/url\((fonts\/[^)]*)\)/g, "url(/$1)");
    const purl = SITE + "/en/polityka-prywatnosci.html";
    if (SHOW_EN) pol = pol.replace(/<\/title>/, `</title>\n<link rel="alternate" hreflang="pl" href="${SITE}/polityka-prywatnosci.html">\n<link rel="alternate" hreflang="en" href="${purl}">\n<link rel="alternate" hreflang="x-default" href="${SITE}/polityka-prywatnosci.html">\n<link rel="canonical" href="${purl}">`);
    pol = pol.replace(/<\/head>/, `<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@type": "WebPage", name: (pol.match(/<title>([^<]*)<\/title>/) || [])[1], url: purl, inLanguage: "en", isPartOf: { "@type": "WebSite", name: "Metafora Architekci", url: SITE + "/en/" } }).replace(/</g, "\\u003c")}</script>\n</head>`);
    if (SHOW_EN) pol = pol.replace(/(<a class="back"[^>]*>[^<]*<\/a>)/, `<span class="hr">$1<a class="lng" href="/polityka-prywatnosci.html" lang="pl" hreflang="pl" title="Polski">PL</a></span>`);
    lintRel(pol, "en/polityka");
    writePage("en/polityka-prywatnosci.html", pol); PAGES.push({ lang, kind: "pol", path: "/polityka-prywatnosci.html", url: purl });
    writePage("en/.htaccess", "# 404 dla wersji angielskiej (generowane przez tools/prerender.mjs)\nErrorDocument 404 /en/404.html\n");
  }
}
await browser.close(); server.close();
if (errors.length) { console.error("BŁĘDY KONSOLI PODCZAS PRERENDERU:\n" + errors.join("\n")); process.exit(3); }

/* ═══ wersja EN: słownik – zbieranie, braki, jakość ═══ */
if (EN_ON) {
  for (const [k, g] of trN.seen) { let x = SEEN.get(k); if (!x) SEEN.set(k, x = new Set()); g.forEach(v => x.add(v)); }
  for (const k of trN.miss) MISS.add(k);
}
if (SLOWNIK) {
  const real = loadDict(dictPath(ROOT));
  const merged = mergeDict(real.doc, SEEN);
  const meta = { opis: "Słownik tekstów wersji angielskiej. KLUCZEM jest polski tekst (pole pl) – nie zmieniaj go. Wpisz tłumaczenie w polu en (pusty = brak tłumaczenia, zatrzymuje publikację EN; „=” = bez zmian). Zachowaj znaczniki HTML i symbole {…}. Zasady: tools/EN.md. Wygenerowano: " + TODAY + " (node tools/prerender.mjs --slownik)." };
  fs.mkdirSync(path.join(ROOT, "tools/en"), { recursive: true });
  fs.writeFileSync(dictPath(ROOT), dictJson(merged, meta));
  fs.writeFileSync(path.join(ROOT, "tools/en/slownik.tsv"), dictTsv(merged));
  const empty = merged.pozycje.filter(e => e.en === "").length;
  console.log(`SŁOWNIK EN: ${merged.pozycje.length} pozycji (${wordCount(merged)} słów do tłumaczenia), pustych ${empty}, bez zmian ${merged.pozycje.filter(e => e.en === "=").length}, nieaktualnych ${merged.nieaktualne.length} | ${((Date.now() - T0) / 1000).toFixed(1)} s`);
  process.exit(0);
}
if (CFG.aktywne) {
  const missList = [...MISS].filter(k => !(DICT.map.get(k)));
  const bad = DICT.doc.pozycje.map(e => [e, lintEntry(e)]).filter(x => x[1].length && SEEN.has(nk(x[0].pl)));
  if (missList.length || bad.length) {
    console.error(`WERSJA EN ZATRZYMANA – nic nie zapisano (ani PL, ani EN).`);
    if (missList.length) {
      console.error(`Brak tłumaczenia: ${missList.length} tekstów (nowe teksty albo zmieniony polski oryginał). Uruchom: node tools/prerender.mjs --slownik, uzupełnij tools/en/slownik.json i zbuduj ponownie.`);
      for (const k of missList.slice(0, 200)) console.error(`  - [${[...(SEEN.get(k) || [])][0] || "?"}] ${k.slice(0, 140)}`);
      if (missList.length > 200) console.error(`  … oraz ${missList.length - 200} kolejnych`);
    }
    if (bad.length) { console.error(`Błędy zapisu w słowniku: ${bad.length}`); for (const [e, p] of bad.slice(0, 50)) console.error(`  - ${e.id} „${e.pl.slice(0, 60)}”: ${p.join("; ")}`); }
    process.exit(4);
  }
}

if (!ONLY) {
  /* ── przeniesienie stron projektów, które przestały być widoczne (nic nie jest kasowane) ── */
  const projDir = path.join(ROOT, "projekt");
  const moved = [];
  if (fs.existsSync(projDir)) for (const d of fs.readdirSync(projDir, { withFileTypes: true })) {
    if (d.isDirectory() && !ids.includes(d.name)) {
      const to = path.join(ROOT, "_tymczasowa/_stare", `${STAMP}_prerender_projekt_${d.name}`);
      fs.renameSync(path.join(projDir, d.name), to); moved.push(d.name);
    }
  }
  if (CFG.aktywne && fs.existsSync(path.join(ROOT, "en/projekt"))) for (const d of fs.readdirSync(path.join(ROOT, "en/projekt"), { withFileTypes: true })) {
    if (d.isDirectory() && !ids.includes(d.name)) {
      const to = path.join(ROOT, "_tymczasowa/_stare", `${STAMP}_prerender_en_projekt_${d.name}`);
      fs.renameSync(path.join(ROOT, "en/projekt", d.name), to); moved.push("en/" + d.name);
    }
  }

  /* ── sitemap.xml ── */
  const urls = [{ loc: SITE + "/", key: "home", p: "/" }, ...LISTED.map(([, d]) => ({ loc: `${SITE}/${d}/`, p: `/${d}/` })), ...ids.map(id => ({ loc: `${SITE}/projekt/${id}/`, p: `/projekt/${id}/` })), { loc: SITE + "/polityka-prywatnosci.html", file: "polityka-prywatnosci.html", p: "/polityka-prywatnosci.html" }];
  const lastAll = Object.values(state.strony).map(s => s.lastmod).sort().pop() || TODAY;
  for (const u of urls) {
    if (u.key === "home") { const h = sha(tplIndex + rd("assets/projekty.js")), o = state.strony[u.loc]; state.strony[u.loc] = { hash: h, lastmod: o && o.hash === h ? o.lastmod : TODAY }; }
    if (u.file) { const h = sha(polBase()), o = state.strony[u.loc]; state.strony[u.loc] = { hash: h, lastmod: o && o.hash === h ? o.lastmod : TODAY }; }
  }
  const lm = loc => (state.strony[loc] || {}).lastmod || lastAll;
  let xml;
  if (!CFG.aktywne) {
    xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
      urls.map(u => `  <url><loc>${u.loc}</loc><lastmod>${lm(u.loc)}</lastmod></url>`).join("\n") + "\n</urlset>\n";
  } else {
    const alt = u => `<xhtml:link rel="alternate" hreflang="pl" href="${SITE}${u.p}"/><xhtml:link rel="alternate" hreflang="en" href="${SITE}/en${u.p}"/><xhtml:link rel="alternate" hreflang="x-default" href="${SITE}${u.p}"/>`;
    const ent = [];
    for (const u of urls) {
      ent.push(`  <url><loc>${u.loc}</loc><lastmod>${lm(u.loc)}</lastmod>${alt(u)}</url>`);
      const enLoc = SITE + "/en" + u.p, enLm = u.file ? lm(u.loc) : lm(enLoc);
      ent.push(`  <url><loc>${enLoc}</loc><lastmod>${enLm}</lastmod>${alt(u)}</url>`);
    }
    xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n` + ent.join("\n") + "\n</urlset>\n";
  }
  writePage("sitemap.xml", xml);

  /* ── llms.txt: nagłówek zostaje, sekcje stron i projektów są generowane ── */
  const dzNames = { architektura: "Architektura", wnetrza: "Wnętrza", design: "Design", grafika: "Grafika", sztuka: "Sztuka" };
  const labels = { "o-nas": "Pracownia", proces: "Proces", woodgood: "WoodGood", zespol: "Zespół", media: "Media", filmy: "Filmy", kontakt: "Kontakt" };
  const notes = { "o-nas": "idea „architektura to relacje”", proces: "fazy współpracy od rozmowy o marzeniach po nadzór i wprowadzenie się", woodgood: "domy modułowe z CLT", media: "nagrody i wyróżnienia 2000–2018 (m.in. VASCO Integracja 2008, konkurs „Dom ceramiczny z poddaszem użytkowym” 2004, nominacja Murator 2018), publikacja bizneshotel 2015, filmy i videocast RTCK" };
  const head = rd("llms.txt").split(/\n## (?:Strony|English)/)[0].replace(/\s+$/, "");
  const byD = {};
  for (const p of projPL || []) (byD[p.D || "inne"] = byD[p.D || "inne"] || []).push(p);
  const llm = head + "\n\n## Strony\n" +
    `- [Strona główna](${SITE}/): wybrane prace, dziedziny, kontakt\n- [Prace](${SITE}/#prace): wszystkie kategorie (domy, zabudowa mieszkaniowa, obiekty usługowe, hotele, wnętrza, design)\n- [Indeks wszystkich prac](${SITE}/#indeks)\n` +
    LISTED.map(([h, d]) => `- [${labels[h]}](${SITE}/${d}/)${notes[h] ? ": " + notes[h] : ""}`).join("\n") +
    "\n\n## Projekty\n" +
    Object.entries(byD).map(([d, l]) => `### ${dzNames[d] || d}\n` + l.map(p => `- [${p.t}](${SITE}/projekt/${p.s}/)${[p.typ, p.w, p.y].filter(Boolean).length ? ": " + [p.typ, p.w, p.y].filter(Boolean).join(", ") : ""}`).join("\n")).join("\n\n") + "\n" +
    (CFG.aktywne ? `\n## English\n- [English version of this website](${SITE}/en/): the same pages under /en/ (for example ${SITE}/en/projekt/<id>/), translated by the studio\n` : "");
  writePage("llms.txt", llm);

  /* ── <noscript> w index.html: linki dla botów bez JavaScriptu ── */
  const ns = `${NS_A}<noscript><div class="pg-h"><h1>Metafora Architekci – pracownia architektoniczna, Wrocław</h1></div><div class="pg-b"><p>Projektujemy domy jednorodzinne, wnętrza, zabudowę mieszkaniową, budynki usługowe i produkty; specjalizujemy się w budynkach z drewna CLT. Strona wymaga włączonego JavaScriptu – poniżej bezpośrednie adresy podstron.</p>` +
    `<p>${LISTED.map(([h, d]) => `<a href="/${d}/">${labels[h]}</a>`).join(" · ")}</p>` +
    Object.entries(byD).map(([d, l]) => `<h2>${esc(dzNames[d] || d)}</h2><ul>${l.map(p => `<li><a href="/projekt/${p.s}/">${esc(p.t)}</a></li>`).join("")}</ul>`).join("") +
    `<p>Kontakt: <a href="mailto:biuro@metaforaarchitekci.pl">biuro@metaforaarchitekci.pl</a>, <a href="tel:+48606355220">+48 606 355 220</a>, ul. Legnicka 55/10, 54-203 Wrocław.</p></div></noscript>${NS_B}`;
  let idx = indexRaw.replace(nsRe, "");
  idx = sub(idx, /<div class="in" id="view"><\/div>/, `<div class="in" id="view">${ns}</div>`);
  /* wersja polska: przełącznik PL|EN i hreflang tylko przy aktywnej wersji EN; wyłączona = strona dokładnie jak dotąd */
  idx = tplClean(idx);
  if (SHOW_EN) {
    idx = sub(idx, /(<link rel="canonical" href="[^"]*">)/, `$1\n<link rel="alternate" hreflang="pl" href="${SITE}/">\n<link rel="alternate" hreflang="en" href="${SITE}/en/">\n<link rel="alternate" hreflang="x-default" href="${SITE}/">`);
    idx = sub(idx, /<div class="hdr-r">/, `<div class="hdr-r"><!--LANG:START-->${langNav({ pl: "/", en: "/en/" }, "pl")}<!--LANG:END-->`);
    idx = sub(idx, /(<meta property="og:locale" content="[^"]*">)/, `$1\n<meta property="og:locale:alternate" content="en_US">`);
  }
  writePage("index.html", idx);

  /* ── polityka prywatności PL: hreflang i odnośnik EN w nagłówku (tylko przy aktywnej wersji EN) ── */
  let polPl = polBase();
  if (SHOW_EN) {
    polPl = polPl.replace(/<\/title>/, `</title>\n<link rel="alternate" hreflang="pl" href="${SITE}/polityka-prywatnosci.html">\n<link rel="alternate" hreflang="en" href="${SITE}/en/polityka-prywatnosci.html">\n<link rel="alternate" hreflang="x-default" href="${SITE}/polityka-prywatnosci.html">`);
    polPl = polPl.replace(/(<a class="back"[^>]*>[^<]*<\/a>)/, `<!--LANG:START--><span class="hr"><!--LANG:END-->$1<!--LANG:START--><a class="lng" href="/en/polityka-prywatnosci.html" lang="en" hreflang="en" title="English">EN</a></span><!--LANG:END-->`);
  }
  writePage("polityka-prywatnosci.html", polPl);
  if (CFG.aktywne) writePage("assets/en-slownik.js", dictJs(DICT.doc));
  else if (exists("assets/en-slownik.js")) { /* wersja EN wyłączona: plik słownika zostaje na dysku (nic nie kasujemy), ale nie jest używany przez polskie strony */ }

  state.wejscie = inputSig();
  QUEUE.push(["tools/prerender-stan.json", JSON.stringify(state, null, 1) + "\n"]);
  if (moved.length) console.log(`Przeniesiono do _tymczasowa/_stare (projekt ukryty): ${moved.join(", ")}`);
}
flushQueue();
const nProj = Object.values(pageInfo).filter(p => p.kind === "proj" && p.lang === "pl").length, nView = Object.values(pageInfo).filter(p => p.kind === "view" && p.lang === "pl").length;
const nEn = Object.values(pageInfo).filter(p => p.lang === "en").length;
console.log(`PRERENDER: ${nProj} projektów, ${nView} widoków${ONLY ? "" : ", 404"}${CFG.aktywne ? `, wersja EN: ${nEn} stron` : ""} | zapisano ${written.length}, bez zmian ${unchanged.length} | ${((Date.now() - T0) / 1000).toFixed(1)} s`);
