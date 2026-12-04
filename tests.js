const assert=require('node:assert/strict'),E=require('./engine.js');const s=E.clone(E.DEFAULTS);const a=E.session(s,0,0),b=a.blocks.find(x=>x.id==='tr-single');assert.equal(b.kg,70);assert.equal(E.session(s,0,3).blocks.find(x=>x.id==='sq-single').kg,125);assert.equal(E.session(s,1,3).blocks.some(x=>x.move==='Deadlift'),true);assert.equal(E.session(s,0,3).blocks.some(x=>x.move==='Bench'),true);assert.equal(E.session(s,10,3).blocks.length,0);assert.equal(E.session(s,10,0).phase.name,'Taper');assert.equal(E.session(s,10,0).blocks.some(x=>x.move==='Bench'),false);let logs={'a':{blockId:b.id,date:a.date,ref:b.ref,reps:1,rpeTarget:b.rpe,baseKg:b.baseKg,complete:true,entries:[{kg:b.kg,reps:1,rpe:6}]}};let nxt=E.session(s,1,0,logs).blocks.find(x=>x.id===b.id);assert.ok(nxt.kg>=E.session(s,1,0).blocks.find(x=>x.id===b.id).kg);assert.equal(E.session({...s,records:[20,90,110,140,130,140]},0,0,{}, {[a.key]:a}).blocks.find(x=>x.id===b.id).kg,70);assert.equal(E.estimate({kg:85,reps:1},75,'Traction'),85);assert.equal(E.estimate({kg:120,reps:3},75,'Bench'),132);assert.equal(E.session({...s,mode:'development'},60,0).blocks.length>0,true);assert.throws(()=>E.normalize({...s,bw:0}));assert.throws(()=>E.normalize({...s,competition:'2026-01-01'}));for(let w=0;w<11;w++)for(let j=0;j<4;j++)for(const q of E.session(s,w,j).blocks){assert.ok(Number.isFinite(q.kg)&&q.kg>=0);assert.ok(q.sets>=1&&q.sets<=8);}console.log('Tests moteur : OK');
const normalized=E.normalize(E.DEFAULTS);assert.equal(normalized.events.length,1);assert.equal(normalized.activeEventId,'initial');assert.equal(normalized.events[0].date,s.competition);
const modified=E.normalize({...normalized,competition:'2027-05-29',events:[...normalized.events,{id:'inter',name:'Interrégionaux',date:'2027-05-29',type:'competition',goal:450}],activeEventId:'inter'});
assert.equal(E.phase(modified,'2027-05-21',25).name,'Taper');
assert.equal(E.phase(E.normalize({...modified,phaseDays:{intensify:65,peak:30,taper:14,rest:4}}),'2027-05-17',25).name,'Taper');
assert.throws(()=>E.normalize({...modified,phaseDays:{intensify:10,peak:25,taper:14,rest:4}}));
assert.throws(()=>E.normalize({...modified,events:[...modified.events,modified.events[0]]}));
assert.ok(E.session(normalized,0,1).blocks.some(b=>b.id==='di-vol-a'));assert.ok(E.session(normalized,0,2).blocks.some(b=>b.id==='mu-vol-b'));assert.ok(E.session(normalized,0,2).blocks.some(b=>b.id==='sq-tech'));
for(const j of [0,1,2,3]){const x=E.session(normalized,0,j);assert.ok(x.blocks.reduce((z,b)=>z+b.sets,0)>=10);for(const q of x.blocks){const warm=E.warmups(normalized,q);assert.ok(warm.every((v,i)=>v.kg<q.kg&&v.reps>0&&v.rest>0&&(!i||v.kg>warm[i-1].kg)));}}
const offer=E.offerAttempt(normalized,a,b,{kg:b.kg,reps:1,rpe:7});assert.equal(offer.kg,80);assert.equal(offer.kind,'Single supplémentaire');assert.equal(E.offerAttempt(normalized,a,b,{kg:b.kg,reps:1,rpe:9}),null);
const withOffer={...a,blocks:[...a.blocks,offer]},pr=E.offerAttempt(normalized,withOffer,offer,{kg:80,reps:1,rpe:8});assert.equal(pr.kg,87.5);assert.equal(pr.kind,'Tentative PR');assert.equal(E.offerAttempt(normalized,{...withOffer,blocks:[...withOffer.blocks,pr]},pr,{kg:87.5,reps:1,rpe:8}),null);
assert.equal(E.offerAttempt(normalized,{...a,phase:{...a.phase,days:12}},b,{kg:b.kg,reps:1,rpe:7}),null);
assert.equal(E.offerAttempt({...normalized,prAttempts:false},a,b,{kg:b.kg,reps:1,rpe:7}),null);
console.log('Tests calendrier, séances complètes, warm-up et PR : OK');

const R=require('./rest.js');let timer=R.start(180,'Squat','s1',1000);
assert.equal(R.left(timer,61000),120);timer=R.toggle(timer,61000);assert.equal(R.left(timer,1000000),120);
timer=R.toggle(timer,200000);assert.equal(R.left(timer,230000),90);timer=R.extend(timer,30,230000);assert.equal(R.left(timer,230000),120);
assert.equal(R.left(timer,350000),0);assert.equal(R.clock(125),'2:05');assert.equal(R.valid(timer),true);
assert.equal(R.valid({duration:-10}),false);assert.equal(R.valid(JSON.parse(JSON.stringify(timer))),true);
assert.equal(E.offerAttempt(normalized,a,b,{kg:b.kg,reps:1,rpe:null}),null);
console.log('Tests chrono : OK');

let workout=R.beginWorkout(null,1000);assert.equal(R.workoutElapsed(workout,61000),60);workout=R.stopWorkout(workout,false,61000);assert.equal(R.workoutElapsed(workout,121000),60);workout=R.beginWorkout(workout,121000);workout=R.stopWorkout(workout,true,151000);assert.equal(R.workoutElapsed(workout,999999),90);assert.equal(R.validWorkout(workout),true);assert.equal(R.validWorkout({...workout,startedAt:1000}),false);console.log('Tests durée de séance : OK');

const acc=E.normalize({...E.DEFAULTS,mode:'development',accessoryStart:'2026-11-30'});
const accSets=w=>E.DAYS.flatMap((_,j)=>E.session(acc,w,j).blocks.filter(q=>q.role==='accessory')).reduce((n,b)=>n+b.sets,0);
assert.equal(accSets(0),9);assert.equal(accSets(2),13);assert.equal(accSets(4),18);
assert.equal(E.DAYS.flatMap((_,j)=>E.session({...acc,accessories:false},4,j).blocks).some(q=>q.role==='accessory'),false);
const hack=E.session(acc,0,1).blocks.find(q=>q.id==='ac-hack');
assert.equal(hack.kg,0);assert.equal(hack.calibrated,false);assert.equal(E.warmups(acc,hack).length,0);
const doneHack={blockId:hack.id,date:'2026-12-01',complete:true,entries:[{kg:60,reps:12,rpe:8}]};
const nextHack=E.session(acc,1,1,{a:doneHack}).blocks.find(q=>q.id==='ac-hack');assert.equal(nextHack.kg,65);assert.equal(nextHack.reps,8);
const progressHack=E.session(acc,1,1,{a:{...doneHack,entries:[{kg:60,reps:9,rpe:8}]}}).blocks.find(q=>q.id==='ac-hack');assert.equal(progressHack.kg,60);assert.equal(progressHack.reps,10);
const maintainHack=E.session(acc,1,1,{a:{...doneHack,entries:[{kg:60,reps:12,rpe:null}]}}).blocks.find(q=>q.id==='ac-hack');assert.equal(maintainHack.kg,60);
const reduceHack=E.session(acc,1,1,{a:{...doneHack,entries:[{kg:60,reps:6,rpe:10}]}}).blocks.find(q=>q.id==='ac-hack');assert.equal(reduceHack.kg,55);
assert.equal(E.estimate({kg:60,reps:8},77,'Hack squat'),null);
assert.equal(E.session(normalized,10,0).blocks.some(q=>q.role==='accessory'),false);
assert.equal(E.session(normalized,9,0).blocks.filter(q=>q.role==='accessory').every(q=>q.sets===1),true);
assert.equal(E.session(E.normalize({...acc,accessoryConfig:{'ac-hack':{enabled:false}}}),4,1).blocks.some(q=>q.id==='ac-hack'),false);
assert.throws(()=>E.normalize({...acc,accessoryConfig:{'ac-hack':{step:0}}}));
console.log('Tests accessoires : ramp 9/13/18, charge initiale, double progression, RPE, taper, désactivation : OK');

{const R=require('./rest.js'),t=100000000,w=R.beginWorkout(null,t);assert.equal(R.autoStopWorkout(w,t+29*60000),null);assert.equal(R.autoStopWorkout(w,t+31*60000).elapsedMs,30*60000);assert.equal(R.autoStopWorkout({...w,lastActivity:t+25*60000},t+31*60000),null);assert.equal(R.autoStopWorkout({...w,elapsedMs:3.9*3600000},t+360001).elapsedMs,4*3600000);assert.equal(R.autoStopWorkout({elapsedMs:10,startedAt:null,finishedAt:null},t),null);console.log('Auto-stop tests passed');}

{const R=require('./rest.js'),t=100000000,w=R.beginWorkout({elapsedMs:4*3600000,startedAt:null,finishedAt:null,autoStopped:true},t);assert.equal(R.autoStopWorkout(w,t+1000),null);assert.equal(w.limitMs,8*3600000);console.log('Resume after automatic cap passed');}

{const P=require('./planner.js'),p=P.empty(),key=P.create(p,'2026-11-30','Upper','test');const move=P.addName(p,'Curl pupitre');assert.equal(P.addName(p,'curl pupitre'),move);p.sessions[key].blocks.push(P.spec({id:'m-test',move,sets:3,reps:12,kg:20,rpe:8,rest:2,bodyweight:false}));p.weeks['2026-11-30']='manual';const q=P.normalize(JSON.parse(JSON.stringify(p)));assert.deepEqual(q,p);assert.equal(P.session(q,key,75,{days:30}).blocks[0].kg,20);assert.equal(P.session(q,key,75,{days:30}).blocks[0].role,'manual');assert.throws(()=>P.spec({id:'m-x',move,sets:0,reps:12,kg:10,rpe:8,rest:2}));assert.throws(()=>P.addName(p,'=FORMULA()'));assert.deepEqual(P.normalize(undefined),P.empty());console.log('Custom planner tests passed');}

{const P=require('./planner.js'),p=P.empty(),a='2026-11-30|0',b='2026-12-01|1';const block={id:'tr-force',move:'Traction',sets:3,reps:3,kg:60,rpe:8,rest:4,role:'force'};const base=[{key:a,blocks:[block]},{key:b,blocks:[]}];P.transfer(p,a,b,[block]);let x=P.arrange(p,base,{});assert.equal(x[0].blocks.length,0);assert.equal(x[1].blocks[0].role,'force');assert.equal(x[1].blocks[0].originKey,a);assert.equal(P.normalize(JSON.parse(JSON.stringify(p))).routes[a+'~tr-force'],b);P.transfer(p,b,a,x[1].blocks);assert.equal(P.arrange(p,base,{})[0].blocks.length,1);const g=P.makeGroup(p,'Traction force',[block]);assert.equal(p.groups[g].blocks[0].kg,60);assert.ok(p.groups[g].blocks[0].id.startsWith('m-'));assert.deepEqual(P.normalize(JSON.parse(JSON.stringify(p))),p);console.log('Modular planner tests passed');}

{const P=require('./planner.js'),E=require('./engine.js'),s=E.normalize(E.clone(E.DEFAULTS)),p=P.empty(),x=E.session(s,0,2);p.native[x.key]={mode:'replace',recipes:['traction-force','muscleup-force','squat-volume']};let y=P.compose(p,x,s,x.date,0,{});assert.deepEqual([...new Set(y.blocks.map(b=>b.move))],['Traction','Muscle-up','Squat']);assert.ok(y.blocks.some(b=>b.id==='tr-single'&&b.role==='single'));assert.ok(y.blocks.every(b=>Number.isFinite(b.kg)));assert.deepEqual(P.normalize(JSON.parse(JSON.stringify(p))),p);assert.equal(E.nativeBlocks(s,['squat-force'],s.competition,10).length,0);const a=E.nativeBlocks(s,['squat-force'],'2026-12-03',0,{});assert.deepEqual(a.map(b=>b.id),['sq-single','sq-force','sq-vol-b']);assert.equal(a[0].kg,E.session(s,0,3).blocks[0].kg);console.log('Native training recipes passed');}
{const C=require('./cloud.js');assert.equal(C.credentials('legacy','12345678').email,'legacy@rising.invalid');assert.equal(C.credentials('test@example.com','12345678').email,'test@example.com');assert.throws(()=>C.emailAddress('x@rising.invalid'));assert.throws(()=>C.strongPassword('short'));assert.equal(C.strongPassword('a long password!'),'a long password!');console.log('Account validation passed');}
