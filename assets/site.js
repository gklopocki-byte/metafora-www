/* NEW M METAFORA – wersja 2 (bez bibliotek, bez efektów)
   Widoki po #hash: start, prace[/dziedzina[/typ]], indeks[/dziedzina], (stare: projekty, domy… → przekierowanie),
   o-nas, proces, woodgood, zespol, media, filmy, kontakt, p-<id> (podstrona projektu). */
(function(){
"use strict";
const $=s=>document.querySelector(s);
/* ROOT: na stronie SPA (index.html) adresy zasobów są względne; na statycznych podstronach generowanych przez tools/prerender.mjs (body[data-view], np. /projekt/<id>/) – bezwzględne od korzenia witryny. */
const DV=document.body.getAttribute("data-view");
/* Wersja językowa: <html lang="en"> = angielska (adresy /en/…, teksty ze słownika assets/en-slownik.js, generowanego z tools/en/slownik.json).
   Kod jest jeden; polskie teksty zapisane w szablonach są KLUCZAMI słownika (T/Tt/TP), więc zmiana polskiego tekstu unieważnia tłumaczenie. Opis: tools/EN.md. */
const EN=document.documentElement.lang==="en",PFX=EN?"/en":"",ROOT=(DV===null&&!EN)?"":"/";
const pad=n=>String(n).padStart(2,"0");
const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const nbPL=s=>esc(s).replace(/(?<=^|[\s(„"])([aiouwzAIOUWZ])\s+(?=\S)/g,"$1 ").replace(/(?<=^|[\s(„"])([aiouwzAIOUWZ])\s+(?=\S)/g,"$1 ").replace(/(\d)\s+(m²|m³|m2|mm|cm|km\/h|km|dni|tygodni|tygodnie|proc\.|zł)(?![\wąćęłńóśźż])/g,"$1 $2").replace(/(\d)\s+(m)(?=\s|[.,;:)!?]|$)/g,"$1 $2").replace(/\s+×\s+/g," × ").replace(/(^|\s)(ul\.|ok\.|nr|art\.|ust\.|lit\.|np\.|tzw\.)\s+/g,"$1$2 ").replace(/\s+–/g," –");
const plN=(n,a,b,c)=>n===1?a:(n%10>=2&&n%10<=4&&(n%100<12||n%100>14))?b:c;   // twarde spacje po spójnikach
/* ═══ JĘZYK: słownik PL → EN ═══
   T(tekst,{zmienne},etykieta)  – tekst jako HTML (dopuszczone znaczniki b, i, em, br, span.nw); Tt – tekst zwykły (atrybuty, textContent, dane);
   TP(n,"pozycja","pozycje","pozycji") – liczba mnoga (po angielsku: "item|items"). W wersji polskiej zwracają tekst bez zmian.
   Etykieta zaczynająca się od "=" oznacza tekst bez zmian (nazwiska, nazwy własne). Brak wpisu w słowniku => TRK.miss (budowanie wersji EN się zatrzymuje). */
const TRK=window.__tr=window.__tr||{};TRK.seen=new Map();TRK.miss=new Set();
const DICT=EN?(window.SLOWNIK_EN||{}):null;
let CTX="";
const nk=s=>String(s).replace(/&nbsp;|[\u00a0\u202f]/g," ").replace(/&amp;/g,"&").replace(/ {2,}/g," ").trim();
const NUMTOK=/^(?:ok\.|m²|m³|mm|cm|km|m|zł|\+|×|\d[\d.,–\-\/]*|\(\d[\d.,]*\))$/;
function look(s,label){
  const k=nk(s);
  if(!EN||!k)return k;
  const tk=k.split(" ");
  if(/\d/.test(k)&&tk.every(t=>NUMTOK.test(t)))return tk.map(t=>t==="ok."?look("ok.","wzorzec liczbowy (ok. przed liczbą)"):t).join(" ").replace(/(\d),(\d)/g,"$1.$2").replace(/(\d) (\d{3})(?!\d)/g,"$1,$2");
  let g=TRK.seen.get(k);if(!g){g=new Set();TRK.seen.set(k,g)}if(g.size<12)g.add(CTX+(label?" › "+label:""));
  const v=DICT[k];
  if(v===undefined||v===""){TRK.miss.add(k);return k}
  return v==="="?k:v;
}
const subst=(s,v)=>v?s.replace(/\{(\w+)\}/g,(m,n)=>n in v?v[n]:m):s;
const enH=v=>v.split(/(<\/?(?:b|i|em|br|span(?: class="nw")?)\s*\/?>)/).map((x,i)=>i%2?x:esc(x)).join("");
const Tt=EN?(s,v,l)=>subst(look(s,l),v):(s,v)=>subst(s,v);
const T=EN?(s,v,l)=>subst(enH(look(s,l)),v):(s,v)=>subst(s,v);
const TP=EN?(n,a,b,c)=>{const v=look(a+"|"+b+"|"+c,"liczba mnoga: jeden|wiele").split("|");return n===1||v.length<2?v[0]:v[1]}:plN;
const nb=EN?s=>esc(s).replace(/(\d)\s+(m²|m³|mm|cm|km)(?![\w])/g,"$1\u00a0$2").replace(/\s+×\s+/g,"\u00a0×\u00a0").replace(/\s+–/g,"\u00a0–"):nbPL;
/* projekt z tłumaczonymi polami (wersja EN); oryginał w p.o */
const trProj=EN?p=>{
  const c=CTX;CTX="projekt "+p.s;
  const q=Object.assign({},p,{o:p}),one=(k,l)=>{if(typeof p[k]==="string"&&p[k])q[k]=Tt(p[k],null,l)};
  one("t","tytuł");one("typ","rodzaj obiektu");one("w","miejsce");one("kl","klient");one("zk","zakres");one("y","rok");one("y2","rok (dopisek)");one("fo","zdjęcia (autor)");one("ph","nagłówek rzutu");one("pu","powierzchnia użytkowa");
  if(p.au)q.au=p.au.split("\n").map(x=>Tt(x,null,"autorzy")).join("\n");
  if(p.d)q.d=p.d.split(/\n\n+/).map(x=>Tt(x,null,"opis")).join("\n\n");
  if(p.pr)q.pr=p.pr.map(([a,b])=>[Tt(a,null,"rzut: pozycja"),Tt(b,null,"rzut: powierzchnia")]);
  if(p.g)q.g=Object.fromEntries(Object.entries(p.g).map(([k,v])=>[k,Tt(v,null,"nagłówek galerii")]));
  if(p.fl)q.fl=p.fl.map(([t,u])=>[Tt(t,null,"link"),u]);
  CTX=c;return q;
}:p=>p;
const P=(window.PROJEKTY||[]).filter(p=>!p.x).map(p=>trProj(p));   // x:1 = projekt ukryty (czeka na opracowanie)
const ver=p=>p.v?"?v="+p.v:"";
const yr=p=>{const m=String(p.y||"").match(/\d{4}/g);return m?+m[m.length-1]:0};

/* ═══ DZIEDZINY I TYPY – JEDNO MIEJSCE DO ZMIAN (menu wg UX: PRACE · INDEKS · STUDIO · KONTAKT) ═══
   Każda praca ma jeden typ (pole "t2" w danych albo przypisanie z kategorii GALERII poniżej),
   typ należy do jednej dziedziny. Dziedziny i typy bez prac są ukryte – pojawią się same po dodaniu prac. */
CTX="menu i filtry";
const DZ=[["architektura",Tt("Architektura")],["wnetrza",Tt("Wnętrza")],["design",Tt("Design")],["grafika",Tt("Grafika")],["sztuka",Tt("Sztuka")]];
const TY=[["domy","architektura",Tt("Domy")],["mieszkaniowe","architektura",Tt("Mieszkaniowe")],["przemysl","architektura",Tt("Przemysł i usługi")],
  ["mieszkalne","wnetrza",Tt("Mieszkalne")],["hotelowe","wnetrza",Tt("Hotelowe")],["biura","wnetrza",Tt("Biura i komercja")],
  ["meble","design",Tt("Meble")],["oswietlenie","design",Tt("Oświetlenie")],["produkt","design",Tt("Produkt")],["branding","design",Tt("Branding")],
  ["identyfikacja","grafika",Tt("Identyfikacja wizualna")],["plakat","grafika",Tt("Plakat")],["druk","grafika",Tt("Druk reklamowy")],
  ["malarstwo","sztuka",Tt("Malarstwo")],["fotografia","sztuka",Tt("Fotografia")],["scenografia","sztuka",Tt("Scenografia")]];
const Z_KAT={domy:"domy",mieszkaniowe:"mieszkaniowe",hotele:"hotelowe",komercyjne:"przemysl",wnetrza:"mieszkalne",scena:"scenografia"};
P.forEach(p=>{
  let t=p.t2||Z_KAT[p.k];
  if(!t&&p.k==="design")t=/fotel|krzes|stol|mebel|sofa|regal/.test(p.s)?"meble":/lamp|swiat|oswiet/.test(p.s)?"oswietlenie":"produkt";
  const y=TY.find(x=>x[0]===t)||TY[0];p.T=y[0];p.D=y[1];
});
const DN=Object.fromEntries(DZ),TN=Object.fromEntries(TY.map(x=>[x[0],x[2]]));
/* nazwa typu przy pojedynczej pracy (kafel, Indeks); filtry zostają w liczbie mnogiej */
const TS={domy:Tt("Dom"),mieszkaniowe:Tt("Zabudowa mieszkaniowa"),przemysl:Tt("Obiekt usługowy"),mieszkalne:Tt("Wnętrze mieszkalne"),hotelowe:Tt("Wnętrze hotelowe"),biura:Tt("Biuro"),meble:Tt("Mebel"),oswietlenie:Tt("Oświetlenie"),produkt:Tt("Produkt"),plakat:Tt("Plakat"),branding:Tt("Branding")},TNs=t=>TS[t]||TN[t];
const ofD=d=>P.filter(p=>p.D===d),ofT=t=>P.filter(p=>p.T===t);
const DZA=DZ.filter(([d])=>ofD(d).length);                                         // dziedziny z pracami
const TYA=d=>TY.filter(x=>x[1]===d&&ofT(x[0]).length);                              // typy z pracami w dziedzinie
const KN=TN;                                                                        // zgodność: nazwa typu

/* ───── menu: PRACE · INDEKS · STUDIO · KONTAKT ───── */
const MENU=[
  {t:Tt("Prace"),h:"prace",o:DZA.map(([d,n])=>["prace/"+d,n])},
  {t:Tt("Indeks"),h:"indeks"},
  {t:Tt("Studio"),h:"o-nas",o:[["o-nas",Tt("Pracownia")],["proces",Tt("Proces")],["zespol",Tt("Zespół")],["woodgood","WoodGood"],["media",Tt("Media")]]},
  {t:Tt("Kontakt"),h:"kontakt"}];
$("#nav").innerHTML="<ul>"+MENU.map(m=>`<li><a href="#${m.h}" data-g="${m.h}">${esc(m.t)}</a>${m.o?`<ul class="sub">${m.o.map(([h,t])=>`<li><a href="#${h}" data-h="${h}">${esc(t)}</a></li>`).join("")}</ul>`:""}</li>`).join("")+"</ul>";
$("#mnavL").innerHTML=MENU.map((m,i)=>`<div class="grp"><div class="row"><a href="#${m.h}">${esc(m.t)}</a>${m.o?`<button type="button" aria-expanded="false" aria-controls="mo${i}" aria-label="${esc(Tt("Pokaż opcje: {n}",{n:m.t}))}">+</button>`:""}</div>${m.o?`<div class="opts" id="mo${i}" hidden>${m.o.map(([h,t])=>`<a href="#${h}">${esc(t)}</a>`).join("")}</div>`:""}</div>`).join("");
$("#mnavL").addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;const o=b.getAttribute("aria-expanded")==="true";b.setAttribute("aria-expanded",String(!o));b.textContent=o?"+":"–";document.getElementById(b.getAttribute("aria-controls")).hidden=o});
const mnav=$("#mnav"),mb=$("#menuB");
const inertBg=o=>document.querySelectorAll("#hdr,main#main,footer.foot").forEach(e=>{if(o)e.setAttribute("inert","");else e.removeAttribute("inert")});
const setMenu=o=>{mnav.hidden=!o;mb.setAttribute("aria-expanded",String(o));document.body.style.overflow=o?"hidden":"";inertBg(o);if(o)$("#menuX").focus()};
mb.addEventListener("click",()=>setMenu(true));$("#menuX").addEventListener("click",()=>{setMenu(false);mb.focus()});
mnav.addEventListener("click",e=>{if(e.target.closest("a"))setMenu(false)});

/* stopka: Prace · Studio · Kontakt */
CTX="stopka";
$("#footG").innerHTML=`<a class="logo" href="#start" aria-label="${esc(Tt("Metafora Architekci – strona główna"))}"><img loading="lazy" src="${ROOT}img/logo-grafit.png" width="600" height="447" alt="Metafora Architekci"></a>
<div><h2>${T("Prace")}</h2><ul>${DZA.map(([d,n])=>`<li><a href="#prace/${d}">${esc(n)}</a></li>`).join("")}<li><a href="#indeks">${T("Indeks")}</a></li></ul></div>
<div><h2>${T("Studio")}</h2><ul><li><a href="#o-nas">${T("Pracownia")}</a></li><li><a href="#zespol">${T("Zespół")}</a></li><li><a href="#proces">${T("Proces")}</a></li><li><a href="#media">${T("Media")}</a></li><li><a href="#kontakt">${T("Kontakt")}</a></li></ul></div>
<div><h2>${T("Kontakt")}</h2><ul><li><a href="tel:+48606355220">+48 606 355 220</a></li><li><a href="mailto:biuro@metaforaarchitekci.pl">biuro@metaforaarchitekci.pl</a></li><li>${T(`ul. Legnicka 55/10<br>54-203 Wrocław`,null,"=adres")}</li></ul></div>`;

/* ───── elementy wspólne ───── */
/* status obrazów projektu (uczciwość przekazu): pole st w danych */
/* status budynku: pole st – proj = projekt, real = realizacja */
CTX="wspólne";const OKK=Tt("ok.",null,"wzorzec liczbowy (ok. przed liczbą)");
const ST={proj:Tt("Projekt"),real:Tt("Realizacja")};
/* linia pod tytułem: pierwszy człon (typ) prowadzi do kategorii, reszta to zwykły tekst */
const catHref=p=>"#prace/"+p.D+(TYA(p.D).length>1?"/"+p.T:"");
const metaOf=p=>[TN[p.T]?`<a class="cat" href="${catHref(p)}">${esc(TNs(p.T))}</a>`:esc(p.typ||""),...[p.w||p.kl,p.y,ST[p.st]].map(x=>x?nb(x):"")].filter(Boolean).join("<i>|</i>");
/* rodzaj obrazu (podpis w prawym dolnym rogu ekranu przy najechaniu na zdjęcie):
   pole im = domyślny rodzaj dla projektu, imx = wyjątki {numer pliku: rodzaj} */
const IMT={w:Tt("wizualizacja"),wa:Tt("wizualizacja · retusz AI"),f:Tt("fotografia"),fa:Tt("fotografia · retusz AI")};
/* srcset z faktycznych wymiarów zdjęć: assets/warianty.js (generuje tools/obrazy.mjs, po każdym dodaniu/podmianie zdjęć uruchom: node tools/obrazy.mjs).
   Warianty WebP 480/840/1200/1600/2400 (tylko do szerokości zdjęcia) + pełna szerokość, gdy jest wyraźnie większa; brak wpisu w WARIANTY = sam JPG. W podglądzie SRCSET=false. */
const SRCSET=true;
const WM=window.WARIANTY||{},STDW=[480,840,1200,1600,2400];
const dimOf=base=>{const m=/^p\/([^/]+)\/(\d+|t)$/.exec(base);return m&&WM[m[1]]&&WM[m[1]][m[2]]||null};
function wlist(W){const s=STDW.filter(w=>w<=W),t=s.length?s[s.length-1]:0;if(W>480&&W>t*1.05&&W<=2520)s.push(W);return s}   /* te same reguły co plan() w tools/obrazy.mjs */
const srcsetOf=(base,v,cap)=>{const d=dimOf(base);return d?wlist(d[0]).filter(w=>!cap||w<=cap).map(w=>`${ROOT}${base}-${w}.webp${v} ${w}w`).join(", "):""};
function ss(base,k,v,sz){if(!SRCSET)return "";const x=srcsetOf(base,v,k==="h"?1800:0);return x?` srcset="${x}" sizes="${sz}"`:""}
const wh=(base,fb)=>{const d=dimOf(base);return d?` width="${d[0]}" height="${d[1]}"`:(fb||"")};
/* sizes dla zdjęcia w rzędzie galerii: udział szerokości z proporcji (flex:r), ok. 94% szerokości okna (boczny pasek i odstępy).
   Telefon (≤640 px): deklarujemy 80% faktycznej szerokości – ekran 3× dostaje wersję 1200 zamiast 1600 (różnica niewidoczna, ok. 40% mniej bajtów) */
function rowSizes(row,x){const sum=row.reduce((a,y)=>a+y.r,0),sh=x.r/sum,portr=row.length>1&&row.every(y=>y.r<.95);return `(max-width:640px) ${row.sm?"40vw":portr?Math.round(sh*80)+"vw":"80vw"}, ${Math.max(10,Math.round(sh*94))}vw`}
const AK={w:IMT.w,wa:IMT.w,f:Tt("zdjęcie realizacji"),fa:Tt("zdjęcie realizacji")},AK0=Tt("ryc.");
const altKind=(p,n)=>AK[(p.imx&&p.imx[n])||p.im]||AK0;
function imgKind(src){
  const mm=/img\/media\/([^/]+)\//.exec(src||"");if(mm)return IMT[(MEDIA_IMG[mm[1]]||{}).k]||"";
  const m=/p\/([^/]+)\/(\d+|t)(?:-\d+)?\.(?:jpg|webp)/.exec(src||"");if(!m)return "";
  const p=(window.PROJEKTY||[]).find(x=>x.s===m[1]);if(!p)return "";
  const n=m[2]==="t"?p.img[0][0]:+m[2];
  if((p.pl||[]).some(x=>x[0]===n))return "";
  const k=(p.imx&&p.imx[n])||p.im;return IMT[k]||"";
}
const tile=(p,w)=>`<div class="tile${w?" w":""}"><a class="tile-a" href="#p-${p.s}"><span class="tile-ph"><img loading="lazy" decoding="async" src="${ROOT}p/${p.s}/t.jpg${ver(p)}"${ss("p/"+p.s+"/t","t",ver(p),w?"(max-width:700px) 70vw, 66vw":"(max-width:700px) 70vw, (max-width:1000px) 50vw, (min-width:1560px) 480px, 31vw")} alt=""${wh("p/"+p.s+"/t",' width="1400" height="1050"')}></span><span class="ttl">${nb(p.t)}</span>${p.d?`<span class="d">${nb(p.d)}</span>`:""}</a><span class="meta">${metaOf(p)}</span></div>`;
/* rzędy jak u Norm: 3 projekty (szeroki + 2 wąskie, kolejność się zmienia) albo 2 szerokie */
/* każda galeria: do prawej krawędzi ekranu, z lewej wąski pasek z hasłem */
const TAG=`<b>In</b> love <b>with</b> life <b>in</b> architecture`;
const blg=(g,c)=>`<div class="bl-r"><aside class="bl-s" aria-hidden="true"><span class="vtag">${TAG}</span></aside><div class="bl-c${c?" "+c:""}">${g}</div></div>`;
function mix(list,start,twoFirst){
  const n=list.length,rows=[];let r3=Math.floor(n/3),rest=n%3,r2=0;
  if(rest===1){if(r3>0){r3--;r2=2}else r2=0}else if(rest===2)r2=1;
  let i=0,k=start||0;
  if(twoFirst)for(let a=0;a<r2;a++){rows.push(tile(list[i++],1)+tile(list[i++],1));r2--;a--}
  for(let a=0;a<r3;a++){const pat=[[1,0,0],[0,0,1],[0,1,0]][k++%3],grp=list.slice(i,i+3);i+=3;
    // pionowa okładka nie trafia do szerokiego kadru – zamiana w obrębie rzędu
    const wi=pat.indexOf(1),pr=x=>(x.img[0]||[0,1.5])[1];
    if(pr(grp[wi])<1){const j=[0,1,2].find(q=>q!==wi&&pr(grp[q])>=1);if(j!==undefined)[grp[wi],grp[j]]=[grp[j],grp[wi]]}
    rows.push(pat.map((w,q)=>tile(grp[q],w)).join(""))}
  for(let a=0;a<r2;a++)rows.push(tile(list[i++],1)+tile(list[i++],1));
  if(i<n)rows.push(tile(list[i++],1));
  return blg(`<div class="grid mix">${rows.join("")}</div>`);
}
const head=(t,p)=>`<div class="pg-h"><h1>${t}</h1>${p?`<p>${p}</p>`:""}</div>`;
const ratio=(s,n)=>{const p=P.find(x=>x.s===s),i=p&&p.img.find(x=>x[0]===n);return i?i[1]:1.5};
const byYear=[...P].sort((a,b)=>yr(b)-yr(a));

/* ───── widoki ───── */
const V={};
/* galeria na stronie głównej: do prawej krawędzi ekranu, z lewej wąski pasek z hasłem */
const bl=(t,g,m)=>`<section class="sec bl"><h2 class="sec-t">${t}</h2>${g}<p class="sec-m">${m}</p></section>`;
V.start=()=>{
  /* zdjęcie frontowe: losowo spośród wszystkich projektów na stronie (okładka A_ w GALERII) z Architektury i Wnętrz,
     z poziomą okładką; przy każdym wejściu inne niż poprzednio */
  const pool=P.filter(p=>(p.D==="architektura"||p.D==="wnetrza")&&p.img&&p.img[0]&&p.img[0][1]>=1.3);
  let f=pool[Math.floor(Math.random()*pool.length)];
  try{const last=localStorage.getItem("mf-hero");if(pool.length>1&&f&&f.s===last){const o=pool.filter(p=>p.s!==last);f=o[Math.floor(Math.random()*o.length)]}if(f)localStorage.setItem("mf-hero",f.s)}catch(_){}
  if(!f)f=byYear.find(p=>p.img&&p.img[0]&&p.img[0][1]>=1.3)||byYear[0];
  const shown=new Set([f.s]);
  const newest=byYear.filter(p=>p.s!==f.s).slice(0,3);newest.forEach(p=>shown.add(p.s));
  let h=`<section class="hero" aria-label="${esc(Tt("Najnowszy projekt"))}"><a href="#p-${f.s}" tabindex="-1" aria-hidden="true"><img src="${ROOT}p/${f.s}/${pad(f.img[0][0])}.jpg${ver(f)}"${ss("p/"+f.s+"/"+pad(f.img[0][0]),"h",ver(f),`(max-width:700px) and (orientation:portrait) calc(100vh * ${f.img[0][1]}), 100vw`)}${wh("p/"+f.s+"/"+pad(f.img[0][0]))} alt="" fetchpriority="high"></a>
  <div class="hero-s"><p class="k">${T("Wdzięczni Bogu, kochając życie")}</p><h1>${T(`Projektujemy architekturę,<br>w&nbsp;której się po prostu <span class="nw">„dobrze żyje”</span>`)}</h1><p class="l">${T(`Dbając o&nbsp;relacje między ludźmi w&nbsp;przestrzeni, projektujemy domy, wnętrza, hotele, budynki mieszkalne i&nbsp;usługowe, scenografie i&nbsp;produkt. Dotykamy krajobrazu, bryły i&nbsp;detalu, optyki i&nbsp;haptyki doświadczenia.`)}</p></div>
  <div class="hero-t"><span class="lbl">${T("Wybrany projekt")}</span><h2 class="ttl"><a href="#p-${f.s}">${nb(f.t)}</a></h2><p class="meta">${metaOf(f)}</p><a class="more" href="#p-${f.s}">${T("Zobacz projekt")}</a></div></section>`;
  h+=bl(T("Najnowsze"),mix(newest,0),`<a class="more" href="#prace">${T("Wszystkie prace")}</a>`);
  /* sekcja „Witamy” – treść przeniesiona na pierwszy ekran (18.11.2026) */
  h+=`<section class="dz-strip" aria-label="${esc(Tt("Dziedziny"))}"><span class="lbl">${T("Co projektujemy")}</span><ul>${DZA.map(([d,n])=>`<li><a href="#prace/${d}"><span class="ttl">${esc(n)}</span><span class="n">${ofD(d).length}</span></a></li>`).join("")}</ul><a class="more" href="#indeks">${T("Indeks wszystkich prac ({n})",{n:P.length})}</a></section>`;
  let si=0;
  DZA.forEach(([d,n])=>{
    const all=ofD(d),list=all.filter(p=>!shown.has(p.s)).slice(0,3);
    if(!list.length)return;
    h+=bl(n,list.length===3?mix(list,++si):mix(list,0),`<a class="more" href="#prace/${d}">${T("{n}: wszystkie prace ({c})",{n:esc(n),c:all.length})}</a>`);
  });
  return h;
};
/* filtry jak u Norm: rząd dziedzin, pod nim typy wybranej dziedziny */
function chips(base,d,t){
  let h=`<nav class="flt" aria-label="${esc(Tt("Filtr prac"))}"><ul>`+[["",Tt("Wszystkie"),P.length],...DZA.map(([k,n])=>[k,n,ofD(k).length])].map(([k,n,c])=>`<li><a href="#${base}${k?"/"+k:""}"${(d||"")===k?' aria-current="true"':""}>${esc(n)}<sup>${c}</sup></a></li>`).join("")+`</ul>`;
  if(d){const ty=TYA(d);if(ty.length>1)h+=`<ul class="t2">`+[["",Tt("Wszystkie"),ofD(d).length],...ty.map(([k,,n])=>[k,n,ofT(k).length])].map(([k,n,c])=>`<li><a href="#${base}/${d}${k?"/"+k:""}"${(t||"")===k?' aria-current="true"':""}>${esc(n)}<sup>${c}</sup></a></li>`).join("")+`</ul>`}
  return h+`</nav>`;
}
function prace(d,t){
  if(d&&!DN[d])d="";if(t&&!(TN[t]&&TY.find(x=>x[0]===t)[1]===d))t="";
  const list=t?ofT(t):d?ofD(d):DZA.flatMap(([k])=>ofD(k));
  return head(d?esc(DN[d]):T("Prace"))+chips("prace",d,t)+(list.length?mix(list,0,d==="design"):`<p class="empty">${T("Wkrótce.")}</p>`);
}
function indeks(d,t){
  if(d&&!DN[d])d="";if(t&&!(d&&TN[t]&&TY.find(x=>x[0]===t)[1]===d))t="";
  const grp=(d?DZA.filter(x=>x[0]===d):DZA).map(([k,n])=>{
    const l=(t?ofT(t):ofD(k)).sort((a,b)=>TY.findIndex(x=>x[0]===a.T)-TY.findIndex(x=>x[0]===b.T)||yr(b)-yr(a));
    return `<section class="ix-g"><h2 class="ix-h"><span class="ttl">${esc(n)}</span><span class="n">${l.length}</span></h2><ol class="ix">${l.map(p=>`<li><a href="#p-${p.s}" data-th="${ROOT}p/${p.s}/${SRCSET&&dimOf("p/"+p.s+"/t")&&dimOf("p/"+p.s+"/t")[0]>=480?"t-480.webp":"t.jpg"}${ver(p)}"><span class="ix-t">${nb(p.t)}</span><span class="ix-k">${esc(TNs(p.T))}</span><span class="ix-w">${esc(p.w||"")}</span><span class="ix-y">${esc(p.y||"")}</span></a></li>`).join("")}</ol></section>`}).join("");
  return head(T("Indeks"),T("Wszystkie prace w&nbsp;jednym miejscu – {n}&nbsp;{u}.",{n:P.length,u:TP(P.length,"pozycja","pozycje","pozycji")}))+chips("indeks",d,t)+`<div class="ix-w8">${grp}</div><img class="ix-pv" id="ixPv" alt="" hidden>`;
}
V.prace=()=>prace("","");V.indeks=()=>indeks("");
/* stare adresy (#projekty, #domy, #hotele…) prowadzą do nowych */
const OLD={projekty:"prace",design:"prace/design",scena:"prace/sztuka/scenografia","p-design-publikacja-bizneshotel-2015":"media"};
Object.entries(Z_KAT).forEach(([k,t])=>{const y=TY.find(x=>x[0]===t);OLD[k]="prace/"+y[1]+"/"+t});
OLD.wnetrza="prace/wnetrza";
/* pusty typ albo dziedzina → poziom wyżej */
Object.keys(OLD).forEach(k=>{let s=OLD[k].split("/");if(s[2]&&!ofT(s[2]).length)OLD[k]="prace/"+s[1];s=OLD[k].split("/");if(s[1]&&!ofD(s[1]).length)OLD[k]="prace"});

V["o-nas"]=()=>head(T("Pracownia"))+`<p class="statement">${T(`Architektura to przede wszystkim relacje – między ludźmi oraz między człowiekiem a&nbsp;przestrzenią.`)}</p>
<div class="about">
  <figure class="f1"><img loading="lazy" src="${ROOT}img/o-nas/relacje.jpg" width="1050" height="1400" alt="${esc(Tt(`Grzegorz i Hanna Kłopoccy z zespołu Metafory`))}"><figcaption>${T(`Od spotkania zaczyna się każdy projekt`)}</figcaption></figure>
  <div class="t1">
    <p>${T(`Od 1997 roku projektuję domy, wnętrza i&nbsp;miejsca, w&nbsp;których ludzie się spotykają. Z&nbsp;czasem zrozumiałem, że najważniejsze w&nbsp;architekturze dzieje się między ludźmi – między tymi, którzy z&nbsp;niej korzystają. Proporcja, kolor i&nbsp;bryła są ważne. Ważne są ergonomia, funkcjonalność i&nbsp;wygoda. Ale design i&nbsp;funkcja mają przede wszystkim służyć temu, żeby ludziom łatwiej się ze sobą żyło i&nbsp;żeby mogli budować relacje.`)}</p>
    <p>${T(`Pracownia jest kwintesencją naszych wcześniejszych doświadczeń. Zebraliśmy w&nbsp;niej to, czego przez lata nauczyła każdego z&nbsp;nas praca z&nbsp;ludźmi: ich opowieści o&nbsp;życiu, potrzebach i&nbsp;priorytetach.`)}</p>
    <p>${T(`Założyliśmy ją w&nbsp;2026 roku po to, by projektować przestrzeń, w&nbsp;której łatwiej być razem i&nbsp;łatwiej znaleźć miejsce wyciszenia. Gdzie można być samemu i&nbsp;gdzie można być w&nbsp;relacji.`)}</p>
    <p class="sig"><em>Grzegorz Kłopocki</em></p>
    <details class="more-d" name="pracownia-roz"><summary>${T(`Trzy relacje`)}</summary>
      <p>${T(`Naszą definicją architektury jest relacja w&nbsp;przestrzeni. Widzimy ją w&nbsp;trzech kategoriach ważności.`)}</p>
      <p>${T(`Pierwsza to relacja przedmiotu z&nbsp;przedmiotem: proporcja, kolor, bryła, kształt. To „design”. Działa najmocniej na oko, więc łatwo uznać go za najważniejszy – często to on decyduje o&nbsp;naszych wyborach. Ta relacja jest najmniej ważna, choć ważna. Ma służyć następnej.`)}</p>
      <p>${T(`Druga to relacja człowieka z&nbsp;przedmiotem. Krzesło z&nbsp;siedziskiem na wysokości 1,40&nbsp;m, choć piękne, nie będzie służyć. Korytarz o&nbsp;wysokości 1,40&nbsp;m będzie nie do przejścia. Tę kategorię nazywamy „ergonomią i&nbsp;funkcjonalnością”. Ona również służy kolejnej.`)}</p>
      <p>${T(`Trzecia to relacja między ludźmi. To ona rozstrzyga, czy architektura jest dobra. To „życie w&nbsp;przestrzeni”. Edward T. Hall opisał w&nbsp;„The Hidden Dimension” (1966) strefy odległości: intymną (do ok.&nbsp;45&nbsp;cm), osobistą (do ok.&nbsp;1,20&nbsp;m) i&nbsp;społeczną (do ok.&nbsp;3,5&nbsp;m). W&nbsp;każdej z&nbsp;nich, w&nbsp;małej skali i&nbsp;w&nbsp;dużej, przestrzeń może dawać ludziom okazję do spotkania, do budowania relacji, do przeżywania życia.`)}</p>
    </details>
    <details class="more-d" name="pracownia-roz"><summary>${T(`Różne skale`)}</summary>
      <p>${T(`Moja droga projektowa prowadziła przez różne skale: grafikę, tapetę, lampę, mebel, dom, osiedle, miasto. To doświadczenia podobne, a&nbsp;jednak inne. Grafika, tapeta czy przedmiot użytkowy działają designem, ale też fakturą – a&nbsp;to, czego dotykamy z&nbsp;bliska, wpływa na to, jak zapamiętujemy całą przestrzeń, w&nbsp;której to się wydarzyło.`)}</p>
      <p>${T(`Projektowanie w&nbsp;różnej skali pozwala lepiej zrozumieć zależności między nimi. W&nbsp;każdej jest człowiek – w&nbsp;relacji z&nbsp;przedmiotem albo z&nbsp;przestrzenią. I&nbsp;w&nbsp;każdej chodzi o&nbsp;to samo: żeby żyło mu się lepiej. Żeby doświadczenie intymne w&nbsp;małej skali, osobiste i&nbsp;społeczne w&nbsp;większej, aż po doświadczenie miejskie, a&nbsp;czasem nawet makrospołeczne, było doświadczeniem dobrym.`)}</p>
      <p>${T(`Dlatego Design i&nbsp;Grafika stoją na tej stronie obok Architektury. To jedna droga, tylko w&nbsp;różnej skali.`)}</p>
    </details>
  </div>
  <div class="facts lines">
    <div><span class="n">1997</span><p>${T(`pierwsze projekty naszych architektów`)}</p></div>
    <div><span class="n">2026</span><p>${T(`zostaje założona spółka Metafora Architekci Sp. z&nbsp;o.o.`)}</p></div>
    <div><span class="n">${T(`ponad&nbsp;160`)}</span><p>${T(`domów jednorodzinnych w&nbsp;dorobku naszych architektów`)}</p></div>
    <a class="wgl" href="#woodgood"><img loading="lazy" src="${ROOT}img/logo-woodgood.png" width="900" height="625" alt="WoodGood"><p>${T(`Nasza marka produktowa: domy modułowe z&nbsp;drewna klejonego krzyżowo (CLT).`)}</p></a>
  </div>
  <figure class="f2"><img loading="lazy" src="${ROOT}img/o-nas/portret.jpg" width="995" height="1400" alt="${esc(Tt(`Hanna Kłopocka, artystka i scenografka z zespołu Metafory, w fotelu`))}"><figcaption>${T(`Dobry design dobrze się użytkuje`)}</figcaption></figure>
</div>`;

const FAZY=[
["Marzenia, wizje","Projektowanie wstępne","4–8 tygodni",["To faza gromadzenia informacji, analiz i wniosków, które stają się fundamentem kolejnych faz. Poznajemy Twoje potrzeby, styl życia, cele i założenia.","Zapraszamy Cię na sesję twórczą: poznajemy się, inspirujemy się nawzajem, rozmawiamy o marzeniach, rozwiewamy obawy i urealniamy obraz. Analizujemy warunki terenowe – klimat, wiatry, nasłonecznienie, grunt, zieleń, sąsiedztwo, kontekst historyczny, prawo miejscowe i budowlane – a potem nakładamy na nie filtry zależne od Ciebie: styl życia, upodobania, budżet, terminy i cele. Tak powstaje pierwsza przymiarka domu na działce i wstępny program."],["Analizy warunków i wytycznych wyjściowych","Szkice proponowanych rozwiązań","Wytyczne do sposobu zabudowy","Wstępny program inwestycji","Wstępny budżet i harmonogram"],"Karty projektu i kwestionariusza do sesji twórczej (wzory wysyłamy), wypisu i wyrysu z rejestru gruntów, miejscowego planu albo decyzji o warunkach zabudowy, opinii geotechnicznej, mapy 1:500 – a przede wszystkim otwartości, szczerości i zaufania. Brakujące dokumenty możemy zlecić w Twoim imieniu."],
["Koncept","Projektowanie koncepcyjne","6–12 tygodni",["Układamy sposób i jakość życia w przestrzeni. Świadomie projektujemy relacje między domownikami, między ludźmi a przestrzenią i w samej przestrzeni. Powstaje bryła budynku i idea elewacji wpisana w krajobraz.","Z wielu idei i szkiców wyłaniamy koncepcję spójną formalnie, programowo, budżetowo i funkcjonalnie – po akceptacji jest podstawą dalszej pracy. To dobry moment, żeby nadać inwestycji nazwę z charakterem, na przykład „Zakątek pod dębami”."],["Kilka spotkań twórczych","Koncepcja zagospodarowania terenu","Rzuty kondygnacji i elewacje","Model 3D","Wstępny kosztorys szacunkowy","Skorygowany harmonogram","Wizualizacje – na życzenie"],"Zaangażowania i czasu: decyzji o programie użytkowym, technologii i materiałach, akceptacji układu pomieszczeń i wstępnego budżetu oraz pełnomocnictwa do reprezentowania Cię w urzędach i u dostawców mediów."],
["Rozwój","Projektowanie zasadnicze, model cyfrowy i uzgodnienia","2–4 tygodnie + uzgodnienia",["Na podstawie zatwierdzonej koncepcji tworzymy cyfrowy model budynku i dokładnie sytuujemy go na mapie do celów projektowych. Doprecyzowujemy relacje przestrzenne i szczegóły, ostatecznie uzgadniamy technologie.","Do pracy zapraszamy inżynierów i specjalistów innych branż. To również czas na wystąpienie o warunki przyłączenia mediów i zjazd z drogi – jeśli chcesz, załatwimy to w Twoim imieniu. Rysunki wyglądają już jak budowlane, ale na ich podstawie nie można jeszcze budować."],["Projekt zagospodarowania terenu z sieciami","Rzuty kondygnacji","Elewacje z dyspozycją materiałową","Model cyfrowy 3D","Podkłady dla branż","Kosztorys szacunkowy"],"Ostatecznych decyzji o konstrukcji, elewacjach, dachu i technologiach. Do tego warunków przyłączenia mediów, wyłączenia gruntu z produkcji rolnej, uzgodnienia zjazdu, a na terenach chronionych – uzgodnienia konserwatorskiego."],
["Pozwolenia","Projektowanie budowlane – rysunki „dla urzędu”","3–5 tygodni + ok. 90 dni procedury",["Na podstawie wcześniejszych opracowań i wspólnych decyzji przygotowujemy projekt budowlany potrzebny do uzyskania pozwolenia na budowę. Jego zakres służy weryfikacji w urzędzie, a po wydaniu decyzji staje się wiążący dla dalszych opracowań.","Jeśli zechcesz, reprezentujemy Cię w postępowaniu. Urząd ma na decyzję 65 dni, do tego dochodzą doręczenia i uprawomocnienie – realnie pozwolenia można się spodziewać po około 90 dniach od złożenia dokumentów."],["Projekt budowlany","Projekt zagospodarowania terenu","Złożenie wniosku w Twoim imieniu","Koordynacja administracyjna"],"Niewiele – większość decyzji już zapadła. Kontakty z urzędem, które bywają czasochłonne, możemy poprowadzić za Ciebie."],
["Technologia","Projektowanie techniczne – rysunki „dla budowlańców”","8–10 tygodni",["Równolegle z procedurą w urzędzie przygotowujemy projekt techniczny: koordynujemy branże i uzupełniamy projekt budowlany o dane technologiczne, konstrukcyjne i instalacyjne. Na jego podstawie można formalnie rozpocząć budowę i rozmawiać z wykonawcami.","To odpowiedni moment na wybór kierownika budowy. Pomagamy w rozmowach z wykonawcami, w negocjacjach i układaniu harmonogramu. Projekt techniczny nie jest jeszcze dokumentacją wykonawczą."],["Koordynacja międzybranżowa","Wielobranżowy projekt techniczny","Oświadczenie o wykonaniu projektu technicznego"],"Udziału w rozmowach z wykonawcami. Warto już teraz pomyśleć o projekcie wnętrz (faza 7) – przyłącza i instalacje ustawione na tym etapie to mniej zmian i kosztów na budowie."],
["Produkcja","Projektowanie wykonawcze, realizacja i nadzór","4–10 tygodni + 10–20 wizyt",["Wykonujemy rysunki szczegółowe: od detali architektonicznych przez konstrukcję po instalacje. Zakres ustalamy z kierownikiem budowy – im więcej wyjaśnimy w projekcie, tym mniej zostaje do interpretacji wykonawcy i tym mniej okazji do zmian w umówionych pracach.","Przy budowie prywatnej rysunki powstają sukcesywnie, z wyprzedzeniem prac. W tym czasie jesteśmy Twoim doradcą w kontaktach z wykonawcami i pomagamy podejmować decyzje techniczne."],["Rysunki wykonawcze konstrukcji, architektury i instalacji","Spotkania koordynacyjne z kierownikiem budowy","Nadzór autorski na budowie","Kosztorys inwestorski"],"Akceptacji niektórych rozwiązań szczegółowych. Najlepiej, gdy ta faza zazębia się z projektem wnętrz – unikamy wtedy zmian w trakcie prac wykończeniowych."],
["Haptyka","Projektowanie wnętrz, krajobrazu i zieleni","10–20 tygodni",["Projektujemy wnętrza: wspólnie dobieramy materiały, kolory, struktury i faktury, wygodne meble stałe i ruchome, oświetlenie i wyposażenie. Zestawiamy i zamawiamy materiały, a potem nadzorujemy ich montaż.","Projektujemy też otoczenie budynku – plany widokowe, sceny, perspektywy, może sad albo zielnik. Inwestycja to cała posesja, więc dom, wnętrze i ogród układamy spójnie, z pomocą specjalistów od zieleni i prac ogrodowych."],["Koncepcja wnętrz","Rysunki realizacyjne wnętrz","Projekt krajobrazu i zieleni","Nadzór autorski"],"Dużego zaangażowania: wyboru wykończeń i wczucia się w to, jak będziesz żyć w przestrzeni – w domu i wokół niego. My podpowiadamy scenariusze, decyzje są Twoje."],
["Praktyka","Wprowadzenie się, wyposażenie, organizacja","3–6 tygodni",["Wspólnie planujemy miejsce każdego elementu wyposażenia – od tkanin po naczynia i drobiazgi codziennego użytku. Dobrze ułożona przestrzeń od początku to łatwy porządek na lata.","Pomagamy dobrać nowe wyposażenie kolorystycznie, stylowo i ilościowo, a na koniec złożyć zawiadomienie o zakończeniu budowy. Potem po prostu przyjeżdżasz i zaczynasz mieszkać, pracować, tworzyć. Gratulacje!"],["Dyspozycja i adresacja wyposażenia","Indywidualny charakter wnętrza przez dobór detali","Katalog wyposażenia","Zawiadomienie o zakończeniu budowy"],"Bardzo dużego zaangażowania – to Ty będziesz używać każdego zakamarka. Każdą decyzję podejmujemy razem, świadomie i celowo."]];
V.proces=()=>head(T("Proces"))+`<p class="lead-c">${T(`Wypracowaliśmy nasz standard współpracy. Możemy Cię wesprzeć od rozmowy o&nbsp;marzeniach po otwarcie drzwi w&nbsp;pierwszy dzień zamieszkania. Każda faza procesu kończy się konkretnym opracowaniem i&nbsp;Twoją akceptacją, a&nbsp;fazę&nbsp;1 traktujemy jako fundament każdej współpracy.`)}</p><ol class="phases">`+
  FAZY.map((f,i)=>`<li class="ph"><button class="ph-b" type="button" aria-expanded="false" aria-controls="ph-${i+1}"><span class="no">${T("Faza {n}",{n:i+1})}</span><span class="nm">${esc(Tt(f[0],null,"nazwa fazy"))}</span><span class="ds">${nb(Tt(f[1],null,"opis fazy"))}</span><span class="tm">${nb(Tt(f[2],null,"czas trwania"))}</span><span class="pl" aria-hidden="true">+</span></button><div class="ph-p" id="ph-${i+1}" hidden><div class="c1">${f[3].map(t=>`<p>${nb(Tt(t,null,"opis"))}</p>`).join("")}</div><div class="c2"><span class="lbl">${T("Wyniki")}</span><ul>${f[4].map(t=>`<li>${nb(Tt(t,null,"wyniki"))}</li>`).join("")}</ul><span class="lbl">${T("Potrzebujemy od Ciebie")}</span><p>${nb(Tt(f[5],null,"potrzebujemy od Ciebie"))}</p></div></div></li>`).join("")+`</ol>`;

V.woodgood=()=>`<div class="pg-h"><h1>WoodGood</h1></div><div class="wg-h"><img src="${ROOT}img/logo-woodgood.png" width="900" height="625" alt="WoodGood"><p>${T(`Nasza marka produktowa i&nbsp;kierunek rozwoju do&nbsp;2030: domy modułowe z&nbsp;drewna klejonego krzyżowo (CLT). Prefabrykacja, szybka budowa i&nbsp;zdrowy mikroklimat.`)}</p></div>${mix(P.filter(p=>p.b==="wg"),0)}`;

CTX="zespół";
const DOIA=`<abbr title="${esc(Tt("Dolnośląska Okręgowa Izba Architektów RP"))}">DOIA RP</abbr>`,GKUIA=`<abbr title="${esc(Tt("Gminna Komisja Urbanistyczno-Architektoniczna"))}">GKUiA</abbr>`;
const Z1=[["team-grzegorz","arch. Grzegorz Kłopocki","założyciel, prezes zarządu, architekt prowadzący","","",[T("upr. bez ograniczeń 156/01/DUW"),T("członek {a}, nr DS‑0315",{a:DOIA}),T("członek {a} w&nbsp;Miękini",{a:GKUIA})]],["team-klementyna","arch. Klementyna Kopczyńska‑Kłopocka","architekt prowadzący","","",[T("upr. bez ograniczeń 157/01/DUW"),T("członkini {a}, nr DS‑0334",{a:DOIA})]],["team-patryk","arch. Patryk Flis","architekt","",""],["team-marianna","Marianna Łata","arch. praktykantka"],["team-hania","Hanna Kłopocka","artystka, scenografka","",""]];
const Z2=[["branza-najbar","inż. Grzegorz Najbar","konstrukcje","",""],["branza-puzanowski","inż. Tomasz Puzanowski","instalacje sanitarne","PROINSTAL",""],["branza-nejman","inż. Marcin Nejman","instalacje elektryczne i teletechniczne","SELVPRO",""],["branza-majda","inż. Mirosław Majda","kierownik budów, nadzory","",""],["branza-steczkiewicz","Krzysztof Steczkiewicz","oświetlenie architektury","2KS",""]];
const Z3=[["branza-delineszew","Nikolaj Delineszew †","nauczyciel, mentor, konstruktor artysta – in memoriam"]];
const personT=([f,n,r,fi,ml])=>`<div class="person pt"><span class="pn">${esc(Tt(n,null,"imię i tytuł"))}</span><span class="pr">${nb(Tt(r,null,"rola"))}</span>${fi?`<span class="pf">${esc(fi)}</span>`:""}${ml?`<a class="pm" href="mailto:${esc(ml)}">${esc(ml)}</a>`:""}</div>`;
const person=([f,n,r,fi,ml,up])=>`<figure class="person"><div class="pic"><img loading="lazy" decoding="async" src="${ROOT}img/zespol/${f}.jpg" width="900" height="1200" alt="${esc(n.replace(/^(arch\.|inż\.)\s/,"").replace(" †",""))}"></div><figcaption><span class="pn">${esc(Tt(n,null,"imię i tytuł"))}</span><span class="pr">${nb(Tt(r,null,"rola"))}</span>${up?`<span class="pqs">${up.map(u=>`<span class="pq">${u}</span>`).join("")}</span>`:""}${fi?`<span class="pf">${esc(fi)}</span>`:""}${ml?`<a class="pm" href="mailto:${esc(ml)}">${esc(ml)}</a>`:""}</figcaption></figure>`;
V.zespol=()=>head(T("Zespół"),T("Dzięki fantastycznym ludziom nasze projekty stają się architekturą."))+`<div class="team">${Z1.map(person).join("")}</div><div class="sub-h"><h2 class="lbl">${T("Specjaliści, z&nbsp;którymi współpracujemy")}</h2></div><div class="team sm w7">${Z2.map(personT).join("")}${Z3.map(person).join("").replace('class="person"','class="person memo"')}</div>`;

/* Media: galeria kafli (te same .grid/.tile co prace), od najnowszej. Filmy są tu, a widok #filmy (odtwarzacz) zostaje pod starym adresem. */
const PUBID="design-publikacja-bizneshotel-2015";
let _pub;const pubP=()=>{if(_pub===undefined){const p=(window.PROJEKTY||[]).find(x=>x.s===PUBID);_pub=p?trProj(p):null}return _pub};
const PUBCAP=["okładka","rozkładówka, s. 10–11","diagram HOTELSRECOVERY","s. 12"];
/* linia pod tytułem kafla: człony rozdzielone kreską; liczby i lata bez zmian, linki zostają, reszta ze słownika */
const mm=(...a)=>a.map(x=>/^[\d\/–-]+$|^<a /.test(x)?x:T(x)).join("<i>|</i>");
const pubLB=()=>{const p=pubP();if(!p)return[];const v=ver(p);return p.img.map(([n,r],q)=>({src:`${ROOT}p/${p.s}/${pad(n)}.jpg${v}`,b:`p/${p.s}/${pad(n)}`,v,cap:"bizneshotel 3(9)/2015 – "+Tt(PUBCAP[q]||"artykuł",null,"podpis zdjęcia"),r}))};
/* nagrody: zdjęcia ze starej strony w img/media/<id>/NN.jpg (k: f = fotografia, w = wizualizacja; bez „retuszu AI”, nic nie retuszowano); [numer, proporcja, podpis] */
const MEDIA_IMG={
  /* CC BY-SA 4.0: podpis autora, link do źródła i licencji oraz informacja o zmianach są obowiązkowe (linia pod kaflem) */
  "2004-kamienica-wroclaw":{k:"f",t:"Kamienica na Starówce we Wrocławiu",i:[[1,0.7,"stan z 2015 r., fot. Daviidos, CC BY-SA 4.0"]]},
  "2004-zlote-projekty":{k:"",t:"DOMY – Złote projekty 2004",i:[[1,0.757,"s. 59 · dom z poddaszem 137 m²"],[2,0.784,"s. 60 · dom z poddaszem 151 m²"],[3,0.776,"s. 61 · dom parterowy 161 m²"]]},
  "2008-mieszkanie-vasco-integracja":{k:"f",t:"Mieszkanie we Wrocławiu – VASCO Integracja 2008",i:[[1,1.5,"salon"],[2,1.5,"salon"],[3,1.5,"kuchnia"],[4,1.5,"kuchnia"],[5,1.5,"łazienka"]]},
  "2004-dom-c-o-t-t-o":{k:"w",t:"Dom C-O-T-T-O",i:[[1,1.66,"widok"],[2,1.57,"widok"],[3,1.68,"widok"],[4,1.33,"widok z góry"],[5,1.69,"elewacja"],[6,1.71,"elewacja"],[7,1.6,"elewacja"],[8,1.6,"elewacja"]]},
  "2002-aula-swspiz-lodz":{k:"f",t:"Aula SWSPiZ w Łodzi",i:[[1,1.46,"aula główna"],[2,1.46,"aula główna"],[3,1.67,"aula główna"],[4,1.46,"aula główna"],[5,1.46,"aula główna"],[6,1.41,"aula główna"]]},
  "2000-modex-ii-zgorzelec":{k:"f",t:"Butik MODEX II w Zgorzelcu",i:[[1,.72,"butik"],[2,.71,"butik"],[3,.68,"butik"],[4,.73,"butik"]]}
};
const mLB=id=>{const m=MEDIA_IMG[id];return m?m.i.map(([n,r,c])=>({src:`${ROOT}img/media/${id}/${pad(n)}.jpg?v=261130`,v:"",cap:Tt(m.t,null,"podpis")+" – "+Tt(c,null,"podpis zdjęcia"),r})):[]};
const mTile=(o)=>`<div class="tile"><a class="tile-a"${o.href?` href="${o.href}"`:""}${o.ext?' target="_blank" rel="noopener"':""}${o.pub?` data-pub="${o.pub}" role="button"`:""}><span class="tile-ph${o.img?"":" no"}">${o.img?`<img loading="lazy" decoding="async" src="${ROOT}${o.img}" ${o.wh||'width="1400" height="1050"'} alt=""${o.pos?` style="object-position:${o.pos}"`:""}>`:`<b>${o.yr||""}</b>`}</span><span class="ttl">${o.t}</span><span class="d${o.full?" full":""}">${o.d}</span>${o.au?`<span class="au">${o.au}</span>`:""}${o.cta?`<span class="more">${o.cta}</span>`:""}</a><span class="meta">${o.m}</span></div>`;
const aw=(id,o)=>{const m=MEDIA_IMG[id];return Object.assign({img:`img/media/${id}/01.jpg?v=261130`,pub:id,href:"#media",cta:m.k==="w"?T("Zobacz wizualizacje ({n})",{n:m.i.length}):T("Zobacz zdjęcia ({n})",{n:m.i.length})},o)};
V.media=()=>{
  const p=pubP();
  /* od najnowszej; pozycje „potwierdzone” lub „prawdopodobne” wg Z-261130-33; bez zdjęć – kafel tekstowy */
  const n=[
    {img:"p/wnetrze-poznan-jezyce/t.jpg",href:"#p-wnetrze-poznan-jezyce",t:T(`Murator – nominacja do nagrody głównej Remont Roku 2018`),d:T(`Nominacja do nagrody głównej w&nbsp;konkursie Remont Roku 2018 miesięcznika „Murator” dla koncepcji mieszkania w&nbsp;poznańskiej kamienicy.`),cta:T(`Zobacz projekt`),m:mm("2018","Nominacja")},
    aw("2008-mieszkanie-vasco-integracja",{pub:"",href:"#p-wnetrze-mieszkanie-wroclaw-2008",cta:T(`Zobacz projekt`),t:T(`III nagroda · konkurs VASCO Integracja 2008`),d:T(`Mieszkanie-apartament o&nbsp;powierzchni 90&nbsp;m² we Wrocławiu (projekt 2008, realizacja 2009). Nagrodę w&nbsp;III edycji konkursu autorzy projektu odebrali na gali w&nbsp;Warszawie 16&nbsp;maja 2009.`),m:mm("2008","Nagroda","Wnętrze mieszkalne")}),
    aw("2004-kamienica-wroclaw",{pos:"50% 8%",wh:'width="1500" height="2144"',cta:T(`Zobacz zdjęcie`),t:T(`I nagroda · konkurs na przebudowę kamienicy na Starówce we Wrocławiu`),d:T(`Projekt przebudowy kamienicy na budynek usługowy, wykonany we współpracy z&nbsp;Autorskim Studiem Architektury Strzebala Cichoń.`),m:mm("2004","Nagroda",`<a href="https://commons.wikimedia.org/wiki/File:Wroc%C5%82aw_Breslau_Plac_Solny_Nr._4.JPG" target="_blank" rel="noopener">${T("Fot. Daviidos, 2015")}</a>`,`<a href="https://creativecommons.org/licenses/by-sa/4.0/deed.pl" target="_blank" rel="noopener">CC&nbsp;BY‑SA&nbsp;4.0</a>`,"Kadr i perspektywa zmienione")}),
    aw("2004-zlote-projekty",{t:T(`Wyróżnienia · katalog „DOMY – Złote projekty 2004” (Murator)`),d:T(`Trzy projekty domów jednorodzinnych autorstwa architektów zespołu w&nbsp;katalogu Wydawnictwa Murator nr&nbsp;1/2004: dom z&nbsp;poddaszem 137&nbsp;m², dom z&nbsp;poddaszem 151&nbsp;m² i&nbsp;dom parterowy 161&nbsp;m².`),au:T(`Klementyna Kopczyńska‑Kłopocka, Grzegorz Kłopocki, Ewa Bryniak`,null,"autorzy"),cta:T(`Zobacz strony katalogu (3)`),m:mm("2004","Wyróżnienia","Katalog, s.&nbsp;59–61")}),
    aw("2004-dom-c-o-t-t-o",{pub:"",href:"#p-dom-cotto-oborniki",cta:T(`Zobacz projekt`),img:"p/dom-cotto-oborniki/01.jpg",t:T(`III nagroda · konkurs „Dom ceramiczny z&nbsp;poddaszem użytkowym” · Dom C-O-T-T-O`),d:T(`Dom jednorodzinny z&nbsp;poddaszem użytkowym, 190&nbsp;m², Oborniki Śląskie. Nagroda w&nbsp;ogólnopolskim konkursie z&nbsp;patronatem „Architektury-Murator” i&nbsp;„Architektury &amp; Biznesu”.`),m:mm("2003/2004","Nagroda","Wizualizacje")}),
    aw("2002-aula-swspiz-lodz",{t:T(`Wyróżnienie · konkurs „GIPS – sztuka wyobraźni”`),d:T(`Wyróżnienie w&nbsp;konkursie na najlepszą realizację roku 2002: aula główna uczelni SWSPiZ w&nbsp;Łodzi, wnętrze o&nbsp;powierzchni ok.&nbsp;4000&nbsp;m².`),m:mm("2002","Wyróżnienie","Wnętrze uczelni")}),
    {yr:"2001",href:"#media",t:T(`III nagroda · ogólnopolski konkurs na najładniejszą budowę roku 2001`),d:T(`Nagroda za wnętrza Wratislavia Center we Wrocławiu.`),au:T(`Autorzy: Klementyna Kopczyńska‑Kłopocka, Jerzy Chmura<br>IMPRESSIO Sp. z&nbsp;o.o.`,null,"autorzy"),m:mm("2001","Nagroda","Wnętrza")},
    {yr:"2000/2001",href:"#media",t:T(`Nominacja · nagroda na najładniejszy obiekt użyteczności publicznej Wrocławia`),d:T(`Nominacja dla Hotelu Maria Magdalena we Wrocławiu, zaprojektowanego we współpracy z&nbsp;Autorskim Studiem Architektury Strzebala Cichoń.`),m:mm("2000/2001","Nominacja")},
    aw("2000-modex-ii-zgorzelec",{t:T(`Wyróżnienie · konkurs na najlepsze wnętrze w&nbsp;pasażu Real w&nbsp;Zgorzelcu`),d:T(`Wyróżnienie dla butiku MODEX II (ok. 40&nbsp;m²) jako najlepszego butiku w&nbsp;pasażu Real. Realizacja z&nbsp;2000 roku.`),pos:"50% 40%",m:mm("2000","Wyróżnienie","Wnętrze handlowe")})
  ];
  const t=[
    {img:"p/mieszk-osiedle-saczne-wzgorze/t.jpg",href:"#p-mieszk-osiedle-saczne-wzgorze",t:T(`Videocast RTCK „Osiedla RTCK – Życie w&nbsp;architekturze”`),d:T(`Rozmowa z&nbsp;Grzegorzem Kłopockim o&nbsp;osiedlu Sączne Wzgórze w&nbsp;Nowym Sączu, o&nbsp;relacjach między sąsiadami i&nbsp;przestrzeni, która je wzmacnia.`),cta:T(`Zobacz projekt`),m:mm("2020","Videocast","<a href=\"https://www.youtube.com/watch?v=aUitmhKR0PA\" target=\"_blank\" rel=\"noopener\">YouTube ↗</a>")},
    {img:"p/mieszk-osiedle-saczne-wzgorze/02.jpg",href:"https://player.vimeo.com/video/484028090",ext:1,t:T(`Wizualizacja osiedla Sączne Wzgórze – film`),d:T(`Film z&nbsp;wizualizacją osiedla Sączne Wzgórze w&nbsp;Nowym Sączu.`),cta:T(`Obejrzyj na Vimeo ↗`),m:mm("2020","Film")}];
  if(p)t.push({img:"p/"+PUBID+"/01.jpg"+ver(p),wh:'width="1920" height="2400"',pos:"50% 0",pub:"biz",href:"#media",t:T(`bizneshotel nr&nbsp;3(9)/2015 – artykuł HOTELSRECOVERY&nbsp;concept`),d:nb(p.d),full:1,au:p.au.split("\n").map(esc).join("<br>"),cta:T(`Zobacz zdjęcia artykułu (4)`),m:mm("2015","Publikacja","Trends &amp; Design, s.&nbsp;10–12")});
  return head(T("Media"),T("Nagrody, wyróżnienia, publikacje i&nbsp;filmy o&nbsp;projektach architektów zespołu."))+`<div class="sub-h f"><h2 class="lbl">${T("Nagrody i&nbsp;wyróżnienia")}</h2></div><div class="grid mgal">${n.map(mTile).join("")}</div><div class="sub-h"><h2 class="lbl">${T("Publikacje i&nbsp;filmy")}</h2></div><div class="grid mgal">${t.map(mTile).join("")}</div>`;
};
V.filmy=()=>head(T("Filmy"))+`<div class="film"><video controls playsinline preload="none" poster="${ROOT}video/hero-poster.jpg"><source src="${ROOT}video/hero.mp4" type="video/mp4" media="(min-width: 901px)"><source src="${ROOT}video/hero-720.mp4" type="video/mp4"></video><p class="meta">${mm("Metafora Architekci","film o&nbsp;pracowni")}</p></div><div class="film-l"><p class="meta">${mm("Osiedle RTCK – Sączne Wzgórze","Nowy Sącz","2020")}</p><p><a class="more" href="https://player.vimeo.com/video/484028090" target="_blank" rel="noopener">${T("Wizualizacja osiedla – film (Vimeo) ↗")}</a></p><p><a class="more" href="https://www.youtube.com/watch?v=aUitmhKR0PA" target="_blank" rel="noopener">${T("Rozmowa o&nbsp;osiedlu – videocast RTCK (YouTube) ↗")}</a></p></div>`;

/* mapa w kontakcie: najpierw obie lokalizacje, „Mapa” pod adresem przybliża dane biuro */
const POLIT=EN?"/en/polityka-prywatnosci.html":ROOT+"polityka-prywatnosci.html";
const KMAP0=`<svg viewBox="0 0 1400 600" role="img" aria-label="${esc(Tt("Mapa: Wrocław, biuro główne"))}"><image href="${ROOT}map/przeglad.jpg" width="1400" height="600"/>
<g class="kpin" data-map="wro" transform="translate(950 505)"><circle class="r" r="20"/><circle class="d" r="8"/><text class="t1" x="24" y="-10">${T("WROCŁAW",null,"=nazwa własna")}</text><text class="t2" x="24" y="22">${T("biuro główne")}</text></g></svg>`;
const KMAP={wro:[Tt("Wrocław – biuro główne"),"https://www.google.com/maps/search/?api=1&query=Legnicka%2055%2C%2054-203%20Wroc%C5%82aw"]},kmC={};
function kmShow(id){
  const box=$("#kmIn");if(!box)return;const k=$("#kmK"),b=$("#kmB"),g=$("#kmG");
  const put=html=>{box.classList.add("fade");setTimeout(()=>{box.innerHTML=html;box.classList.remove("fade")},180)};
  if(!id||!KMAP[id]){put(KMAP0);k.textContent=KMAP.wro[0];b.hidden=true;g.href="https://www.google.com/maps/search/?api=1&query=Legnicka%2055%2C%2054-203%20Wroc%C5%82aw";return}
  k.textContent=KMAP[id][0];b.hidden=false;g.href=KMAP[id][1];
  if(kmC[id])put(kmC[id]);else fetch(ROOT+"map/"+id+".svg").then(r=>r.text()).then(s=>{kmC[id]=s.replace(/<metadata>[\s\S]*?<\/metadata>/,"");put(kmC[id])}).catch(()=>{});
  const m=$("#kmap");if(m&&m.getBoundingClientRect().top>innerHeight-200)m.scrollIntoView({behavior:"smooth",block:"center"});
}
document.addEventListener("click",e=>{const t=e.target.closest("[data-map]");if(t){e.preventDefault();kmShow(t.dataset.map);return}if(e.target.closest("#kmB"))kmShow("")});
V.kontakt=()=>head(T("Kontakt"))+`<div class="contact"><div class="cl">
  <p class="note">${T("Opowiedz nam o&nbsp;swoim miejscu. Zapraszamy na półgodzinną bezpłatną konsultację.")}</p>
  <div class="it2"><div class="it"><span class="lbl">${T("Telefon")}</span><a class="v" href="tel:+48606355220">+48 606 355 220</a><span class="acts"><button type="button" data-copy="+48606355220">${T("Kopiuj")}</button></span></div>
  <div class="it"><span class="lbl">${T("E-mail")}</span><a class="v" href="mailto:biuro@metaforaarchitekci.pl">biuro@metaforaarchitekci.pl</a><span class="acts"><button type="button" data-copy="biuro@metaforaarchitekci.pl">${T("Kopiuj")}</button></span></div></div>
  <div class="it2"><div class="it"><span class="lbl">${T("Wrocław – biuro główne")}</span><span class="v">${T(`ul. Legnicka 55/10<br>54-203 Wrocław`,null,"=adres")}</span><span class="acts"><button type="button" data-map="wro">${T("Mapa")}</button></span></div>
  <div class="it"><span class="lbl">${T("Wilkszyn",null,"=nazwa własna")}</span><span class="v">${T("spotkania po wcześniejszym umówieniu")}</span></div></div>
  <div class="kmap" id="kmap">
    <div class="kmap-h"><span class="lbl" id="kmK">${T("Wrocław – biuro główne")}</span><button type="button" id="kmB" hidden>${T("Cała mapa")}</button><a id="kmG" href="https://www.google.com/maps/search/?api=1&amp;query=Legnicka%2055%2C%2054-203%20Wroc%C5%82aw" target="_blank" rel="noopener">Google Maps</a></div>
    <div class="kmap-in" id="kmIn">${KMAP0}</div>
    <p class="kmap-src">${T("Mapa: © autorzy OpenStreetMap")}</p>
  </div>
  <form class="kf" id="kform" novalidate>
    <input type="text" name="www" tabindex="-1" autocomplete="off" class="hp" aria-hidden="true">
    <input type="hidden" name="place" value="${EN?"Kontakt EN":"Kontakt"}">
    <label><span class="lbl">${T("Imię i nazwisko")}</span><input name="name" required autocomplete="name"></label>
    <div class="kf2"><label><span class="lbl">${T("E-mail")}</span><input name="email" type="email" required autocomplete="email"></label>
    <label><span class="lbl">${T("Telefon (opcjonalnie)")}</span><input name="tel" type="tel" autocomplete="tel"></label></div>
    <label><span class="lbl">${T("Wiadomość")}</span><textarea name="msg" rows="4" required minlength="3" placeholder="${esc(Tt("Opowiedz krótko o swoim miejscu i planach"))}"></textarea></label>
    <p class="rodo">${T(`Administratorem Twoich danych jest Metafora Architekci Sp. z&nbsp;o.o., ul. Legnicka 55/10, 54-203 Wrocław. Dane z&nbsp;formularza przetwarzamy, aby odpowiedzieć na wiadomość i&nbsp;ewentualnie przygotować ofertę (art. 6 ust. 1 lit. b i&nbsp;f RODO). Więcej, w&nbsp;tym o&nbsp;Twoich prawach: {a}.`,{a:`<a href="${POLIT}">${T("Polityka prywatności")}</a>`})}</p>
    <div class="kf-f"><button class="more" type="submit">${T("Wyślij wiadomość")}</button><span class="kf-st" id="kfSt" role="status"></span></div>
  </form>
</div><figure><img loading="lazy" src="${ROOT}p/dom-czerna/06.jpg"${ss("p/dom-czerna/06","g","","(max-width:900px) 100vw, 50vw")} alt="${esc(Tt("Wnętrze domu z CLT w Czernej"))}" style="aspect-ratio:${ratio("dom-czerna",6)}"></figure></div>`;

/* formularz kontaktowy: na serwerze przez kontakt.php, w podglądzie – przez program pocztowy */
CTX="formularz";const FMSG=[Tt("Wysyłamy…"),Tt("Strona www – zapytanie"),Tt("Otworzyliśmy program pocztowy z gotową wiadomością – wystarczy ją wysłać."),Tt("Dziękujemy! Wiadomość wysłana, odezwiemy się wkrótce."),Tt("Uzupełnij imię, poprawny e-mail i treść wiadomości."),T("Nie udało się wysłać wiadomości. Zadzwoń: {t} albo napisz: {m}.",{t:"",m:""}),Tt("Imię i nazwisko"),Tt("E-mail"),Tt("Telefon")];   // wczytane od razu, żeby słownik objął też komunikaty niewidoczne na starcie
document.addEventListener("submit",async e=>{
  const form=e.target.closest("#kform");if(!form)return;e.preventDefault();
  const stt=form.querySelector("#kfSt");if(!form.reportValidity())return;
  const fd=new FormData(form);stt.classList.remove("err");stt.textContent=Tt("Wysyłamy…");
  const fail=()=>{stt.classList.add("err");stt.innerHTML=T("Nie udało się wysłać wiadomości. Zadzwoń: {t} albo napisz: {m}.",{t:'<a href="tel:+48606355220">+48&nbsp;606&nbsp;355&nbsp;220</a>',m:'<a href="mailto:biuro@metaforaarchitekci.pl">biuro@metaforaarchitekci.pl</a>'})};
  if(location.protocol==="file:"||!/metaforaarchitekci\.pl$/.test(location.hostname)){
    const b=`${Tt("Imię i nazwisko")}: ${fd.get("name")}\n${Tt("E-mail")}: ${fd.get("email")}\n${Tt("Telefon")}: ${fd.get("tel")}\n\n${fd.get("msg")}`;
    location.href=`mailto:biuro@metaforaarchitekci.pl?subject=${encodeURIComponent(Tt("Strona www – zapytanie"))}&body=${encodeURIComponent(b)}`;
    stt.textContent=Tt("Otworzyliśmy program pocztowy z gotową wiadomością – wystarczy ją wysłać.");return}
  try{const r=await fetch(ROOT+"kontakt.php",{method:"POST",body:fd});const j=await r.json().catch(()=>null);
    if(r.ok&&j&&j.ok){stt.textContent=Tt("Dziękujemy! Wiadomość wysłana, odezwiemy się wkrótce.");form.reset()}
    else if(r.status===400){stt.classList.add("err");stt.textContent=Tt("Uzupełnij imię, poprawny e-mail i treść wiadomości.")}
    else fail()}catch(_){fail()}
});

/* podstrona projektu */
let LB=[];
/* galeria projektu: pod dużym zdjęciem najpierw rząd 2 zdjęć, potem rzędy po 3 (nagłówek grupy zaczyna nowy rząd) */
function rows(items,small){
  const out=[];let i=0;
  while(i<items.length){
    // jedna grupa zdjęć (do następnego nagłówka)
    let j=i+1;while(j<items.length&&!items[j].g)j++;
    const seg=[];let a=i;const sm=!!(small&&small.includes(items[i].q));
    while(a<j){const k=sm?4:out.length||seg.length?3:2,c=Math.min(k,j-a);seg.push(items.slice(a,a+c));a+=c}
    const n=seg.length;
    if(n>1&&seg[n-1].length===1){if(seg[n-2].length>=3)seg[n-1].unshift(seg[n-2].pop());else seg[n-2].push(seg.pop()[0])}   // samotne zdjęcie: 3+1 → 2+2, 2+1 → 3
    if(sm)seg.forEach(r=>r.sm=1);
    out.push(...seg);i=j;
  }
  return out;
}
const groupOf=(p,q)=>{if(!p.g)return "";let g="";Object.keys(p.g).map(Number).sort((a,b)=>a-b).forEach(k=>{if(k<=q)g=p.g[k]});return g};
function project(p){
  const v=ver(p),c=p.img[0];
  const items=p.img.map(([n,r],q)=>({n,r,q,g:p.g&&p.g[q]}));
  LB=items.map(it=>({src:`${ROOT}p/${p.s}/${pad(it.n)}.jpg${v}`,b:`p/${p.s}/${pad(it.n)}`,v,cap:p.t+(groupOf(p,it.q)?" – "+groupOf(p,it.q):""),r:it.r}));
  const DEF=["Dom jednorodzinny","Zabudowa mieszkaniowa","Hotel","Obiekt komercyjny","Wnętrze","Design","Scenografia"];
  const dl=[[Tt("Miejsce"),p.w],[Tt("Klient"),p.kl],[Tt("Zakres"),p.zk],[Tt("Rok"),p.y2?p.y+"\n"+p.y2:p.y],[Tt("Autorzy"),p.au||(p.k==="scena"?Tt("Hanna Kłopocka",null,"=autorzy"):[Tt("architekt Grzegorz Kłopocki",null,"autorzy"),Tt("architekt Klementyna Kopczyńska‑Kłopocka",null,"autorzy")].join("\n"))],[Tt("Zdjęcia"),p.fo],[Tt("Ilustracje"),[...new Set(p.img.filter(([n])=>!(p.pl||[]).some(x=>x[0]===n)).map(([n])=>IMT[(p.imx&&p.imx[n])||p.im]).filter(Boolean))].join(", ")],[Tt("Dziedzina"),DN[p.D]+" · "+TN[p.T]],[Tt("Typ"),DEF.includes((p.o||p).typ)?"":p.typ]].filter(x=>x[1]);
  let h=`<figure class="p-img${c[1]>=1.3?" hero":""}" data-i="0"><img src="${ROOT}p/${p.s}/${pad(c[0])}.jpg${v}"${ss("p/"+p.s+"/"+pad(c[0]),c[0]===1?"h":"g",v,c[1]>=1.3?"100vw":"(max-width:900px) 100vw, 60vw")}${wh("p/"+p.s+"/"+pad(c[0]))} alt="${esc(p.t)}" style="--r:${c[1]}" fetchpriority="high"></figure>
  <div class="p-t"><h1>${nb(p.t)}</h1><p class="meta">${metaOf(p)}</p></div>
  <div class="p-info${p.d?"":" nod"}"><dl class="p-dl">${dl.map(([a,b])=>`<div><dt>${a}</dt><dd>${nb(b).replace(/\n/g,"<br>")}</dd></div>`).join("")}</dl>${p.d?`<div class="p-d">${p.d.split(/\n\n+/).map(x=>`<p>${nb(x)}</p>`).join("")}${p.fl?`<div class="p-fl">${p.fl.map(([t,u])=>`<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)} ↗</a>`).join("")}</div>`:""}${p.b==="wg"?`<a class="wg" href="#woodgood"><img src="${ROOT}img/logo-woodgood.png" width="900" height="625" alt="WoodGood">${T("Projekt marki WoodGood")}</a>`:""}</div>`:""}</div><div class="bl-r"><aside class="bl-s" aria-hidden="true"><span class="vtag">${TAG}</span></aside><div class="bl-c gal">`;
  if(p.g&&p.g[0])h+=`<div class="ghead lbl">${esc(p.g[0])}</div>`;
  rows(items.slice(1),p.gs).forEach(row=>{
    if(row[0].g)h+=`<div class="ghead lbl">${esc(row[0].g)}</div>`;
    const portr=row.length>1&&row.every(x=>x.r<.95);
    h+=`<div class="grow${portr?" portr":""}${row.sm?" sm":""}">`+row.map(x=>`<figure style="flex:${x.r} 1 0" data-i="${x.q}"><img loading="lazy" decoding="async" src="${ROOT}p/${p.s}/${pad(x.n)}.jpg${v}"${ss("p/"+p.s+"/"+pad(x.n),"g",v,rowSizes(row,x))}${wh("p/"+p.s+"/"+pad(x.n))} alt="${esc(p.t)} – ${esc(altKind(p,x.n))} ${x.q+1}" style="--r:${x.r}"></figure>`).join("")+`</div>`;
  });
  h+=`</div></div>`;
  if(p.pl&&p.pl.length){
    const base=LB.length;
    p.pl.forEach(([n,r])=>LB.push({src:`${ROOT}p/${p.s}/${pad(n)}.jpg${v}`,b:`p/${p.s}/${pad(n)}`,v,cap:p.t+" – "+(p.ph||Tt("Rzut")),r}));
    const lines=(p.pr||[]).map(([a,b])=>`<div><span>${nb(a)}</span><span>${nb(b)}</span></div>`).join("")+(p.pu?`<div class="sum"><span>${T("Powierzchnia użytkowa")}</span><span>${nb(p.pu)}</span></div>`:"");
    h+=`<section class="plan" aria-label="${esc(Tt("Rzut"))}"><div class="pi"><h2>${nb(p.ph||Tt("Rzut"))}</h2>${lines?`<div class="lines">${lines}</div><p class="note">${T("Powierzchnie orientacyjne.")}</p>`:""}</div><div class="pd">${p.pl.map(([n,r],k)=>`<figure data-i="${base+k}"><img loading="lazy" decoding="async" src="${ROOT}p/${p.s}/${pad(n)}.jpg${v}"${ss("p/"+p.s+"/"+pad(n),"g",v,"(max-width:700px) 100vw, 40vw")}${wh("p/"+p.s+"/"+pad(n))} alt="${esc(p.t)} – ${esc(p.ph||Tt("rzut"))}" style="--r:${r}"></figure>`).join("")}</div></section>`;
  }
  const same=ofT(p.T).length>1?ofT(p.T):ofD(p.D),nx=same[(same.indexOf(p)+1)%same.length];
  h+=`<nav class="next" aria-label="${esc(Tt("Nawigacja projektów"))}"><a href="#prace/${p.D}${TYA(p.D).length>1?"/"+p.T:""}"><span class="lbl">${T("Wróć")}</span><span class="ttl">${esc(DN[p.D]+(TYA(p.D).length>1?" · "+TN[p.T]:""))}</span></a>${nx!==p?`<a class="r nx" href="#p-${nx.s}"><span class="nx-t"><span class="lbl">${T("Następny projekt")}</span><span class="ttl">${nb(nx.t)}</span><span class="meta">${metaOf(nx).replace(/<a [^>]*>|<\/a>/g,"")}</span></span><span class="nx-ph"><img loading="lazy" decoding="async" src="${ROOT}p/${nx.s}/t.jpg${ver(nx)}"${ss("p/"+nx.s+"/t","t",ver(nx),"(max-width:700px) 70vw, 50vw")} alt=""${wh("p/"+nx.s+"/t",' width="1400" height="933"')}></span></a>`:""}</nav>`;
  return h;
}

/* ───── routing ───── */
const view=$("#view");
/* tytuł karty i opis dla wyszukiwarek / podglądów linków */
CTX="meta";
const DEF_T=Tt("Metafora Architekci – pracownia architektoniczna, Wrocław");
const DEF_D=Tt("Metafora Architekci – pracownia architektoniczna we Wrocławiu. Projektujemy domy jednorodzinne, wnętrza, zabudowę mieszkaniową, budynki usługowe i produkt; specjalizujemy się w budynkach z drewna CLT.");
const DEF_P=Tt("z dorobku architektów zespołu Metafora Architekci, Wrocław.");
const pDesc=p=>{const a=[p.t,TN[p.T],p.w,p.y].filter(Boolean).join(" · ");const d=(p.d||"").replace(/\s+/g," ");return (a+(d?" – "+d:" – "+DEF_P)).slice(0,300)};
function setDesc(s){for(const sel of ['meta[name="description"]','meta[property="og:description"]']){const m=document.querySelector(sel);if(m)m.setAttribute("content",s)}const o=document.querySelector('meta[property="og:title"]');if(o)o.setAttribute("content",document.title)}
let lastH=null;const ZOOM=Tt("Powiększ zdjęcie");
const PLN={start:Tt("Strona główna"),"o-nas":Tt("Pracownia"),proces:Tt("Proces"),woodgood:"WoodGood",zespol:Tt("Zespół"),media:Tt("Media"),filmy:Tt("Filmy"),kontakt:Tt("Kontakt")};
function placeName(x){const s=x.split("/");if(s[0]==="indeks")return Tt("Indeks")+(DN[s[1]]?" · "+DN[s[1]]:"");if(s[0]==="prace")return DN[s[1]]?[DN[s[1]],TN[s[2]]].filter(Boolean).join(" · "):Tt("Prace");return PLN[x]||null}
/* Statyczne adresy (tools/prerender.mjs): widoki stałe i projekty mają osobne strony; reszta (Prace, Indeks, start) zostaje w SPA pod "/#…" */
const SV={"o-nas":"pracownia",proces:"proces",woodgood:"woodgood",zespol:"zespol",media:"media",filmy:"filmy",kontakt:"kontakt"};
function plainHref(href){
  const h=decodeURIComponent((href||"").replace(/^#/,""));
  if(h.startsWith("p-")&&P.some(p=>p.s===h.slice(2)))return "/projekt/"+h.slice(2)+"/";
  if(SV[h])return "/"+SV[h]+"/";
  return h&&h!=="start"?"/#"+h:"/";
}
const staticHref=href=>PFX+plainHref(href);   // wersja EN: ten sam adres z przedrostkiem /en
window.__metafora={SV,staticHref,plainHref,ROOT,P,EN,lab:{au:Tt("Autorzy"),typ:Tt("Typ")}};
/* przełącznik PL / EN (górne menu): prowadzi do odpowiednika bieżącej podstrony */
function langLinks(h){const b=plainHref("#"+h),a=document.querySelectorAll("#lang a");a.forEach(x=>{const en=x.dataset.l==="en";x.href=(en?"/en":"")+b;x.setAttribute("aria-current",String(en===EN))})}
let firstRoute=true;
function route(){
  let h=decodeURIComponent(location.hash.slice(1))||"start",html=null,group=h,title=DEF_T,desc=DEF_D;
  /* strona statyczna (body[data-view]) bez #hash: treść jest już w #view (z prerenderu) – nie nadpisujemy jej, tylko podpinamy resztę */
  const keep=firstRoute&&!!DV&&!location.hash;firstRoute=false;
  if(keep){if(DV==="404")return;h=DV}
  if(OLD[h]){history.replaceState(null,"","#"+OLD[h]);h=OLD[h]}
  const seg=h.split("/");CTX=h.startsWith("p-")?"strona projektu":"widok "+h;
  if(window.__lbReset)window.__lbReset();
  if(h==="main"){history.replaceState(null,"",lastH?"#"+lastH:"#start");const m=$("#main");m.setAttribute("tabindex","-1");m.focus();return}
  if(h.startsWith("p-")){const p=P.find(x=>x.s===h.slice(2));if(p){html=project(p);group="prace";title=p.t+" · Metafora Architekci";desc=pDesc(p)}else{history.replaceState(null,"","#prace");return route()}}
  else if(seg[0]==="prace"){const d=DN[seg[1]]?seg[1]:"",t=(d&&TN[seg[2]]&&TY.find(x=>x[0]===seg[2])[1]===d)?seg[2]:"";html=prace(d,t);group=d?"prace/"+d:"prace";title=(d?[DN[d],TN[t]].filter(Boolean).join(" · "):Tt("Prace"))+" · Metafora Architekci"}
  else if(seg[0]==="indeks"){html=indeks(seg[1]||"",seg[2]||"");group="indeks";title=Tt("Indeks")+" – Metafora Architekci"}
  if(html===null){if(!V[h]){if(h!=="start")history.replaceState(null,"","#start");h="start"}html=V[h]();group=h;const n=h==="start"?"":PLN[h];if(n)title=n+" · Metafora Architekci"}
  if(!keep){view.innerHTML=html;document.title=title;setDesc(desc)}
  langLinks(h);
  document.body.classList.toggle("hero-on",!!view.querySelector(".hero"));
  const top=MENU.find(m=>m.h===group||group.startsWith(m.h+"/")||(m.o&&m.o.some(o=>o[0]===group)));
  document.querySelectorAll("#nav a").forEach(a=>{const on=(a.dataset.g&&top&&a.dataset.g===top.h)||(a.dataset.h&&a.dataset.h===group);a.setAttribute("aria-current",on?"true":"false")});
  const hasHero=!!view.querySelector(".hero");
  document.querySelectorAll("#nav>ul>li").forEach(li=>li.classList.toggle("open",!hasHero&&!!top&&!!top.o&&li.firstElementChild.dataset.g===top.h));
  scrollTo(0,0);subOpen();heroText();hdrState();stkCache();
  document.querySelectorAll("#mnav a").forEach(a=>{const x=(a.getAttribute("href")||"").slice(1);a.setAttribute("aria-current",x&&(x===h||x===group)?"true":"false")});
  view.querySelectorAll("figure[data-i]").forEach(f=>{f.tabIndex=0;f.setAttribute("role","button");f.setAttribute("aria-label",ZOOM)});
  if(!hasHero)view.querySelectorAll(".tile img").forEach((im,i)=>{if(i<(innerWidth>1000?3:2)){im.loading="eager";im.setAttribute("fetchpriority","high")}});
  /* UX-28: „Wróć” prowadzi tam, skąd się przyszło (strona główna, Indeks, kategoria…) */
  if(h.startsWith("p-")&&lastH&&!lastH.startsWith("p-")){const nm=placeName(lastH),a=view.querySelector(".next a");
    if(nm&&a){a.setAttribute("href","#"+lastH);a.querySelector(".ttl").textContent=nm;a.addEventListener("click",e=>{if(history.length>1){e.preventDefault();history.back()}})}}
  if(lastH!==null){const f=view.querySelector("h1")||$("#main");f.setAttribute("tabindex","-1");f.focus({preventScroll:true})}
  lastH=h;
}
/* rozwinięte podmenu (np. Studio → Pracownia, Proces…): biały pasek kończy się na górze napisów podmenu,
   tytuł strony odsuwa się pod podmenu, przy przewijaniu zatrzymuje się pod nim i płynnie znika, gdy dojeżdża następny napis */
const SUBGAP=56,STKGAP=26;let stkTop=0;
function subOpen(){
  const b=document.body,s=innerWidth>900&&document.querySelector("#nav li.open>.sub");
  if(!s){b.classList.remove("subopen");b.style.removeProperty("--cut");b.style.removeProperty("--subpad");stkTop=hdrEl.offsetHeight+STKGAP;return}
  const r=s.getBoundingClientRect(),a=s.querySelector("a").getBoundingClientRect(),hb=hdrEl.getBoundingClientRect();
  b.classList.add("subopen");
  const fs=parseFloat(getComputedStyle(s.querySelector("a")).fontSize)||11;
  b.style.setProperty("--cut",Math.round(a.top+a.height/2-hb.top+fs*.7)+"px"); /* GK 4.12: treść chowa się pod podmenu, linia cięcia pół wysokości litery pod napisami */
  b.style.setProperty("--subpad",Math.max(0,Math.round(r.bottom-hb.bottom+SUBGAP))+"px");
  stkTop=Math.round(r.bottom+STKGAP);
}
/* każdy napis na stronach z nagłówkiem (Studio, Prace, Indeks, Kontakt): dojeżdża do linii pod menu, zatrzymuje się,
   a gdy z dołu nachodzi następny napis – płynnie znika; potem to samo robi kolejny */
const STK_SEL="h1,h2,h3,p,figcaption,dt,dd,.ph-b,.ph-p li,.ph-p .lbl,.lines>*,.mrow,.it,.ix-h,.ix li,.facts>*,.flt";
const STK_NOT=".tile,.bl-r,.hero,.gal,.plan,.next,.p-t,.p-info";
let STK=[],STOP=[];
function stkCache(){
  STK.forEach(o=>{o.el.style.transform="";o.el.style.opacity="";o.el.style.visibility=""});STK=[];STOP=[];
  if(matchMedia("(prefers-reduced-motion: reduce)").matches)return;
  if(innerWidth<=900||!view.querySelector(".pg-h"))return;
  let els=[...view.querySelectorAll(STK_SEL)].filter(el=>!el.closest(STK_NOT)&&el.offsetParent);
  els=els.filter(el=>!els.some(o=>o!==el&&o.contains(el)));     // całe bloki, bez zagnieżdżeń
  STK=els.map(el=>({el,n:el.getBoundingClientRect().top+scrollY,h:el.offsetHeight})).sort((a,b)=>a.n-b.n);
  // zdjęcia i galerie nie stają, ale też „nachodzą” na napis i go wygaszają
  STOP=[...view.querySelectorAll(".bl-r,figure,.tile,.team")].filter(el=>!el.closest(".bl-r")||el.classList.contains("bl-r")).map(el=>el.getBoundingClientRect().top+scrollY).sort((a,b)=>a-b);
  stickAll();
}
function stickAll(){
  if(!STK.length)return;
  const S=stkTop,y=scrollY;
  for(let i=0;i<STK.length;i++){
    const o=STK[i],sh=Math.max(0,y+S-o.n);
    o.el.style.transform=sh?`translateY(${sh}px)`:"";
    if(!sh){if(o.el.style.opacity){o.el.style.opacity="";o.el.style.visibility=""}continue}
    // następny napis niżej w dokumencie (pomijamy te w tej samej linii)
    let nx=null;for(let j=i+1;j<STK.length;j++)if(STK[j].n>o.n+4){nx=STK[j];break}
    let top=nx?nx.n-y+Math.max(0,y+S-nx.n):document.querySelector(".foot").getBoundingClientRect().top;
    const st=STOP.find(v=>v>o.n+4);if(st!==undefined)top=Math.min(top,st-y);
    const d=top-(S+o.h);
    const op=Math.max(0,Math.min(1,(d-8)/90));
    o.el.style.opacity=op<1?op.toFixed(3):"";o.el.style.visibility=op<=0?"hidden":"";
  }
}
let stkT=0;const stkLater=()=>{clearTimeout(stkT);stkT=setTimeout(stkCache,120)};
addEventListener("scroll",stickAll,{passive:true});
addEventListener("resize",()=>{subOpen();stkLater()});
view.addEventListener("load",stkLater,true);
document.addEventListener("click",e=>{if(e.target.closest(".ph-b"))stkLater()});
/* strona projektu: tytuł stoi najpierw na dużym zdjęciu, przy przewijaniu zjeżdża na swoje miejsce pod zdjęciem */
function heroText(){
  const tt=view.querySelector(".p-img.hero + .p-t");if(!tt)return;
  if(matchMedia("(max-width:700px) and (orientation:portrait), (prefers-reduced-motion: reduce)").matches){tt.style.transform="";tt.classList.remove("on-img");return}
  const h=tt.previousElementSibling,pad=Math.min(90,Math.max(48,innerHeight*.08));
  const off=Math.max(0,tt.offsetTop-(h.offsetHeight-tt.offsetHeight-pad)),sh=Math.max(0,off-scrollY);
  tt.style.transform=sh?`translateY(${-sh}px)`:"";
  tt.classList.toggle("on-img",tt.offsetTop-sh+tt.offsetHeight*.5<h.offsetTop+h.offsetHeight);
}
addEventListener("scroll",heroText,{passive:true});addEventListener("resize",heroText);

/* indeks: podgląd zdjęcia przy najechaniu (tylko mysz) */
const fine=matchMedia("(hover:hover) and (pointer:fine)");
document.addEventListener("mouseover",e=>{const pv=document.getElementById("ixPv");if(!pv||!fine.matches)return;const a=e.target.closest(".ix a");if(!a){pv.hidden=true;return}pv.src=a.dataset.th;pv.hidden=false});
document.addEventListener("mousemove",e=>{const pv=document.getElementById("ixPv");if(!pv||pv.hidden)return;pv.style.transform=`translate(${Math.min(e.clientX+24,innerWidth-340)}px,${Math.min(e.clientY-120,innerHeight-260)}px)`});
const hdrEl=document.getElementById("hdr");
function hdrState(){
  const hero=view.querySelector(".hero");
  // pasek bieleje dopiero, gdy pierwszy napis (podpis na zdjęciu albo tytuł pod nim) dochodzi do menu
  heroSticky();
  // strona główna: tekst zatrzymuje się pod menu, więc pasek bieleje dopiero, gdy schodzi zdjęcie
  if(hero&&hero.querySelector(".hero-s")){document.body.classList.toggle("solid",hero.getBoundingClientRect().bottom<hdrEl.offsetHeight+90);return}
  const txt=hero&&(hero.querySelector(".hero-t")||hero.nextElementSibling);
  const solid=!hero||!txt||txt.getBoundingClientRect().top<hdrEl.offsetHeight+90;   // zapas na płynne przejście (0,7 s)
  document.body.classList.toggle("solid",solid);
}
/* strona główna: tekst „Wdzięczni Bogu…” przy przewijaniu opiera się o menu i znika razem ze zdjęciem;
   podpis wybranego projektu gaśnie, gdy do niego dojeżdża */
function heroSticky(){
  const hero=view.querySelector(".hero"),hs=hero&&hero.querySelector(".hero-s");if(!hs)return;
  const ht=hero.querySelector(".hero-t"),hr=hero.getBoundingClientRect(),h=hs.offsetHeight;
  const nat=hr.top+hr.height*(innerWidth<=700?.40:.44)-h/2,tgt=Math.max(nat,hdrEl.offsetHeight+24),sh=tgt-nat;
  hs.style.transform=sh>0.5?`translate(-50%,calc(-50% + ${sh}px))`:"";
  if(ht){const d=ht.getBoundingClientRect().top-(tgt+h);const o=Math.max(0,Math.min(1,(d-12)/90));ht.style.opacity=o<1?o.toFixed(3):"";ht.style.visibility=o<=0?"hidden":""}
}
addEventListener("scroll",hdrState,{passive:true});addEventListener("resize",hdrState);
addEventListener("hashchange",route);
route();
/* strona statyczna: linki wewnętrzne (#…) prowadzą pod prawdziwe adresy (/projekt/<id>/, /pracownia/…) albo do SPA (/#prace…) */
if(DV!==null)document.addEventListener("click",e=>{
  const a=e.target.closest&&e.target.closest('a[href^="#"]');
  if(!a||e.defaultPrevented||e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
  const href=a.getAttribute("href");if(href==="#main"||href==="#")return;
  e.preventDefault();location.href=staticHref(href);
});

/* ───── interakcje ───── */
const CP=[Tt("Skopiowano"),Tt("Zaznaczono")];
document.addEventListener("click",e=>{
  const b=e.target.closest(".ph-b");
  if(b){const o=b.getAttribute("aria-expanded")==="true";b.setAttribute("aria-expanded",String(!o));b.querySelector(".pl").textContent=o?"+":"–";document.getElementById(b.getAttribute("aria-controls")).hidden=o;return}
  const c=e.target.closest("[data-copy]");
  if(c){const t=c.dataset.copy,l=c.textContent;const sel=()=>{const v=c.closest(".it").querySelector(".v"),r=document.createRange();r.selectNodeContents(v);const s=getSelection();s.removeAllRanges();s.addRange(r);c.textContent=CP[1];setTimeout(()=>c.textContent=l,1600)};
    try{navigator.clipboard.writeText(t).then(()=>{c.textContent=CP[0];setTimeout(()=>c.textContent=l,1600)},sel)}catch(_){sel()}return}
  const pb=e.target.closest("[data-pub]");if(pb){e.preventDefault();LB=pb.dataset.pub==="biz"?pubLB():mLB(pb.dataset.pub);if(LB.length)openLb(0,pb);return}
  const f=e.target.closest("figure[data-i]");if(f)openLb(+f.dataset.i,f);
});

/* lightbox: klik w zdjęcie galerii powiększa, klik gdziekolwiek / Esc / „Zamknij” wraca do galerii */
/* lightbox: klik powiększa zdjęcie z miejsca w galerii; klik, Esc albo przewinięcie w dół pomniejsza je z powrotem do galerii */
/* podpis rodzaju obrazu – stały, delikatny, w prawym dolnym rogu ekranu */
const imk=document.createElement("div");imk.className="imk";imk.setAttribute("aria-hidden","true");document.body.appendChild(imk);
/* przy przejściu na inne zdjęcie podpis najpierw gaśnie, potem pojawia się na nowo */
let imkT=0,imkEl=null;
const showImk=(s,el)=>{
  clearTimeout(imkT);
  if(!s){imkEl=null;imkT=setTimeout(()=>imk.classList.remove("on"),120);return}
  if(el&&el===imkEl&&imk.classList.contains("on"))return;
  const was=imk.classList.contains("on");imkEl=el||null;
  if(was){imk.classList.remove("on");imkT=setTimeout(()=>{imk.textContent=s;imk.classList.add("on")},260)}
  else{imk.textContent=s;imk.classList.add("on")}
};
document.addEventListener("mouseover",e=>{const im=e.target.closest("img");showImk(im?imgKind(im.currentSrc||im.src):"",im)});
/* czytelność: sprawdzamy jasność tego, co leży pod napisem, i dobieramy ciemne albo jasne litery */
const lumC={};
function lumImg(img,x,y){
  try{
    const src=img.currentSrc||img.src;if(!img.complete||!img.naturalWidth)return null;
    let c=lumC[src];
    if(!c){const w=96,h=Math.max(1,Math.round(w*img.naturalHeight/img.naturalWidth));c=document.createElement("canvas");c.width=w;c.height=h;c.getContext("2d").drawImage(img,0,0,w,h);c._d=c.getContext("2d").getImageData(0,0,w,h).data;lumC[src]=c}
    const r=img.getBoundingClientRect(),fit=getComputedStyle(img).objectFit,nw=img.naturalWidth,nh=img.naturalHeight;
    let sx=r.width/nw,sy=r.height/nh;if(fit==="cover"){sx=sy=Math.max(sx,sy)}else if(fit==="contain"){sx=sy=Math.min(sx,sy)}
    const ox=(r.width-nw*sx)/2,oy=(r.height-nh*sy)/2;
    const u=Math.min(c.width-1,Math.max(0,Math.floor((x-r.left-ox)/sx/nw*c.width))),v=Math.min(c.height-1,Math.max(0,Math.floor((y-r.top-oy)/sy/nh*c.height)));
    const i=(v*c.width+u)*4,d=c._d;return (0.2126*d[i]+0.7152*d[i+1]+0.0722*d[i+2])/255;
  }catch(e){return null}
}
function imkTone(){
  if(!imk.classList.contains("on"))return;
  const r=imk.getBoundingClientRect();let s=0,n=0;
  for(const fx of [.15,.5,.85]){const x=r.left+r.width/2,y=r.top+r.height*fx;
    const el=document.elementsFromPoint(x,y).find(e=>e!==imk);let L=1;
    if(el&&el.tagName==="IMG"){const l=lumImg(el,x,y);if(l!==null)L=l}
    else if(el&&getComputedStyle(el).backgroundColor==="rgba(0, 0, 0, 0)"&&el.closest(".hero"))L=0.2;
    s+=L;n++}
  imk.classList.toggle("dk",s/n<0.5);
}
let imkR=0;const imkTick=()=>{cancelAnimationFrame(imkR);imkR=requestAnimationFrame(imkTone)};
addEventListener("scroll",imkTick,{passive:true});addEventListener("resize",imkTick);
new MutationObserver(imkTick).observe(imk,{attributes:true,attributeFilter:["class"],childList:true});
const lb=$("#lb"),lbI=$("#lbI");let lastF=null,srcF=null,busy=false,lbR=1.5;
/* zdjęcie zawsze wypełnia ekran: na całą szerokość albo na całą wysokość */
function fitLb(){const w=Math.min(innerWidth,innerHeight*lbR);lbI.style.width=Math.round(w)+"px";lbI.style.height=Math.round(w/lbR)+"px"}
addEventListener("resize",()=>{if(!lb.hidden)fitLb()});
const RM=matchMedia("(prefers-reduced-motion: reduce)");
function flip(from,toRect){const sx=from.width/toRect.width,sy=from.height/toRect.height;return `translate(${from.left-toRect.left}px,${from.top-toRect.top}px) scale(${sx},${sy})`}
/* lightbox: najpierw to, co już załadowano w galerii (brak migotania), potem podmiana na wersję dopasowaną do ekranu (srcset z pełną rozdzielczością) + wczytanie sąsiednich zdjęć */
const lbSs=it=>{const x=SRCSET&&it.b?srcsetOf(it.b,it.v):"";return x?[x,Math.round(Math.min(innerWidth,innerHeight*(it.r||1.5)))+"px"]:null};
function lbPut(it,S){if(S){lbI.sizes=S[1];lbI.srcset=S[0]}else{lbI.removeAttribute("srcset");lbI.removeAttribute("sizes")}lbI.src=it.src}
const lbPre=[];
function preLb(j){
  if(navigator.connection&&navigator.connection.saveData)return;
  const it=LB[(j+LB.length)%LB.length],S=it&&lbSs(it);if(!it||!S)return;
  const q=new Image();q.sizes=S[1];q.srcset=S[0];q.src=it.src;lbPre.push(q);if(lbPre.length>6)lbPre.shift();
}
function upgradeLb(i,it,S){
  const q=new Image();q.sizes=S[1];q.srcset=S[0];q.src=it.src;
  const done=()=>{if(lbCur===i&&!lb.hidden&&q.currentSrc&&lbI.currentSrc!==q.currentSrc){lbI.removeAttribute("srcset");lbI.removeAttribute("sizes");lbI.src=q.currentSrc}preLb(i+1);preLb(i-1)};
  if(q.decode)q.decode().then(done,()=>{});else q.onload=done;
}
function openLb(i,fig){
  const it=LB[i];if(!it||busy)return;lbCur=i;lastF=document.activeElement;srcF=fig||null;
  const gi=fig&&fig.querySelector("img"),S=lbSs(it),cur=S&&gi&&gi.complete&&gi.naturalWidth&&gi.currentSrc;
  if(cur){lbI.removeAttribute("srcset");lbI.removeAttribute("sizes");lbI.src=cur}else lbPut(it,S);
  lbI.alt=it.cap;lbR=it.r||1.5;fitLb();showImk(imgKind(it.src));lb.hidden=false;document.body.style.overflow="hidden";
  const im=fig&&fig.querySelector("img");
  const go=()=>{
    if(RM.matches||!im){lb.classList.add("on");return}
    const to=lbI.getBoundingClientRect(),from=im.getBoundingClientRect();
    if(!to.width||!from.width){lb.classList.add("on");return}
    lbI.style.transition="none";lbI.style.transformOrigin="0 0";lbI.style.transform=flip(from,to);
    lbI.getBoundingClientRect();
    lbI.style.transition="";lbI.style.transform="";lb.classList.add("on");
  };
  if(lbI.complete&&lbI.naturalWidth)go();else{lbI.onload=()=>{lbI.onload=null;go()};lbI.onerror=()=>{lbI.onerror=null;lb.classList.add("on")}}
  if(S)upgradeLb(i,it,S);
  $("#lbX").focus({preventScroll:true});
}
function closeLb(){
  if(lb.hidden||busy)return;showImk("");
  const y=scrollY,im=srcF&&srcF.querySelector("img"),fin=()=>{lb.hidden=true;lb.classList.remove("on");lbI.style.transform="";lbI.style.transition="";document.body.style.overflow="";busy=false;try{lastF&&lastF.focus&&lastF.focus({preventScroll:true})}catch(_){}if(scrollY!==y)scrollTo(0,y)};
  lb.classList.remove("on");
  if(RM.matches||!im){fin();return}
  const from=im.getBoundingClientRect(),to=lbI.getBoundingClientRect();
  if(!to.width||!from.width||from.bottom<0||from.top>innerHeight){fin();return}
  busy=true;lbI.style.transformOrigin="0 0";lbI.style.transform=flip(from,to);
  setTimeout(fin,430);
}
/* galeria w powiększeniu działa jak slider: przesunięcie w bok (palec, gładzik, mysz, strzałki) = kolejne zdjęcie; w pionie albo kliknięcie = zamknięcie */
let lbCur=0,lbLock=0,noClick=false;
function lbStep(d){
  if(lb.hidden||busy||lbLock||LB.length<2)return;lbLock=1;
  lbCur=(lbCur+d+LB.length)%LB.length;const it=LB[lbCur],S=lbSs(it),pre=new Image();if(S){pre.sizes=S[1];pre.srcset=S[0]}pre.src=it.src;
  const ease="transform .32s cubic-bezier(.4,0,.2,1),opacity .32s";
  lbI.style.transition=ease;lbI.style.transform="translateX("+(-d*60)+"vw)";lbI.style.opacity="0";
  setTimeout(()=>{
    const swap=()=>{
      lbI.style.transition="none";lbPut(it,S);lbI.alt=it.cap;lbR=it.r||1.5;fitLb();showImk(imgKind(it.src));srcF=document.querySelector('figure[data-i="'+lbCur+'"]')||srcF;
      lbI.style.transform="translateX("+(d*60)+"vw)";void lbI.offsetWidth;
      lbI.style.transition=ease;lbI.style.transform="translateX(0)";lbI.style.opacity="1";
      setTimeout(()=>{lbI.style.transition="";lbI.style.transform="";lbLock=0;preLb(lbCur+d)},340);
    };
    if(pre.complete)swap();else{pre.onload=pre.onerror=swap;setTimeout(()=>{if(lbLock===1&&lbI.style.opacity==="0")swap()},900)}
  },320);
}
lb.addEventListener("click",e=>{if(noClick){noClick=false;return}closeLb()});
/* jeden gest gładzika = jedno zdjęcie: po przesunięciu czekamy, aż gest (z bezwładnością) całkiem wygaśnie */
let wx=0,wGest=false,wTimer=0;lb.addEventListener("wheel",e=>{const horiz=Math.abs(e.deltaX)>Math.abs(e.deltaY);if(horiz||wGest)e.preventDefault();clearTimeout(wTimer);wTimer=setTimeout(()=>{wGest=false;wx=0},220);if(wGest)return;if(horiz){wx+=e.deltaX;if(Math.abs(wx)>50){wGest=true;lbStep(wx>0?1:-1);wx=0}return}if(Math.abs(e.deltaY)>4)closeLb()},{passive:false});
let tx0=null,ty0=null;lb.addEventListener("touchstart",e=>{if(e.touches.length>1){tx0=ty0=null;return}tx0=e.touches[0].clientX;ty0=e.touches[0].clientY},{passive:true});
lb.addEventListener("touchmove",e=>{if(e.touches.length>1||tx0===null){tx0=ty0=null;return}const dx=e.touches[0].clientX-tx0,dy=e.touches[0].clientY-ty0;if(Math.abs(dx)>40&&Math.abs(dx)>Math.abs(dy)){tx0=ty0=null;noClick=true;setTimeout(()=>{noClick=false},500);lbStep(dx<0?1:-1)}else if(Math.abs(dy)>24&&Math.abs(dy)>Math.abs(dx)){tx0=ty0=null;closeLb()}},{passive:true});
let mx0=null;lb.addEventListener("mousedown",e=>{mx0=e.clientX});lb.addEventListener("mouseup",e=>{if(mx0===null)return;const dx=e.clientX-mx0;mx0=null;if(Math.abs(dx)>40){noClick=true;lbStep(dx<0?1:-1)}});
lb.addEventListener("dragstart",e=>e.preventDefault());
document.addEventListener("keydown",e=>{if(lb.hidden)return;if(e.key==="ArrowRight"){e.preventDefault();lbStep(1)}else if(e.key==="ArrowLeft"){e.preventDefault();lbStep(-1)}else if(["ArrowDown","ArrowUp","PageDown","PageUp"," "].includes(e.key)){e.preventDefault();closeLb()}});
/* UX-03: zmiana adresu (np. „wstecz”) zamyka powiększenie od razu */
window.__lbReset=()=>{if(lb.hidden)return;lb.hidden=true;lb.classList.remove("on");lbI.style.transform="";lbI.style.transition="";document.body.style.overflow="";busy=false;showImk("")};
/* PRA-22: w powiększeniu Tab nie wychodzi poza okno */
document.addEventListener("keydown",e=>{if(e.key==="Tab"&&!lb.hidden){e.preventDefault();$("#lbX").focus()}});
/* UX-04: zdjęcie galerii otwiera się też z klawiatury */
document.addEventListener("keydown",e=>{const f=e.target.closest&&e.target.closest("figure[data-i]");if(f&&lb.hidden&&(e.key==="Enter"||e.key===" ")){e.preventDefault();openLb(+f.dataset.i,f)}});
document.addEventListener("keydown",e=>{if(e.key!=="Escape")return;if(!lb.hidden)closeLb();else if(!mnav.hidden){setMenu(false);mb.focus()}});
})();
/* Pracownia: rozwinięcia jak akordeon – otwarcie jednego zamyka drugie */
document.addEventListener("toggle",e=>{const d=e.target;if(!(d&&d.classList&&d.classList.contains("more-d")&&d.open))return;document.querySelectorAll(".more-d[open]").forEach(x=>{if(x!==d)x.open=false});requestAnimationFrame(()=>{const h=(document.getElementById("hdr")||{}).offsetHeight||0,top=d.getBoundingClientRect().top;if(top<h+8)window.scrollBy({top:top-h-16,behavior:"smooth"})})},true);
