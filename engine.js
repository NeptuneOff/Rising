/* RISING — moteur de programmation, sans dépendance. */
(function(root){
'use strict';
const MOVES=['Muscle-up','Traction','Dips','Squat','Bench','Deadlift'];
const LEST=new Set(MOVES.slice(0,3));
const DAYS=['Lundi','Mardi','Jeudi','Samedi'];
const OFFSETS=[0,1,3,5];
const DEFAULTS={mode:'competition',start:'2026-11-30',competition:'2027-02-13',bw:75,goal:400,adaptive:true,sbd:true,records:[20,85,110,140,130,140],steps:[1.25,2.5,2.5,2.5,2.5,2.5],targets:[25,95,120,160],adjustments:[0,0,0,0,0,0],overrides:{},slBasis:'total'};
// Accessoires : progression indépendante des 1RM, charges réelles saisies par l'athlète.
const accessory=(id,move,kind,min,max,rpe,rest,step,bodyweight=false)=>({id,move,kind,role:'accessory',min,max,rpe,rest,step,bodyweight});
const ACCESSORIES=[
 [accessory('ac-row','Rowing appui thoracique','Renforcement dos',8,12,8,2,2.5),accessory('ac-curl','Curl marteau','Renforcement coudes',10,15,7,2,1),accessory('ac-er-a','Rotation externe poulie','Coiffe des rotateurs',12,20,6,1,0.5)],
 [accessory('ac-hack','Hack squat','Quadriceps',8,12,8,3,5),accessory('ac-curl-leg','Leg curl assis','Ischio-jambiers',10,15,8,2,2.5)],
 [accessory('ac-er-b','Rotation externe poulie','Coiffe des rotateurs',12,20,6,1,0.5),accessory('ac-pup','Push-up plus','Dentelé antérieur',10,15,6,1,1,true)],
 [accessory('ac-leg-ext','Leg extension','Quadriceps',10,15,8,2,2.5),accessory('ac-pallof','Pallof press','Gainage anti-rotation',10,15,7,1,1)]
];
const ACCESSORY_MOVES=[...new Set(ACCESSORIES.flat().map(b=>b.move))];
const PHASE_DEFAULTS={intensify:53,peak:25,taper:10,rest:3};
const clone=x=>JSON.parse(JSON.stringify(x));
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const date=s=>new Date(s+'T12:00:00Z');
const iso=d=>d.toISOString().slice(0,10);
const add=(s,n)=>{let d=date(s);d.setUTCDate(d.getUTCDate()+n);return iso(d)};
const diff=(a,b)=>Math.round((date(a)-date(b))/86400000);
const round=(x,step)=>Math.round(x/step)*step;
const validDate=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(date(s).getTime())&&iso(date(s))===s;
const monday=s=>add(s,-((date(s).getUTCDay()+6)%7));
const block=(id,move,kind,sets,reps,pct,rpe,rest,role)=>({id,move,kind,sets,reps,pct,rpe,rest,role});
const TEMPLATE=[
 {title:'Traction force',blocks:[block('mu-vol','Muscle-up','Volume technique',3,2,.85,7,3,'volume'),block('tr-single','Traction','Top single',1,1,.90,7.5,4,'single'),block('tr-force','Traction','Back-off force',3,3,.82,8,4,'force'),block('tr-vol-a','Traction','Back-off volume',3,5,.73,7.5,3,'volume')]},
 {title:'Squat volume · Dips force',blocks:[block('sq-vol','Squat','Volume',4,5,.73,7.5,3,'volume'),block('di-single','Dips','Top single',1,1,.90,7.5,4,'single'),block('di-force','Dips','Back-off force',3,3,.82,8,4,'force'),block('di-vol-a','Dips','Back-off volume',3,5,.73,7.5,3,'volume')]},
 {title:'Muscle-up force · Haut du corps',blocks:[block('mu-single','Muscle-up','Top single',1,1,.92,7.5,4,'single'),block('mu-force','Muscle-up','Back-off force',3,2,.87,7,3,'force'),block('mu-vol-b','Muscle-up','Back-off volume',2,3,.82,7,3,'volume'),block('tr-vol-b','Traction','Volume',3,5,.75,7.5,3,'volume'),block('di-vol','Dips','Volume',3,5,.74,7.5,3,'volume'),block('sq-tech','Squat','Technique',2,5,.65,6,3,'volume')]},
 {title:'Squat force · SBD',blocks:[block('sq-single','Squat','Top single',1,1,.90,7.5,4,'single'),block('sq-force','Squat','Back-off force',3,3,.81,8,4,'force'),block('sq-vol-b','Squat','Back-off volume',3,5,.71,7,3,'volume')]}
];
const SECONDARY=[block('bp-vol','Bench','Volume secondaire',3,5,.72,7,3,'secondary'),block('dl-single','Deadlift','Single secondaire',1,1,.86,7,4,'secondary'),block('dl-force','Deadlift','Back-off secondaire',2,3,.75,7,4,'secondary')];
function phase(s,day,w){
 if(s.mode==='development') return {name:'Développement',days:null,inc:Math.min(w*.0075,.045),factor:1,cap:.96};
 const d=diff(s.competition,day),p=s.phaseDays||PHASE_DEFAULTS;
 if(d<=p.rest)return {name:d<0?'Compétition passée':d===0?'Compétition':'Repos précompétition',days:d,rest:true};
 if(d<=p.taper)return {name:'Taper',days:d,inc:0,factor:.50,cap:.90,taper:true};
 if(d<=p.peak)return {name:'Peaking',days:d,inc:clamp(.035+(p.peak-d)*.002,.035,.065),factor:.65,cap:.975,peak:true};
 if(d<=p.intensify)return {name:'Intensification',days:d,inc:clamp(.015+(p.intensify-d)*.00075,.015,.035),factor:.85,cap:.95};
 return {name:'Développement',days:d,inc:Math.min(w*.0075,.015),factor:1,cap:.94};
}
function loadOffset(s,move){return LEST.has(move)&&s.slBasis!=='lest'?s.bw:0;}
function target(s,b,p,delta=0){const i=MOVES.indexOf(b.move),step=s.steps[i],bw=loadOffset(s,b.move),total=s.records[i]+bw;let pct=b.pct;
 if(b.role==='single')pct=Math.min(p.cap,p.taper?.88:pct+p.inc);
 else if(p.taper)pct=Math.min(pct,.70);
 else if(p.peak)pct=Math.min(pct+.015,b.move==='Muscle-up'?(b.role==='force'?.90:.87):b.role==='force'?.87:.78);
 else if(b.role==='force')pct=Math.min(pct+p.inc*.50,.87);
 else if(b.role==='volume')pct=Math.min(pct+p.inc*.25,.78+(b.move==='Muscle-up'?.10:0));
 const cap=b.role==='single'?p.cap:b.role==='force'?(b.move==='Muscle-up'?.92:.89):b.role==='volume'?(b.move==='Muscle-up'?.89:.81):.90;
 let kg=Math.max(0,Math.min(round(total*pct-bw+(p.taper?0:s.adjustments[i]+delta),step),Math.floor((total*cap-bw+1e-8)/step)*step));
 return {kg,pct:total?Math.round((kg+bw)/total*1000)/10:0,ref:s.records[i],bw:s.bw,step};
}
function feedback(s,b,day,logs){
 if(!s.adaptive)return {delta:0,reduce:false};
 const i=MOVES.indexOf(b.move), step=s.steps[i];
 const prev=Object.values(logs).filter(x=>x.blockId===b.id&&x.date<day&&x.complete&&x.entries.length&&x.entries.every(e=>Number.isFinite(e.rpe)&&e.rpe>=1&&e.rpe<=10)).sort((a,b)=>b.date.localeCompare(a.date));
 if(!prev.length)return {delta:0,reduce:false};
 let x=prev[0];if(x.ref!==s.records[i]||diff(day,x.date)>28)return {delta:0,reduce:false};
 let hard=z=>z.entries.some(e=>e.reps<z.reps||e.rpe>=z.rpeTarget+1.5||e.rpe>=9.5);
 const tooHard=hard(x), easy=x.entries.every(e=>e.reps>=x.reps&&e.rpe<=x.rpeTarget-.5);
 const avg=x.entries.reduce((a,e)=>a+e.kg,0)/x.entries.length;
 const base=x.baseKg, ceiling=Math.max(step,Math.min(3*step,round((s.records[i]+loadOffset(s,b.move))*.04,step)));
 let delta=round(avg-base,step)+(tooHard?-step:easy?step:0);
 return {delta:clamp(delta,-ceiling,ceiling),reduce:tooHard&&prev.length>1&&hard(prev[1]),reason:tooHard?'RPE haut / reps manquées':easy?'Marge validée':'Maintien'};
}
function accessoryBlocks(s,w,j,p,day,logs){
 if(s.accessories===false||p.rest||p.taper)return [];
 const first=s.accessoryStart||'2026-12-02',age=diff(day,first);
 if(age<0)return [];
 return ACCESSORIES[j].flatMap(b=>{
 const cfg=s.accessoryConfig?.[b.id]||{};
 if(cfg.enabled===false)return [];
 const step=cfg.step??b.step, start=cfg.kg??0;
 let kg=start,reps=b.min,feedback='',calibrated=b.bodyweight||start>0;
 const sets=p.peak||age<14?1:age<28&&!['ac-row','ac-hack','ac-curl-leg','ac-leg-ext'].includes(b.id)?1:2;
 const prev=Object.values(logs).filter(x=>x.blockId===b.id&&x.date<day&&x.complete&&Array.isArray(x.entries)&&x.entries.length&&x.entries.every(e=>Number.isFinite(e.kg)&&e.kg>=0&&Number.isInteger(e.reps)&&e.reps>=1)).sort((a,b)=>b.date.localeCompare(a.date))[0];
 if(prev){
 const entries=prev.entries,loads=entries.map(e=>e.kg),minKg=Math.min(...loads),minReps=Math.min(...entries.map(e=>e.reps));
 kg=minKg;calibrated=b.bodyweight||kg>0;reps=clamp(minReps,b.min,b.max);
 const rated=entries.every(e=>Number.isFinite(e.rpe)&&e.rpe>=1&&e.rpe<=10),same=loads.every(x=>x===minKg);
 if(rated&&entries.some(e=>e.rpe>=9.5||e.reps<b.min||e.rpe>=b.rpe+1.5)){
 kg=b.bodyweight?0:Math.max(0.25,Math.round(Math.max(0.25,kg-step)*100)/100);reps=b.min;feedback=b.bodyweight?'Faciliter le mouvement : effort trop élevé':'Charge réduite : effort trop élevé';
 }else if(rated&&same&&entries.every(e=>e.rpe<=b.rpe&&e.reps>=b.max)&&!b.bodyweight&&!p.peak){
 kg=Math.round((kg+step)*100)/100;reps=b.min;feedback='Haut de fourchette validé : charge augmentée';
 }else if(rated&&same&&entries.every(e=>e.rpe<=b.rpe&&e.reps>=reps)&&!p.peak){
 reps=Math.min(b.max,reps+1);feedback=b.bodyweight&&reps===b.max?'Fourchette haute : maintenir la qualité':'Progression en répétitions';
 }else feedback='Maintien : confirmer la charge et la marge';
 }
 if(b.bodyweight)kg=0;
 if(p.peak){reps=b.min;feedback='Peaking : volume réduit, aucun objectif de progression';}
 return [{...b,step,sets,reps,kg,baseKg:kg,bw:s.bw,ref:0,pct:null,calibrated,feedback,rpe:p.peak?Math.min(b.rpe,7):b.rpe}];
 });
}
function prescribe(s,b,p,day,logs={}){
 const override=s.overrides[b.id]||{}; b={...b,...override};if(b.sets===0)return null;
 const f=feedback(s,b,day,logs), base=target(s,b,p,0), actual=target(s,b,p,p.taper?0:f.delta);
 const sets=b.role==='single'?b.sets:Math.max(1,Math.round(b.sets*p.factor)-(f.reduce&&!p.taper?1:0));
 return {...b,...actual,baseKg:base.kg,sets,rpe:p.taper?Math.min(b.rpe,7):b.role==='single'&&p.peak?8.5:b.rpe,feedback:p.taper?'':f.reason||'',reduce:f.reduce};

}
const templateById=Object.fromEntries([...TEMPLATE.flatMap(t=>t.blocks),...SECONDARY].map(b=>[b.id,b]));
const native=(id,move,label,ids)=>({id,move,label,blocks:ids.map(x=>typeof x==='string'?templateById[x]:x)});
const NATIVE=[
 native('squat-force','Squat','Squat force',['sq-single','sq-force','sq-vol-b']),
 native('squat-volume','Squat','Squat volume',['sq-vol']),
 native('squat-tech','Squat','Squat technique',['sq-tech']),
 native('traction-force','Traction','Traction force',['tr-single','tr-force','tr-vol-a']),
 native('traction-volume','Traction','Traction volume',['tr-vol-b']),
 native('traction-tech','Traction','Traction technique',[block('tr-tech','Traction','Technique',3,4,.65,6,3,'volume')]),
 native('muscleup-force','Muscle-up','Muscle-up force',['mu-single','mu-force','mu-vol-b']),
 native('muscleup-volume','Muscle-up','Muscle-up volume',[block('mu-vol-native','Muscle-up','Volume',3,3,.82,7,3,'volume')]),
 native('muscleup-tech','Muscle-up','Muscle-up technique',['mu-vol']),
 native('dips-force','Dips','Dips force',['di-single','di-force','di-vol-a']),
 native('dips-volume','Dips','Dips volume',['di-vol']),
 native('dips-tech','Dips','Dips technique',[block('di-tech','Dips','Technique',3,5,.65,6,3,'volume')]),
 native('bench-force','Bench','Bench force',[block('bp-single','Bench','Top single',1,1,.90,7.5,4,'single'),block('bp-force','Bench','Back-off force',3,3,.81,8,4,'force'),'bp-vol']),
 native('bench-volume','Bench','Bench volume',['bp-vol']),
 native('bench-tech','Bench','Bench technique',[block('bp-tech','Bench','Technique',3,5,.65,6,3,'volume')]),
 native('deadlift-force','Deadlift','Deadlift force',['dl-single','dl-force']),
 native('deadlift-volume','Deadlift','Deadlift volume',[block('dl-vol','Deadlift','Volume',3,4,.73,7,4,'volume')]),
 native('deadlift-tech','Deadlift','Deadlift technique',[block('dl-tech','Deadlift','Technique',3,3,.65,6,3,'volume')])
];
function nativeBlocks(s,ids,day,w,logs={}){const p=phase(s,day,w);if(p.rest)return [];const seen=new Set(),out=[];for(const id of ids){const recipe=NATIVE.find(x=>x.id===id);if(!recipe)continue;for(const b of recipe.blocks){if(seen.has(b.id))continue;seen.add(b.id);const v=prescribe(s,clone(b),p,day,logs);if(v)out.push({...v,nativeRecipe:id});}}return out;}
function session(s,w,j,logs={},snapshots={}){
 const day=add(monday(s.start),w*7+OFFSETS[j]),key=day+'|'+j;
 if(snapshots[key])return clone(snapshots[key]);
 const p=phase(s,day,w),t=TEMPLATE[j];
 if(p.rest)return {key,date:day,day:DAYS[j],title:p.name,phase:p,blocks:[]};
 let bs=t.blocks.map(clone);
 if(j===3&&s.sbd&&!p.taper&&!p.peak){if(w%2===0)bs.push(clone(SECONDARY[0]));else {bs=bs.filter(b=>b.id!=='sq-vol-b');bs.push(...SECONDARY.slice(1).map(clone));}}
 bs=bs.map(b=>prescribe(s,b,p,day,logs)).filter(Boolean);
 return {key,date:day,day:DAYS[j],title:t.title,phase:p,blocks:[...bs,...accessoryBlocks(s,w,j,p,day,logs)]};
}
function estimate(e,bw,move){if(!MOVES.includes(move)||e.reps<1||e.reps>10)return null;const t=e.kg+(LEST.has(move)?bw:0);return Math.round((t*(e.reps===1?1:1+e.reps/30)-(LEST.has(move)?bw:0))*10)/10;}
function normalize(raw){let s={...clone(DEFAULTS),...raw};if(!['total','lest'].includes(s.slBasis))throw Error('Base SL invalide');if(!['development','competition'].includes(s.mode)||!validDate(s.start)||!validDate(s.competition)||!Number.isFinite(s.bw)||s.bw<=0||s.bw>300||!Number.isFinite(s.goal)||s.goal<0||s.goal>3000)throw Error('Réglages invalides');for(let [k,n,lo,hi] of [['records',6,0,1000],['steps',6,.25,25],['targets',4,0,1000],['adjustments',6,-100,100]])if(!Array.isArray(s[k])||s[k].length!==n||s[k].some(x=>!Number.isFinite(x)||x<lo||x>hi))throw Error('Réglages invalides : '+k);if(s.records.slice(3).some(x=>x<1))throw Error('1RM barre invalide');if(s.mode==='competition'&&diff(s.competition,s.start)<0)throw Error('Compétition antérieure au début');if(!s.overrides||typeof s.overrides!=='object')throw Error('Blocs invalides');for(const v of Object.values(s.overrides))if(!Number.isInteger(v.sets)||v.sets<0||v.sets>8||!Number.isFinite(v.pct)||v.pct<.4||v.pct>1||!Number.isInteger(v.reps)||v.reps<1||v.reps>15)throw Error('Bloc invalide');const defaults=PHASE_DEFAULTS;s.phaseDays={...defaults,...(s.phaseDays||{})};let pd=s.phaseDays;if(!Object.keys(defaults).every(k=>Number.isInteger(pd[k])&&pd[k]>=0&&pd[k]<=180)||!(pd.intensify>pd.peak&&pd.peak>pd.taper&&pd.taper>pd.rest))throw Error('Phases invalides');
 if(s.events===undefined){s.events=[{id:'initial',name:'Régionaux All4',date:s.competition,type:'competition',goal:s.goal}];s.activeEventId='initial';}
 if(!Array.isArray(s.events)||s.events.length>100)throw Error('Calendrier invalide');const ids=new Set();
 s.events=s.events.map(e=>{if(!e||typeof e.id!=='string'||!e.id||ids.has(e.id)||typeof e.name!=='string'||!e.name.trim()||e.name.length>80||!validDate(e.date)||!['competition','milestone'].includes(e.type)||!(e.goal===null||Number.isFinite(e.goal)&&e.goal>=0&&e.goal<=3000))throw Error('Échéance invalide');ids.add(e.id);return {id:e.id,name:e.name.trim(),date:e.date,type:e.type,goal:e.goal};}).sort((a,b)=>a.date.localeCompare(b.date));
 if(s.activeEventId!=null&&!s.events.some(e=>e.id===s.activeEventId&&e.type==='competition'))s.activeEventId=null;
 if(s.prAttempts===undefined)s.prAttempts=true;
 if(s.accessories===undefined)s.accessories=true;
 if(typeof s.accessories!=='boolean')throw Error('Accessoires invalides');
 if(s.accessoryStart===undefined)s.accessoryStart='2026-12-02';
 if(!validDate(s.accessoryStart))throw Error('Début accessoires invalide');
 const config=s.accessoryConfig??{};
 if(typeof config!=='object'||Array.isArray(config))throw Error('Réglages accessoires invalides');
 s.accessoryConfig=Object.fromEntries(ACCESSORIES.flat().map(b=>{
 const v=config[b.id]||{},enabled=v.enabled??true,kg=v.kg??0,step=v.step??b.step;
 if(typeof enabled!=='boolean'||!Number.isFinite(kg)||kg<0||kg>1000||!Number.isFinite(step)||step<.25||step>25)throw Error('Charge accessoire invalide');
 return [b.id,{enabled,kg:b.bodyweight?0:kg,step}];
 }));
 return s;}
function warmups(s,b){
 if(b.role==='accessory')return [];
 const step=b.step||s.steps[MOVES.indexOf(b.move)],kg=b.kg;
 const configs={
 'Muscle-up':[[0,2,2],[.4,1,2],[.7,1,3]],
 Traction:[[0,6,1],[.25,4,2],[.5,3,2],[.75,2,3],[.88,1,3]],
 Dips:[[0,8,1],[.25,5,2],[.5,3,2],[.75,2,3],[.88,1,3]],
 Squat:[[20,8,1],[.35,5,2],[.55,3,2],[.75,2,3],[.88,1,3]],
 Bench:[[20,10,1],[.35,5,2],[.55,3,2],[.75,2,3],[.88,1,3]],
 Deadlift:[[40,5,1],[.5,4,2],[.7,3,2],[.85,1,3]]
 };
 let result=[],last=-1;for(const [v,reps,rest] of configs[b.move]||[]){const load=v>=1?v:round(kg*v,step);if(load>=kg||load<=last||(!LEST.has(b.move)&&load<20))continue;result.push({kg:load,reps,rest});last=load;}return result;
}
function offerAttempt(s,session,b,entry){
 if(s.prAttempts===false||session.phase.rest||session.phase.taper||session.phase.days!==null&&session.phase.days<=14||!['single','attempt'].includes(b.role)||!entry||entry.reps!==1||!Number.isFinite(entry.rpe)||entry.rpe>8.5)return null;
 const i=MOVES.indexOf(b.move),bw=loadOffset(s,b.move),ref=s.records[i],step=s.steps[i],total=ref+bw;
 const attempts=session.blocks.filter(x=>x.move===b.move&&x.role==='attempt');if(attempts.length>=2||entry.kg>ref||entry.kg<b.kg)return null;
 if(total<=0)return null;const pct=(entry.kg+bw)/total;let kg,kind;
 if(pct>=.955){kg=round(ref+step,step);if(kg<=ref)kg=round(ref+2*step,step);kind='Tentative PR';}
 else {if(entry.rpe>8)return null;kg=Math.min(ref,round(total*.97-bw,step));if(kg<=entry.kg)return null;kind='Single supplémentaire';}
 return {id:b.move.toLowerCase()+'-attempt-'+(attempts.length+1),move:b.move,kind,role:'attempt',sets:1,reps:1,kg,pct:Math.round((kg+bw)/total*1000)/10,rpe:kind==='Tentative PR'?9.5:8.5,rest:5,ref,bw,step,baseKg:kg};
}
const api={MOVES,ACCESSORIES,ACCESSORY_MOVES,accessoryBlocks,LEST,DAYS,OFFSETS,DEFAULTS,TEMPLATE,SECONDARY,clone,clamp,add,diff,monday,iso,validDate,phase,target,session,estimate,normalize,warmups,offerAttempt,PHASE_DEFAULTS,NATIVE,nativeBlocks,prescribe};if(typeof module!=='undefined')module.exports=api;else root.Rising=api;
})(typeof window!=='undefined'?window:globalThis);
