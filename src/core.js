'use strict';
window.BANK={};
const studyOrder=['social','russian','math'];
const subjects={
 math:{name:'Математика',label:'Профильный уровень',count:19,auto:12,max:32,minutes:235,icon:'math'},
 russian:{name:'Русский язык',label:'Язык и сочинение',count:27,auto:26,max:50,minutes:210,icon:'russian'},
 social:{name:'Обществознание',label:'Теория и практика',count:25,auto:16,max:58,minutes:210,icon:'social'}
};
const modes={
 diagnostic:'Диагностика',quick:'Короткий тест',topic:'По теме',number:'По номеру',timed:'На время',
 weak:'Слабые места',errors:'Работа над ошибками',exam:'Пробник',similar:'Похожее задание',
 daily:'План на день',spaced:'Повторение',pack:'Дополнительный набор',remedy:'Разбор ошибок',
 express:'Экспресс-тест',themeControl:'Тематическая контрольная',firstPart:'Первая часть',
 secondPart:'Вторая часть',weekTest:'Срез за неделю'
};
const controlKinds=['express','themeControl','firstPart','secondPart','weekTest'];
const isControl=r=>controlKinds.includes(r.kind);
const checkpoint=r=>r.kind==='exam'||isControl(r);
const reasons=['Не знаю тему','Не вспомнил правило','Ошибка в вычислениях','Не понял условие','Невнимательность','Не хватило времени','Ошибка в оформлении','Другое'];
const questions=new Map(),catalog={};
// Номер задаёт уровень по плану КИМ. У упражнения есть своя трудность для подбора.
const examLevels={
 social:[[2,4,5,7,10,11,14,16],[19,20,24,25]],
 russian:[[3,21,22],[]],
 math:[[5,9,10,11,12,13,14,15,16,17],[18,19]]
};
function examLevel(sub,n){
 const [raised,high]=examLevels[sub];
 return high.includes(n)?'высокий':raised.includes(n)?'повышенный':'базовый';
}
const paperNumber=q=>q.paperN??q.n;
const edition='1.18';
// variant входит в постоянный ID. Номер пробника хранится отдельно, потому что
// варианты заданий с суффиксами .3 и .4 уже используются в тренировках.
const examSets={};
const examNumber=r=>r?.kind==='exam'?questions.get(r.rows[0].id)?.examVariant:undefined;
const examNumbers=sub=>[...examSets[sub].keys()].filter(v=>v<2000).sort((a,b)=>a-b);
let archive16;
// Сохранённые ответы 1.6 должны открываться с тем же условием и порядком вариантов.
// Наборы пользователя берём только из проверенной резервной копии.
function taskForRun(r,row,q=questions.get(row.id)){
 if(!q||r.edition||typeof readArchive16!=='function')return q;
 if(q.pack)return {...q,archived:true};
 if(!archive16){
  archive16=new Map();
  for(const [sub,bank] of Object.entries(readArchive16()))for(const item of bank){
   const id=sub+'.'+item.n+'.'+item.variant;
   const level=item.type==='manual'?3:item.max===2||item.n>subjects[sub].auto/2?2:1;
   archive16.set(id,{level,...item,id,sub,archived:true});
  }
  const typo=archive16.get('russian.14.12');
  typo.answer='4';
  typo.explain='Слитно пишутся «сначала» и «отчего». Во втором предложении «ввиду» пишется слитно, а «перенесли на завтра» — раздельно. В старом ключе была ошибка.';
 }
 return archive16.get(row.id);
}
function loadBank(){
 for(const [sub,s] of Object.entries(subjects)){
  const sets=examSets[sub]=new Map();
  catalog[sub]=window.BANK[sub].map(item=>{
   const id=sub+'.'+item.n+'.'+item.variant;
   if(questions.has(id))throw Error('Повтор задания '+id);
   const q={level:item.type==='manual'?3:item.max===2||item.n>s.auto/2?2:1,...item,id,sub};
   if(q.variant===1||q.variant===2)q.examVariant=q.variant;
   if(q.examVariant){
    if(!sets.has(q.examVariant))sets.set(q.examVariant,[]);
    sets.get(q.examVariant).push(q);
   }
   questions.set(id,q);return q;
  });
  for(const [v,list] of sets){
   list.sort((a,b)=>a.n-b.n);
   if(list.length!==s.count||list.some((q,i)=>q.n!==i+1||(q.type==='manual')!==(q.n>s.auto))||
      list.reduce((sum,q)=>sum+q.max,0)!==s.max)throw Error('Неверный состав пробника '+sub+' № '+v);
  }
 }
 for(const [id,q] of questions)builtins.set(id,q);
}
const cleanText=s=>String(s??'').normalize('NFC').trim().toLowerCase().replace(/ё/g,'е').replace(/[\s\u00ad]+/g,'');
const asNumber=s=>String(s).trim().replace(/−/g,'-').replace(',','.');
const isNumber=s=>/^[+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(asNumber(s));
function parts(value,answer){
 const text=String(value).trim();
 if(/\s/.test(String(answer).trim()))return text.split(/[\s,;]+/);
 return text.replace(/[\s,;]+/g,'').split('');
}
// В № 26 переставляются целые номера предложений, а не цифры внутри них.
function compactNumbers(v,nums){
 if(!/^\d+$/.test(v)||nums.join('').length!==v.length)return false;
 if(nums.join('')===v)return true;
 // В больших пользовательских наборах с неоднозначными префиксами
 // сохраняем ввод с разделителями, не перебирая все перестановки.
 if(nums.length>10)return false;
 const seen=new Set();
 function match(offset,mask){
  if(offset===v.length)return true;
  if(seen.has(mask))return false;
  seen.add(mask);
  return nums.some((s,i)=>!(mask&(1<<i))&&v.startsWith(s,offset)&&match(offset+s.length,mask|(1<<i)));
 }
 return match(0,0);
}
function gradeShort(q,raw){
 const v=String(raw??'').trim();
 if(q.type==='manual')return null;
 if(!v)return 0;
 const allowed=[q.answer,...(q.aliases||[])].map(String);
 if(q.type==='number'){
  if(!isNumber(v))return 0;
  const canonical=x=>asNumber(x).replace(/^\+/,'').replace(/^(-?)0+(?=\d)/,'$1').replace(/^(-?)\./,'$10.').replace(/(\.\d*?)0+$/,'$1').replace(/\.$/,'').replace(/^-0$/,'0');
  return allowed.some(a=>canonical(a)===canonical(v))?q.max:0;
 }
 if(q.type==='text'&&q.sub==='russian'&&q.n===26)return allowed.includes(v)?q.max:0;
 if(q.type==='text')return allowed.some(a=>cleanText(a)===cleanText(v))?q.max:0;
 return Math.max(...allowed.map(key=>{
  const got=parts(v,key),correct=parts(key,key);
  if(got.some(x=>!/^\d+$/.test(x)))return 0;
  if(q.type==='sequence'){
   if(got.length!==correct.length)return 0;
   const mistakes=correct.filter((c,i)=>c!==got[i]).length;
   if(!mistakes)return q.max;
   if(q.fipi&&q.sub==='russian'&&q.max===3){
    if(q.examVariant===2024)return Math.max(0,3-mistakes);
    return q.paperN===8?[3,2,2,1,1,0][mistakes]:[3,2,1,1,0][mistakes];
   }
   return q.max===2&&mistakes<=(q.sub==='russian'?2:1)?1:0;
  }
  if(q.type!=='set')return 0;
  if(q.sub==='russian'&&q.n===26&&/\s/.test(key)&&compactNumbers(v,correct))return q.max;
  // Один неверный выбор, один пропуск или один лишний вариант в обществознании.
  const rest=correct.slice();let extra=0;
  for(const digit of got){
   const i=rest.indexOf(digit);
   if(i<0)extra++;else rest.splice(i,1);
  }
  const missed=Math.max(extra,rest.length);
  return missed===0?q.max:q.sub==='social'&&q.max===2&&missed===1?1:0;
 }));
}
function excludedCriterion(q,marks,i){
 if(q.fipi&&q.sub==='russian'&&q.examVariant<2025)return (marks?.[0]===0&&i>=1&&i<=3)||(i===3&&marks?.[2]===0);
 if(q.sub==='russian')return marks?.[0]===0&&(i===1||i===2);
 if(q.sub==='math'&&q.n===16)return i===1&&marks?.[0]===0;
 return q.sub==='social'&&q.n===24&&i===1&&marks?.[0]!=null&&marks[0]<3;
}
function validMark(q,i,n,marks){
 if(q.fipi==='ru2023'&&i===5&&n===2&&marks?.[9]!=null&&marks[9]<2)return false;
 return Number.isInteger(n)&&n>=0&&n<=q.criteria[i][1]&&
  !(q.sub==='math'&&q.n===19&&i===2&&n===1);
}
function evaluateManual(q,marks,invalid=false){
 if(invalid)return 0;
 if(!Array.isArray(marks)||marks.length!==q.criteria.length||
    q.criteria.some((_,i)=>!validMark(q,i,marks[i],marks)))return null;
 return marks.reduce((sum,n,i)=>sum+(excludedCriterion(q,marks,i)?0:n),0);
}
// При импорте сохраняем уже выставленные баллы. В разборе показываем отличие.
function historicPoints(q,row){
 if(!q.archived)return false;
 if(q.id==='russian.14.12')return row.points===gradeShort({...q,answer:'24'},row.value);
 if(q.sub==='russian'&&q.n===26&&q.type==='set')return row.points===gradeShort({...q,n:0},row.value);
 if(q.sub==='math'&&[16,19].includes(q.n)&&isAnswered(row)&&row.marks){
  return row.points===evaluateManual({...q,n:0},row.marks);
 }
 return false;
}
// Расширение для внешней проверки. Подключается кодом только на странице разбора.
// Адаптер может дать совет. Итоговый балл всегда подтверждает пользователь.
const reviewService=(()=>{
 let adapter=null;
 return Object.freeze({
  register(fn){if(typeof fn!=='function')throw TypeError('Нужна функция');adapter=fn;},
  get enabled(){return !!adapter;},
  async request(q,row){
   if(!adapter||q.type!=='manual'||!row.value.trim())throw Error('Проверка недоступна');
   const result=await adapter({subject:q.sub,number:q.n,task:q.prompt,passage:q.passage||'',response:row.value,criteria:q.criteria.map(c=>[...c])});
   if(typeof result?.feedback!=='string')throw Error('Неверный формат');
   return result.feedback;
  }
 });
})();
window.EgeReview=reviewService;
const key='vector-ege-2027-v1';
const emptyState=()=>({version:2,goals:{},mocks:[],active:{},runs:[],sub:'social',seen:0,packs:[],schedule:defaultSchedule(),labs:{},labLog:[],agenda:{},expert:{},backups:{interval:7,last:0}});
const knownSub=s=>typeof s==='string'&&Object.hasOwn(subjects,s);
const validScore=n=>Number.isInteger(n)&&n>=0&&n<=100;
function validateSave(s){
 const check=v=>{if(!v)throw Error('Файл повреждён или от другой версии приложения.');};
 const obj=v=>v&&typeof v==='object'&&!Array.isArray(v);
 check([1,2].includes(s?.version)&&knownSub(s.sub)&&obj(s.active)&&obj(s.goals)&&Array.isArray(s.runs)&&Array.isArray(s.mocks));
 if(s.version===1){
  s.version=2;s.expert={};s.agenda={};s.backups={interval:7,last:0};
 }
 check(obj(s.agenda)&&obj(s.expert)&&obj(s.backups)&&[0,7,14,30].includes(s.backups.interval)&&Number.isSafeInteger(s.backups.last)&&s.backups.last>=0);
 if(typeof validExpert==='function')check(validExpert(s));
 if(typeof validAgenda==='function')check(validAgenda(s));
 if(s.schedule===undefined)s.schedule=defaultSchedule();
 if(s.packs===undefined)s.packs=[];
 if(s.labs===undefined)s.labs={};
 if(s.labLog===undefined)s.labLog=[];
 check(obj(s.labs)&&Array.isArray(s.labLog));
 if(typeof validLabs==='function')check(validLabs(s));
 check(validSchedule(s.schedule));
 const extra=readPacks(s.packs,s.packs?.length);
 for(const [id,n] of Object.entries(s.goals))check(knownSub(id)&&validScore(n)&&n>0);
 for(const m of s.mocks)check(knownSub(m.sub)&&validScore(m.score)&&typeof m.date==='string'&&/^\d{4}-\d\d-\d\d$/.test(m.date)&&Number.isFinite(Date.parse(m.date))&&new Date(m.date).toISOString().slice(0,10)===m.date);
 const ids=new Set();
 function validateRun(r,finished){
  check(r&&(r.edition===undefined||['1.10','1.11','1.17',edition].includes(r.edition)));
  const modern=r.edition==='1.17'||r.edition===edition, recent=r.edition==='1.11'||modern;
  check(obj(r)&&typeof r.id==='string'&&/^[a-z0-9-]{1,60}$/.test(r.id)&&!ids.has(r.id));
  ids.add(r.id);
  check(knownSub(r.sub)&&Object.hasOwn(modes,r.kind)&&typeof r.title==='string'&&Number.isFinite(r.started)&&r.started>0&&Number.isFinite(r.limit)&&r.limit>=0);
  check(r.budget===undefined||r.kind==='daily'&&Number.isInteger(r.budget)&&r.budget>=1&&r.budget<=240);
  check(finished?Number.isFinite(r.finished):!r.finished);
  check(Array.isArray(r.rows)&&r.rows.length>0&&r.rows.length<100&&Number.isInteger(r.index)&&r.index>=0&&r.index<r.rows.length);
  check(new Set(r.rows.map(x=>x.id)).size===r.rows.length);
  if(isControl(r))check(modern&&validControl(r,extra));
  if(r.kind==='remedy')check(modern&&(r.source===undefined||typeof r.source==='string'&&/^[a-z0-9-]{1,60}$/.test(r.source)));
  if(r.kind==='exam'&&recent){
   const list=examSets[r.sub].get(builtins.get(r.rows[0].id)?.examVariant);
   check(list&&list.length===r.rows.length&&list.every((q,i)=>q.id===r.rows[i].id));
   check(r.limit===(list[0].fipi?fipiCatalog[list[0].fipi].minutes:subjects[r.sub].minutes)*60);
  }
  for(const row of r.rows){
   const q=taskForRun(r,row,extra.get(row.id)||builtins.get(row.id)||null);
   check(q&&q.sub===r.sub&&typeof row.value==='string'&&Number.isFinite(row.seconds)&&row.seconds>=0);
   if(q.examVariant>2&&!q.pack)check(recent);
   if(checkpoint(r)&&!finished)check(!row.locked&&row.points==null&&row.marks==null);
   if(recent&&r.kind!=='exam')check(!q.examVariant);
   check(row.reason==null||row.reason===''||reasons.includes(row.reason));check(row.note==null||typeof row.note==='string');
   for(const flag of ['paper','invalid','locked','guessed','flagged'])check(row[flag]==null||typeof row[flag]==='boolean');
   check(row.scratch==null||typeof row.scratch==='string');
   check(!row.paper||q.type==='manual');check(!row.locked||q.type!=='manual');
   check(!row.invalid||q.type==='manual'&&q.sub==='russian');
   check(row.points==null||Number.isInteger(row.points)&&row.points>=0&&row.points<=q.max);
   if(row.marks!=null)check(Array.isArray(row.marks)&&q.type==='manual'&&row.marks.length===q.criteria.length&&row.marks.every((v,i)=>v===null||Number.isInteger(v)&&v>=0&&v<=q.criteria[i][1]));
   if(row.marks&&!q.archived)check(row.marks.every((v,i)=>v===null||validMark(q,i,v,row.marks)));
   if(q.type!=='manual'&&(finished||row.locked))check(row.points===gradeShort(q,row.value)||historicPoints(q,row));
   if(q.type==='manual'&&finished)check(row.points===(isAnswered(row)?evaluateManual(q,row.marks,row.invalid):0)||historicPoints(q,row));
  }
 }
 for(const [sub,r] of Object.entries(s.active)){check(knownSub(sub)&&r.sub===sub);validateRun(r,false);}
 for(const r of s.runs)validateRun(r,true);
 return s;
}
let state=emptyState(),blocked=false,warning='',lastStored=null,damaged=null;
function restore(){
 try{
  lastStored=localStorage.getItem(key);
  if(lastStored!==null){state=validateSave(JSON.parse(lastStored));installPacks();}
 }catch{
  damaged=lastStored;blocked=true;
  warning='Не удалось прочитать данные. Автосохранение отключено. Скачай текущие результаты в настройках до выхода.';
 }
}
function save(){
 if(typeof progressStore!=='undefined'&&progressStore.active)return progressStore.save();
 if(!blocked){
  try{
   if(localStorage.getItem(key)!==lastStored){
    blocked=true;
    warning='Данные изменились в другой вкладке. Автосохранение приостановлено. Скачай копию текущей работы и обнови страницу.';
   }else{
    const data=JSON.stringify(state);
    if(data!==lastStored)localStorage.setItem(key,data);
    lastStored=data;warning='';
   }
  }
  catch{warning='Браузер не смог сохранить изменения. Скачай резервную копию до выхода.';}
 }
 const el=document.getElementById('warning');
 if(el){el.hidden=!warning;el.textContent=warning;}
}
function shuffled(a){
 const arr=a.slice();
 for(let i=arr.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[arr[i],arr[j]]=[arr[j],arr[i]];}
 return arr;
}
const isAnswered=row=>!!(row.value.trim()||row.paper);
const isMiss=row=>row.points!=null&&row.points<questions.get(row.id).max;
const total=(a,fn)=>a.reduce((s,row)=>s+fn(row),0);
function score(r){
 const ready=r.rows.filter(row=>row.points!=null),pending=r.rows.length-ready.length;
 const max=total(r.rows,row=>questions.get(row.id).max),earned=total(ready,row=>row.points);
 const graded=total(ready,row=>questions.get(row.id).max);
 const self=ready.filter(row=>questions.get(row.id).type==='manual'&&isAnswered(row));
 return {earned,max,graded,pending,self:self.length,correct:ready.filter(row=>!isMiss(row)).length,
  pct:graded?Math.round(100*earned/graded):null,missed:ready.filter(isMiss).length};
}
function statistics(sub){
 const records=new Map(),byNumber=new Map(),skills=new Map(),latest=new Map(),runs=state.runs.filter(r=>r.sub===sub);
 for(const r of runs)for(const row of r.rows){
  const q=questions.get(row.id);
  if(row.points==null)continue;
  const entry={r,row,q};
  if(!latest.has(row.id))latest.set(row.id,entry);
  for(const [map,k] of [[records,q.topic],[byNumber,q.n],[skills,q.skill]]){
   if(!map.has(k))map.set(k,{key:k,n:0,earned:0,max:0,seconds:0,loss:0,items:[]});
   const group=map.get(k);
   if(group.n>=12)continue;
   group.items.push(entry);group.n++;group.earned+=row.points;group.max+=q.max;
   group.loss+=q.max-row.points;group.seconds+=row.seconds;
  }
 }
 const repeats=reviewQueue(runs);
 const mistakes=[...latest.values()].filter(x=>isMiss(x.row)||x.row.guessed)
  .filter(x=>!x.q.examVariant||repeats.some(t=>t.row===x.row&&!t.immediate));
 const numbers=[...byNumber.values()];
 const weak=numbers.filter(g=>mistakes.some(x=>x.q.n===g.key)&&priority(g)>0).sort((a,b)=>priority(b)-priority(a));
 return {runs,topics:[...records.values()],numbers,skills:[...skills.values()],latest,weak,mistakes,repeats};
}
const training=sub=>catalog[sub].filter(q=>!q.examVariant);
const variants=(sub,n)=>training(sub).filter(q=>q.n===n);
function plan(sub,kind,config={}){
 if(controlKinds.includes(kind))return controlTasks(sub,kind,config);
 if(kind==='remedy')return skillTasks(sub,config);
 if(kind==='exam')return examSets[sub].get(config.variant)?.slice()||[];
 const bank=training(sub).filter(q=>!config.level||q.level===config.level),stats=statistics(sub);
 // Новые задания идут раньше повторных. Для повторных сначала берём давно решённые.
 const unseen=pool=>shuffled(pool).sort((a,b)=>(stats.latest.get(a.id)?.r.finished||0)-(stats.latest.get(b.id)?.r.finished||0));
 const pool=bank.filter(q=>q.type!=='manual');
 const spread=(list,count)=>{
  const unique=new Map();
  for(const q of list)if(!unique.has(q.n))unique.set(q.n,q);
  return [...unique.values(),...list.filter(q=>unique.get(q.n)!==q)].slice(0,count);
 };
 if(kind==='daily')return dayTasks(sub,stats,config.minutes);
 if(kind==='spaced')return stats.repeats.filter(t=>t.due<=dayIndex()&&(!config.n||t.n===config.n)).slice(0,10).map(t=>nextReview(t,stats));
 if(kind==='pack')return unseen(bank.filter(q=>q.pack===config.pack)).slice(0,10);
 if(kind==='number')return unseen(bank.filter(q=>q.n===config.n)).slice(0,8);
 if(kind==='topic')return spread(unseen(bank.filter(q=>q.topic===config.topic)),10);
 if(kind==='errors'){
  const list=new Map();
  for(const {q} of stats.mistakes.filter(x=>!config.id||x.q.id===config.id)){
   const task=q.examVariant?unseen(variants(sub,q.n))[0]:q;
   list.set(task.id,task);
  }
  return [...list.values()].slice(0,10);
 }
 if(kind==='similar'){
  const q=questions.get(config.id);
  return unseen(variants(sub,q.n).filter(o=>o.id!==q.id)).slice(0,1);
 }
 if(kind==='weak'){
  const list=stats.weak.filter(g=>!config.n||g.key===config.n).slice(0,4);
  return list.flatMap(g=>{
   const candidates=unseen(variants(sub,g.key));
   const other=candidates.find(q=>!stats.mistakes.some(x=>x.q===q));
   return other?[other]:candidates.slice(0,1);
  });
 }
 if(kind==='diagnostic'){
  const count=8;
  return Array.from({length:count},(_,i)=>{
   const start=Math.floor(i*subjects[sub].auto/count)+1,end=Math.floor((i+1)*subjects[sub].auto/count);
   return unseen(pool.filter(q=>q.n>=start&&q.n<=end))[0];
  });
 }
 return spread(unseen(pool),kind==='timed'?5:10);
}
function makeSession(sub,kind,config={}){
 const list=plan(sub,kind,config);
 if(!list.length)return null;
 const title=list[0].fipi?fipiTitle(fipiCatalog[list[0].fipi]):modes[kind]+(kind==='exam'?' · вариант '+config.variant:config.topic?' · '+config.topic:config.n?' · № '+config.n:'');
 return {id:Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8),edition,sub,kind,title,started:Date.now(),
  ...(kind==='remedy'&&config.source?{source:config.source}:{}),
  ...(kind==='themeControl'?{topic:config.topic}:{}),
  ...(kind==='daily'?{budget:config.minutes}:{}),
  limit:(controlKinds.includes(kind)?controlMinutes(sub,kind):kind==='exam'?(list[0].fipi?fipiCatalog[list[0].fipi].minutes:subjects[sub].minutes):kind==='timed'?10:0)*60,index:0,
  rows:list.map(q=>({id:q.id,value:'',seconds:0}))};
}
function finish(r){
 if(state.active[r.sub]!==r)return;
 for(const row of r.rows){
  const q=taskForRun(r,row);
  if(q.type!=='manual')row.points=gradeShort(q,row.value);
  else row.points=isAnswered(row)?null:0;
 }
 r.finished=r.expired?r.started+r.limit*1000:Date.now();
 state.runs.unshift(r);delete state.active[r.sub];save();
}
