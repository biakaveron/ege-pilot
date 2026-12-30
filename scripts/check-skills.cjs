'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const context={window:{},console,assert,structuredClone,location:{protocol:'file:'},confirm:()=>true,
 document:{getElementById:()=>null},localStorage:{raw:null,getItem(){return this.raw;},setItem(k,v){this.raw=v;}}};
for(const name of ['planning','core','bank','packs','archive-16','lab','lab-social','lab-russian','lab-math',
 'ui','skills','controls','exam','session']){
 let source=name==='bank'?require('./bank.cjs')():fs.readFileSync('src/'+name+'.js','utf8');
 if(name==='session')source=source.split('let shownDay=')[0]+'\nfunction render(){}';
 vm.runInNewContext(source,context,{filename:name+'.js'});
}
function checks(){
 loadBank();
 assert.equal(skillMap.size,1042);
 assert.equal(questions.size,skillMap.size);
 let exact=0,replaced=0;
 for(const [id,q] of questions){
  assert(skillMap.has(id),id);
  assert(skillLabel(q).length>10&&skillLabel(q)!==q.skill,id);
  assert(window.LABS[q.sub].articles[skillInfo(q).article],id);
 }
 const get=id=>questions.get(id);
 assert.match(skillLabel(get('math.6.1')), /логарифм/);
 assert.match(skillLabel(get('math.6.2')), /корнем/);
 assert.match(skillLabel(get('russian.21.904')), /двоеточ/);
 assert.match(skillLabel(get('russian.21.903')), /тире/);
 assert.match(skillLabel(get('social.5.903')), /ВВП/);
 assert.match(skillLabel(get('social.16.903')), /имущества/);
 assert.match(skillLabel(get('social.16.904')), /трудового/);
 assert.notEqual(skillLabel(taskForRun({},get('social.3.1'))),skillLabel(get('social.3.1')));
 for(const sub of studyOrder){
  state=emptyState();state.sub=sub;
  assert(skillStats(sub).every(g=>!g.attempts&&g.due==null));
  assert.match(skillsPage(),/Без оценки/);
  const pool=training(sub);
  for(const variant of examNumbers(sub)){
   const r=state.active[sub]=makeSession(sub,'exam',{variant});
   finish(r);
   const before=JSON.stringify(r),issues=skillIssues(r),choices=skillExercises(sub,issues);
   assert.equal(total(issues,g=>g.loss),subjects[sub].max);
   assert(issues.every(g=>g.problem.every(x=>x.row.points!=null)));
   assert(issues.every((g,i)=>!i||g.priority<=issues[i-1].priority));
   const lesson=makeSession(sub,'remedy',{source:r.id});
   assert.equal(lesson.source,r.id);
   assert.equal(lesson.rows.length,issues.length);
   assert.equal(new Set(lesson.rows.map(x=>x.id)).size,lesson.rows.length);
   choices.forEach(({q,g,exact:hit},i)=>{
    assert(pool.includes(q)&&!q.examVariant,q.id);
    assert.equal(q.id,lesson.rows[i].id);
    const body=skillLesson(lesson,q);
    assert.match(body,/articleBox/);
    if(hit){
     assert.equal(skillLabel(q),g.label);
     assert(!body.includes('Совпадает только номер'));exact++;
    }else{
     assert(!pool.some(t=>skillLabel(t)===g.label));
     assert(g.numbers.includes(q.n));
     assert.match(body,/Совпадает только номер/);replaced++;
    }
   });
   assert.match(skillReview(r),/Отработать ошибки пробника/);
   assert.equal(JSON.stringify(r),before);
  }
  const control=state.active[sub]=makeSession(sub,'express');
  finish(control);
  assert.match(skillReview(control),/Отработать ошибки контрольной/);
  assert(skillTasks(sub,{source:control.id}).every(q=>pool.includes(q)));
  assert.equal(skillTasks(sub,{source:'unknown'}).length,0);
  const html=skillsPage();
  assert.match(html,/История навыка/);
  assert(!/undefined|NaN|\[object Object\]/.test(html));
  validateSave(structuredClone(state));
 }
 state=emptyState();state.sub='social';
 const r=state.active.social=makeSession('social','exam',{variant:1});
 for(const row of r.rows){
  const q=get(row.id);
  if(q.type!=='manual')row.value=String(q.answer);
  else row.value='Моё решение';
 }
 r.rows[0].guessed=true;
 r.rows[1].value='';r.rows[1].reason=reasons[5];r.rows[1].seconds=540;
 finish(r);
 assert.equal(skillIssues(r).length,2);
 assert.match(skillReview(r),/Не хватило времени/);
 assert.match(skillReview(r),/наугад/i);
 assert.match(skillReview(r),/Ждут оценки/);
 const row=r.rows[16],q=get(row.id);
 row.marks=q.criteria.map(()=>0);row.points=evaluateManual(q,row.marks);
 assert.equal(skillIssues(r).length,3);
 row.marks=q.criteria.map(c=>c[1]);row.points=evaluateManual(q,row.marks);
 assert.equal(skillIssues(r).length,2);
 const original=JSON.stringify(r);
 handleSkill({source:r.id});
 assert.equal(page,'test');
 assert.equal(current.source,r.id);
 current.rows[0].value='123';current.rows[0].seconds=23;save();
 const snapshot=JSON.stringify(current);
 page='review';current=r;
 handleSkill({source:r.id});
 assert.equal(JSON.stringify(current),snapshot);
 assert.equal(JSON.stringify(validateSave(JSON.parse(localStorage.raw)).active.social),snapshot);
 assert.equal(JSON.stringify(r),original);
 const a=get('math.6.1'),b=get('math.6.13'),c=get('math.6.2');
 const time=new Date(2026,1,1,12).getTime(),day=dayIndex(time);
 const entry=(task,offset,points,guessed=false)=>({edition,sub:'math',finished:time+offset*86400000,
  rows:[{id:task.id,value:'',points,guessed,seconds:20}]});
 state=emptyState();state.runs=[entry(a,0,0),entry(c,1,1),entry(b,0,1)];
 const stat=()=>skillStats('math').find(g=>g.label===skillLabel(a));
 assert.equal(stat().due,day+1);
 assert.equal(stat().attempts,2);assert.equal(stat().rate,.5);
 state.runs.unshift(entry(b,1,1));assert.equal(stat().due,day+4);
 state.runs.unshift(entry(a,4,1,true));assert.equal(stat().due,day+5);
 assert.equal(stat().guessed,1);assert.equal(stat().loss,1);
 const selected=skillTasks('math',{topic:skillLabel(a)});
 assert(selected.length&&selected.every(q=>!q.examVariant&&skillLabel(q)===skillLabel(a)));
 state.runs=[entry(a,0,1),entry(b,3,1)];
 assert.equal(stat().mastery,'Освоено');
 state.runs.unshift(entry(b,5,0));
 assert.equal(stat().mastery,'Повторить');
 assert.equal(stat().due,day+6);
 const partial=get('social.5.904');
 const s=collectSkills([entry(partial,1,1)])[0];
 assert.equal(s.loss,1);assert.equal(s.rate,.5);assert.equal(s.due,day+2);
 console.log('Размечено',skillMap.size,'заданий. Навыки',studyOrder.map(s=>s+' '+skillStats(s).length).join(', '));
 console.log('12 пробников и 3 контрольных. По навыку',exact,'замен по номеру',replaced);
}
vm.runInNewContext('('+checks.toString()+')()',context,{filename:'check-skills.cjs'});
