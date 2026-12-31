'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=name=>fs.readFileSync('src/'+name,'utf8');
const ctx=vm.createContext({window:{},assert,structuredClone,console,runBtn:()=>'',duration:String,empty:String,page:'test',btn:action=>action,localStorage:{getItem:()=>null,setItem(){}},
 fipiCatalog:JSON.parse(read('fipi-catalog.json')),
 fipiAnswers:Object.fromEntries(['ru','ma','ob'].map(sub=>[sub,JSON.parse(read('fipi-'+sub+'.json'))]))});
for(const name of ['planning','core','packs','bank','fipi','fipi-files','skills','exam']){
 vm.runInContext(name==='bank'?require('./bank.cjs')():read(name+'.js'),ctx,{filename:name+'.js'});
}
function checks(){
 loadBank();loadFipi();save=()=>{};
 assert.equal(questions.size,1396);
 const previous=makeSession('math','exam',{variant:2});
 previous.edition='1.17';previous.rows[0].value='черновик';
 assert.equal(validateSave({...emptyState(),active:{math:previous}}).active.math.rows[0].value,'черновик');
 for(const sub of studyOrder){
  assert.equal(examNumbers(sub).length,4);
  for(const year of [2023,2024,2025,2026,2027]){
   const r=makeSession(sub,'exam',{variant:year});
   const list=examSets[sub].get(year),m=fipiCatalog[list[0].fipi];
   const expected=sub==='social'?58:sub==='math'?(year===2023?31:32):year===2023?54:50;
   assert.equal(m.year,year);
   assert.equal(m.total,expected,m.id);
   assert.equal(r.limit,subjects[sub].minutes*60);
   assert.equal(list.length,subjects[sub].count-(sub==='math'&&year===2023?1:0));
   assert.equal(m.targets.length,list.length);assert(m.targets.every(x=>Math.abs(x)>1&&Math.abs(x)<100));
   assert.equal(m.auto,subjects[sub].auto-(sub==='math'&&year===2023?1:0));
   assert.equal(m.starts.length,year===2027?(sub==='russian'?11:8):m.pages);
   assert.match(m.url,/^https:\/\/doc\.fipi\.ru\/ege\//);
   assert.match(m.sha,/^[0-9a-f]{64}$/);
   state.active[sub]=r;
   validateSave(structuredClone(state));
   for(const [i,q] of list.entries()){
    assert.equal(q.paperN,i+1);
    const text=sub==='russian'?(i<3||i>=(year<2025?21:22)):sub==='social'&&i>=16&&i<=19;
    assert.equal(paperViewer(q).includes('pdfText'),text,q.id);
    assert(q.skill&&q.explain&&variants(q.sub,q.n).length,q.id);
    assert.equal(q.type==='manual',i>=m.auto);
    if(q.type==='manual'){
     assert.equal(evaluateManual(q,q.criteria.map(c=>c[1])),q.max,q.id);
     r.rows[i].paper=true;
    }else{
     for(const a of [q.answer,...q.aliases]){
      assert(a.trim().length);
      assert.equal(gradeShort(q,a),q.max,q.id+' '+a);
     }
     assert.equal(gradeShort(q,''),0);
     assert.equal(gradeShort(q,'!!!'),0);
     r.rows[i].value=q.answer;
    }
   }
   finish(r);
   assert.equal(score(r).pending,list.length-m.auto);
   for(const [i,q] of list.entries())if(q.type==='manual'){
    const row=r.rows[i];row.marks=q.criteria.map(c=>c[1]);row.points=evaluateManual(q,row.marks);
   }
   assert.equal(score(r).earned,expected);
   validateSave(structuredClone(state));
   const wrong=structuredClone(state);wrong.runs[0].rows.reverse();assert.throws(()=>validateSave(wrong));
   assert.equal(plan(sub,'similar',{id:list[1].id})[0].n,list[1].n);
  }
  assert(!training(sub).some(q=>q.fipi));
 }
 const get=(id,n)=>questions.get('fipi.'+id+'.'+n);
 assert.equal(get('ma2023',2).n,3);
 assert.equal(get('ru2024',26).n,22);
 assert.equal(get('ru2023',25).n,26);
 for(const [year,n,table] of [[2023,8,[3,2,2,1,1,0]],[2023,26,[3,2,1,1,0]],[2024,26,[3,2,1,0,0]],[2027,22,[2,1,1,0,0,0]]]){
  const q=get('ru'+year,n);
  table.forEach((value,i)=>assert.equal(gradeShort(q,'0'.repeat(i)+q.answer.slice(i)),value,q.id+' '+i));
 }
 const a=state.runs.find(r=>r.sub==='math'&&examNumber(r)===2023);
 const b=state.runs.find(r=>r.sub==='math'&&examNumber(r)===2024);
 assert.match(comparison(a,b),/— \/ № 2</);
 assert.match(comparison(b,a),/№ 2 \/ —</);
 const essay=get('ru2023',27),marks=essay.criteria.map(c=>c[1]);
 marks[9]=1;assert.equal(evaluateManual(essay,marks),null);
 marks[5]=1;assert.equal(evaluateManual(essay,marks),22);
 marks[2]=0;assert.equal(evaluateManual(essay,marks),20);
 const essay24=get('ru2024',27),marks24=essay24.criteria.map(c=>c[1]);
 marks24[2]=0;assert.equal(evaluateManual(essay24,marks24),19);
 const joined=get('ru2023',25);
 for(const a of ['33 36','36 33','3336','3633'])assert.equal(gradeShort(joined,a),1);
 for(const a of ['6333','33 33','3 336'])assert.equal(gradeShort(joined,a),0);
 assert.equal(gradeShort(get('ru2026',26),'41'),0);
 assert.equal(gradeShort(get('ru2026',26),'14.0'),0);
 const s=get('ob2026',2);
 assert.equal(gradeShort(s,s.answer.split('').reverse().join('')),2);
 assert.equal(gradeShort(s,s.answer.slice(1)),1);
 assert.equal(gradeShort(s,s.answer+'00'),0);
 assert.equal(gradeShort(get('ob2026',6),'111'),0);
 console.log('ФИПИ · 15 вариантов, 354 задания, ключи, частичные баллы, самопроверка, история и повторы проверены');
}
vm.runInContext('('+checks.toString()+')()',ctx);
