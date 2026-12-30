import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const memory=new Map();
const ref=(db,c,id)=>`${c}/${id}`;
const snap=p=>({id:p.split('/').at(-1),exists:()=>memory.has(p),data:()=>structuredClone(memory.get(p)),metadata:{fromCache:false,hasPendingWrites:false}});
const sdk={getFirestore:()=>({}),doc:ref,collection:(db,c)=>c,getDocFromServer:async p=>snap(p),getDocsFromServer:async c=>({docs:[...memory.keys()].filter(p=>p.startsWith(c+'/')).map(snap)}),query:c=>c,orderBy:()=>null,limit:()=>null,onSnapshot:()=>()=>{},runTransaction:async(db,fn)=>{let changes=[];await fn({get:async p=>snap(p),set:(p,d)=>changes.push([p,structuredClone(d)])});for(const [p,d] of changes)memory.set(p,d)}};
let source=fs.readFileSync('dist/firebase-store.js','utf8').replace("await import(SDK+'/firebase-firestore.js')","globalThis.__pilotMockSDK");
globalThis.__pilotMockSDK=sdk;
const {connectStore}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const defaults={open:'17:30',close:'20:30',capacity:60,slotCapacity:16,days:[1,2,3,4,5],dailyCapacity:{},specialHours:{},blocked:[]};
const user={uid:'owner'};const a=await connectStore({},user,defaults,()=>{},()=>{}),b=await connectStore({},user,defaults,()=>{},()=>{});
assert.equal(a.initial.bookings.length,0);
const next=structuredClone(a.initial);next.settings.dailyCapacity['2027-01-04']=75;
next.bookings.push({id:'44f5ca54-41ed-4efc-a579-fcf2735917b0',date:'2027-01-04',time:'17:30',name:'Testgast',guests:2,channel:'WhatsApp',status:'Bevestigd',notes:'',phone:'',email:'',table:'',staff:'Rik',created:'2027-01-04T12:00:00.000Z',updated:'2027-01-04T12:00:00.000Z',uid:'owner'});
next.history.push({id:'44f5ca54-41ed-4efc-a579-fcf2735917b1',action:'Toegevoegd',subject:'Testgast',staff:'Rik',time:'2027-01-04T12:00:00.000Z'});
await a.commit(next,0);assert.equal(memory.get('meta/revision').revision,1);assert.equal(memory.get('days/2027-01-04').capacity,75);assert.equal(memory.get('bookings/'+next.bookings[0].id).name,'Testgast');
await assert.rejects(b.commit(b.initial,0),/andere sessie/);
const c=await connectStore({},user,defaults,()=>{},()=>{});assert.equal(c.initial.bookings.length,1);assert.equal(c.initial.settings.dailyCapacity['2027-01-04'],75);assert.equal(c.initial.history.length,1);
await assert.rejects(c.commit({...c.initial,bookings:[]},1),/niet worden verwijderd/);
const p=vm.runInNewContext(fs.readFileSync('dist/print.js','utf8')+'\nDayPrint');const rows=['17:30','18:00','18:30','19:00','19:30','20:00','20:30'].flatMap(time=>Array.from({length:5},(_,i)=>({time,name:'Testgast '+i,guests:2,status:'Bevestigd'})));const plan=p.plan(rows);assert.equal(plan.pageCount,1);assert.equal(plan.rows.length,35);assert.deepEqual(Array.from(plan.left.groups,g=>g.time),['17:30','18:00','18:30']);assert.deepEqual(Array.from(plan.right.groups,g=>g.time),['19:00','19:30','20:00','20:30']);
console.log('Mock store: persistence, date capacity, history, concurrent conflict and deletion checks passed. Print: one page, 35 records, correct columns.');
// Employee client may load the ledger but not the audit-history query or settings writes.
let queriedHistory=false;const priorQuery=sdk.getDocsFromServer;sdk.getDocsFromServer=async c=>{if(c==='history')queriedHistory=true;return priorQuery(c)};
const staffProfile={role:'staff',name:'Testmedewerker'},staffUser={uid:'test-staff'};
const employee=await connectStore({},staffUser,defaults,()=>{},()=>{},staffProfile);assert.equal(queriedHistory,false);assert.equal(employee.initial.history.length,0);
const edit=structuredClone(employee.initial);edit.bookings[0].guests=3;edit.bookings[0].updated='2027-01-04T12:01:00.000Z';edit.history.push({id:'44f5ca54-41ed-4efc-a579-fcf2735917b2',action:'Gewijzigd',subject:'Testgast',staff:'forged',time:'2027-01-04T12:01:00.000Z'});
await employee.commit(edit,1);assert.equal(memory.get('bookings/'+edit.bookings[0].id).uid,'test-staff');assert.equal(memory.get('bookings/'+edit.bookings[0].id).staff,'Testmedewerker');assert.equal(memory.get('history/'+edit.history[0].id).staff,'Testmedewerker');
const newEmployee=await connectStore({},staffUser,defaults,()=>{},()=>{},staffProfile);const forbidden=structuredClone(newEmployee.initial);forbidden.settings.dailyCapacity['2027-01-04']=1000;await assert.rejects(newEmployee.commit(forbidden,2),/Alleen beheerder/);assert.equal(memory.get('days/2027-01-04').capacity,75);
const directoryCode=fs.readFileSync('dist/firebase-staff.js','utf8').replace("await import(SDK+'/firebase-firestore.js')","globalThis.__pilotMockSDK");
const {staffDirectory,normalizeEmail,validEmail}=await import('data:text/javascript;base64,'+Buffer.from(directoryCode).toString('base64'));
const directory=await staffDirectory({});assert.equal(normalizeEmail(' Test@EXAMPLE.com '),'test@example.com');assert.equal(validEmail('bad/path@example.com'),false);
await directory.invite('TEST@example.com','Testmedewerker');assert.equal((await directory.own('test@example.com')).active,true);
await assert.rejects(directory.invite('test@example.com','Other'),/al in het team/);
await directory.change('test@example.com',{active:false});assert.equal((await directory.own('test@example.com')).active,false);
await directory.change('test@example.com',{name:'Nieuwe naam',active:true});assert.deepEqual((await directory.list())[0],{email:'test@example.com',name:'Nieuwe naam',active:true});
console.log('Staff client checks passed: role-separated fetches, authenticated attribution, rejected settings write, invite, duplicate prevention, revoke/reactivate.');

const recovered=await b.recover();
assert.equal(recovered.revision,2);
assert.equal(recovered.data.bookings[0].guests,3);
console.log('Conflict recovery returns latest persisted snapshot.');

// Two saves at the same moment: Firestore's rules refuse the second one. That is a conflict, not lost access.
const denied=()=>Object.assign(Error('denied'),{code:'permission-denied'}),priorTransaction=sdk.runTransaction,priorRead=sdk.getDocFromServer;
const racing=await connectStore({},user,defaults,()=>{},()=>{}),draft=structuredClone(racing.initial);draft.bookings[0].guests=4;
sdk.runTransaction=async()=>{memory.set('meta/revision',{revision:3});throw denied()};
await assert.rejects(racing.commit(draft,2),e=>e.code==='jardin/conflict');
await racing.recover();
sdk.runTransaction=async()=>{throw denied()};
await assert.rejects(racing.commit(draft,3),e=>e.code==='permission-denied');
sdk.getDocFromServer=async()=>{throw denied()};
await assert.rejects(racing.commit(draft,3),e=>e.code==='permission-denied');
sdk.runTransaction=priorTransaction;sdk.getDocFromServer=priorRead;
console.log('Simultaneous save is reported as a conflict; a real refusal stays a refusal.');

// The connection drops while new changes are being fetched: keep the session, retry until it works.
const realTimeout=globalThis.setTimeout,timers=[];globalThis.setTimeout=fn=>timers.push(fn);
const settle=()=>new Promise(r=>realTimeout(r,5));
let listener,changes=[],errors=[],stale=0;sdk.onSnapshot=(path,options,fn)=>{listener=fn;return ()=>{}};
const offline=await connectStore({},user,defaults,(d,rev)=>changes.push(rev),e=>errors.push(e.code),{role:'admin',name:'Rik'},()=>stale++);
const moved=()=>listener({metadata:{fromCache:false,hasPendingWrites:false},exists:()=>true,data:()=>memory.get('meta/revision')});
memory.set('meta/revision',{revision:offline.revision()+1});
sdk.getDocFromServer=async()=>{throw Object.assign(Error('offline'),{code:'unavailable'})};
moved();await settle();
assert.deepEqual(errors,[],'a dropped connection must not lock the app');assert.equal(stale,1);assert.equal(timers.length,1);
timers.shift()();await settle();assert.equal(stale,1,'warn only once per outage');assert.equal(timers.length,1);
sdk.getDocFromServer=priorRead;timers.shift()();await settle();
assert.deepEqual(changes,[memory.get('meta/revision').revision]);assert.equal(timers.length,0);
// Revoked access still locks the app.
memory.set('meta/revision',{revision:offline.revision()+1});sdk.getDocFromServer=async()=>{throw denied()};
moved();await settle();assert.deepEqual(errors,['permission-denied']);assert.equal(timers.length,0);
sdk.getDocFromServer=priorRead;globalThis.setTimeout=realTimeout;
console.log('Dropped connection keeps the session and retries; revoked access still locks.');
