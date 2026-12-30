import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const handlers=new Map(),nodes=new Map();
const node=id=>{if(!nodes.has(id))nodes.set(id,{open:false,hidden:id==='printArea',inert:false,innerHTML:'',textContent:'',classList:{add(){},remove(){}},addEventListener(){},close(){this.open=false}});return nodes.get(id)};
const document={hidden:false,querySelector:s=>node(s.slice(1)),addEventListener:(type,fn)=>handlers.set(type,fn),dispatchEvent:()=>{}};
let now=Date.parse('2027-01-05T20:00:00Z');
const FakeDate=class extends Date{constructor(...a){super(...(a.length?a:[now]))}static now(){return now}};
const context=vm.createContext({document,window:{},DayPrint:{close(){}},CustomEvent:class{},structuredClone,Intl,Date:FakeDate,crypto:globalThis.crypto,setTimeout:()=>0,clearTimeout:()=>{},console});
vm.runInContext(fs.readFileSync('dist/app.js','utf8'),context);
const run=code=>vm.runInContext(code,context);
context.fake={initial:run('emptyData()'),revision:()=>1,close(){}};
run('window.JardinApp.attach(fake,{uid:"owner"},{role:"admin",name:"Rik"},null)');

// An overbooked evening: a party may shrink, but not grow.
run('var guest={id:"a",name:"José Test",date:"2027-01-05",time:"19:00",guests:6,status:"Bevestigd",notes:""};data.bookings=[guest];data.settings.dailyCapacity["2027-01-05"]=4;data.settings.slotCapacity=4');
assert.equal(run('validBooking({...guest,guests:5},guest)'),'','smaller party on a full evening must save');
assert.match(run('validBooking({...guest,guests:7},guest)'),/maximum/);
assert.match(run('validBooking({...guest,guests:5,time:"19:30"},guest)'),/maximum/);

// Search without accents.
run('q="jose"');
assert.equal(run('filtered(data.bookings).length'),1,'"jose" must find "José"');
run('q=""');

// The app stays open overnight on a phone.
assert.equal(run('selected'),'2027-01-05');
now+=864e5;
handlers.get('visibilitychange')?.();
assert.equal(run('selected'),'2027-01-06','reopening the next day must show the new day');
console.log('Smaller party on a full evening, accent-free search and day change checks passed.');

// A connection warning must leave the open form alone.
node('bookingDialog').open=true;node('bookingDialog').innerHTML='DRAFT';
run('window.JardinApp.stale()');
assert.equal(node('bookingDialog').open,true);assert.equal(node('bookingDialog').innerHTML,'DRAFT');
assert.match(node('bookError').textContent,/Geen verbinding/);
console.log('Connection warning keeps the open form.');
