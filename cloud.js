/* Supabase Auth + Data API, no admin credentials in browser. */
(function(root){
'use strict';
class Conflict extends Error {constructor(){super('Une sauvegarde plus récente existe sur un autre appareil.');this.name='Conflict';}}
function configured(c){return !!(c&&/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(c.url)&&/^sb_publishable_[A-Za-z0-9_-]+$/.test(c.key));}
function pseudo(v){const n=String(v).trim().toLowerCase();if(!/^[a-z0-9][a-z0-9_-]{2,31}$/.test(n))throw Error('Pseudo : 3 à 32 caractères, lettres, chiffres, _ ou -.');return n;}
function credentials(name,code){const p=pseudo(name);if(typeof code!=='string'||code.length<8||code.length>128)throw Error('Code secret : 8 caractères minimum.');return {email:p+'@rising.invalid',password:code};}
function create(config,fetcher){
 if(!configured(config))throw Error('Serveur RISING non configuré.');
 const callFetch=fetcher||fetch.bind(globalThis);
 let auth=null,refreshing=null;
 async function call(path,method='GET',body,token,extra={}){
  const res=await callFetch(config.url+path,{method,headers:{apikey:config.key,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{}),...extra},...(body===undefined?{}:{body:JSON.stringify(body)}),cache:'no-store'});
  const data=await res.json().catch(()=>null);
  if(!res.ok){const e=new Error(res.status===429?'Trop de tentatives. Réessaie plus tard.':res.status===401?'Authentification refusée.':data?.msg||data?.message||data?.error_description||'Erreur serveur ('+res.status+')');e.status=res.status;e.code=data?.code||data?.error_code;throw e;}return data;
 }
 function adopt(data){if(!data?.access_token||!data?.refresh_token||!data?.user?.id)throw Error('Connexion non confirmée. Vérifier la configuration Auth.');auth={access:data.access_token,refresh:data.refresh_token,id:data.user.id,expires:Date.now()+1000*(data.expires_in||3600)};return auth.id;}
 async function login(name,code,signup=false){const input=credentials(name,code);const data=await call(signup?'/auth/v1/signup':'/auth/v1/token?grant_type=password','POST',input);return adopt(data);}
 async function token(force=false){if(!auth)throw Error('Connexion nécessaire.');if(!force&&auth.expires>Date.now()+60000)return auth.access;
 if(!refreshing)refreshing=call('/auth/v1/token?grant_type=refresh_token','POST',{refresh_token:auth.refresh}).then(adopt).finally(()=>{refreshing=null;});await refreshing;return auth.access;}
 async function authed(path,method,body,extra){let t=await token();try{return await call(path,method,body,t,extra);}catch(e){if(e.status!==401)throw e;return call(path,method,body,await token(true),extra);}}
 const table='/rest/v1/rising_training';
 async function load(){if(!auth)throw Error('Connexion nécessaire.');const rows=await authed(table+'?user_id=eq.'+encodeURIComponent(auth.id)+'&select=revision,payload','GET');return rows[0]||null;}
 async function store(payload,revision){if(!auth)throw Error('Connexion nécessaire.');let rows;try{rows=revision===0?await authed(table,'POST',{user_id:auth.id,revision:1,payload},{Prefer:'return=representation'}):await authed(table+'?user_id=eq.'+encodeURIComponent(auth.id)+'&revision=eq.'+revision,'PATCH',{revision:revision+1,payload},{Prefer:'return=representation'});}catch(e){if(e.status===409||e.code==='23505')throw new Conflict();throw e;}if(!Array.isArray(rows)||rows.length!==1||rows[0].revision!==revision+1)throw new Conflict();return rows[0].revision;}
 async function logout(){try{if(auth)await authed('/auth/v1/logout?scope=local','POST');}finally{auth=null;}}
 return {login,load,store,logout};
}
const api={configured,pseudo,credentials,create,Conflict};if(typeof module!=='undefined')module.exports=api;else root.RisingCloud=api;
})(typeof window!=='undefined'?window:globalThis);
