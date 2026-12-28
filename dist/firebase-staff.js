// Directory is private in Firestore: only administrator may list/change it.
// An employee can only read their own verified Google-email document.
const SDK='https://www.gstatic.com/firebasejs/13.5.1';
export const normalizeEmail=value=>String(value??'').trim().toLowerCase();
export const validEmail=value=>value.length<=254&&/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(value);
export const validateEmployee=(email,name)=>validEmail(email)&&typeof name==='string'&&name.trim().length>0&&name.trim().length<=50;
export async function staffDirectory(app){
  const fs=await import(SDK+'/firebase-firestore.js'),db=fs.getFirestore(app),col=fs.collection(db,'staff'),ref=email=>fs.doc(db,'staff',email);
  return {
    async own(email){const s=await fs.getDocFromServer(ref(normalizeEmail(email)));return s.exists()?s.data():null},
    watchOwn(email,onProfile,onError){return fs.onSnapshot(ref(normalizeEmail(email)),{includeMetadataChanges:true},s=>{if(!s.metadata.fromCache&&!s.metadata.hasPendingWrites)onProfile(s.exists()?s.data():null)},onError)},
    async list(){const s=await fs.getDocsFromServer(col);return s.docs.map(x=>({email:x.id,name:x.data().name,active:x.data().active})).sort((a,b)=>a.name.localeCompare(b.name,'nl'))},
    async invite(email,name){email=normalizeEmail(email);name=String(name??'').trim();if(!validateEmployee(email,name))throw Error('Vul een geldig Google-e-mailadres en naam in.');await fs.runTransaction(db,async tx=>{const path=ref(email),s=await tx.get(path);if(s.exists())throw Error('Dit e-mailadres staat al in het team. Gebruik de bestaande medewerker.');tx.set(path,{name,active:true})})},
    async change(email,patch){email=normalizeEmail(email);await fs.runTransaction(db,async tx=>{const path=ref(email),s=await tx.get(path);if(!s.exists())throw Error('Medewerker niet gevonden.');const d={...s.data(),...patch};if(!validateEmployee(email,d.name)||typeof d.active!=='boolean')throw Error('Ongeldige medewerker.');tx.set(path,{name:d.name.trim(),active:d.active})})}
  };
}
