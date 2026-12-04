/* RISING — manual planner; independent of the automatic training engine. */
(function(root){
'use strict';
const E=typeof module!=='undefined'?require('./engine.js'):root.Rising;
const BUILTIN=[...new Set([...E.MOVES,...E.ACCESSORY_MOVES,'Développé incliné','Développé militaire','Élévations latérales','Rowing barre','Tirage vertical','Curl biceps','Extension triceps','Presse à cuisses','Fentes','Soulevé de terre roumain','Mollets','Gainage','Pompes','Front lever','Planche','Handstand push-up'])];
const empty=()=>({catalog:[],weeks:{},sessions:{},extras:{},routes:{},orders:{},groups:{},native:{}});
const id=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
const safeId=x=>typeof x==='string'&&/^[a-zA-Z0-9-]{1,80}$/.test(x);
const keyOK=k=>{const [d,i,...rest]=String(k).split('|');return !rest.length&&E.validDate(d)&&(/^[0-3]$/.test(i)||/^c-[a-zA-Z0-9-]{1,80}$/.test(i));};
const name=x=>{if(typeof x!=='string')throw Error('Nom invalide');const t=x.trim();if(!t||t.length>80||/^[=+@-]|[\u0000-\u001f\u007f]/.test(t))throw Error('Nom : 1 à 80 caractères, sans caractères de contrôle');return t;};
const names=p=>[...BUILTIN,...p.catalog];
const canonical=(p,x)=>{const t=name(x);return names(p).find(n=>n.toLocaleLowerCase('fr')===t.toLocaleLowerCase('fr'))||t;};
function addName(p,x){const t=canonical(p,x);if(!names(p).includes(t)){if(p.catalog.length>=300)throw Error('Catalogue limité à 300 exercices personnels');p.catalog.push(t);}return t;}
function spec(raw){const sets=Number(raw.sets),reps=Number(raw.reps),kg=Number(raw.kg),rpe=Number(raw.rpe),rest=Number(raw.rest),bodyweight=raw.bodyweight===true;const move=name(raw.move);if(!Number.isInteger(sets)||sets<1||sets>8||!Number.isInteger(reps)||reps<1||reps>50||!Number.isFinite(kg)||kg<0||kg>1000||!Number.isFinite(rpe)||rpe<1||rpe>10||!Number.isFinite(rest)||rest<.5||rest>15||!safeId(raw.id)||!raw.id.startsWith('m-'))throw Error('Paramètres de l’exercice invalides');return {id:raw.id,move,sets,reps,kg:bodyweight?0:kg,rpe,rest,bodyweight};}
function block(raw,bw){const b=spec(raw);return {...b,kind:'Personnalisé',role:'manual',baseKg:b.kg,bw,ref:0,pct:null,step:.25};}
function normalize(raw){const p=empty();if(raw==null)return p;if(typeof raw!=='object'||Array.isArray(raw))throw Error('Programmation personnalisée invalide');if(!Array.isArray(raw.catalog)||raw.catalog.length>300)throw Error('Catalogue invalide');for(const n of raw.catalog)addName(p,n);
for(const field of ['weeks','sessions','extras'])if(!raw[field]||typeof raw[field]!=='object'||Array.isArray(raw[field]))throw Error('Planning invalide');
for(const [d,mode] of Object.entries(raw.weeks)){if(!E.validDate(d)||E.monday(d)!==d||mode!=='manual')throw Error('Semaine invalide');p.weeks[d]=mode;}
const checkedBlocks=a=>{if(!Array.isArray(a)||a.length>50)throw Error('Séance limitée à 50 blocs');const ids=new Set();return a.map(v=>{const b=spec(v);if(ids.has(b.id)||!names(p).includes(b.move))throw Error('Exercice inconnu ou dupliqué');ids.add(b.id);return b;});};
for(const [k,v] of Object.entries(raw.sessions)){if(!keyOK(k)||!k.split('|')[1].startsWith('c-')||!v||v.date!==k.split('|')[0])throw Error('Séance personnelle invalide');p.sessions[k]={date:v.date,title:name(v.title),blocks:checkedBlocks(v.blocks)};}
for(const [k,a] of Object.entries(raw.extras)){if(!keyOK(k)||k.split('|')[1].startsWith('c-'))throw Error('Ajout invalide');p.extras[k]=checkedBlocks(a);}
for(const [r,k] of Object.entries(raw.routes??{})){const [origin,b,...tail]=r.split('~');if(tail.length||!keyOK(origin)||!safeId(b)||!keyOK(k)||E.monday(origin.split('|')[0])!==E.monday(k.split('|')[0])||origin===k)throw Error('Transfert invalide');p.routes[r]=k;}
for(const [k,a] of Object.entries(raw.orders??{})){if(!keyOK(k)||!Array.isArray(a)||a.length>100||a.some(b=>!safeId(b))||new Set(a).size!==a.length)throw Error('Ordre invalide');p.orders[k]=a.slice();}
for(const [k,g] of Object.entries(raw.groups??{})){if(!safeId(k)||!g)throw Error('Bloc réutilisable invalide');p.groups[k]={title:name(g.title),blocks:checkedBlocks(g.blocks)};}
for(const [k,v] of Object.entries(raw.native??{})){if(!keyOK(k)||!v||!['replace','movement','append'].includes(v.mode)||!Array.isArray(v.recipes)||!v.recipes.length||v.recipes.length>18||new Set(v.recipes).size!==v.recipes.length||v.recipes.some(id=>!E.NATIVE.some(r=>r.id===id)))throw Error('Composition native invalide');p.native[k]={mode:v.mode,recipes:v.recipes.slice()};}
if(Object.keys(p.groups).length>100)throw Error('100 blocs réutilisables maximum');
return p;}
function compose(p,x,s,day,w,logs){const cfg=p.native[x.key];if(!cfg)return x;const selected=E.NATIVE.filter(r=>cfg.recipes.includes(r.id)),moves=new Set(selected.map(r=>r.move)),native=E.nativeBlocks(s,cfg.recipes,day,w,logs),ids=new Set(native.map(b=>b.id));const kept=cfg.mode==='replace'?x.blocks.filter(b=>b.role==='manual'):x.blocks.filter(b=>!ids.has(b.id)&&(cfg.mode!=='movement'||!moves.has(b.move)));return {...x,title:cfg.mode==='replace'?cfg.recipes.map(id=>selected.find(r=>r.id===id).label).join(' · '):x.title,blocks:[...kept,...native],native:true};}
function routeRef(key,b){return (b.originKey||key)+'~'+b.id;}
function arrange(p,base,snapshots){const map=new Map(base.map(x=>[x.key,{...x,blocks:[]}]));
for(const x of base)for(const b of x.blocks){const dest=p.routes[routeRef(x.key,b)]||x.key;if(map.has(dest))map.get(dest).blocks.push({...b,originKey:x.key});else map.get(x.key).blocks.push({...b,originKey:x.key});}
return [...map.values()].map(x=>{if(snapshots[x.key])return {...E.clone(snapshots[x.key]),custom:x.custom};const order=p.orders[x.key]||[],rank=b=>{const i=order.indexOf(b.id);return i<0?order.length:i;};return {...x,blocks:x.blocks.sort((a,b)=>rank(a)-rank(b))};});}
function transfer(p,source,target,blocks){if(source===target||!keyOK(source)||!keyOK(target)||E.monday(source.split('|')[0])!==E.monday(target.split('|')[0]))throw Error('Destination invalide');for(const b of blocks){const r=routeRef(source,b),origin=r.split('~')[0];if(origin===target)delete p.routes[r];else p.routes[r]=target;}p.orders[source]=(p.orders[source]||[]).filter(id=>!blocks.some(b=>b.id===id));}
function makeGroup(p,title,blocks=[]){if(Object.keys(p.groups).length>=100)throw Error('100 blocs réutilisables maximum');const k=id();p.groups[k]={title:name(title),blocks:blocks.map(b=>spec({...b,id:'m-'+id()}))};return k;}
function create(p,date,title,uid=id()){if(!E.validDate(date)||!safeId(uid))throw Error('Date invalide');const k=date+'|c-'+uid;if(p.sessions[k])throw Error('Séance déjà créée');p.sessions[k]={date,title:name(title),blocks:[]};return k;}
function session(p,k,bw,phase){const v=p.sessions[k];return v?{key:k,date:v.date,title:v.title,phase:{...phase,name:'Personnalisée'},custom:true,blocks:v.blocks.map(b=>block(b,bw))}:null;}
const api={BUILTIN,empty,id,keyOK,name,names,canonical,addName,spec,block,normalize,create,session,routeRef,arrange,transfer,makeGroup,compose};if(typeof module!=='undefined')module.exports=api;else root.RisingPlanner=api;
})(typeof window!=='undefined'?window:globalThis);
