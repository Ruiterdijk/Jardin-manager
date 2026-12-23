import { firebaseConfig } from "./firebase-config.js";

// Load the SDK only when personnel login is opened. The local demonstration
// continues to work independently if the network or Firebase is unavailable.
const OWNER_EMAIL="ruiterdijk@gmail.com";
const SDK="https://www.gstatic.com/firebasejs/13.5.1";
const dialog=document.getElementById("authDialog");
const accountButton=()=>document.getElementById("firebaseLogin");
let auth=null,authModule=null,firebaseApp=null,initializing=null,currentUser=null,authReady=false,busy=false,problem="";
const escape=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function ownerMatch(user){return !!user?.emailVerified&&String(user.email??"").toLowerCase()===OWNER_EMAIL}
function friendlyError(err){
  const messages={
    "auth/unauthorized-domain":"Dit websiteadres is nog niet toegestaan in Firebase. Voeg het domein toe onder Authentication → Settings → Authorized domains.",
    "auth/operation-not-allowed":"Google-inloggen is nog niet geactiveerd in Firebase.",
    "auth/popup-blocked":"De browser blokkeert het inlogvenster. Sta pop-ups toe en probeer opnieuw.",
    "auth/popup-closed-by-user":"Het inlogvenster is gesloten. Probeer opnieuw.",
    "auth/cancelled-popup-request":"Er is al een inlogvenster actief.",
    "auth/network-request-failed":"Firebase kon niet worden bereikt. Controleer de internetverbinding.",
    "auth/invalid-api-key":"De Firebase-webconfiguratie wordt niet geaccepteerd."
  };
  return messages[err?.code]||"De aanmelding is niet gelukt. Controleer de Firebase-instellingen en probeer opnieuw."+(err?.code?" ("+err.code+")":"");
}
function repaint(){
  const button=accountButton();
  if(button)button.textContent=ownerMatch(currentUser)?"Google-account ✓":"Personeelslogin";
  if(!dialog.open)return;
  let state="",actions="";
  if(!authReady){
    state=problem?'<div class="notice">'+escape(problem)+'</div>':'<p class="auth-status" role="status">Firebase wordt geladen…</p>';
    if(problem)actions='<button class="primary" id="retryAuth">Opnieuw proberen</button>';
  }else if(currentUser){
    state='<div class="auth-account"><strong>'+escape(currentUser.displayName||currentUser.email)+'</strong><span>'+escape(currentUser.email)+'</span></div>'+
      (ownerMatch(currentUser)?'<div class="auth-success">Google-account bevestigd</div><p class="auth-status">Je inlogidentiteit is gekoppeld aan het nieuwe Firebase-project. De gedeelde database en toegangsregels zijn nog niet actief; dit geeft nog geen toegang tot echte reserveringen.</p>':'<div class="notice">Dit is niet het geverifieerde beheerdersadres. Log uit en kies het juiste Google-account.</div>');
    actions='<button class="secondary" id="firebaseLogout" '+(busy?'disabled':'')+'>Uitloggen bij Firebase</button>';
  }else{
    state='<p class="auth-status">Meld je aan met je eigen Google-account. Voor deze eerste inlogtest gebruiken we het opgegeven beheerdersadres.</p><div class="auth-owner">'+OWNER_EMAIL+'</div>';
    actions='<button class="primary" id="googleLogin" '+(busy?'disabled':'')+'>'+(busy?'Inloggen…':'Inloggen met Google')+'</button>';
  }
  dialog.innerHTML='<div class="modalhead"><h2>Personeelslogin</h2><button class="close" id="closeAuth" aria-label="Sluiten">×</button></div><div class="modal-body">'+state+(problem&&authReady?'<div class="notice" role="alert">'+escape(problem)+'</div>':'')+'<div class="auth-account-note">Jardín Manager · Firebase-inlogtest. Het lokale testgrootboek blijft gescheiden.</div></div><div class="modalfoot"><button class="secondary" id="finishAuth">Sluiten</button>'+actions+'</div>';
}
async function ensureAuth(){
  if(initializing)return initializing;
  problem="";authReady=false;repaint();
  initializing=(async()=>{
    try{
      const [appSDK,authSDK]=await Promise.all([import(SDK+"/firebase-app.js"),import(SDK+"/firebase-auth.js")]);
      firebaseApp=appSDK.getApps().find(a=>a.name==="jardin-manager")||appSDK.initializeApp(firebaseConfig,"jardin-manager");
      if(firebaseApp.options.projectId!=="jardin-manager-f9449")throw Error("Unexpected Firebase project");
      authModule=authSDK;auth=authSDK.getAuth(firebaseApp);
      // Shared staff devices should not keep Firebase sessions after the browser
      // session ends. Firebase still manages its own auth state.
      await authSDK.setPersistence(auth,authSDK.browserSessionPersistence);
      authSDK.onAuthStateChanged(auth,user=>{currentUser=user;authReady=true;busy=false;repaint()},err=>{problem=friendlyError(err);authReady=true;busy=false;repaint()});
    }catch(err){problem=friendlyError(err);authReady=false;initializing=null;repaint()}
  })();
  return initializing;
}
function open(){if(!dialog.open)dialog.showModal();repaint();ensureAuth()}
async function signIn(){
  if(!authReady||busy||!auth||!authModule)return;
  busy=true;problem="";repaint();
  try{
    const provider=new authModule.GoogleAuthProvider();
    provider.setCustomParameters({prompt:"select_account",login_hint:OWNER_EMAIL});
    const result=await authModule.signInWithPopup(auth,provider);
    currentUser=result.user;
    if(!ownerMatch(currentUser))problem="Dit account krijgt nog geen toegang tot de beheeromgeving.";
  }catch(err){problem=friendlyError(err)}
  finally{busy=false;repaint()}
}
async function signOut(){if(!auth||busy)return;busy=true;problem="";repaint();try{await authModule.signOut(auth);currentUser=null}catch(err){problem=friendlyError(err)}finally{busy=false;repaint()}}
document.addEventListener("click",ev=>{
  const el=ev.target.closest("button");
  if(!el)return;
  if(el.id==="firebaseLogin")open();
  if(["closeAuth","finishAuth"].includes(el.id))dialog.close();
  if(el.id==="googleLogin")signIn();
  if(el.id==="firebaseLogout")signOut();
  if(el.id==="retryAuth"){initializing=null;ensureAuth()}
});
document.addEventListener("jardin:render",()=>repaint());
window.JardinFirebaseAuth={get user(){return currentUser},get app(){return firebaseApp},open,ownerMatch};
