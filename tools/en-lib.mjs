/* Wersja angielska strony – biblioteka dla tools/prerender.mjs (słownik, tłumaczenie szablonów, kontrola braków). Opis: tools/EN.md
   Zasada: KLUCZEM słownika jest polski tekst (po normalizacji nk). Zmiana polskiego tekstu = nowy klucz = brak tłumaczenia (stare staje się „nieaktualne”). */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

export const nk = s => String(s).replace(/&nbsp;|[  ]/g, " ").replace(/&amp;/g, "&").replace(/ {2,}/g, " ").trim();
export const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
/* HTML z tekstu słownika: dozwolone znaczniki b, i, em, br, span.nw oraz (tylko w polityce) a, reszta jest escapowana */
export const enH = (v, extra = false) => v.split(extra ? /(<\/?(?:b|i|em|br|a|span(?: class="nw")?)(?: href="[^"]*"(?: rel="[^"]*")?)?\s*\/?>)/ : /(<\/?(?:b|i|em|br|span(?: class="nw")?)\s*\/?>)/).map((x, i) => i % 2 ? x : esc(x)).join("");
export const sha = s => crypto.createHash("sha1").update(s).digest("hex");
export const idOf = k => sha(k).slice(0, 8);

const NUMTOK = /^(?:ok\.|m²|m³|mm|cm|km|m|zł|\+|×|\d[\d.,–\-\/]*|\(\d[\d.,]*\))$/;
const HAS_LETTER = /[a-ząćęłńóśźż]/i;

export const DICT_DIR = "tools/en";
export const cfgPath = root => path.join(root, DICT_DIR, "config.json");
export const dictPath = root => path.join(root, DICT_DIR, "slownik.json");
export const loadConfig = root => { try { return JSON.parse(fs.readFileSync(cfgPath(root), "utf8")); } catch { return { aktywne: false }; } };

export function loadDict(file) {
  const doc = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : { pozycje: [], nieaktualne: [] };
  const map = new Map();
  for (const e of doc.pozycje) map.set(nk(e.pl), e.en);
  return { doc, map };
}

/* Tłumacz po stronie Node (teksty z prerender.mjs, szablonów, polityki) – ta sama logika co look() w assets/site.js */
export function makeTr(map, collect = false) {
  const seen = new Map(), miss = new Set();
  function look(s, label, ctx) {
    const k = nk(s);
    if (!k) return k;
    const tk = k.split(" ");
    if (/\d/.test(k) && tk.every(t => NUMTOK.test(t))) return tk.map(t => t === "ok." ? look("ok.", "wzorzec liczbowy", ctx) : t).join(" ").replace(/(\d),(\d)/g, "$1.$2").replace(/(\d) (\d{3})(?!\d)/g, "$1,$2");
    let g = seen.get(k); if (!g) { g = new Set(); seen.set(k, g); }
    if (g.size < 12) g.add((ctx || "") + (label ? " › " + label : ""));
    const v = map.get(k);
    if (v === undefined || v === "") { miss.add(k); return k; }
    return v === "=" ? k : v;
  }
  const subst = (s, v) => v ? s.replace(/\{(\w+)\}/g, (m, n) => n in v ? v[n] : m) : s;
  const mk = ctx => ({
    Tt: (s, v, l) => subst(look(s, l, ctx), v),
    T: (s, v, l, extra) => subst(enH(look(s, l, ctx), extra), v),
  });
  return { seen, miss, look, mk };
}

/* ── szablon index.html: węzły tekstowe i atrybuty (aria-label, alt, title, placeholder, og:image:alt) ── */
const SKIP_TXT = t => !HAS_LETTER.test(t) || /@/.test(t) || nk(t) === "Metafora Architekci";
export function trTemplate(html, tr, ctx) {
  const { T, Tt } = tr.mk(ctx);
  const attr = (tag) => tag.replace(/\b(aria-label|alt|title|placeholder)="([^"]*)"/g, (m, a, v) => (SKIP_TXT(v) ? m : `${a}="${esc(Tt(v.replace(/&amp;/g, "&"), null, a))}"`))
    .replace(/(<meta property="og:image:alt" content=")([^"]*)(")/, (m, a, v, b) => a + esc(Tt(v, null, "og:image:alt")) + b);
  return html.replace(/(<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<noscript>[\s\S]*?<\/noscript>|<title>[\s\S]*?<\/title>|<!--[\s\S]*?-->|<[^>]+>)|([^<]+)/g, (m, tag, txt) => {
    if (tag) return /^<(script|style|noscript|title|!--)/i.test(tag) ? tag : attr(tag);
    const lead = txt.match(/^\s*/)[0], trail = txt.match(/\s*$/)[0], core = txt.trim();
    if (!core || SKIP_TXT(core)) return txt;
    return lead + T(core, null, "szablon strony") + trail;
  });
}

/* ── polityka prywatności: bloki h1, h2, p, li, footer + tytuł + link „Wróć” ── */
export function trPolityka(html, tr) {
  const { T, Tt } = tr.mk("polityka prywatności");
  let h = html;
  h = h.replace(/<title>([\s\S]*?)<\/title>/, (m, t) => `<title>${esc(Tt(t, null, "title"))}</title>`);
  h = h.replace(/<(h1|h2|p|li|footer)(\b[^>]*)>([\s\S]*?)<\/\1>/g, (m, tag, at, inner) => {
    if (!HAS_LETTER.test(inner.replace(/<[^>]+>/g, ""))) return m;
    if (/<(ul|li|p|h\d)\b/.test(inner)) return m;   // blok zawierający inne bloki – tłumaczone są liście
    return `<${tag}${at}>${T(inner, null, tag, true)}</${tag}>`;
  });
  h = h.replace(/(<a class="back"[^>]*>)([^<]+)(<\/a>)/, (m, a, t, b) => a + T(t, null, "link") + b);
  h = h.replace(/aria-label="([^"]*)"/g, (m, v) => SKIP_TXT(v) ? m : `aria-label="${esc(Tt(v, null, "aria-label"))}"`);
  return h;
}

/* ── kontrola jakości wpisów (lint) ── */
const tagsOf = s => (String(s).match(/<\/?[a-z][^>]*>/gi) || []).join("");
const phOf = s => (String(s).match(/\{\w+\}/g) || []).sort().join(",");
export function lintEntry(e) {
  const pr = [];
  const en = e.en;
  if (en === "" || en === "=") return pr;
  if (tagsOf(e.pl.replace(/&amp;/g, "&")) !== tagsOf(en)) pr.push("znaczniki HTML (<br>, <b>, <a …>) muszą być takie same jak w oryginale");
  if (phOf(e.pl) !== phOf(en)) pr.push("symbole {…} muszą być takie same jak w oryginale");
  if (/\|/.test(e.pl) && /^[^<>]*\|[^<>]*\|[^<>]*$/.test(e.pl) && !/^[^|]+\|[^|]+$/.test(en)) pr.push("liczba mnoga: podaj dwie formy rozdzielone znakiem |  (jeden|wiele)");
  if (/\d,\d{1,2}(?!\d)/.test(en)) pr.push("przecinek dziesiętny w liczbie – po angielsku kropka (38.5)");
  if (/(^|[\s(„"])ok\.(\s| )/i.test(en)) pr.push("polskie „ok.” – użyj wartości ze słownika (approx.)");
  if (/ |&nbsp;/.test(en)) pr.push("twarde spacje po polsku (a/i/o/w/z) – usuń");
  if (/(^|[\s(])[aiouwzAIOUWZ] /.test(en)) pr.push("polska twarda spacja po jednoliterowym spójniku");
  if (/[<>&]/.test(en.replace(/<\/?[a-z][^>]*>/gi, "").replace(/&(amp|nbsp);/g, "")) && !/[<>&]/.test(e.pl.replace(/<\/?[a-z][^>]*>/gi, ""))) pr.push("znaki < > & w tłumaczeniu bez odpowiednika w oryginale");
  return pr;
}

/* ── grupy słownika (kolejność i nazwy) ── */
const GROUPS = [
  [/^menu i filtry/, "01 Menu, filtry, dziedziny, typy"],
  [/^stopka/, "02 Stopka"],
  [/^szablon strony/, "03 Szablon strony (nagłówek, stopka, okno powiększenia)"],
  [/^wspólne/, "04 Wspólne (statusy, rodzaje obrazów)"],
  [/^widok start/, "05 Strona główna"],
  [/^widok (prace|indeks)/, "06 Prace i Indeks"],
  [/^widok o-nas/, "07 Pracownia"],
  [/^widok proces/, "08 Proces"],
  [/^widok woodgood/, "09 WoodGood"],
  [/^zespół|^widok zespol/, "10 Zespół"],
  [/^widok (media|filmy)/, "11 Media i Filmy"],
  [/^widok kontakt|^formularz/, "12 Kontakt i formularz"],
  [/^meta/, "13 Tytuły i opisy (title, description)"],
  [/^strona projektu/, "14 Strona projektu (etykiety)"],
  [/^projekt /, "15 Projekty (treść z danych)"],
  [/^polityka/, "16 Polityka prywatności"],
  [/^404|^prerender/, "17 Strona 404, noscript, sitemap, llms.txt"],
];
export const groupOf = ctx => { for (const [re, g] of GROUPS) if (re.test(ctx)) return g; return "99 Inne"; };
const NAME_ONLY = s => s.split(/\s*,\s*|\n/).every(p => /^(\p{Lu}[\p{L}'’.\-‑]*)(\s+\p{Lu}[\p{L}'’.\-‑]*)*$/u.test(p));
export const unchangedGuess = (pl, gdzie) => {
  if (pl.length <= 70 && /@/.test(pl) && !/\s.*\s.*\s/.test(pl)) return true;
  if (pl.length <= 70 && /\d{2}-\d{3}\s+\p{Lu}/u.test(pl)) return true;    // adres z kodem pocztowym
  if (gdzie.some(g => /› =/.test(g))) return true;                        // etykieta „=…” w kodzie
  if (gdzie.some(g => /› (autorzy|zdjęcia \(autor\))$/.test(g)) && NAME_ONLY(pl)) return true;
  return false;
};
const sim = (a, b) => { const A = new Set(a.toLowerCase().split(/\W+/).filter(Boolean)), B = new Set(b.toLowerCase().split(/\W+/).filter(Boolean)); let n = 0; for (const x of A) if (B.has(x)) n++; return n / Math.max(1, A.size + B.size - n); };

/* Scala zebrane teksty (seen: klucz -> Set(kontekst)) z istniejącym słownikiem. Nic nie jest tracone: klucze, które zniknęły z kodu, trafiają do „nieaktualne”. */
export function mergeDict(oldDoc, seen) {
  const old = new Map(oldDoc.pozycje.map(e => [nk(e.pl), e]));
  const oldObs = oldDoc.nieaktualne || [];
  const gone = [...old.values()].filter(e => !seen.has(nk(e.pl)));
  const obsolete = [...oldObs, ...gone.map(e => ({ ...e, nieaktualne_od: new Date().toISOString().slice(0, 10) }))];
  const uniq = new Map(); for (const e of obsolete) uniq.set(nk(e.pl), e);
  const rows = [];
  let i = 0;
  for (const [k, ctxs] of seen) {
    const gdzie = [...ctxs];
    const prev = old.get(k);
    const e = { id: idOf(k), grupa: groupOf(gdzie[0] || ""), gdzie: gdzie.join(" | "), pl: k, en: prev ? prev.en : "", uwaga: prev ? (prev.uwaga || "") : "" };
    if (!prev) {
      if (unchangedGuess(k, gdzie)) { e.en = "="; e.uwaga = "bez zmian (nazwisko / adres / nazwa własna)"; }
      else {
        const first = (gdzie[0] || "");
        let best = null, bs = 0;
        for (const o of uniq.values()) { const s = sim(o.pl, k); if (s > bs && (o.gdzie || "").split(" | ")[0] === first) { bs = s; best = o; } }
        if (best && bs >= 0.4) e.uwaga = `POLSKI TEKST SIĘ ZMIENIŁ. Poprzedni PL: „${best.pl}” → poprzednie EN: „${best.en || ""}”. Sprawdź i przetłumacz na nowo.`;
      }
    }
    if (/^[^|<>]*\|[^|<>]*\|[^|<>]*$/.test(k) && !e.uwaga) e.uwaga = "liczba mnoga: forma dla 1 i forma dla pozostałych, rozdzielone znakiem |  (np. item|items)";
    if (/\{\w+\}/.test(k) && !/symbol/.test(e.uwaga)) e.uwaga = (e.uwaga ? e.uwaga + " " : "") + "Symbole {…} zostaw bez zmian (podstawiane przez program).";
    if (/<[a-z]/i.test(k) && !/znacznik/.test(e.uwaga)) e.uwaga = (e.uwaga ? e.uwaga + " " : "") + "Znaczniki HTML zostaw na odpowiednich miejscach.";
    e._o = i++;
    rows.push(e);
  }
  const rank = g => g.slice(0, 2);
  rows.sort((a, b) => rank(a.grupa).localeCompare(rank(b.grupa)) || a._o - b._o);
  rows.forEach(r => delete r._o);
  const nowe = new Set(rows.map(r => nk(r.pl)));
  return { pozycje: rows, nieaktualne: [...uniq.values()].filter(e => !nowe.has(nk(e.pl))) };
}

export function wordCount(doc) { return doc.pozycje.reduce((n, e) => n + (e.en === "=" ? 0 : e.pl.replace(/<[^>]+>/g, " ").split(/\s+/).filter(w => /[\p{L}]/u.test(w)).length), 0); }

export function dictJs(doc) {
  const o = {};
  for (const e of doc.pozycje) if (e.en !== "") o[nk(e.pl)] = e.en;
  return "/* GENEROWANE przez tools/prerender.mjs z tools/en/slownik.json – nie edytować ręcznie */\nwindow.SLOWNIK_EN=" + JSON.stringify(o) + ";\n";
}

export function dictTsv(doc) {
  const q = s => String(s ?? "").replace(/\t/g, " ").replace(/\r?\n/g, "\\n");
  return ["id\tgrupa\tgdzie\tPL (oryginał)\tEN\tuwaga", ...doc.pozycje.map(e => [e.id, e.grupa, e.gdzie, e.pl, e.en, e.uwaga].map(q).join("\t"))].join("\n") + "\n";
}

export function dictJson(doc, meta) {
  return JSON.stringify({ opis: meta.opis, pozycje: doc.pozycje, nieaktualne: doc.nieaktualne }, null, 1) + "\n";
}
