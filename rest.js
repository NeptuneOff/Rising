(function(root){
'use strict';
const KEY='rising.rest.v1';
function start(seconds,label='',origin='',now=Date.now()){const duration=Math.max(1,Math.min(3600,Math.round(Number(seconds)||0)));return {duration,label:String(label).slice(0,100),origin:String(origin),end:now+duration*1000,paused:null};}
function left(t,now=Date.now()){return t?Math.max(0,t.paused===null?Math.ceil((t.end-now)/1000):t.paused):0;}
function toggle(t,now=Date.now()){if(!t||!left(t,now))return t;return t.paused===null?{...t,paused:left(t,now)}:{...t,end:now+t.paused*1000,paused:null};}
function extend(t,seconds=30,now=Date.now()){if(!t)return null;const remain=Math.min(3600,left(t,now)+seconds);return {...t,duration:Math.min(3600,Math.max(t.duration,remain)),end:now+remain*1000,paused:t.paused===null?null:remain};}
function valid(t){return !!t&&Number.isFinite(t.end)&&Number.isFinite(t.duration)&&t.duration>=1&&t.duration<=3600&&(t.paused===null||Number.isInteger(t.paused)&&t.paused>=0&&t.paused<=3600)&&typeof t.label==='string'&&typeof t.origin==='string';}
function clock(n){return Math.floor(n/60)+':'+String(n%60).padStart(2,'0');}
function mount(el,{storage,now=()=>Date.now(),vibrate=()=>navigator.vibrate?.(150)}={}){
 if(!storage){try{storage=window.localStorage;}catch{storage={getItem:()=>null,setItem(){},removeItem(){}};}}
 let t=null,announced=false,visible=false,workout=null;try{const raw=JSON.parse(storage.getItem(KEY)||'null');if(valid(raw))t=raw;}catch{}
 const q=s=>el.querySelector(s);
 function persist(){try{if(t)storage.setItem(KEY,JSON.stringify(t));else storage.removeItem(KEY);}catch{}}
 function paint(){el.hidden=!t&&!visible&&!workout;if(el.hidden)return;
 const elapsed=workout?workoutElapsed(workout,now()):0;
 q('[data-workout-time]').textContent=clock(elapsed);q('[data-workout-label]').textContent=workout?'Séance en cours':'Séance non lancée';
 const n=left(t,now()),ended=!!t&&n===0;
 if(!t){q('[data-rest-label]').textContent='Repos · prêt';q('[data-rest-time]').textContent='0:00';q('[data-rest-toggle]').textContent='3 min';q('[data-rest-toggle]').disabled=false;q('[data-rest-add]').disabled=true;q('[data-rest-skip]').disabled=true;q('[data-rest-progress]').style.width='0%';q('[data-rest-status]').textContent='';el.classList.toggle('finished',false);return;}
 q('[data-rest-add]').disabled=false;q('[data-rest-skip]').disabled=false;q('[data-rest-label]').textContent=ended?'Repos terminé':t.paused!==null?'Repos en pause':t.label||'Repos';q('[data-rest-time]').textContent=clock(n);q('[data-rest-toggle]').textContent=t.paused!==null?'Reprendre':'Pause';q('[data-rest-toggle]').disabled=ended;q('[data-rest-skip]').textContent=ended?'Fermer':'Passer';q('[data-rest-progress]').style.width=Math.min(100,n/t.duration*100)+'%';el.classList.toggle('finished',ended);if(ended&&!announced){announced=true;q('[data-rest-status]').textContent='Repos terminé';try{vibrate();}catch{}}else if(!ended){announced=false;q('[data-rest-status]').textContent='';}}
 function set(next){t=next;announced=false;persist();paint();}
 el.addEventListener('click',ev=>{const btn=ev.target.closest('[data-rest-toggle],[data-rest-add],[data-rest-skip]');if(!btn)return;if(btn.hasAttribute('data-rest-toggle'))set(t?toggle(t,now()):start(180,'Repos manuel','manual',now()));else if(btn.hasAttribute('data-rest-add'))set(extend(t,30,now()));else set(null);});
 const interval=setInterval(paint,250);document.addEventListener('visibilitychange',paint);paint();
 return {start:(seconds,label,origin)=>set(start(seconds,label,origin,now())),cancel:origin=>{if(t&&t.origin===origin)set(null);},clear:()=>set(null),get:()=>t,setContext:(show,active)=>{visible=!!show;workout=active||null;paint();},paint,destroy:()=>{clearInterval(interval);document.removeEventListener('visibilitychange',paint);}};
}
function workoutElapsed(w,now=Date.now()){if(!w)return 0;return Math.max(0,Math.floor(((w.elapsedMs||0)+(Number.isFinite(w.startedAt)?Math.max(0,now-w.startedAt):0))/1000));}
function beginWorkout(w,now=Date.now()){return {elapsedMs:w?.elapsedMs||0,startedAt:now,finishedAt:null,lastActivity:now,limitMs:Math.max(w?.limitMs||4*3600000,(w?.elapsedMs||0)>= (w?.limitMs||4*3600000)?(w.elapsedMs+4*3600000):0)};}
function stopWorkout(w,finish=false,now=Date.now()){return {limitMs:w?.limitMs||4*3600000,elapsedMs:Math.max(0,(w?.elapsedMs||0)+(Number.isFinite(w?.startedAt)?Math.max(0,now-w.startedAt):0)),startedAt:null,finishedAt:finish?now:null};}
function autoStopWorkout(w,now=Date.now()){if(!validWorkout(w)||!Number.isFinite(w.startedAt))return null;const last=Number.isFinite(w.lastActivity)?Math.max(w.startedAt,w.lastActivity):w.startedAt,hard=w.startedAt+Math.max(0,(Number.isFinite(w.limitMs)?w.limitMs:4*3600000)-w.elapsedMs),idle=last+30*60000;const deadline=Math.min(hard,idle);return now>=deadline?{...stopWorkout(w,false,Math.max(w.startedAt,deadline)),autoStopped:true}:null;}
function validWorkout(w){return !!w&&Number.isFinite(w.elapsedMs)&&w.elapsedMs>=0&&(w.startedAt===null||Number.isFinite(w.startedAt))&&(w.finishedAt===null||Number.isFinite(w.finishedAt))&&!(Number.isFinite(w.startedAt)&&Number.isFinite(w.finishedAt));}
const api={start,left,toggle,extend,valid,clock,mount,workoutElapsed,beginWorkout,stopWorkout,validWorkout,autoStopWorkout};if(typeof module!=='undefined')module.exports=api;else root.RisingRest=api;
})(typeof window!=='undefined'?window:globalThis);
