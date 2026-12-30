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
  function footer(){return '<footer class="print-footer"><span>Jardín Manager &nbsp;|&nbsp; Volledige details in het grootboek</span><span>1 / 1</span></footer>'}
  function noteFor(b){
    const bits=[];
    if(b&&b.time!==b.slot)bits.push(b.time||"Tijd onbekend");
    if(b?.status==="Aanvraag")bits.push("Aanvraag");
    if(compact(b?.notes))bits.push(compact(b.notes));
    return bits.join(" · ");
  }
  // Remarks can contain allergies. Short ones stay in their cell; longer ones
  // get their own full-width line below the booking instead of being cut off.
  const cellNoteLimit=22;
  function printedRow(b){
    const present=b?.status==="Aanwezig",note=noteFor(b),long=note.length>cellNoteLimit;
    const cells='<div class="paper-row'+(!b?' blank-row':'')+'"'+(b?' data-print-booking="1"':'')+'><span class="paper-check"><i class="'+(present?"checked":"")+'">'+(present?"✓":"")+'</i></span><span class="paper-name"><span class="paper-text">'+esc(b?.name||"")+'</span></span><span class="paper-num">'+(b?esc(b.guests):'')+'</span><span class="paper-table"><span class="paper-text">'+esc(b?.table||"").replace(/\+/g,"+<wbr>")+'</span></span><span class="paper-note"><span class="paper-text">'+(long?"zie hieronder":esc(note))+'</span></span></div>';
    return long?'<div class="paper-booking">'+cells+'<div class="paper-extra">'+esc(note)+'</div></div>':cells;
  }
  function printSlot(g){
    return '<section class="paper-slot" data-slot="'+esc(g.time)+'"><div class="paper-slot-title"><b>'+esc(g.time)+'</b><span>'+g.rows.length+' res. / '+guests(g.rows)+' gasten</span></div>'+Array.from({length:g.lines},(_,i)=>printedRow(g.rows[i])).join("")+'</section>';
  }
  function printColumn(col,withNotes){
    return '<div class="paper-column"'+(withNotes?' data-service-notes="1"':'')+' data-row-height="'+col.rowHeight.toFixed(3)+'" data-row-font="'+col.font.toFixed(2)+'" style="'+rowStyle(col.rowHeight,col.font)+'"><div class="paper-column-head"><span>IN</span><span>NAAM GAST</span><span>PERS.</span><span>TAFEL</span><span>BIJZ.</span></div>'+col.groups.map(printSlot).join("")+'</div>';
  }
  function rowStyle(height,font){return '--row-height:'+height.toFixed(3)+'mm;--row-font:'+font.toFixed(2)+'pt;--check-size:'+Math.min(3.2,height*.62).toFixed(2)+'mm'}
  // Real text decides the height, so fit the rendered columns on the page:
  // drop empty writing lines, then tighten rows. Only if that is not enough at a
  // readable size are the longest remarks cut, visibly and with a warning.
  const columnHeight=237,minFont=7,moreMark=" … MEER IN APP";
  function fit(sheet){
    const mm=sheet.getBoundingClientRect().width/210;let shortened=0,smallest=99;
    for(const col of sheet.querySelectorAll(".paper-column")){
      const over=()=>col.getBoundingClientRect().height>columnHeight*mm;
      while(over()){
        const blanks=[...col.querySelectorAll(".paper-slot")].map(s=>[...s.querySelectorAll(".blank-row")]).filter((rows,i)=>rows.length>(col.querySelectorAll(".paper-slot")[i].querySelector("[data-print-booking]")?0:1)).sort((a,b)=>b.length-a.length);
        if(!blanks.length)break;
        blanks[0].at(-1).remove();
      }
      let height=Number(col.dataset.rowHeight),font=Number(col.dataset.rowFont);
      const tighten=(minHeight,floor)=>{while(over()&&(height>minHeight||font>floor)){height=Math.max(minHeight,height-.25);font=Math.max(floor,Math.min(font,font-.1));col.setAttribute("style",rowStyle(height,font))}};
      tighten(Math.min(height,4.2),Math.min(font,minFont));
      const cut=new Set();
      while(over()){
        const longest=[...col.querySelectorAll(".paper-extra")].map(el=>({el,text:el.dataset.kept??el.textContent})).sort((a,b)=>b.text.length-a.text.length)[0];
        if(!longest||longest.text.length<=40)break;
        const kept=longest.text.slice(0,Math.max(40,longest.text.length-15)).trimEnd();
        longest.el.dataset.kept=kept;longest.el.innerHTML=esc(kept)+'<b>'+moreMark+'</b>';cut.add(longest.el);
      }
      tighten(1.5,2.5); // Never lose a booking, however busy the day.
      shortened+=cut.size;smallest=Math.min(smallest,font);
      if(col.dataset.serviceNotes){
        const free=columnHeight-col.getBoundingClientRect().height/mm,lines=Math.min(5,Math.floor((free-6)/8));
        if(lines>0)col.insertAdjacentHTML("beforeend",'<section class="paper-service-notes"><b>NOTITIES VOOR DE BEDIENING</b>'+"<div></div>".repeat(lines)+'</section>');
      }
    }
    return {shortened,smallest};
  }
  function build(bookings,date,day){
    const p=plan(bookings);
    const html='<section class="print-sheet" aria-label="Dagoverzicht, één staand A4">'+header(day,p.rows)+'<div class="paper-columns">'+printColumn(p.left,true)+printColumn(p.right,false)+'</div>'+footer()+'</section>';
    return {html,count:1,plan:p};
  }
  // Paint the rendered sheet on a canvas, so the PDF equals the preview and any
  // character a guest name contains is kept. No external PDF library is needed.
  function paint(sheet,scale){
    const box=sheet.getBoundingClientRect(),k=scale*(210*96/25.4)/box.width,canvas=document.createElement("canvas");
    canvas.width=Math.round(210/25.4*96*scale);canvas.height=Math.round(297/25.4*96*scale);
    const ctx=canvas.getContext("2d",{alpha:false});
    ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.textBaseline="alphabetic";
    const clear=c=>c==="transparent"||/, 0\)$/.test(c),X=v=>(v-box.left)*k,Y=v=>(v-box.top)*k;
    const split=t=>typeof Intl!=="undefined"&&Intl.Segmenter?[...new Intl.Segmenter("nl",{granularity:"grapheme"}).segment(t)].map(x=>x.segment):Array.from(t);
    const visit=el=>{
      const css=getComputedStyle(el),r=el.getBoundingClientRect();
      if(el!==sheet){
        if(!clear(css.backgroundColor)){ctx.fillStyle=css.backgroundColor;ctx.fillRect(X(r.left),Y(r.top),r.width*k,r.height*k)}
        for(const side of ["Top","Right","Bottom","Left"]){
          const w=parseFloat(css["border"+side+"Width"])*k;
          if(!w||css["border"+side+"Style"]==="none")continue;
          ctx.fillStyle=css["border"+side+"Color"];
          if(side==="Top"||side==="Bottom")ctx.fillRect(X(r.left),side==="Top"?Y(r.top):Y(r.bottom)-w,r.width*k,w);
          else ctx.fillRect(side==="Left"?X(r.left):X(r.right)-w,Y(r.top),w,r.height*k);
        }
      }
      for(const node of el.childNodes){
        if(node.nodeType===1){visit(node);continue}
        if(node.nodeType!==3||!node.data.trim())continue;
        ctx.font=css.fontStyle+" "+css.fontWeight+" "+parseFloat(css.fontSize)*k+"px "+css.fontFamily;ctx.fillStyle=css.color;
        const m=ctx.measureText("Hg"),range=document.createRange();
        const draw=(text,start)=>{range.setStart(node,start);range.setEnd(node,start+text.length);const rects=range.getClientRects();if(!rects.length)return false;const q=rects[0];if(rects.length>1&&text.length>1)return true;ctx.fillText(text,X(q.left),Y(q.top)+(q.height*k-m.fontBoundingBoxAscent-m.fontBoundingBoxDescent)/2+m.fontBoundingBoxAscent);return false};
        const spaced=parseFloat(css.letterSpacing)>0;
        for(const word of node.data.matchAll(/\S+/g))if(spaced||draw(word[0],word.index)){let at=word.index;for(const g of split(word[0])){draw(g,at);at+=g.length}}
      }
    };
    visit(sheet);return canvas;
  }
  // A minimal one-page A4 PDF around a single JPEG.
  function pdfFromJpeg(jpeg,width,height){
    const enc=new TextEncoder(),parts=[],offsets=[];let size=0;
    const add=x=>{const bytes=typeof x==="string"?enc.encode(x):x;parts.push(bytes);size+=bytes.length};
    const obj=(n,head,stream)=>{offsets[n]=size;add(n+" 0 obj\n"+head+"\n");if(stream){add("stream\n");add(stream);add("\nendstream\n")}add("endobj\n")};
    const draw=enc.encode("q 595.28 0 0 841.89 0 0 cm /Im0 Do Q");
    add("%PDF-1.4\n");
    obj(1,"<< /Type /Catalog /Pages 2 0 R >>");
    obj(2,"<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
    obj(3,"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>");
    obj(4,"<< /Type /XObject /Subtype /Image /Width "+width+" /Height "+height+" /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length "+jpeg.length+" >>",jpeg);
    obj(5,"<< /Length "+draw.length+" >>",draw);
    const xref=size;
    add("xref\n0 6\n0000000000 65535 f \n"+offsets.slice(1).map(o=>String(o).padStart(10,"0")+" 00000 n \n").join("")+"trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n"+xref+"\n%%EOF\n");
    return new Blob(parts,{type:"application/pdf"});
  }
  async function makePdf(sheet,date){
    const canvas=paint(sheet,300/96);
    const jpeg=await new Promise((ok,no)=>canvas.toBlob(b=>b?ok(b):no(Error("Geen afbeelding")),"image/jpeg",.93));
    const pdf=pdfFromJpeg(new Uint8Array(await jpeg.arrayBuffer()),canvas.width,canvas.height);
    canvas.width=canvas.height=0;
    return new File([pdf],"Jardin-dagoverzicht-"+date+".pdf",{type:"application/pdf"});
  }
  const isApple=()=>/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
  const isTouch=()=>isApple()||/Android/.test(navigator.userAgent);
  const say=text=>{const el=document.getElementById("printStatus");if(el){el.textContent=text;el.hidden=!text}};
  let printTimer=null;
  // Safari (WebKit) postpones window.print() for as long as the page has an open
  // connection, and the live Firestore connection never closes. The print
  // command does not wait. Older Home Screen apps may still ignore both.
  function printPage(){
    if(!isApple()){window.print();return}
    let opened=false;const seen=()=>{opened=true};
    window.addEventListener("beforeprint",seen,{once:true});
    try{document.execCommand("print")}catch{}
    clearTimeout(printTimer);
    printTimer=setTimeout(()=>{window.removeEventListener("beforeprint",seen);if(!opened)say("Opent het afdrukvenster niet? Tik op PDF delen en kies daar Druk af.")},2500);
  }
  async function sharePdf(file){
    if(isTouch()&&navigator.canShare?.({files:[file]})){
      try{await navigator.share({files:[file]})}catch(e){if(e?.name!=="AbortError")say("De PDF kon niet worden gedeeld. Probeer het opnieuw.")}
      return;
    }
    const url=URL.createObjectURL(file),a=document.createElement("a");
    a.href=url;a.download=file.name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
  }
  let returnFocus=null,opening=0;
  function close(){
    const area=document.getElementById("printArea");
    if(area.hidden)return;
    opening++;clearTimeout(printTimer);area.hidden=true;area.innerHTML="";
    document.body.classList.remove("print-preview-open");document.getElementById("app").inert=false;
    returnFocus?.focus();
    document.dispatchEvent(new CustomEvent("jardin:printclosed"));
  }
  function open(bookings,date,day){
    const area=document.getElementById("printArea"),r=build(bookings,date,day),turn=++opening;returnFocus=document.activeElement;
    area.innerHTML='<div class="print-toolbar"><div><strong>Afdrukvoorbeeld</strong><small>Staand A4 · 1 pagina · '+r.plan.rows.length+' reserveringen</small></div><div class="print-toolbar-actions"><button class="secondary" id="closePrint">Sluiten</button><button class="secondary" id="doPdf" disabled>PDF maken…</button><button class="primary" id="doPrint">Afdrukken</button></div></div><div class="print-warning" id="printStatus" role="status" hidden></div><div class="print-warning" id="printWarning" hidden></div><div class="print-scroll"><div class="print-pages">'+r.html+'</div></div>';
    area.hidden=false;area.setAttribute("role","dialog");area.setAttribute("aria-modal","true");area.setAttribute("aria-label","Afdrukvoorbeeld dagoverzicht");
    document.body.classList.add("print-preview-open");document.getElementById("app").inert=true;
    const sheet=area.querySelector(".print-sheet"),result=fit(sheet),warning=document.getElementById("printWarning");
    const warnings=[];
    if(result.shortened)warnings.push("Let op: "+result.shortened+(result.shortened===1?" lange opmerking past":" lange opmerkingen passen")+" niet volledig op één A4. Op papier staat daar MEER IN APP. Controleer allergieën in het grootboek.");
    if(result.smallest<minFont)warnings.push("Deze dag bevat veel reserveringen. Alles staat op één A4, maar de tekst is erg klein.");
    warning.textContent=warnings.join(" ");warning.hidden=!warnings.length;
    document.getElementById("closePrint").addEventListener("click",close);
    document.getElementById("doPrint").addEventListener("click",printPage);
    document.getElementById("doPrint").focus();
    // Prepare the file now: sharing must start directly from the tap.
    const button=document.getElementById("doPdf");
    setTimeout(async()=>{
      if(turn!==opening)return;
      try{const file=await makePdf(sheet,date);if(turn!==opening)return;button.textContent=isTouch()?"PDF delen":"PDF downloaden";button.disabled=false;button.addEventListener("click",()=>void sharePdf(file))}
      catch{if(turn===opening){button.textContent="PDF niet beschikbaar"}}
    },50);
  }
  if(typeof document!=="undefined")document.addEventListener("keydown",ev=>{if(ev.key==="Escape"&&document.body.classList.contains("print-preview-open")){ev.preventDefault();close()}});
  return {open,close,build,plan};
})();
