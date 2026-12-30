'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const src=path.resolve(__dirname,'../src');
const context=vm.createContext({window:{},assert,console,location:{protocol:'file:'},
 document:{getElementById:()=>null,hidden:false,querySelector:s=>s==='#xp-answer'?context.answer:null},
 answer:{textContent:''},localStorage:{raw:null,getItem(){return this.raw;},setItem(k,v){this.raw=v;}}});
for(const name of ['planning','core','packs','ui','math','russian','social','expert']){
 let code=fs.readFileSync(path.join(src,name+'.js'),'utf8');
 // Доступ к учебным данным только в изолированном контексте теста.
 if(name==='expert')code=code.replace('return {expertPage,','window.inspect={works,words,fraction,probeResult};return {expertPage,');
 vm.runInContext(code,context,{filename:name+'.js'});
}
function tests(){
 const {works,words,fraction,probeResult}=window.inspect;
 const expected={family:[2,0],market:[0,0],education:[0,1,2],help:[1,3,2,1,1,1,3,3,3,3],attention:[1,2,1,1,2,1,3,3,3,2],roots:[1],domain:[0],credit:[1,0],proof:[1]};
 const input=(xp,value,i)=>expertInput({dataset:{xp,i},value:String(value)});
 const click=(op,extra={})=>handleExpert({op,...extra});
 const now=()=>state.expert.items[state.expert.open[state.sub]];
 const restoreDraft=()=>{state=validateSave(JSON.parse(localStorage.raw));render();};
 let time=1700000000000;
 Date.now=()=>time;
 assert(validExpert(state));assert(!validExpert({expert:null}));
 assert.equal(words('А. С. Пушкин и всё-таки 2027 — одно!'),4);
 assert.equal(fraction('−1 / 2'),-0.5); assert.equal(fraction('1,5'),1.5);
 for(const v of ['','0/0','-1/0','3+2','1e3','1/2/3','2,5,0'])assert(Number.isNaN(fraction(v)));
 assert.deepEqual(works.map(q=>q.id),Object.keys(expected));
 page='expert';
 let steps=0,probes=0;
 for(const q of works){
  const {id,sub,n}=q;
  state.sub=sub;
  assert(expertPage().includes('Побудь экспертом ЕГЭ'));
  assert.deepEqual(q.key,expected[id]);
  const base=window.BANK[sub].find(v=>v.n===n&&v.variant===1);
  assert.equal(q.criteria.reduce((s,c)=>s+c[1],0),base.max);
  assert.equal(evaluateManual(q,q.key),q.key.reduce((a,b)=>a+b));
  assert(q.why.every(t=>t.length>=10));
  if(sub==='russian'){
   assert(words(q.paper)>=190);assert(words(q.steps.map(s=>s.model).join(' '))>=190);
  }
  click('open',{id,mode:'grade'});
  assert(!expertPage().includes(q.why[0]));
  const before=expertLog().length;
  click('judge');assert.equal(expertLog().length,before);
  if([24,16,27].includes(n)){
   input('mark',0,0);assert.equal(now().marks[1],0);assert(validExpert(state));
   input('mark',q.criteria[0][1],0);assert.equal(now().marks[1],null);
  }
  time+=2000;expertTime();document.hidden=true;expertTime();time+=20000;document.hidden=false;expertTime();
  q.key.forEach((v,i)=>input('mark',v,i));input('note','<img onerror=alert()>');
  restoreDraft();
  click('judge');click('judge');
  assert.equal(expertLog().length,before+1);
  assert.deepEqual(expertLog().at(-1),{id,sub,n,at:time,ok:true,seconds:2});
  assert(expertPage().includes(q.why[0]));assert(!expertPage().includes('<img onerror'));
  click('retry');q.key.forEach((v,i)=>input('mark',i?v:v===0?1:0,i));
  click('judge');assert.equal(expertLog().at(-1).ok,false);
  click('open',{id,mode:'write'});click('check');assert.equal(now().mode,'write');
  for(const [i,t] of q.steps.entries()){
   steps++;click('step',{i});
   assert(t.check&&t.model&&t.hint&&t.title);
   input('field','Черновик '+i+' </textarea><script>');
   if(t.probe){
    probes++;
    assert.match(probeResult(t,'-123.9'),/Пересчитай/);
    input('number',t.probe[1]);click('probe');assert.equal(answer.textContent,'Вычисление верно.');
   }
   assert(validExpert(state));
  }
  restoreDraft();assert(!expertPage().includes('<script>'));
  click('check');assert.equal(now().mode,'check');
  click('finish');assert.equal(expertLog().length,before+2);
  q.steps.forEach((t,i)=>input('check',i!==0,i));
  click('finish');click('finish');assert.equal(expertLog().length,before+3);
  assert.equal(expertLog().at(-1).ok,null);assert(expertPage().includes('Доработай'));
  restoreDraft();click('step',{i:0});input('field','Новый ответ');assert(!now().finished);assert.equal(now().checks[0],null);
  click('back');assert(validExpert(state));
 }
 for(const change of [x=>x.open.math='help',x=>x.items.help.pos=-1,x=>x.items.help.fields[0]=42,x=>x.items.family.marks[1]=7,x=>x.items.credit.checks[0]='true',x=>x.log[0].seconds=-1,x=>x.log[0].id='abc',x=>x.log[0].ok=0]){
  const copy=JSON.parse(JSON.stringify(state));change(copy.expert);assert(!validExpert(copy));assert.throws(()=>validateSave(copy));
 }
 console.log('Проверено работ — '+works.length+', шагов — '+steps+', числовых проб — '+probes+', попыток — '+expertLog().length+'.');
}
vm.runInContext('function render(){expertPage();}('+tests.toString()+')()',context);
