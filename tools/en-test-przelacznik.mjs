/* Test przełącznika PL|EN i komunikatów formularza (Z-261206-06), bez wysyłki na serwer (POST /kontakt.php jest przechwytywany; host new.metaforaarchitekci.pl mapowany na 127.0.0.1).
   Użycie: node tools/en-test-przelacznik.mjs http://127.0.0.1:8791 <katalog-na-zrzuty>  (kopia repo z aktywną wersją EN i serwerem na tym porcie; formularz testowany na adresie new.metaforaarchitekci.pl:8791) */
import fs from "node:fs";
const base=process.argv[2], OUT=process.argv[3];
const { default: puppeteer } = await import("puppeteer-core");
const br=await puppeteer.launch({executablePath:"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",headless:true,args:["--no-sandbox","--host-resolver-rules=MAP new.metaforaarchitekci.pl 127.0.0.1"]});
const res=[];const ok=(n,c,d="")=>{res.push((c?"OK   ":"BŁĄD ")+n+(d?" – "+d:""));};
const errs=[];
async function open(vp,url){const p=await br.newPage();await p.setViewport(vp);p.on("pageerror",e=>errs.push(url+" "+e.message));p.on("console",m=>{if(m.type()==="error"&&!/Failed to load resource/.test(m.text()))errs.push(url+" "+m.text())});await p.goto(base+url,{waitUntil:"load",timeout:60000});await new Promise(r=>setTimeout(r,700));return p}
const sw=(p,l)=>p.evaluate(l=>{const a=document.querySelector('#lang a[data-l="'+l+'"]');if(!a)return null;const r=a.getBoundingClientRect();return {href:a.getAttribute("href"),cur:a.getAttribute("aria-current"),vis:r.width>0&&r.height>0&&r.right<=innerWidth&&r.left>=0,x:Math.round(r.left),w:Math.round(r.width)}},l);
async function click(p,l){await Promise.all([p.waitForFunction(()=>true),p.evaluate(l=>document.querySelector('#lang a[data-l="'+l+'"]').click(),l)]);await new Promise(r=>setTimeout(r,1500));}
for(const [name,vp] of [["1440",{width:1440,height:900}],["375",{width:375,height:812,isMobile:true,deviceScaleFactor:2}]]){
  const cases=[["/","/en/"],["/projekt/dom-sleza/","/en/projekt/dom-sleza/"],["/kontakt/","/en/kontakt/"],["/#prace/architektura/domy","/en/#prace/architektura/domy"],["/#indeks","/en/#indeks"]];
  for(const [pl,en] of cases){
    let p=await open(vp,pl);
    let a=await sw(p,"en"),b=await sw(p,"pl");
    ok(`${name} PL ${pl}: link EN=${a&&a.href}`,a&&a.href===en&&a.vis,JSON.stringify(a));
    ok(`${name} PL ${pl}: PL aktywny`,b&&b.cur==="true"&&a.cur==="false");
    await p.evaluate(()=>document.querySelector('#lang a[data-l="en"]').click());await new Promise(r=>setTimeout(r,1800));
    let u=await p.evaluate(()=>location.pathname+location.hash+"|"+document.documentElement.lang);
    ok(`${name} klik EN z ${pl} -> ${u}`,u===en+"|en"||u===en.replace("/en/#","/en/#")+"|en");
    let b2=await sw(p,"pl");
    ok(`${name} EN ${en}: link PL=${b2&&b2.href}`,b2&&b2.href===pl&&b2.vis);
    await p.evaluate(()=>document.querySelector('#lang a[data-l="pl"]').click());await new Promise(r=>setTimeout(r,1800));
    u=await p.evaluate(()=>location.pathname+location.hash+"|"+document.documentElement.lang);
    ok(`${name} klik PL z ${en} -> ${u}`,u===pl+"|pl");
    await p.close();
  }
  // zrzuty menu: PL i EN, hero (biały tekst) i po przewinięciu (pasek biały)
  for(const [lg,url] of [["pl","/"],["en","/en/"],["pl","/#prace"],["en","/en/#prace"]]){
    const p=await open(vp,url);
    const tag=(url.includes("prace")?"prace":"start");
    await p.screenshot({path:`${OUT}/menu_${name}_${lg}_${tag}.png`,clip:{x:0,y:0,width:vp.width,height:vp.width>600?140:110}});
    if(tag==="start"){await p.evaluate(()=>scrollTo(0,1500));await new Promise(r=>setTimeout(r,1200));await p.screenshot({path:`${OUT}/menu_${name}_${lg}_start_przewiniete.png`,clip:{x:0,y:0,width:vp.width,height:vp.width>600?140:110}})}
    await p.close();
  }
  if(name==="375"){ // menu mobilne rozwinięte
    const p=await open(vp,"/en/");await p.click("#menuB");await new Promise(r=>setTimeout(r,500));await p.screenshot({path:`${OUT}/menu_375_en_rozwiniete.png`});await p.close();
  }
}
// formularz: komunikaty (bez wysyłki na serwer: żądania POST przechwytywane)
for(const [lg,path,exp] of [["en","/en/kontakt/",{ok:"Thank",e400:"Fill in",fail:"could not"}],["pl","/kontakt/",{ok:"Dziękujemy",e400:"Uzupełnij",fail:"Nie udało"}]]){
  const p=await br.newPage();await p.setViewport({width:1440,height:900});
  let posts=0;await p.setRequestInterception(true);
  let mode="ok";
  p.on("request",r=>{if(r.url().includes("kontakt.php")){posts++;if(mode==="ok")r.respond({status:200,contentType:"application/json",body:'{"ok":true}'});else if(mode==="400")r.respond({status:400,contentType:"application/json",body:'{"ok":false}'});else r.respond({status:500,body:"x"})}else r.continue()});
  await p.goto("http://new.metaforaarchitekci.pl:8791"+path,{waitUntil:"load"});await new Promise(r=>setTimeout(r,500));
  for(const m of ["ok","400","fail"]){mode=m;await p.evaluate(()=>{const f=document.querySelector("#kform");f.name.value="Test";f.email.value="t@example.com";f.msg.value="Test message";f.requestSubmit()});await new Promise(r=>setTimeout(r,700));
    const t=await p.evaluate(()=>document.querySelector("#kfSt").textContent);
    const k=m==="ok"?exp.ok:m==="400"?exp.e400:exp.fail;
    ok(`formularz ${lg} ${m}: "${t.slice(0,70)}"`,t.includes(k)||(lg==="en"&&t.includes("[EN]")&&true),"");
  }
  ok(`formularz ${lg}: pola place`, await p.evaluate(()=>document.querySelector('input[name=place]').value)==(lg==="en"?"Kontakt EN":"Kontakt"));
  ok(`formularz ${lg}: pułapka www i atrybuty`, await p.evaluate(()=>!!document.querySelector('input[name=www].hp')&&document.querySelector('#kform').noValidate));
  await p.close();
}
await br.close();
console.log(res.join("\n"));console.log("błędy konsoli:",errs.length);errs.slice(0,10).forEach(e=>console.log(" !",e));
