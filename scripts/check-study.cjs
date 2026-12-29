'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const context={window:{},assert,console,structuredClone,document:{getElementById:()=>null},localStorage:{raw:null,getItem(){return this.raw;},setItem(k,v){this.raw=v;}}};
for(const name of ['planning','core','math','russian','social','math-extra','russian-extra','social-extra','exam-social','exam-russian','exam-math','packs','ui','lab','lab-social','lab-russian','lab-math','exam','weekly']){
 context.location={protocol:'file:'};
 vm.runInNewContext(fs.readFileSync('src/'+name+'.js','utf8'),context,{filename:name+'.js'});
}
function checks(){
 loadBank();
 const kinds=new Set();
 const str=v=>typeof v==='string'&&v.trim().length>0;
 for(const sub of names){
  state.sub=sub;
  const {articles,tools}=labData();
  const validNums=a=>a.length&&a.every(n=>Number.isInteger(n)&&n>=1&&n<=subjects[sub].count);
  assert(articles.every(a=>[a.title,a.section,a.body,a.example,a.pitfall].every(str)&&validNums(a.nums)));
  for(let n=1;n<=subjects[sub].count;n++)assert(articles.some(a=>a.nums.includes(n)),sub+'.'+n);
  assert(new Set(tools.map(t=>t.id)).size===tools.length);
  for(const tool of tools){
   assert(validNums(tool.nums)&&str(tool.title)&&str(tool.description)&&/^[a-z0-9-]+$/.test(tool.id),tool.id);
   const code=toolCode(sub,tool.id);
   const d=state.labs[code]={pos:0,order:tool.items.map((_,i)=>i),results:[]};
   for(const [index,q] of tool.items.entries()){
    const tag=code+'.'+index;kinds.add(q.kind);
    newItem(d,tool);
    assert(str(q.prompt)&&str(q.explain),tag);assert(validLabs(state),tag);
    switch(q.kind){
     case 'choice':assert(validIndex(q.answer,q.options)&&q.options.every(str),tag);d.picks=[q.answer];break;
     case 'stress':assert(/[аеёиоуыэюя]/i.test(q.word[q.answer]),tag);d.picks=[q.answer];break;
     case 'match':
      for(const i of [0,1])assert.equal(new Set(q.pairs.map(row=>row[i])).size,q.pairs.length,tag);
      d.picks=q.pairs.map((_,i)=>i);break;
     case 'build':case 'comma':case 'highlight':
      assert(validIndices(q.answer,labOptions(q)),tag);
      if(q.kind==='comma')assert(!q.answer.includes(q.chunks.length-1),tag);
      d.picks=q.answer.slice();break;
     case 'geometry':assert(/^<svg\b/.test(q.svg)&&!/<script|<foreignObject|on\w+\s*=|href=|url\(/i.test(q.svg),tag);
      d.text=String(q.answer);break;
     case 'graph':assert(['a','b','c'].every(k=>Number.isFinite(q.graph[k])),tag);d.text=String(q.answer);break;
     case 'number':d.text=String(q.answer);break;
     case 'write':assert(q.fields.every(str)&&q.sample.every(str)&&q.fields.length===q.sample.length&&q.checks.length&&q.checks.every(str),tag);
      d.fields=q.sample.slice();break;
     case 'card':assert(str(q.answer),tag);break;
     default:throw Error(tag+' '+q.kind);
    }
    assert(canCheck(q,d),tag);d.show=true;
    if(!['write','card'].includes(q.kind))assert(gradeLab(q,d),tag);
    const html=workout({tool,d,q,code});
    assert(!/undefined|NaN|\[object Object\]/.test(html),tag);
    assert(validLabs(state),tag);
    d.results.push(true);d.pos++;
   }
   newItem(d,tool);assert(validLabs(state),code);
  }
  console.log(sub,articles.length,'статей',tools.length,'тренажёров',total(tools,t=>t.items.length),'упражнений');
 }
 assert.equal(kinds.size,11);
 const Monday=monday(dayIndex());
 const ms=(offset)=>new Date((Monday+offset)*86400000+12*3600000).getTime()-new Date().getTimezoneOffset()*-60000;
 const existing=validateSave(JSON.parse(JSON.stringify(state)));
 assert(validLabs(existing));
 const key=Object.keys(existing.labs)[0];
 existing.labs[key].order[0]=1e6;
 assert.throws(()=>validateSave(existing));
 const r=makeSession('social','exam',{variant:1});
 r.rows[0].scratch='<прикидки>';r.rows[0].flagged=true;r.rows[0].seconds=620;r.rows[0].value='0';
 state.active.social=r;finish(r);
 r.finished=ms(1);r.started=r.finished-900000;r.expired=false;
 assert(strategy(r).some(x=>x.includes('№ 1')));
 // В старой истории задания пробника могли встречаться в обычных тренировках.
 const correct={...r,edition:undefined,id:'fixed',kind:'quick',rows:[{...r.rows[0],value:questions.get(r.rows[0].id).answer,points:1}],finished:ms(2)};
 state.runs.unshift(correct);
 state.labLog=[{code:key,at:ms(-1),index:0,seconds:10,ok:false},{code:key,at:ms(3),index:0,seconds:12,ok:true}];
 const w=weekStats(Monday);
 assert.equal(w.active,3);assert.equal(w.count,3);assert.equal(w.fixed,2);assert.equal(w.seconds,1252);
 assert.equal(weekStats(Monday-7).count,1);
 validateSave(state);
 assert(!weekly().includes('прикидки'));
 assert(!reportText(Monday).includes('прикидки'));assert(reportText(Monday).includes('Исправлено — 2'));
 assert(!validLabs({...state,labLog:[{code:'a.notfound',index:0}]}));
 console.log('Проверены все виды упражнений, перенос данных, стратегия и отчёт');
}
vm.runInNewContext('('+checks.toString()+')()',context,{filename:'study-checks'});
