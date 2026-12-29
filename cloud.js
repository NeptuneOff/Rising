/* Supabase Auth + Data API, no admin credentials in browser. */
(function(root){
'use strict';
class Conflict extends Error {constructor(){super('Une sauvegarde plus récente existe sur un autre appareil.');this.name='Conflict';}}
class SessionEnded extends Error {constructor(){super('Session terminée. Reconnecte-toi pour synchroniser.');this.name='SessionEnded';}}
function configured(c){return !!(c&&/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(c.url)&&/^sb_publishable_[A-Za-z0-9_-]+$/.test(c.key));}
function pseudo(v){const n=String(v).trim().toLowerCase();if(!/^[a-z0-9][a-z0-9_-]{2,31}$/.test(n))throw Error('Pseudo : 3 à 32 caractères, lettres, chiffres, _ ou -.');return n;}
function emailAddress(v){const n=String(v).trim().toLowerCase();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(n)||n.length>254||n.endsWith('@rising.invalid'))throw Error('Adresse e-mail réelle requise.');return n;}
function strongPassword(v){if(typeof v!=='string'||v.length<12||new TextEncoder().encode(v).length>72)throw Error('Mot de passe : 12 caractères minimum, 72 octets maximum.');return v;}
function credentials(name,code){const input=String(name).trim(),email=input.includes('@')?(input.toLowerCase().endsWith('@rising.invalid')?pseudo(input.split('@')[0])+'@rising.invalid':emailAddress(input)):pseudo(input)+'@rising.invalid';if(typeof code!=='string'||code.length<8||code.length>128)throw Error('Code secret : 8 caractères minimum.');return {email,password:code};}
function create(config,fetcher,storage){
 if(!configured(config))throw Error('Serveur RISING non configuré.');
 const callFetch=fetcher||fetch.bind(globalThis);
 // Only Google sign-ins opt in. Keep access tokens, provider tokens and profile
 // data out of durable storage. A server exchange also verifies identity on boot.
 const storageKey='rising.google.v1.'+new URL(config.url).hostname;
 if(storage===undefined){try{storage=root.localStorage;}catch{storage=null;}}
 let auth=null,refreshing=null,tag=null;
 function saved(){
  try{
   const raw=storage?.getItem(storageKey);
   if(!raw)return null;
   const data=JSON.parse(raw);
   if(['tag','id','refresh'].every(k=>typeof data?.[k]==='string'&&data[k]))return data;
  }catch{}
  try{storage?.removeItem(storageKey);}catch{}
  return null;
 }
 function remember(){
  try{
   if(!storage)return;
   const next=tag||root.crypto.randomUUID();
   storage.setItem(storageKey,JSON.stringify({tag:next,id:auth.id,refresh:auth.refresh}));
   tag=next;
  }catch{forget();} // Private mode / full storage: remain usable in memory.
 }
 function forget(){
  if(tag&&saved()?.tag===tag){try{storage.removeItem(storageKey);}catch{}}
  tag=null;
 }
 function current(){return !tag||saved()?.tag===tag;}
 function hasSaved(){return !!saved();}
 function persistent(){return !!tag;}
 function serial(job){
  return root.navigator?.locks?.request ? root.navigator.locks.request(storageKey,job) : job();
 }
 async function call(path,method='GET',body,token,extra={}){
  const res=await callFetch(config.url+path,{method,headers:{apikey:config.key,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{}),...extra},...(body===undefined?{}:{body:JSON.stringify(body)}),cache:'no-store',signal:globalThis.AbortSignal?.timeout?.(15000)});
  const data=await res.json().catch(()=>null);
  if(!res.ok){const e=new Error(res.status===429?'Trop de tentatives. Réessaie plus tard.':res.status===401?'Authentification refusée.':data?.msg||data?.message||data?.error_description||'Erreur serveur ('+res.status+')');e.status=res.status;e.code=data?.code||data?.error_code;throw e;}return data;
 }
 function adopt(data){if(!data?.access_token||!data?.refresh_token||!data?.user?.id)throw Error('Connexion non confirmée. Vérifier la configuration Auth.');auth={access:data.access_token,refresh:data.refresh_token,id:data.user.id,email:data.user.email||'',providers:data.user.app_metadata?.providers||data.user.identities?.map(x=>x.provider)||['email'],expires:Date.now()+1000*(data.expires_in||3600)};return auth.id;}
 async function login(name,code){return adopt(await call('/auth/v1/token?grant_type=password','POST',credentials(name,code)));}
 async function settings(){return call('/auth/v1/settings');}
 async function signup(email,password,challenge,redirect){const cfg=await settings();if(cfg.disable_signup===true||cfg.external?.email===false)throw Error('Inscriptions non activées sur le serveur.');if(cfg.mailer_autoconfirm!==false)throw Error('Confirmation e-mail non vérifiée côté serveur : inscription bloquée par sécurité.');const data=await call('/auth/v1/signup?redirect_to='+encodeURIComponent(redirect),'POST',{email:emailAddress(email),password:strongPassword(password),code_challenge:challenge,code_challenge_method:'s256'});if(data?.access_token)throw Error('Inscription sans confirmation refusée.');return true;}
 async function googleURL(challenge,redirect){const cfg=await settings();if(cfg.external?.google!==true)throw Error('Connexion Google non activée sur le serveur.');return config.url+'/auth/v1/authorize?'+new URLSearchParams({provider:'google',redirect_to:redirect,code_challenge:challenge,code_challenge_method:'s256',scopes:'email profile'});}
 async function exchange(code,verifier){
  const id=adopt(await call('/auth/v1/token?grant_type=pkce','POST',{auth_code:code,code_verifier:verifier}));
  remember();
  return id;
 }
 async function changePassword(current,next){strongPassword(next);if(!auth||!auth.providers.includes('email')||!auth.email)throw Error('Pour un compte Google seul, gère le mot de passe auprès de Google.');if(current===next)throw Error('Choisis un nouveau mot de passe différent.');const owner=auth.id,fresh=await call('/auth/v1/token?grant_type=password','POST',credentials(auth.email,current));if(fresh?.user?.id!==owner)throw Error('Réauthentification refusée.');adopt(fresh);await authed('/auth/v1/user','PUT',{password:next,current_password:current});}
 function identity(){return auth?{id:auth.id,email:auth.email,passwordCapable:auth.providers.includes('email')}:null;}
 async function renew(){
  const ticket=tag,previous=auth;
  // Supabase rotates refresh tokens. Re-read inside the per-project lock so
  // another tab's most recent token wins, including after a long sleep.
  return serial(async()=>{
   const source=ticket?saved():previous;
   if(!source||ticket!==tag||previous!==auth||(ticket&&source.tag!==ticket)||
      (previous&&source.id!==previous.id))throw new SessionEnded();
   const unchanged=()=>tag===ticket&&auth===previous&&current();
   let data;
   try{data=await call('/auth/v1/token?grant_type=refresh_token','POST',{refresh_token:source.refresh});}
   catch(e){
    if(!unchanged())throw new SessionEnded();
    if([400,401,403].includes(e.status)&&(!ticket||saved()?.refresh===source.refresh)){
     forget();auth=null;throw new SessionEnded();
    }
    throw e; // A timeout, 429 or server error is not a sign-out.
   }
   if(!unchanged())throw new SessionEnded();
   if(data?.user?.id!==source.id){forget();auth=null;throw new SessionEnded();}
   adopt(data);
   if(ticket&&saved()?.refresh===source.refresh)remember();
   return auth.id;
  });
 }
 async function restore(){
  const entry=saved();
  if(!entry)return false;
  tag=entry.tag;
  await renew();
  return true;
 }
 async function token(force=false){
  if(!auth||!current())throw new SessionEnded();
  if(!force&&auth.expires>Date.now()+60000)return auth.access;
  if(!refreshing)refreshing=renew().finally(()=>{refreshing=null;});
  await refreshing;
  if(!auth||!current())throw new SessionEnded();
  return auth.access;
 }
 async function authed(path,method,body,extra){let t=await token();try{return await call(path,method,body,t,extra);}catch(e){if(e.status!==401)throw e;return call(path,method,body,await token(true),extra);}}
 const table='/rest/v1/rising_training';
 async function load(){if(!auth)throw Error('Connexion nécessaire.');const rows=await authed(table+'?user_id=eq.'+encodeURIComponent(auth.id)+'&select=revision,payload','GET');return rows[0]||null;}
 async function store(payload,revision){if(!auth)throw Error('Connexion nécessaire.');let rows;try{rows=revision===0?await authed(table,'POST',{user_id:auth.id,revision:1,payload},{Prefer:'return=representation'}):await authed(table+'?user_id=eq.'+encodeURIComponent(auth.id)+'&revision=eq.'+revision,'PATCH',{revision:revision+1,payload},{Prefer:'return=representation'});}catch(e){if(e.status===409||e.code==='23505')throw new Conflict();throw e;}if(!Array.isArray(rows)||rows.length!==1||rows[0].revision!==revision+1)throw new Conflict();return rows[0].revision;}
 async function logout(scope='local'){
  const access=auth?.access;
  forget();auth=null; // Clear first, even offline or during an in-flight refresh.
  if(access)await call('/auth/v1/logout?scope='+(scope==='global'?'global':'local'),'POST',undefined,access);
 }
 return {login,load,store,logout,signup,googleURL,exchange,restore,hasSaved,persistent,current,storageKey,changePassword,identity,settings};
}
async function pkce(){const bytes=crypto.getRandomValues(new Uint8Array(32));const base64=a=>btoa(String.fromCharCode(...a)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');const verifier=base64(bytes),challenge=base64(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier))));return {verifier,challenge};}
const api={configured,pseudo,credentials,emailAddress,strongPassword,pkce,create,Conflict,SessionEnded};if(typeof module!=='undefined')module.exports=api;else root.RisingCloud=api;
})(typeof window!=='undefined'?window:globalThis);
