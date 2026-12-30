'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const compile=require('./bank.cjs');
const bank=compile();
const m=JSON.parse(fs.readFileSync('src/bank.json','utf8'));
m.subjects.math.push('sample.json');
const task={n:1,variant:120,skill:'Площади',topic:'Планиметрия',level:1,max:1,type:'number',
 prompt:'Периметр квадрата равен 28. Найдите его площадь.',answer:'49',explain:'Сторона равна 7, площадь равна 49.'};
const extend=q=>compile(m,name=>name==='sample.json'?JSON.stringify([q]):fs.readFileSync('src/'+name,'utf8'));
assert(extend(task).includes(task.prompt));
for(const bad of [{n:0},{variant:1},{variant:1000},{examVariant:5,variant:905},{answer:'нет'},{max:7},{figure:'<svg />'}])
 assert.throws(()=>extend({...task,...bad}));
const c=vm.createContext({window:{},assert,console,structuredClone,document:{getElementById:()=>null},localStorage:{raw:null,getItem(){return this.raw;},setItem(k,v){this.raw=v;}}});
c.location={protocol:'file:'};
for(const f of ['planning','core','bank','packs','ui','controls','skills','lab','lab-social','lab-russian','lab-math','weekly','expert'])
 vm.runInContext(f==='bank'?bank:fs.readFileSync('src/'+f+'.js','utf8'),c,{filename:f});
function checks(){
 loadBank();
 const legacy=emptyState();legacy.version=1;delete legacy.expert;delete legacy.agenda;delete legacy.backups;
 const old=makeSession('social','exam',{variant:4});old.edition='1.11';legacy.active.social=old;
 assert.equal(validateSave(legacy).backups.interval,7);
 for(const version of [0,3,'1'])assert.throws(()=>validateSave({...emptyState(),version}));
 for(const sub of studyOrder){
  state=emptyState();
  assert.equal(makeSession(sub,'weekTest'),null);
  const s=subjects[sub],topic=training(sub)[0].topic;
  const advance=makeSession(sub,'quick');
  for(const row of advance.rows)row.value='ответ';
  state.active[sub]=advance;finish(advance);
  const tried=new Set(advance.rows.map(x=>questions.get(x.id).n));
  for(const kind of ['weekTest','express','themeControl','firstPart','secondPart']){
   const r=makeSession(sub,kind,kind==='themeControl'?{topic}:{});
   const list=r.rows.map(x=>questions.get(x.id));
   assert(isControl(r)&&r.limit&&list.length&&list.every(q=>!q.examVariant&&!q.pack));
   if(kind==='weekTest')assert(list.every(q=>tried.has(q.n)));
   if(kind==='express')assert.equal(r.limit,900);
   if(kind==='themeControl')assert(list.every(q=>q.topic===topic));
   if(kind==='firstPart')assert.equal(list.length,s.auto);
   if(kind==='secondPart')assert.equal(list.length,s.count-s.auto);
   if(sub==='social'&&kind==='secondPart')assert.equal(new Set(list.slice(0,4).map(q=>q.passage)).size,1);
   if(sub==='russian'&&kind==='firstPart'){
    assert.equal(new Set(list.slice(0,3).map(q=>q.passage)).size,1);
    assert.equal(new Set(list.slice(22).map(q=>q.passage)).size,1);
   }
   state.active[sub]=r;validateSave(state);
   for(const mutate of [x=>x.limit++,x=>x.rows[0].locked=true,x=>x.rows[0].id=sub+'.1.903',x=>x.rows[0].points=0]){
    const bad=structuredClone(state);mutate(bad.active[sub]);assert.throws(()=>validateSave(bad));
   }
   for(const [i,q] of list.entries())r.rows[i].value=q.answer||'Обоснование';
   finish(r);validateSave(state);
   assert.equal(score(r).pending,list.filter(q=>q.type==='manual').length);
   for(const row of r.rows.filter(x=>x.points===null)){
    const q=questions.get(row.id);row.marks=q.criteria.map(v=>v[1]);row.points=evaluateManual(q,row.marks);
   }
   assert.equal(score(r).earned,score(r).max);validateSave(state);
  }
  assert.equal(state.runs.filter(isControl).length,5);
  for(const r of state.runs)r.finished-=8*86400000;
  assert.equal(makeSession(sub,'weekTest'),null);
 }
 state=emptyState();
 const day=monday(dayIndex()),now=Date.now();
 state.expert={open:{},items:{},log:[{id:'roots',at:now,seconds:10,ok:false}]};
 validateSave(state);
 assert.equal(weekStats(day).issues,1);
 assert.equal(weekStats(day).fixed,0);
 const r=makeSession('math','weekTest');
 assert.equal(questions.get(r.rows[0].id).n,13);
 state.expert.log.push({id:'roots',at:now+1,seconds:4,ok:true});
 assert.equal(weekStats(day).fixed,1);
 state.expert.log[0].at-=7*86400000;
 assert.equal(weekStats(day).fixed,1);
 assert.equal(weekStats(day).issues,0);
 console.log('Модули банка, перенос, пять контрольных режимов, изоляция и исправление ошибок эксперта проверены.');
}
vm.runInContext('('+checks.toString()+')()',c);
