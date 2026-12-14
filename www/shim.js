/* Connects the shop app to Firebase: sign-in, Owner/Cashier roles, shared data, file saving. */
(function(){
"use strict";
var cfg=window.FIREBASE_CONFIG||{};
var MM=window.MM={role:null,perms:null,name:'',uid:'',staff:[],names:{},onChange:function(){},signOut:function(){},addCashier:null,removeCashier:null};
var fs=null,auth=null,second=null,resolveReady,readyP=new Promise(function(r){resolveReady=r});
var dbgLines=[];
function dbg(t){dbgLines.push(String(t).slice(0,200));if(dbgLines.length>9)dbgLines.shift();var d=document.getElementById('ax_dbg');if(d)d.textContent=dbgText()}
function dbgText(){return 'Project: '+(cfg.projectId||'none')+(dbgLines.length?'\n'+dbgLines.join('\n'):'')}
function tmo(p,ms,label){return new Promise(function(res,rej){var t=setTimeout(function(){rej({code:'timeout',message:label||'timeout'})},ms);p.then(function(v){clearTimeout(t);res(v)},function(e){clearTimeout(t);rej(e)})})}
window.addEventListener('error',function(e){dbg('JS error: '+(e.message||e))});
window.addEventListener('unhandledrejection',function(e){var r=e.reason||{};dbg('Error: '+(r.code||'')+' '+(r.message||r))});
function resetApp(){try{localStorage.clear();sessionStorage.clear()}catch(e){}try{if(indexedDB.databases)indexedDB.databases().then(function(l){l.forEach(function(d){try{indexedDB.deleteDatabase(d.name)}catch(e){}})})}catch(e){}setTimeout(function(){location.reload()},600)}
function dbgBox(){return '<pre id="ax_dbg" style="white-space:pre-wrap;font-size:.72rem;color:#6b5659;margin:14px 0 0">'+esc(dbgText())+'</pre><button class="link" id="ax_reset">Reset this app</button>'}
function el(t,a,h){var e=document.createElement(t);for(var k in a||{})e.setAttribute(k,a[k]);if(h!=null)e.innerHTML=h;return e}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
var css='#authx{position:fixed;inset:0;z-index:99;background:var(--bg,#ffffff);color:var(--ink,#251518);display:flex;align-items:center;justify-content:center;padding:20px;overflow:auto;font:16px/1.45 "Bricolage Grotesque",system-ui,sans-serif}#authx .box{width:100%;max-width:380px;background:var(--card,#fff);border:1px solid var(--line,#ead9db);border-radius:12px;padding:20px}#authx h1{margin:0 0 4px;font-size:1.4rem}#authx p{margin:6px 0 12px;color:var(--mute,#6b5659)}#authx label{display:block;font-weight:600;margin:10px 0 4px;font-size:.9rem}#authx input{width:100%;padding:12px;border:1px solid var(--line,#ead9db);border-radius:8px;font:inherit;background:var(--bg,#ffffff);color:inherit}#authx button{width:100%;margin-top:14px;padding:13px;border:0;border-radius:8px;background:var(--green,#7b1e2e);color:var(--onGreen,#fff);font:inherit;font-weight:700}#authx button.link{background:none;color:var(--green,#7b1e2e);padding:8px;margin-top:6px;font-weight:600}#authx .err{color:var(--red,#b3261e);min-height:1.3em;margin-top:8px;font-weight:600}';
function authBox(){var o=document.getElementById('authx');if(!o){document.head.appendChild(el('style',{},css));o=el('div',{id:'authx'});document.body.appendChild(o)}return o}
function hideAuth(){var o=document.getElementById('authx');if(o)o.remove()}

function netTest(user){
  var base='https://firestore.googleapis.com/v1/projects/'+cfg.projectId+'/databases/(default)/documents/owner/main';
  function one(label,url,headers){
    var ac=new AbortController(),t=setTimeout(function(){ac.abort()},12000);
    return fetch(url,{headers:headers||{},signal:ac.signal}).then(function(r){clearTimeout(t);return r.text().then(function(b){var m='';try{var j=JSON.parse(b);m=(j.error&&(j.error.status+' '+(j.error.message||'')))||('ok '+(j.name||''))}catch(e){m=b.slice(0,90)}dbg(label+': HTTP '+r.status+' '+m)})}).catch(function(e){clearTimeout(t);dbg(label+': failed '+(e&&e.name||'')+' '+(e&&e.message||''))});
  }
  dbg('Connection test running...');
  return one('1 no login',base+'?key='+encodeURIComponent(cfg.apiKey)).then(function(){
    if(!user)return;return user.getIdToken().then(function(tk){return one('2 signed in',base,{Authorization:'Bearer '+tk})}).catch(function(e){dbg('2 token: '+(e&&e.message||e))})
  }).then(function(){dbg('Test finished. Send a screenshot of this.')});
}
function showMsg(title,body,btn,fn){var o=authBox();o.innerHTML='<div class="box"><h1>'+esc(title)+'</h1><p>'+body+'</p>'+(btn?'<button id="axb">'+esc(btn)+'</button>':'')+dbgBox()+'</div>';if(btn)o.querySelector('#axb').onclick=fn;wireReset(o)}
function wireReset(o){var b=o.querySelector('#ax_reset');if(b)b.onclick=resetApp}
function niceErr(e){var c=e&&e.code||'';
  if(/invalid-email/.test(c))return 'That email address does not look right.';
  if(/wrong-password|invalid-credential|user-not-found|invalid-login/.test(c))return 'Wrong email or password.';
  if(/email-already/.test(c))return 'That email already has an account. Sign in instead.';
  if(/weak-password/.test(c))return 'Password must be at least 6 characters.';
  if(/timeout/.test(c))return 'Taking too long. Check your internet, then try again.';
  if(/network/.test(c))return 'No internet. Connect and try again.';
  if(/too-many/.test(c))return 'Too many tries. Wait a few minutes.';
  if(/operation-not-allowed/.test(c))return 'Email sign-in is not turned on in Firebase (SETUP.md step 3).';
  if(/permission-denied/.test(c))return 'Not allowed. Check the security rules (SETUP.md step 5).';
  return 'Something went wrong ('+(c||'unknown')+').'}

var creating=false,isReady=false;
function loginForm(ownerExists){
  if(isReady)return;
  var first=!ownerExists,o=authBox();
  o.innerHTML='<div class="box"><svg viewBox="0 0 64 64" width="56" height="56" style="display:block;margin-bottom:10px"><rect width="64" height="64" rx="16" fill="#7b1e2e"/><path d="M12 17h6.5l5.2 21.5a2.6 2.6 0 0 0 2.5 2H45a2.6 2.6 0 0 0 2.5-1.9L51.5 24H21.5" fill="none" stroke="#fff" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M27.5 29.5h19l-2 7.5h-14.5z" fill="#fff" opacity=".28"/><circle cx="28.5" cy="48.5" r="3.6" fill="#fff"/><circle cx="43.5" cy="48.5" r="3.6" fill="#fff"/><path d="M36.5 14.5c1.2-2 4.4-1.6 4.4.9 0 1.8-2.4 3.4-4.4 5-2-1.6-4.4-3.2-4.4-5 0-2.5 3.2-2.9 4.4-.9z" fill="#ffd84d"/></svg><h1>Merry Asbeza</h1><p>'+(first?'First time here. Create the <b>owner</b> account. Only one owner can be created.':'Sign in to open the shop.')+'</p>'+(first?'<label for="ax_n">Your name</label><input id="ax_n" autocomplete="name">':'')+'<label for="ax_e">Email</label><input id="ax_e" type="email" autocomplete="username" inputmode="email"><label for="ax_p">Password</label><input id="ax_p" type="password" autocomplete="'+(first?'new-password':'current-password')+'"><div class="err" id="ax_err" role="status"></div><button id="ax_go">'+(first?'Create owner account':'Sign in')+'</button>'+(first?'':'<button class="link" id="ax_fp">Forgot password</button>')+'<button class="link" id="ax_tg">'+(first?'I already have an account':'First time here? Create the owner account')+'</button>'+dbgBox()+'</div>';
  wireReset(o);
  var err=o.querySelector('#ax_err');
  function v(i){return (o.querySelector('#'+i)||{value:''}).value.trim()}
  o.querySelector('#ax_go').onclick=async function(){
    var em=v('ax_e'),pw=o.querySelector('#ax_p').value;err.textContent='';
    if(!em||!pw){err.textContent='Enter your email and password.';return}
    if(first&&!v('ax_n')){err.textContent='Enter your name.';return}
    var gob=this,gol=gob.textContent;gob.disabled=true;gob.textContent=first?'Creating…':'Signing in…';
    try{
      if(first){creating=true;var cr=await tmo(auth.createUserWithEmailAndPassword(em,pw),25000,'create account');
        try{await tmo(fs.doc('owner/main').set({uid:cr.user.uid,name:v('ax_n'),email:em,ts:Date.now()}),25000,'save owner')}
        catch(e2){creating=false;try{await cr.user.delete()}catch(x){}throw e2}
        creating=false;route(cr.user)}
      else await tmo(auth.signInWithEmailAndPassword(em,pw),25000,'sign in');
    }catch(e){creating=false;err.textContent=niceErr(e);dbg((e&&e.code||'')+' '+(e&&e.message||''));gob.disabled=false;gob.textContent=gol}
  };
  o.querySelectorAll('input').forEach(function(i){i.addEventListener('keydown',function(ev){if(ev.key==='Enter'){ev.preventDefault();o.querySelector('#ax_go').click()}})});
  o.querySelector('#ax_tg').onclick=function(){loginForm(first)};
  var fp=o.querySelector('#ax_fp');if(fp)fp.onclick=async function(){var em=v('ax_e');if(!em){err.textContent='Type your email above first.';return}try{await auth.sendPasswordResetEmail(em);err.style.color='var(--ok,#23704a)';err.textContent='A reset link was sent to '+em+'.'}catch(e){err.textContent=niceErr(e)}};
}



function ownerSetup(user){
  var o=authBox();
  o.innerHTML='<div class="box"><h1>Set up your shop</h1><p>No owner has been set up yet. Make <b>'+esc(user.email)+'</b> the owner of this shop. Only one owner can be created.</p><label for="os_n">Your name</label><input id="os_n" autocomplete="name"><div class="err" id="os_err" style="color:#d4687a;min-height:1.2em;margin-top:8px"></div><button id="os_go">Make me the owner</button><button class="link" id="os_out">Sign out</button>'+dbgBox()+'</div>';
  wireReset(o);
  o.querySelector('#os_out').onclick=function(){MM.signOut()};
  o.querySelector('#os_go').onclick=async function(){
    var b=this,nm=(o.querySelector('#os_n').value||'').trim();
    if(!nm){o.querySelector('#os_err').textContent='Type your name.';return}
    b.disabled=true;b.textContent='Saving…';
    try{await tmo(fs.doc('owner/main').set({uid:user.uid,name:nm,email:user.email,ts:Date.now()}),25000,'save owner');route(user)}
    catch(e){o.querySelector('#os_err').textContent=niceErr(e);dbg('save owner: '+(e&&e.code||'')+' '+(e&&e.message||''));b.disabled=false;b.textContent='Make me the owner';netTest(user)}
  };
}
async function route(user){
  if(creating)return;
  if(isReady&&(!user||user.uid!==MM.uid)){location.reload();return}
  if(isReady)return;
  if(!user){
    loginForm(true);
    return;
  }
  MM.uid=user.uid;
  try{
    var ow=await fs.doc('owner/main').get();
    if(!ow.exists){ownerSetup(user);return}
    if(ow.exists&&ow.data().uid===user.uid){MM.role='owner';MM.name=ow.data().name||''}
    else{var st=await fs.doc('staff/'+user.uid).get();
      if(st.exists&&st.data().active===false){MM.role=null;showMsg('Account deactivated','This account ('+esc(user.email)+') has been switched off by the owner. Ask the owner if you think this is a mistake.','Sign out',function(){MM.signOut()});return}
      if(st.exists){MM.role='cashier';MM.name=st.data().name||'';MM.perms=st.data().perms||null}
      else{MM.role=null;showMsg('No access yet','This account ('+esc(user.email)+') has not been added by the owner. Ask the owner to add you as a cashier, then sign in again.','Sign out',function(){MM.signOut()});return}}
  }catch(e){if(e&&e.code==='permission-denied'){MM.role=null;showMsg('No access yet','This account ('+esc(user.email)+') has not been added by the owner. Ask the owner to add you as a cashier, then sign in again.','Sign out',function(){MM.signOut()});return}dbg('open shop: '+(e&&e.code||'')+' '+(e&&e.message||''));showMsg('Cannot open the shop',esc(niceErr(e)),'Sign out',function(){MM.signOut()});netTest(user);return}
  watchNames();hideAuth();isReady=true;resolveReady();logLogin();
}
function logLogin(){
  try{var t=Date.now(),z=new Date(t-new Date().getTimezoneOffset()*6e4).toISOString().slice(0,10);
    fs.doc('audit/A-login-'+t.toString(36)+Math.random().toString(36).slice(2,6)).set({action:'login',detail:'Signed in ('+(MM.role||'')+')',by:MM.uid,byName:MM.name||'',ts:t,day:z}).catch(function(){})}catch(e){}
}
var namesOn=false;
function watchNames(){
  if(namesOn)return;namesOn=true;
  fs.doc('owner/main').onSnapshot(function(d){if(d.exists){MM.names[d.data().uid]=d.data().name||'Owner';MM.onChange()}},function(){});
  if(MM.role!=='owner'){fs.doc('staff/'+MM.uid).onSnapshot(function(d){if(d.exists){MM.names[MM.uid]=d.data().name||'Cashier';MM.onChange()}},function(){});return}
  fs.collection('staff').onSnapshot(function(s){MM.staff=s.docs.map(function(d){return Object.assign({},d.data(),{uid:d.id})}).sort(function(a,b){return (a.name||'').localeCompare(b.name||'')});MM.staff.forEach(function(x){MM.names[x.uid]=x.name||'Cashier'});MM.onChange()},function(){});
}
document.addEventListener('click',function(ev){var t=ev.target&&ev.target.closest&&ev.target.closest('#signout');if(!t)return;ev.preventDefault();t.disabled=true;t.textContent='Signing out…';MM.signOut()},true);
MM.signOut=function(){var done=false;function go(){if(done)return;done=true;try{localStorage.clear();sessionStorage.clear()}catch(e){}location.reload()}Promise.resolve().then(function(){return auth&&auth.signOut()}).then(function(){return fs.terminate()}).then(function(){return fs.clearPersistence()}).then(go,go);setTimeout(go,4000)};
MM.addCashier=async function(name,email,pw){
  if(MM.role!=='owner')throw {code:'permission-denied'};
  if(!second)second=firebase.initializeApp(cfg,'second');
  var cr=await second.auth().createUserWithEmailAndPassword(email,pw);
  var uid=cr.user.uid;await second.auth().signOut();
  await fs.doc('staff/'+uid).set({name:name,email:email,role:'cashier',active:true,phone:'',notes:'',perms:{},ts:Date.now()});
};
MM.updateStaff=function(uid,patch){if(MM.role!=='owner')return Promise.reject({code:'permission-denied'});return fs.doc('staff/'+uid).update(patch)};
MM.niceErr=niceErr;

function init(){
  if(!window.firebase||!cfg.apiKey||/^PASTE/.test(cfg.apiKey)){showMsg('Setup needed','Firebase is not connected yet. Open <b>www/firebase-config.js</b> and paste your Firebase settings (SETUP.md, step 4), then build the app again.');return}
  try{
    firebase.initializeApp(cfg);auth=firebase.auth();fs=firebase.firestore();
    try{fs.settings({experimentalForceLongPolling:true,merge:true})}catch(e){}
    fs.enablePersistence({synchronizeTabs:false}).catch(function(){});
  }catch(e){showMsg('Setup problem','Firebase settings look wrong: '+esc(e.message||e));return}
  auth.onAuthStateChanged(function(u){route(u)});
}

var userApi={
  me:async function(){return {id:MM.uid,name:MM.name,canEdit:MM.role==='owner',perms:MM.perms||null}},
  can:async function(){return true},
  profiles:async function(ids){var o={};ids.forEach(function(i){o[i]={name:MM.names[i]||''}});return o}
};
var dbApi={collection:function(c){return fs.collection(c)},doc:function(p){return fs.doc(p)},runTransaction:function(f){return fs.runTransaction(f)},batch:function(){return fs.batch()},increment:function(n){return firebase.firestore.FieldValue.increment(n)}};
var dlApi={save:async function(r){
  var name=r.filename,data=r.data,isCsv=/\.csv$/i.test(name);
  var text=typeof data==='string'?(isCsv?'\ufeff'+data:data):null,cap=window.Capacitor,P=cap&&cap.Plugins;
  if(text===null&&data&&!(data instanceof Blob)&&cap&&cap.isNativePlatform&&cap.isNativePlatform()&&P&&P.Filesystem&&P.Share){
    var u8=data instanceof Uint8Array?data:new Uint8Array(data),bin='';for(var i=0;i<u8.length;i+=8192)bin+=String.fromCharCode.apply(null,u8.subarray(i,i+8192));
    var w0=await P.Filesystem.writeFile({path:name,data:btoa(bin),directory:'CACHE'});
    await P.Share.share({title:name,url:w0.uri,dialogTitle:'Save or send '+name});return {status:'saved'}}
  if(cap&&cap.isNativePlatform&&cap.isNativePlatform()&&P&&P.Filesystem&&P.Share&&text!==null){
    var w=await P.Filesystem.writeFile({path:name,data:text,directory:'CACHE',encoding:'utf8'});
    await P.Share.share({title:name,url:w.uri,dialogTitle:'Save or send '+name});return {status:'saved'}}
  var blob=data instanceof Blob?data:new Blob([text!==null?text:data],{type:'application/octet-stream'}),a=document.createElement('a');
  a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();setTimeout(function(){URL.revokeObjectURL(a.href);a.remove()},1500);return {status:'saved'}}};
window.claude={use:async function(n){
  if(n==='user'){await readyP;return userApi}
  if(n==='db'){await readyP;return dbApi}
  if(n==='downloads')return dlApi;
  return null}};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
