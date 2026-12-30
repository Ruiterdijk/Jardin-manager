// Firestore-backed, staff pilot. Never imports browser-local demo records.
const SDK='https://www.gstatic.com/firebasejs/13.5.1';
const clone=x=>structuredClone(x);
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const conflict=message=>Object.assign(Error(message),{code:'jardin/conflict'});
const dateKeys=s=>new Set([...Object.keys(s.dailyCapacity),...Object.keys(s.specialHours),...s.blocked]);
const base=s=>({open:s.open,close:s.close,capacity:s.capacity,slotCapacity:s.slotCapacity,days:[...s.days].sort()});
const day=(s,d)=>({capacity:s.dailyCapacity[d]??null,open:s.specialHours[d]?.open??null,close:s.specialHours[d]?.close??null,blocked:s.blocked.includes(d)});
const booking=b=>Object.fromEntries(['id','date','time','name','guests','channel','status','notes','phone','email','table','staff','created','updated','uid'].map(k=>[k,b[k]??'']));
export async function connectStore(app,user,defaults,onChange,onError,profile={role:"admin",name:"Rik"},onStale=()=>{}){
  const fs=await import(SDK+'/firebase-firestore.js');
  const db=fs.getFirestore(app),ref=(c,id)=>fs.doc(db,c,id),col=c=>fs.collection(db,c),head=ref('meta','revision');
  let stopped=false,unsub=()=>{},revision=-1,baseline=null,refreshing=false,pending=false,writing=false,retry=null,failures=0;
  const number=s=>s.exists()?s.data().revision:0;
  const read=async()=>{
    for(let attempt=0;attempt<5;attempt++){
      const before=number(await fs.getDocFromServer(head));
      const [s,ds,bs,hs]=await Promise.all([fs.getDocFromServer(ref('settings','base')),fs.getDocsFromServer(col('days')),fs.getDocsFromServer(col('bookings')),profile.role==='admin'?fs.getDocsFromServer(fs.query(col('history'),fs.orderBy('time','desc'),fs.limit(500))):Promise.resolve({docs:[]})]);
      const after=number(await fs.getDocFromServer(head));
      if(before!==after)continue;
      const settings={...clone(defaults),...(s.exists()?s.data():{})};
      for(const snap of ds.docs){const x=snap.data(),d=snap.id;if(x.capacity!==null)settings.dailyCapacity[d]=x.capacity;if(x.open!==null)settings.specialHours[d]={open:x.open,close:x.close};if(x.blocked)settings.blocked.push(d)}
      return {revision:after,data:{settings,bookings:bs.docs.map(x=>x.data()),history:hs.docs.map(x=>({...x.data(),id:x.id})),actor:0}};
    }
    throw Error('Het grootboek verandert ondertussen. Probeer het opnieuw.');
  };
  const refresh=async()=>{if(stopped||writing||refreshing){pending=true;return}refreshing=true;try{const loaded=await read();if(stopped||loaded.revision<revision)return;revision=loaded.revision;baseline=clone(loaded.data);onChange(clone(baseline),revision);failures=0}catch(e){
    if(stopped)return;
    // Only a refusal locks the app. A dropped connection keeps a half-filled form and tries again.
    if(e?.code==='permission-denied'||e?.code==='unauthenticated'){onError(e);return}
    if(!failures)onStale(e);
    clearTimeout(retry);retry=setTimeout(refresh,Math.min(30000,2000*2**failures++));
  }finally{refreshing=false;if(pending&&!writing&&!stopped){pending=false;refresh()}}};
  const first=await read();revision=first.revision;baseline=clone(first.data);
  unsub=fs.onSnapshot(head,{includeMetadataChanges:true},snap=>{if(stopped||snap.metadata.fromCache||snap.metadata.hasPendingWrites)return;if(number(snap)!==revision)refresh()},e=>{if(!stopped)onError(e)});
  return {initial:clone(baseline),revision:()=>revision,close(){stopped=true;clearTimeout(retry);unsub()},async commit(next,expected){
    if(stopped||writing||refreshing||expected!==revision)throw conflict('Er zijn nieuwe wijzigingen. Vernieuw het grootboek en probeer opnieuw.');
    writing=true;const prev=clone(baseline),target=clone(next),oldRev=revision;
    try{
      await fs.runTransaction(db,async tx=>{
        const h=await tx.get(head);if(number(h)!==oldRev)throw conflict('Een andere sessie heeft iets gewijzigd. Vernieuw en probeer opnieuw.');
        const p=base(prev.settings),n=base(target.settings);if(!equal(p,n)&&profile.role!=="admin")throw Error("Alleen beheerder mag instellingen wijzigen.");if(!equal(p,n))tx.set(ref('settings','base'),n);
        for(const d of new Set([...dateKeys(prev.settings),...dateKeys(target.settings)])){const p=day(prev.settings,d),n=day(target.settings,d);if(!equal(p,n)&&profile.role!=="admin")throw Error("Alleen beheerder mag daginstellingen wijzigen.");if(!equal(p,n))tx.set(ref('days',d),n)}
        const byId=new Map(prev.bookings.map(b=>[b.id,b]));
        for(const b of target.bookings){const old=byId.get(b.id);if(!equal(old,b)){b.uid=user.uid;b.staff=profile.name;tx.set(ref('bookings',b.id),booking(b))}}
        if(prev.bookings.some(b=>!target.bookings.some(x=>x.id===b.id)))throw Error('Reserveringen mogen niet worden verwijderd; annuleer ze.');
        const oldHistory=new Set(prev.history.map(h=>h.id));
        for(const h of target.history)if(!oldHistory.has(h.id)){tx.set(ref('history',h.id),{action:h.action,subject:h.subject,staff:profile.name,time:h.time,uid:user.uid})}
        tx.set(head,{revision:oldRev+1});
      }).catch(async e=>{
        // A simultaneous save makes the rules reject our revision. Only a moved
        // revision is a conflict; revoked access keeps the original refusal.
        if(e?.code==='permission-denied'){let current=oldRev;try{current=number(await fs.getDocFromServer(head))}catch{}if(current!==oldRev)throw conflict('Een andere sessie heeft iets gewijzigd. Vernieuw en probeer opnieuw.')}
        throw e;
      });
      if(stopped)throw Error('De sessie is beëindigd.');
      revision=oldRev+1;baseline=clone(target);return {data:clone(target),revision};
    }finally{writing=false;if(pending&&!stopped){pending=false;void refresh()}}
  },refresh,async recover(){
    if(stopped)throw Error('De sessie is beëindigd.');
    const loaded=await read();if(stopped)throw Error('De sessie is beëindigd.');
    if(loaded.revision>=revision){revision=loaded.revision;baseline=clone(loaded.data)}
    return {data:clone(baseline),revision};
  }};
}
