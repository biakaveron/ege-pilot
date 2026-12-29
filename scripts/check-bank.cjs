'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const context={window:{},assert,console,structuredClone,document:{getElementById:()=>null},localStorage:{raw:null,getItem(){return this.raw;},setItem(k,v){this.raw=v;}}};
for(const name of ['planning','core','math','russian','social','math-extra','russian-extra','social-extra','exam-social','exam-russian','exam-math','packs']){
 vm.runInNewContext(fs.readFileSync('src/'+name+'.js','utf8'),context,{filename:name+'.js'});
}
function checks(){
 loadBank();
 const expected={
  math:[...Array(12).fill(1),2,3,2,2,3,4,4],
  russian:[...Array.from({length:26},(_,i)=>[7,21].includes(i)?2:1),22],
  social:[...Array.from({length:16},(_,i)=>[0,2,8,11].includes(i)?1:2),2,2,3,3,3,4,3,4,6]
 };
 for(const [sub,s] of Object.entries(subjects)){
  assert.equal(catalog[sub].length,300+2*s.count,sub);
  assert.equal(training(sub).length,300-2*s.count,sub);
  assert.equal(examNumbers(sub).join(','),'1,2,3,4');
  assert.equal(makeSession(sub,'exam',{variant:5}),null);
  const contents=new Set();
  const previous=catalog[sub].filter(q=>!(q.examVariant>2));
  for(const q of catalog[sub]){
   assert(q.topic&&q.skill&&q.prompt&&q.explain&&Number.isInteger(q.variant)&&q.variant>0,q.id);
   assert.equal(q.max,expected[sub][q.n-1],q.id);
   assert([1,2,3].includes(q.level),q.id);
   const pattern=JSON.stringify([q.prompt.trim(),q.passage||'',(q.options||[]).slice().sort(),q.figure||'']);
   assert(!contents.has(pattern),'Повтор упражнения '+q.id);contents.add(pattern);
   if(q.examVariant>2){
    for(const old of previous.filter(t=>t.n===q.n)){
     if(old.passage)assert(!q.passage?.includes(old.passage),'Повтор текста '+q.id);
     // Общая инструкция может повторяться, прежний материал после неё — нет.
     const body=old.prompt.split('\n\n').slice(1).join('\n\n').trim();
     if(body.length>60)assert(!q.prompt.includes(body),'Фрагмент прежнего задания '+old.id+' внутри '+q.id);
    }
   }
   assert(!/undefined|NaN|\[object Object\]/.test(q.prompt+q.explain+(q.options||[]).join('')),q.id);
   if(q.figure){
    assert.match(q.figure,/^<svg\b.*<\/svg>$/s,q.id);
    for(const attr of ['viewBox="','role="img"','aria-label="'])assert(q.figure.includes(attr),q.id);
    assert(!/(?:<script|foreignObject|<image|\bon\w+\s*=|href=|NaN|undefined|Infinity)/i.test(q.figure),q.id);
   }
   if(sub==='social'&&[9,21].includes(q.n)||sub==='math'&&[8,11].includes(q.n))assert(q.figure,q.id);
   if(q.n>s.auto){
    assert.equal(q.type,'manual');
    assert.equal(evaluateManual(q,q.criteria.map(c=>c[1])),q.max,q.id);
    assert.equal(evaluateManual(q,[]),null);
    assert.equal(evaluateManual(q,[],true),0);
   }else{
    assert.equal(gradeShort(q,''),0,q.id);
    assert.equal(gradeShort(q,q.answer),q.max,q.id);
    if(q.type==='set')assert.equal(gradeShort(q,parts(q.answer,q.answer).reverse().join(' ')),q.max,q.id);
    if(q.options){
     assert(q.type==='set'&&q.options.length<=9,q.id);
     assert([...q.answer].every(c=>q.options[Number(c)-1]),q.id);
    }
   }
  }
  for(const v of [1,2,3,4]){
   const r=makeSession(sub,'exam',{variant:v});
   assert.equal(examNumber(r),v);
   assert.equal(r.limit,s.minutes*60);
   assert.equal(r.rows.length,s.count);
   assert.equal(score(r).max,s.max);
   state.active[sub]=r;
   r.rows.forEach((row,i)=>{
    const q=questions.get(row.id);assert.equal(q.n,i+1);row.value=q.answer||'решение';
    assert.equal(q.examVariant,v);
    assert.equal(q.variant,v<=2?v:900+v);
    assert(!training(sub).includes(q));
    for(const answer of q.aliases||[])assert.equal(gradeShort(q,answer),q.max,q.id);
   });
   finish(r);assert.equal(score(r).pending,s.count-s.auto);
   for(const row of r.rows.filter(x=>x.points===null)){
    const q=questions.get(row.id);row.marks=q.criteria.map(c=>c[1]);row.points=evaluateManual(q,row.marks);
   }
   assert.equal(score(r).earned,s.max);validateSave(state);
  }
  assert.equal(plan(sub,'quick').length,10);assert.equal(plan(sub,'timed').length,5);
  assert.equal(new Set(plan(sub,'diagnostic').map(q=>q.n)).size,8);
  for(let n=1;n<=s.count;n++){
   const group=variants(sub,n);
   assert(group.length>=3,sub+' № '+n);
   for(const level of [0,1,2,3]){
    const tasks=plan(sub,'number',{n,level});
    assert(tasks.every(q=>!q.examVariant&&q.variant>2&&(!level||q.level===level)));
    assert.equal(tasks.length,Math.min(8,group.filter(q=>!level||level===q.level).length));
   }
  }
  for(const mode of ['quick','diagnostic','timed','daily','similar']){
   assert(plan(sub,mode,{id:sub+'.1.1',minutes:15}).every(q=>!q.examVariant&&q.variant>2));
  }
  console.log(s.name,catalog[sub].length,'заданий, четыре варианта по',s.max);
 }
 assert.equal(builtins.size,1042);
 assert.equal(Object.values(catalog).flat().filter(q=>q.examVariant).length,284);
 const q=questions.get('russian.27.1');
 assert.equal(evaluateManual(q,[0,...q.criteria.slice(1).map(c=>c[1])]),16);
 assert.equal(evaluateManual(questions.get('social.24.1'),[2,1]),2);
 for(const [answer,raw] of [['0,5','+,500'],['-2','−002.00'],['0','-0.00']]){
  assert.equal(gradeShort({type:'number',answer,max:1},raw),1,raw);
 }
 assert.equal(gradeShort({type:'number',answer:'1',max:1},'1.00000000000000001'),0);
 const grade=(sub,type,answer,v)=>gradeShort({sub,type,answer,max:2},v);
 assert.equal(grade('social','set','135','134'),1);
 assert.equal(grade('social','set','135','13'),1);
 assert.equal(grade('social','set','135','12345'),0);
 assert.equal(grade('social','sequence','12213','12223'),1);
 assert.equal(grade('social','sequence','12213','122'),0);
 assert.equal(grade('russian','sequence','12345','21345'),1);
 assert.equal(grade('russian','sequence','12345','32154'),0);
 state=emptyState();
 const r=makeSession('math','diagnostic',{});
 state.active.math=r;finish(r);
 assert.equal(statistics('math').mistakes.length,8);
 const id=r.rows[0].id;
 assert.notEqual(plan('math','similar',{id})[0].id,id);
 const fix=makeSession('math','errors',{id});
 state.active.math=fix;fix.rows[0].value=questions.get(id).answer;finish(fix);
 assert.equal(statistics('math').mistakes.length,7);
 assert.equal(statistics('math').weak.length,7);
 validateSave(state);
 const bad=structuredClone(state);bad.runs[0].rows[0].points=0;
 assert.throws(()=>validateSave(bad));
 for(const date of [['2026-01-01'],'2026-02-31']){
  assert.throws(()=>validateSave({...state,mocks:[{sub:'math',date,score:80}]}));
 }
 assert.equal(blocked,false);
 const previous=localStorage.raw,write=localStorage.setItem;
 state.goals.math=91;localStorage.setItem=()=>{throw Error('quota');};save();
 assert.match(warning,/копию/);assert.equal(localStorage.raw,previous);
 localStorage.setItem=write;save();assert.equal(warning,'');assert.equal(JSON.parse(localStorage.raw).goals.math,91);
 const separate=JSON.stringify({...emptyState(),goals:{math:85}});
 localStorage.raw=separate;save();assert.equal(blocked,true);assert.equal(localStorage.raw,separate);
 assert.equal(reviewService.enabled,false);console.log('Готово',questions.size);
}
vm.runInNewContext('('+checks.toString()+')()',context,{filename:'checks'});
