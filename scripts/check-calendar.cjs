'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const storage=new Map(),downloads=[],files=[];
const context=vm.createContext({window:{},location:{protocol:'file:'},document:{getElementById:()=>null,createElement:()=>({click(){downloads.push(this.download);}})},
 localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},
 navigator:{share:async data=>files.push(...data.files)},File,Blob,URL,setTimeout:fn=>fn(),files,downloads,
 assert,console,structuredClone,render:()=>{},confirm:()=>true});
for(const name of ['planning','core','math','russian','social','math-extra','russian-extra','social-extra','exam-social','exam-russian','exam-math','packs','ui','dashboard','weekly','skills','calendar']){
 vm.runInContext(fs.readFileSync('src/'+name+'.js','utf8'),context,{filename:name+'.js'});
}
async function checks(){
 loadBank();
 let clock=new Date(2027,1,25,12).getTime();
 Date.now=()=>clock;
 captureAgenda();assert(validAgenda(state));
 const first=dayIndex(),p=state.schedule;
 const bad=structuredClone(state);bad.agenda[calISO(first)].blocks.math=241;
 assert(!validAgenda(bad));assert.equal(agendaHistory()(first-1),null);
 assert.equal(total(dailyPlan().blocks,b=>b.minutes),p.minutes);
 p.days=[calWeekday(first)];captureAgenda(true);assert(calendarPlan(first+1).rest);
 p.days=defaultSchedule().days;p.dates.math=calISO(first+10);p.weights.math=3;
 state.goals.math=95;captureAgenda(true);
 const b=dailyPlan().blocks[0];assert.equal(b.sub,'math');
 assert(!calendarPlan(first+11).blocks.some(x=>x.sub==='math'));
 assert(calendarPlan(first+10).blocks.some(x=>x.sub==='math'));
 assert(calendarPage().includes('data-act="dayBlock"'));
 assert(calendarPlan(first+1).blocks.every(x=>total(x.tasks,estimatedMinutes)<=x.minutes&&x.tasks.every(q=>!q.examVariant)));
 function submit(partial=false){
  const r=makeSession('math','daily',{minutes:20});state.active.math=r;
  for(const [i,row] of r.rows.entries()){
   if(i&&partial)continue;
   row.value=String(questions.get(row.id).answer);row.seconds=35;
   row.scratch='PRIVATE_DRAFT';row.note='PRIVATE_NOTE';row.guessed=i===0;
  }
  finish(r);
 }
 submit();
 clock=new Date(2027,2,27,12).getTime();
 p.dates.math='';captureAgenda(true);
 assert(calendarContext().missed.math<calendarContext().missed.social);
 submit(true);
 assert(calendarPage().includes('Сдано частично'));
 state.labLog.push({code:'russian.a',at:clock,ok:true,seconds:4,writing:['PRIVATE_WRITING']});
 state.mocks=[{sub:'math',date:'2027-03-26',score:83},{sub:'math',date:'2027-03-26',score:27},
  {sub:'math',date:'2027-02-20',score:76},{sub:'math',date:'2027-03-28',score:99}];
 const report=parentReport('2027-03'),g=report.data.math.current;
 assert(validParentReport(report));assert.equal(g.school.length,1);assert.equal(g.school[0].score,83);
 assert.equal(g.auto,0);assert.equal(g.guessed,1);assert.equal(g.partial.length,1);assert.equal(g.done.length,0);
 assert.equal(report.data.math.previous.done.length,1);assert.equal(report.data.russian.current.hits,1);
 const raw=JSON.stringify(report);assert(!/PRIVATE|scratch|writing|note|value/.test(raw));
 assert(parentPage().includes('изменение +7'));
 for(const mutate of [r=>r.data.math.current.skills[0].label='<img>',r=>r.data.russian.current.days.push(28),
  r=>r.data.math.current.done.push(27),r=>r.data.math.current.auto=-1,r=>r.data.social.goal=101,
  r=>r.data.math.current.school[0].score=101,r=>r.month='2027-13',r=>r.draft='extra',r=>delete r.data.social]){
  const altered=structuredClone(report);mutate(altered);assert(!validParentReport(altered));
 }
 await calendarAction({op:'download'});assert.equal(downloads[0],'vector-parent-2027-03.json');
 await calendarAction({op:'share'});assert.equal(await files[0].text(),raw);
 const before=JSON.stringify(state),local=localStorage.getItem(key);
 const receive=async text=>calendarInput({id:'parentFile',files:[{size:text.length,text:async()=>text}]});
 await receive(raw);
 assert(parentRemote&&parentPage().includes('Режим просмотра'));assert.equal(localStorage.getItem(parentKey),raw);
 await receive('{"format":"vector-parent-1","bad":1}');assert.equal(localStorage.getItem(parentKey),raw);
 assert.equal(JSON.stringify(state),before);assert.equal(localStorage.getItem(key),local);
 await calendarAction({op:'remove'});assert.equal(localStorage.getItem(parentKey),null);
 await calendarInput({id:'parentMonth',value:'2027-02'});assert(parentPage().includes('1–28 февраля 2027'));
 await calendarInput({id:'calendarDate',value:'2027-02-25'});assert(calendarPage().includes('выполнено'));
 console.log('Календарь, сводка за месяц, изоляция импорта и передача JSON проверены.');
}
vm.runInContext('('+checks.toString()+')()',context).catch(e=>{console.error(e);process.exitCode=1;});
