'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const context={window:{},assert,console,structuredClone,document:{getElementById:()=>null},localStorage:{getItem:()=>null}};
for(const name of ['planning','core','archive-16','math','russian','social','math-extra','russian-extra','social-extra','exam-social','exam-russian','exam-math','packs','lab','lab-social','lab-russian','lab-math']){
 vm.runInNewContext(fs.readFileSync('src/'+name+'.js','utf8'),context,{filename:name+'.js'});
}
function checks(){
 loadBank();
 const get=id=>questions.get(id);
 const fresh=makeSession('social','exam',{variant:1});
 assert.equal(fresh.edition,'1.17');
 const previous={...fresh,edition:'1.10'};
 validateSave({...emptyState(),active:{social:previous}});
 assert.equal(taskForRun(previous,previous.rows[0]),get('social.1.1'));
 assert.equal(taskForRun(fresh,fresh.rows[0]),get('social.1.1'));
 assert.equal(archive16,undefined);
 let images=0,added=0;
 for(const q of builtins.values()){
  const prev=taskForRun({},{id:q.id});
  if(q.examVariant>2){
   added++;
   assert.equal(prev,undefined,q.id);
  }else{
   assert.equal(prev.id,q.id);
   assert.equal(prev.max,q.max,q.id);
   assert.equal(prev.type==='manual',q.type==='manual',q.id);
   if(prev.criteria)assert.equal(prev.criteria.map(c=>c[1]).join(),q.criteria.map(c=>c[1]).join(),q.id);
   assert.equal(taskForRun(previous,{id:q.id}),q,q.id);
  }
  if(q.sub==='social'&&[9,21].includes(q.n)||q.sub==='math'&&[8,11].includes(q.n))assert(q.figure,q.id);
  if(q.figure){
   images++;assert.match(q.figure,/^<svg\b.*<\/svg>$/s,q.id);
   assert.match(q.figure,/viewBox="/,q.id);assert.match(q.figure,/aria-label="/,q.id);
   assert(!/(?:<script|foreignObject|<image|\bon\w+\s*=|href=|NaN|undefined|Infinity)/i.test(q.figure),q.id);
  }
  if(q.sub==='math'&&q.n===16){
   assert.equal(evaluateManual(q,[0,1]),0);assert.equal(evaluateManual(q,[1,0]),1);
  }
  if(q.sub==='math'&&q.n===19){
   assert.equal(evaluateManual(q,[0,0,1]),null);assert.equal(evaluateManual(q,[1,1,2]),4);
  }
 }
 assert.equal(archive16.size,900);
 assert.equal(added,142);
 const n26={sub:'russian',n:26,type:'set',answer:'1 12 23',max:1};
 for(const v of ['11223','12231','23121','23,1,12','23 12 1'])assert.equal(gradeShort(n26,v),1,v);
 for(const v of ['112','1122','12112','1 1 2 2 3','1 23 21','1 23 12 12'])assert.equal(gradeShort(n26,v),0,v);
 assert.equal(gradeShort({...n26,type:'text',answer:'12'},'21'),0);
 const spelling=get('russian.14.12');
 assert.match(spelling.options[1],/НА\(ОТРЕЗ\)/);
 assert.equal(gradeShort(spelling,'24'),1);
 assert.equal(gradeShort(archive16.get(spelling.id),'4'),1);
 assert.equal(gradeShort(archive16.get(spelling.id),'24'),0);
 const old26=[...archive16.values()].find(q=>q.sub==='russian'&&q.n===26&&/\s/.test(q.answer));
 for(const [id,value,points,marks] of [
  ['russian.14.12','24',1],['russian.14.12','4',0],[old26.id,old26.answer.replaceAll(' ',''),0],
  ['math.16.1','решение',1,[0,1]],['math.19.1','решение',1,[0,0,1]]
 ]){
  const r={...fresh,id:'old',sub:get(id).sub,finished:Date.now(),rows:[{id,value,points,marks,seconds:0}]};
  delete r.edition;
  const s={...emptyState(),runs:[r]};
  validateSave(structuredClone(s));r.edition='1.10';
  if(marks)assert.throws(()=>validateSave(s),id);
 }
 const q=toolFor('math.steps').items[7],alt={picks:[2,3,1,0]};
 assert(gradeLab(q,alt));assert(labKey(q,alt).includes('2. '+q.parts[3]));
 assert(!gradeLab(q,{picks:[0,1,2,3]}));
 console.log('Сопоставлены 900 прежних условий. Проверены архив, критерии, № 26 и рисунки — '+images+'.');
}
vm.runInNewContext('('+checks.toString()+')()',context,{filename:'revision'});
