/* Skan wersji EN w Chrome (Z-261206-06): wszystkie strony z sitemap (/en/…) + widoki po #hash. Wypisuje błędy konsoli i teksty widoczne (tekst, aria-label, alt, title, placeholder, <title>, description) BEZ oznaczenia „[EN]”.
   Test z oznaczeniem: słownik z wartościami „[EN] …” w kopii repo (aktywne: true) => poza nazwami własnymi nic nie powinno zostać po polsku. Użycie (serwer statyczny w katalogu repo, np. python3 -m http.server 8791):
     node tools/en-skan.mjs http://127.0.0.1:8791 <katalog-repo> [fragment-adresu] */
import fs from "node:fs";
const base=process.argv[2], root=process.argv[3];
const { default: puppeteer } = await import("puppeteer-core");
const chrome="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const br=await puppeteer.launch({executablePath:chrome,headless:true,args:["--no-sandbox"]});
const sm=fs.readFileSync(root+"/sitemap.xml","utf8");
let urls=[...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1].replace("https://metaforaarchitekci.pl","")).filter(u=>u.startsWith("/en/"));
urls.push("/en/filmy/","/en/404.html");
const hashes=["#start","#prace","#prace/architektura","#prace/architektura/domy","#prace/wnetrza","#prace/design","#prace/design/meble","#prace/grafika","#prace/sztuka","#indeks","#indeks/architektura","#o-nas","#proces","#kontakt","#media","#filmy","#zespol","#woodgood"];
for(const h of hashes) urls.push("/en/"+h);
const only=process.argv[4];
const bad=new Map(), errs=[];
async function scan(u){
  const page=await br.newPage();await page.setViewport({width:1440,height:900});
  page.on("pageerror",e=>errs.push(u+" "+e.message));
  page.on("console",m=>{if(m.type()==="error"&&!/Failed to load resource/.test(m.text()))errs.push(u+" "+m.text())});
  await page.goto(base+u,{waitUntil:"networkidle2",timeout:60000}).catch(e=>errs.push(u+" goto "+e.message));
  await new Promise(r=>setTimeout(r,300));
  // otwórz wszystko, co ukryte (akordeony, menu mobilne) – tekst w DOM i tak jest
  const r=await page.evaluate(()=>{
    const out=[];const add=(k,t)=>{t=t.replace(/\s+/g," ").trim();if(t&&/[A-Za-ząćęłńóśźż]{3,}/.test(t)&&!t.includes("[EN]"))out.push(k+": "+t)};
    const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;
    while(n=w.nextNode()){const p=n.parentElement;if(!p||["SCRIPT","STYLE","NOSCRIPT"].includes(p.tagName))continue;add("tekst",n.nodeValue)}
    document.querySelectorAll("[aria-label],[alt],[title],[placeholder]").forEach(e=>{for(const a of ["aria-label","alt","title","placeholder"])if(e.hasAttribute(a))add(a,e.getAttribute(a))});
    add("document.title",document.title);add("meta description",(document.querySelector('meta[name=description]')||{}).content||"");
    const html=document.documentElement.lang;
    return {out,html,hreflang:[...document.querySelectorAll('link[rel=alternate]')].map(l=>l.hreflang+"="+l.href.replace(location.origin,""))};
  });
  await page.close();
  if(r.html!=="en")errs.push(u+" lang="+r.html);
  for(const t of r.out){if(!bad.has(t))bad.set(t,[]);bad.get(t).push(u)}
}
for(const u of urls){ if(only&&!u.includes(only))continue; await scan(u) }
await br.close();
console.log("stron:",urls.length,"| błędy konsoli:",errs.length);errs.slice(0,15).forEach(e=>console.log(" !",e));
console.log("teksty bez [EN] (unikalne):",bad.size);
for(const [t,u] of [...bad].slice(0,80))console.log(" -",t.slice(0,110),"  <",u[0],u.length>1?"(+"+(u.length-1)+")":"");
