"use strict";
const DayPrint=(()=>{
  const early=["17:30","18:00","18:30"],late=["19:00","19:30","20:00","20:30"],slots=[...early,...late];
  const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const compact=s=>String(s??"").trim().replace(/\s+/g," ");
  const guests=rows=>rows.reduce((n,b)=>n+Number(b.guests||0),0);
  const active=b=>!["Geannuleerd","Niet verschenen"].includes(b.status);
  function slotFor(time){
    if(!/^\d{2}:\d{2}$/.test(time))return "Overige tijden";
    if(time<slots[0])return "Vóór 17:30";
    if(time>slots.at(-1))return "Na 20:30";
    const [h,m]=time.split(":").map(Number);
    if(h>23||m>59)return "Overige tijden";
    return String(h).padStart(2,"0")+":"+(m<30?"00":"30");
  }
  // The page's columns have a physical height budget. Keep the familiar five
  // writing lines when there is room, but prioritize every real booking.
  function columnPlan(times,bySlot){
    const budget=238-5-times.length*10.3;
    const groups=times.map(time=>({time,rows:bySlot[time]||[],lines:Math.max(1,(bySlot[time]||[]).length)}));
    let total=groups.reduce((n,g)=>n+g.lines,0);
    const target=Math.floor(budget/7.5);
    while(total<target){
      let changed=false;
      for(const g of groups){
        if(total>=target)break;
        if(g.lines<5){g.lines++;total++;changed=true}
      }
      if(!changed)break;
    }
    const rowHeight=Math.min(9.2,budget/Math.max(1,total));
    const font=Math.min(8.8,rowHeight*1.65);
    const dense=rowHeight<7.3;
    const used=5+times.length*10.3+rowHeight*total;
    return {groups,lines:total,rowHeight,font,dense,remaining:Math.max(0,238-used)};
  }
  function plan(bookings){
    const rows=bookings.filter(active).sort((a,b)=>String(a.time).localeCompare(String(b.time)));
    const bySlot=Object.fromEntries(slots.map(t=>[t,[]]));
    for(const b of rows){
      const t=slotFor(b.time);(bySlot[t]??=[]).push({...b,slot:t})
    }
    const leftTimes=[...(bySlot["Vóór 17:30"]?["Vóór 17:30"]:[]),...early];
    const rightTimes=[...late,...(bySlot["Na 20:30"]?["Na 20:30"]:[]),...(bySlot["Overige tijden"]?["Overige tijden"]:[])];
    const left=columnPlan(leftTimes,bySlot),right=columnPlan(rightTimes,bySlot);
    return {rows,bySlot,left,right,pageCount:1,veryDense:Math.min(left.rowHeight,right.rowHeight)<4.5};
  }
  function header(day,totalRows){
    return '<header class="print-head"><div><div class="print-brand">El Jardín de Amor</div><div class="print-location">BONAIRE</div></div><div class="print-day"><strong>DAGOVERZICHT</strong><span>'+esc(day.charAt(0).toUpperCase()+day.slice(1))+'</span></div></header><div class="print-summary"><b>'+totalRows.length+' reserveringen&nbsp; · &nbsp;'+guests(totalRows)+' gasten</b><span>ONLINE PROEFVERSIE</span></div>';
  }
  function footer(){return '<footer class="print-footer"><span>Jardín Manager &nbsp;|&nbsp; Korte notities · volledige details in het grootboek</span><span>1 / 1</span></footer>'}
  function printedRow(b,dense){
    const present=b?.status==="Aanwezig",bits=[];
    if(b&&b.time!==b.slot)bits.push(b.time||"Tijd onbekend");
    if(b?.status==="Aanvraag")bits.push("Aanvraag");
    if(compact(b?.notes))bits.push(compact(b.notes));
    const note=bits.join(" · ");
    // Long remarks are deliberately shortened on the service sheet, never by
    // removing a booking. The complete text remains in the digital ledger.
    const noteLimit=dense?19:36;
    const printNote=note.length>noteLimit?note.slice(0,noteLimit-1)+"…":note;
    return '<div class="paper-row'+(!b?' blank-row':'')+'"'+(b?' data-print-booking="1"':'')+'><span class="paper-check"><i class="'+(present?"checked":"")+'">'+(present?"✓":"")+'</i></span><span class="paper-name" title="'+esc(b?.name||"")+'"><span class="paper-text">'+esc(b?.name||"")+'</span></span><span class="paper-num">'+(b?esc(b.guests):'')+'</span><span class="paper-table" title="'+esc(b?.table||"")+'"><span class="paper-text">'+esc(b?.table||"")+'</span></span><span class="paper-note" title="'+esc(note)+'"><span class="paper-text">'+esc(printNote)+'</span></span></div>';
  }
  function printSlot(g,dense){
    return '<section class="paper-slot" data-slot="'+esc(g.time)+'"><div class="paper-slot-title"><b>'+esc(g.time)+'</b><span>'+g.rows.length+' res. / '+guests(g.rows)+' gasten</span></div>'+Array.from({length:g.lines},(_,i)=>printedRow(g.rows[i],dense)).join("")+'</section>';
  }
  function printColumn(col,withNotes){
    const noteLines=withNotes?Math.max(0,Math.min(5,Math.floor((col.remaining-6)/8))):0;
    return '<div class="paper-column'+(col.dense?' dense-column':'')+'" style="--row-height:'+col.rowHeight.toFixed(3)+'mm;--row-font:'+col.font.toFixed(2)+'pt;--check-size:'+Math.min(3.2,col.rowHeight*.62).toFixed(2)+'mm"><div class="paper-column-head"><span>IN</span><span>NAAM GAST</span><span>PERS.</span><span>TAFEL</span><span>BIJZ.</span></div>'+col.groups.map(g=>printSlot(g,col.dense)).join("")+(noteLines?'<section class="paper-service-notes"><b>NOTITIES VOOR DE BEDIENING</b>'+Array.from({length:noteLines},()=>'<div></div>').join("")+'</section>':'')+'</div>';
  }
  function build(bookings,date,day){
    const p=plan(bookings);
    const html='<section class="print-sheet" aria-label="Dagoverzicht, één staand A4">'+header(day,p.rows)+'<div class="paper-columns">'+printColumn(p.left,true)+printColumn(p.right,false)+'</div>'+footer()+'</section>';
    return {html,count:1,plan:p};
  }
  let returnFocus=null;
  function close(){
    const area=document.getElementById("printArea");
    if(area.hidden)return;
    area.hidden=true;area.innerHTML="";
    document.body.classList.remove("print-preview-open");document.getElementById("app").inert=false;
    returnFocus?.focus();
    document.dispatchEvent(new CustomEvent("jardin:printclosed"));
  }
  function open(bookings,date,day){
    const area=document.getElementById("printArea"),r=build(bookings,date,day);returnFocus=document.activeElement;
    area.innerHTML='<div class="print-toolbar"><div><strong>Afdrukvoorbeeld</strong><small>Staand A4 · 1 pagina · '+r.plan.rows.length+' reserveringen</small></div><div class="print-toolbar-actions"><button class="secondary" id="closePrint">Sluiten</button><button class="primary" id="doPrint">Afdrukken / PDF</button></div></div>'+(r.plan.veryDense?'<div class="print-warning">Deze dag bevat veel reserveringen. Alles staat op één A4; de tekst kan erg klein worden. Controleer de leesbaarheid in het afdrukvoorbeeld.</div>':'')+'<div class="print-scroll"><div class="print-pages">'+r.html+'</div></div>';
    area.hidden=false;area.setAttribute("role","dialog");area.setAttribute("aria-modal","true");area.setAttribute("aria-label","Afdrukvoorbeeld dagoverzicht");
    document.body.classList.add("print-preview-open");document.getElementById("app").inert=true;
    document.getElementById("closePrint").addEventListener("click",close);
    document.getElementById("doPrint").addEventListener("click",()=>window.print());
    document.getElementById("doPrint").focus();
  }
  if(typeof document!=="undefined")document.addEventListener("keydown",ev=>{if(ev.key==="Escape"&&document.body.classList.contains("print-preview-open")){ev.preventDefault();close()}});
  return {open,close,build,plan};
})();
