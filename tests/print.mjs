// Browsertest voor afdrukvoorbeeld en PDF, uitsluitend met fictieve gegevens.
// Vereist Playwright: node tests/print.mjs [map-voor-pdf-bestanden]
import assert from 'node:assert/strict';import fs from 'node:fs';import path from 'node:path';import {createRequire} from 'node:module';
const {chromium,devices}=createRequire(import.meta.url)('playwright');
const out=process.argv[2];if(out)fs.mkdirSync(out,{recursive:true});
const slots=['17:30','18:00','18:30','19:00','19:30','20:00','20:30'];
const longNote='Notenallergie (ernstig, heeft EpiPen bij zich) en lactosevrij; graag rustige tafel, viert verjaardag, taart om 21.00 uur.';
const short=['','Terras','Glutenvrij','Vegan','','Kinderstoel',''];
const make=(n,every)=>Array.from({length:n},(_,i)=>({id:'t'+i,time:slots[i%7],name:i===3?'Łukasz Đorđević-Žák 🌺':i===4?'Testgast met een behoorlijk lange achternaam':'Testgast '+(i+1),guests:1+i%6,status:i%9===8?'Aanwezig':'Bevestigd',table:i%5===0?'11+12+13':String(i+1),notes:i%every===0?longNote+' #'+i:short[i%7]}));
const cases={rustig:make(6,3),'22-boekingen':make(22,4),'35-boekingen':make(35,4),'35-helft-lang':make(35,2),'35-alles-lang':make(35,1),extreem:make(35,1).map(b=>({...b,notes:(longNote+' ').repeat(4).slice(0,480)}))};
const root=path.resolve(import.meta.dirname,'../dist');
const html='<!doctype html><html lang="nl"><head><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/print.css"></head><body><div id="app"></div><div id="printArea" hidden></div><script src="/print.js"></script></body></html>';
const browser=await chromium.launch();
const setup=async options=>{const ctx=await browser.newContext(options);await ctx.route('http://jardin.test/**',r=>{const f=new URL(r.request().url()).pathname;if(f==='/')return r.fulfill({contentType:'text/html; charset=utf-8',body:html});if(f==='/favicon.ico')return r.fulfill({status:204});return r.fulfill({path:path.join(root,f)})});const page=await ctx.newPage();page.on('pageerror',e=>{throw e});return page};
for(const [kind,options] of [['iphone',{...devices['iPhone 15']}],['desktop',{viewport:{width:1280,height:900}}]]){
  const page=await setup(options);
  await page.addInitScript(()=>{window.calls=[];window.print=()=>calls.push('window.print');document.execCommand=c=>{calls.push('exec:'+c);if(!window.ignorePrint)window.dispatchEvent(new Event('beforeprint'));return true};navigator.canShare=()=>true;navigator.share=async d=>{calls.push('share:'+d.files[0].name+':'+d.files[0].type+':'+navigator.userActivation.isActive)}});
  await page.goto('http://jardin.test/');
  for(const [name,rows] of Object.entries(cases)){
    await page.evaluate(([rows])=>DayPrint.open(rows,'2026-12-29','dinsdag 29 december 2026'),[rows]);
    await page.waitForFunction(()=>!document.getElementById('doPdf').disabled);
    const m=await page.evaluate(()=>{const s=document.querySelector('.print-sheet'),b=s.getBoundingClientRect(),mm=b.width/210,foot=s.querySelector('.print-footer').getBoundingClientRect().top;return {n:s.querySelectorAll('[data-print-booking]').length,text:s.textContent,bottom:Math.max(...[...s.querySelectorAll('.paper-column')].map(c=>c.getBoundingClientRect().bottom)),foot,ratio:b.height/mm,font:Math.min(...[...s.querySelectorAll('.paper-text,.paper-extra')].filter(e=>e.textContent).map(e=>parseFloat(getComputedStyle(e).fontSize)*.75)),clipped:[...s.querySelectorAll('.paper-row>span')].filter(e=>e.scrollHeight>e.clientHeight+1||e.scrollWidth>e.clientWidth+1).length,warn:document.getElementById('printWarning').textContent}});
    console.log(kind,name,JSON.stringify({n:m.n,font:+m.font.toFixed(2),clipped:m.clipped,warn:m.warn}));
    assert.equal(m.n,rows.length,'elke boeking staat op het blad');assert.ok(m.bottom<=m.foot+1,'kolommen boven de voettekst');assert.equal(m.clipped,0,'geen afgekapte cel');
    if(['extreem','35-alles-lang'].includes(name)){assert.match(m.warn,/niet volledig/);assert.match(m.text,/MEER IN APP/)}
    else{assert.equal(m.warn,'');for(const b of rows)for(const v of [b.name,b.table,b.notes])assert.ok(m.text.includes(v),'volledig: '+v)}
    if(kind==='iphone'){
      await page.tap('#doPdf');assert.equal(await page.evaluate(()=>calls.pop()),'share:Jardin-dagoverzicht-2026-12-29.pdf:application/pdf:true');
    }else{
      const [dl]=await Promise.all([page.waitForEvent('download'),page.click('#doPdf')]);const file=out?path.join(out,'dagoverzicht-'+name+'.pdf'):await dl.path();if(out)await dl.saveAs(file);
      const bytes=fs.readFileSync(file);assert.equal(bytes.subarray(0,8).toString(),'%PDF-1.4');assert.equal(bytes.toString('latin1').match(/\/Type \/Page /g).length,1);
      const printed=(await page.pdf({preferCSSPageSize:true})).toString('latin1');assert.equal((printed.match(/\/Type\s*\/Page\b/g)||[]).length,1,'afdruk is één pagina');
    }
    await page.click('#doPrint');assert.equal(await page.evaluate(()=>calls.pop()),kind==='iphone'?'exec:print':'window.print');
    if(out&&name==='22-boekingen')await page.screenshot({path:path.join(out,kind+'.png')});
    await page.click('#closePrint');assert.equal(await page.evaluate(()=>document.getElementById('printArea').innerHTML),'');
  }
  if(kind==='iphone'){
    await page.evaluate(([rows])=>{window.ignorePrint=true;DayPrint.open(rows,'2026-12-29','dinsdag')},[cases.rustig]);await page.tap('#doPrint');await page.waitForSelector('#printStatus:not([hidden])');assert.match(await page.textContent('#printStatus'),/PDF delen/);
  }
  await page.close();
}
await browser.close();
console.log('Afdrukken en PDF: één A4, alle boekingen, volledige opmerkingen, delen en terugvalmelding gecontroleerd.');
