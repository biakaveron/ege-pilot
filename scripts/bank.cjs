'use strict';
// Один и тот же список модулей используется для сборки и проверки банка.
// JS — только исходники проекта. Новые партии данных могут быть обычным JSON.
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const src=path.resolve(__dirname,'../src');
const read=f=>fs.readFileSync(path.join(src,f),'utf8').replace(/\r\n/g,'\n').trimEnd();
function compile(manifest=JSON.parse(read('bank.json')),readFile=read){
 assert.equal(manifest.version,1);
 const context=vm.createContext({window:{}});
 for(const name of ['planning','core','packs'])vm.runInContext(read(name+'.js'),context);
 const required=vm.runInContext('studyOrder.slice()',context);
 assert.deepEqual(Object.keys(manifest.subjects).sort(),Array.from(required).sort());
 const code=[],names=new Set();
 for(const sub of required){
  for(const name of manifest.subjects[sub]){
   assert.match(name,/^[a-z0-9-]+(?:\.json)?$/);assert(!names.has(name),name);names.add(name);
   const json=name.endsWith('.json'),file=json?name:name+'.js';
   const raw=readFile(file);
   let js=raw;
   if(json){
    const tasks=JSON.parse(raw);
    assert(Array.isArray(tasks)&&tasks.length);
    for(const q of tasks){
     assert(!Object.hasOwn(q,'__proto__')&&!q.figure&&!q.pack&&q.variant>=100&&q.variant<1000);
     if(q.examVariant)assert(q.examVariant>=5&&q.variant===900+q.examVariant);
    }
    js='window.BANK.'+sub+'.push(...'+JSON.stringify(tasks)+');';
   }
   vm.runInContext(js,context,{filename:file});code.push(js);
  }
 }
 vm.runInContext('loadBank()',context);
 const tasks=vm.runInContext('[...questions.values()]',context);
 for(const q of tasks){
  const valid=vm.runInContext('subjects.'+q.sub,context);
  assert(q.n>=1&&Number.isInteger(q.n)&&q.n<=valid.count,q.id);
  assert(Number.isInteger(q.variant)&&q.variant>0&&q.variant<1000&&!q.pack,q.id);
  assert(!q.examVariant||Number.isInteger(q.examVariant)&&q.examVariant>0,q.id);
  const base=context.window.BANK[q.sub].find(t=>t.n===q.n&&t.variant===1);
  assert(base&&base.max===q.max&&[1,2,3].includes(q.level),q.id);
  assert([q.topic,q.skill,q.prompt,q.explain].every(s=>typeof s==='string'&&s.trim()),q.id);
  assert.equal(q.type==='manual',q.n>valid.auto,q.id);
  context.q=q;
  assert.equal(vm.runInContext("q.type==='manual'?evaluateManual(q,q.criteria.map(c=>c[1])):gradeShort(q,q.answer)",context),q.max,q.id);
 }
 return code.join('\n;\n');
}
if(require.main===module)process.stdout.write(compile());
module.exports=compile;
