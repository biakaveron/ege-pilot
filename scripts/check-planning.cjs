'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const context={window:{},assert,console,structuredClone,document:{getElementById:()=>null},localStorage:{raw:null,getItem(){return this.raw;},setItem(k,v){this.raw=v;}}};
context.location={protocol:'file:'};
const modules=['planning','core','math','russian','social','math-extra','russian-extra','social-extra','exam-social','exam-russian','exam-math','packs','ui','dashboard'];
for(const name of modules)vm.runInNewContext(fs.readFileSync('src/'+name+'.js','utf8'),context,{filename:name+'.js'});
function checks(){
 loadBank();
 const epoch=Date.UTC(2026,1,1,8);
 let day=0;
 Date.now=()=>epoch+day*86400000;
 const sub='math';
 const rowFor=(id,grade=1,guess=false)=>({id,value:grade?questions.get(id).answer:'',points:grade,seconds:60,guessed:guess});
 function record(id,grade,guess){
  state.runs.unshift({id:'run-'+state.runs.length,started:Date.now()-40000,finished:Date.now(),kind:'quick',title:'Тест',limit:0,index:0,sub,rows:[rowFor(id,grade,guess)]});
 }
 const queue=()=>statistics(sub).repeats;
 const start=dayIndex();
 record('math.1.3',1,true);
 assert.equal(score(state.runs[0]).earned,1);
 assert.equal(queue()[0].due,start+1);
 assert.equal(plan(sub,'spaced').length,0);
 record('math.1.4',1);
 assert.equal(queue()[0].stage,0);
 for(const [i,d] of stages.entries()){
  day=d;
  const before=queue()[0];
  assert.equal(before.stage,i);
  assert.equal(before.due,dayIndex());
  const task=plan(sub,'spaced')[0];
  assert(!task.examVariant&&task.variant>2&&task.id!==before.last);
  record(task.id,1);
  assert.equal(plan(sub,'spaced').length,0);
 }
 assert.equal(queue().length,0);
 record('math.1.1',0);
 assert(plan(sub,'errors').every(q=>!q.examVariant&&q.variant>2));
 day+=2;record('math.1.5',1);
 assert.equal(queue()[0].due,dayIndex()+2);
 day+=1;record('math.1.6',0);
 assert.equal(queue()[0].stage,0);
 assert.equal(queue()[0].due,dayIndex()+1);
 state.runs[0].rows[0].points=1;state.runs[0].rows[0].value=questions.get('math.1.6').answer;
 assert.equal(queue()[0].stage,1);
 validateSave(state);
 const legacy=structuredClone(state);delete legacy.schedule;delete legacy.packs;
 legacy.active.math=makeSession(sub,'exam',{variant:2});
 assert.equal(validateSave(legacy).active.math.rows.length,19);
 assert.equal(legacy.schedule.minutes,45);
 for(const p of [{days:[]},{weights:{}},{minutes:241},{dates:{math:'<script>'}}]){
  assert.throws(()=>validateSave({...state,schedule:{...state.schedule,...p}}));
 }
 state=emptyState();
 let p=state.schedule;
 const weekdays=[0,1,2,3,4,5,6];
 p.minutes=10;
 assert.equal(total(dailyPlan().blocks,b=>b.minutes),10);
 p.minutes=45;
 p.dates.math=new Date((dayIndex()+3)*86400000).toISOString().slice(0,10);
 assert(dailyPlan().blocks[0].minutes>15);
 p.dates.math='';
 state.goals.russian=95;
 assert.equal(dailyPlan().blocks[0].sub,'russian');
 delete state.goals.russian;
 p.days=weekdays.filter(d=>d!==new Date(dayIndex()*86400000).getUTCDay());
 assert(dailyPlan().rest);
 p.days=weekdays;
 p.dates.social='2025-12-01';p.weights.math=3;p.weights.russian=1;
 const blocks=dailyPlan().blocks;
 assert.equal(blocks.length,2);
 assert.equal(total(blocks,b=>b.minutes),45);
 assert(blocks[0].sub==='math'&&blocks[0].minutes>blocks[1].minutes);
 for(const b of blocks){
  assert(b.tasks.length&&b.tasks.every(x=>!x.examVariant&&x.variant>2&&x.sub===b.sub));
  assert(total(b.tasks,estimatedMinutes)<=b.minutes);
 }
 const r=makeSession(sub,'daily',{minutes:blocks[0].minutes});
 state.active.math=r;r.rows[0].value='1';finish(r);
 assert(dailyPlan().blocks.find(b=>b.sub==='math').done);
 assert.equal(total(dailyPlan().blocks,b=>b.minutes),45);
 p.minutes=10;
 assert(dailyPlan().exhausted);
 assert(dailyPlan().blocks.every(b=>b.done&&b.minutes>0));
 p.minutes=45;
 day++;assert(!dailyPlan().blocks.find(b=>b.sub==='math').done);
 state.mocks=[88,84,75,60].map((score,i)=>({sub,date:['2026-01-03','2026-01-03','2026-01-02','2026-01-01'][i],score}));
 assert.equal(scoreTrend(sub).change,13);
 assert.equal(scoreTrend(sub).high,88);assert.equal(scoreTrend(sub).low,60);
 state.mocks.pop();assert.equal(scoreTrend(sub).high,null);
 const pack=structuredClone(samplePack);
 for(const answer of ['12','11','14 16']){
  const grammar={...pack,sub:'russian',tasks:[{...pack.tasks[0],n:26,answer}]};
  const item=readPacks([grammar]).get('russian.26.1000');
  assert.equal(gradeShort(item,answer),1);
  assert.equal(gradeShort(item,'21'),0);
  assert.equal(gradeShort(item,'1 2'),0);
  if(answer==='14 16')assert.equal(gradeShort(item,'16 14'),1);
 }
 const before=questions.size;
 assert.throws(()=>readPacks([{...pack,tasks:[{...pack.tasks[0],variant:1}]}]));
 assert.throws(()=>readPacks([pack,pack]));
 assert.throws(()=>readPacks([{...pack,tasks:[{...pack.tasks[0],answer:'не число'}]}]));
 state.packs=[pack];installPacks();
 assert.equal(questions.size,before+1);
 assert.equal(plan(sub,'pack',{pack:pack.title})[0].id,'math.1.1000');
 record('math.1.1000',1);
 const backup=JSON.parse(JSON.stringify(state));
 assert.throws(()=>validateSave({...backup,packs:[]}));
 state=emptyState();installPacks();assert.equal(questions.size,before);
 state=validateSave(backup);installPacks();assert.equal(questions.size,before+1);
 // Старый набор совпал с новым условием. История доступна, повторный импорт запрещён.
 const old=structuredClone(backup),same=questions.get('math.1.903');
 old.packs[0].tasks[0].prompt=same.prompt;
 old.runs[0].edition='1.10';
 assert.throws(()=>readPacks(old.packs));
 state=validateSave(old);state.sub=sub;installPacks();
 assert.equal(questions.get('math.1.1000').answer,pack.tasks[0].answer);
 assert(!training(sub).some(q=>q.pack===pack.title));
 assert.equal(plan(sub,'pack',{pack:pack.title}).length,0);
 assert.match(packButtons(),/Совпадений с новыми пробниками — 1/);
 assert.equal(readPacks([...old.packs,{...pack,title:'Второй',tasks:[{...pack.tasks[0],variant:1001}]}],1).size,2);
 // Пользовательские варианты и прежние .3 и .4 не являются пробниками.
 for(const variant of [903,904])assert.throws(()=>readPacks([{...pack,tasks:[{...pack.tasks[0],variant}]}]));
 for(const subject of studyOrder){
  for(const v of [3,4]){
   state=emptyState();installPacks();
   const r=makeSession(subject,'exam',{variant:v});
   state.active[subject]=r;
   const draft=structuredClone(state);
   validateSave(draft);
   for(const mutate of [
    x=>x.rows.pop(),x=>x.rows.reverse(),x=>x.limit=10,x=>x.kind='quick',x=>x.edition='1.10',
    x=>Object.assign(x.rows[0],{locked:true,points:0}),x=>x.rows[0].points=0,
    x=>x.rows[0].id=subject+'.1.'+v,x=>x.rows[0].id=subject+'.1.'+(v===3?904:903)
   ]){
    const invalid=structuredClone(draft);mutate(invalid.active[subject]);assert.throws(()=>validateSave(invalid));
   }
   finish(r);validateSave(state);day++;
   const st=statistics(subject);
   assert.equal(st.mistakes.length,subjects[subject].count);
   const onlyTraining=list=>{
    assert(list.length);
    for(const t of list)assert(!t.examVariant&&t.variant>2&&t.variant<900,t.id);
   };
   for(const mode of ['quick','diagnostic','timed','errors','spaced','weak','daily']){
    onlyTraining(plan(subject,mode,{minutes:120}));
   }
   for(const {id} of r.rows){
    const q=questions.get(id);
    assert(training(subject).includes(questions.get(subject+'.'+q.n+'.'+v)));
    for(const mode of ['errors','similar','number']){
     const list=plan(subject,mode,{n:q.n,id});
     onlyTraining(list);assert(list.every(x=>x.n===q.n));
    }
    onlyTraining(plan(subject,'topic',{topic:q.topic}));
   }
  }
 }
 console.log('План, повторение, независимые пробники, цели, импорт и перенос данных проверены');
}
vm.runInNewContext('('+checks.toString()+')()',context,{filename:'planning-checks'});
