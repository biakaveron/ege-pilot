const dayMs=86400000;
let weekStart=monday(dayIndex());
function monday(day){
 return day-(new Date(day*dayMs).getUTCDay()+6)%7;
}
function weekRange(start){
 const fmt=d=>new Date(d*dayMs).toLocaleDateString('ru-RU',{timeZone:'UTC',day:'numeric',month:'short',year:'numeric'});
 return fmt(start)+' — '+fmt(start+6);
}
function weekStats(start){
 const subjectsData=Object.fromEntries(names.map(k=>[k,{answered:0,correct:0,pending:0,earned:0,max:0,seconds:0,drills:0,hits:0,writing:0,skills:new Map()}]));
 const days=Array.from({length:7},()=>({count:0,seconds:0})),last=new Map(),fixed=new Set(),newIssues=new Set();
 const graded=[];
 for(const run of state.runs.slice().sort((a,b)=>a.finished-b.finished)){
  const day=dayIndex(run.finished)-start;
  if(day>=7)continue;
  const g=subjectsData[run.sub];
  for(const row of run.rows){
   const q=questions.get(row.id);
   if(day>=0){
    days[day].seconds+=row.seconds;g.seconds+=row.seconds;
    if(isAnswered(row)){g.answered++;days[day].count++;}
    if(row.points==null){g.pending++;continue;}
    g.max+=q.max;g.earned+=row.points;
    if(!isMiss(row))g.correct++;
    if(!g.skills.has(q.n))g.skills.set(q.n,{q,loss:0,guess:0,count:0,earned:0,max:0});
    const skill=g.skills.get(q.n);
    skill.loss+=q.max-row.points;skill.guess+=row.guessed?1:0;skill.count++;skill.earned+=row.points;skill.max+=q.max;
   }
   if(row.points!=null)graded.push({at:run.finished,day,id:row.id,miss:isMiss(row)||row.guessed===true});
  }
 }
 for(const e of state.labLog.slice().reverse()){
  const day=dayIndex(e.at)-start;
  if(day>=7)continue;
  const sub=e.code.split('.')[0];
  if(day>=0){
   const g=subjectsData[sub];
   days[day].seconds+=e.seconds;days[day].count++;g.seconds+=e.seconds;
   g.drills++;g.hits+=e.ok?1:0;
  }
  graded.push({day,at:e.at,id:'lab.'+e.code+'.'+e.index,miss:!e.ok});
 }
 if(typeof expertLog==='function')for(const e of expertLog()){
  const day=dayIndex(e.at)-start;
  if(day>=7)continue;
  if(e.ok!==null)graded.push({day,at:e.at,id:'expert.'+e.id,miss:!e.ok});
  if(day<0)continue;
  const g=subjectsData[e.sub];
  days[day].seconds+=e.seconds;days[day].count++;g.seconds+=e.seconds;
  if(e.ok===null)g.writing++;
  else{g.drills++;g.hits+=Number(e.ok);}
 }
 for(const {id,miss,day} of graded.sort((a,b)=>a.at-b.at)){
  if(day>=0){
   if(miss){if(!last.get(id))newIssues.add(id);fixed.delete(id);}
   else if(last.get(id)){fixed.add(id);newIssues.delete(id);}
  }
  last.set(id,miss);
 }
 return {start,subjectsData,days,seconds:total(days,d=>d.seconds),count:total(days,d=>d.count),active:days.filter(d=>d.count||d.seconds).length,fixed:fixed.size,issues:newIssues.size};
}
function weekTips(w,previous){
 const notes=[],wins=[];
 for(const k of names){
  const g=w.subjectsData[k],prev=previous.subjectsData[k];
  if(!g.max&&!g.drills&&!g.pending)continue;
  const label=subjects[k].name;
  const skills=[...g.skills.values()];
  const worst=skills.filter(x=>x.loss||x.guess).sort((a,b)=>b.loss-a.loss||b.guess-a.guess)[0];
  const better=skills.map(x=>{
   const old=prev.skills.get(x.q.n);
   if(!old||old.count<2||x.count<2)return null;
   const before=Math.round(old.earned/old.max*100),after=Math.round(x.earned/x.max*100);
   return {before,after,q:x.q};
  }).filter(x=>x&&x.after>x.before).sort((a,b)=>(b.after-b.before)-(a.after-a.before))[0];
  if(better)wins.push(`${label} · № ${better.q.n}. Доля баллов выросла с ${better.before}% до ${better.after}% по сравнению с прошлой неделей.`);
  else if(g.correct)wins.push(`${label} · заданий на полный балл — ${g.correct}.`);
  else if(g.hits)wins.push(`${label} · верных ответов в практикуме — ${g.hits}.`);
  if(g.pending)notes.push(`${label} · заверши самопроверку. Осталось оценить заданий — ${g.pending}.`);
  if(worst)notes.push(`${label} · повтори № ${worst.q.n} «${worst.q.skill}». ${worst.loss?'Потеряно баллов — '+worst.loss+'.':'Были ответы наугад.'}`);
  else if(g.hits<g.drills)notes.push(`${label} · вернись к непройденным примерам практикума и повтори их без подсказок.`);
 }
 if(!notes.length)notes.push(w.count?'Для закрепления реши короткий тест на новые темы.':'Начни с диагностики по выбранному предмету.');
 return {notes,wins};
}
function weeklyShortcut(){
 return `<section class="studyStrip"><span class="studyLogo">${icon('progress')}</span><div><b>Отчёт за неделю</b>
 <small>Все предметы · ${weekRange(monday(dayIndex()))}</small></div>${btn('week','Открыть','primary','data-op="open"')}</section>`;
}
function reportText(start){
 const w=weekStats(start),{wins,notes}=weekTips(w,weekStats(start-7));
 return ['Вектор · Итоги недели',weekRange(start),'',
  `Дней с занятиями — ${w.active} из 7. Время — ${duration(w.seconds)}. Ответов — ${w.count}.`,
  `Исправлено — ${w.fixed}. Новых ошибок и догадок — ${w.issues}.`,
  'Ответы по дням · '+w.days.map((d,i)=>['Пн','Вт','Ср','Чт','Пт','Сб','Вс'][i]+' '+d.count).join(', '),'',
  ...names.map(k=>{
   const g=w.subjectsData[k];
   return `${subjects[k].name} · ${duration(g.seconds)}. Ответов в работах — ${g.answered}. ${g.max?'Первичные баллы за проверенное — '+g.earned+' из '+g.max+'.':'Нет оценённых работ.'} Ждут оценки — ${g.pending}. Практикум — верно ${g.hits} из ${g.drills}. Самопроверок второй части — ${g.writing}.`;
  }),'',...(wins.length?['Что получилось',...wins,'']:[]),'Следующая неделя',...notes].join('\n');
}
function weekly(){
 const start=weekStart,w=weekStats(start);
 const {notes,wins}=weekTips(w,weekStats(start-7)),peak=Math.max(1,...w.days.map(d=>d.count));
 const list=arr=>`<ul>${arr.map(t=>`<li>${esc(t)}</li>`).join('')}</ul>`;
 return `<div class="line noPrint">${goBtn('progress','← Прогресс')}<div class="buttons">${btn('week','← Раньше','soft','data-op="prev"')}
 ${btn('week','Позже →','soft','data-op="next" '+(start<monday(dayIndex())?'':'disabled'))}</div></div>
 <div id="weekReport"><h1>Итоги недели</h1><p>${weekRange(start)} · Вектор · ЕГЭ 2027</p>
 <div class="weekCounts">${[[w.active+' / 7','Дней с занятиями'],[duration(w.seconds),'Время занятий'],[w.count,'Ответов'],[w.fixed,'Исправлено'],[w.issues,'Новых ошибок и догадок']].map(([value,label])=>`<div><b>${value}</b><small>${label}</small></div>`).join('')}</div>
 <div class="dayChart">${w.days.map((d,i)=>`<div><b>${d.count}</b><span style="height:${Math.max(3,76*d.count/peak)}px"></span><small>${['Пн','Вт','Ср','Чт','Пт','Сб','Вс'][i]}</small></div>`).join('')}</div>
 <div class="weekSubjects">${names.map(k=>{
 const g=w.subjectsData[k];
 return `<section><h3>${subjects[k].name}</h3>
 <p>${duration(g.seconds)} · ответов в работах — ${g.answered}</p>
 <p>${g.max?`Баллы за проверенное · ${g.earned} из ${g.max}`:'Нет оценённых работ'}${g.pending?' · ждут оценки '+g.pending:''}</p>
 <p>Практикум · верно ${g.hits} из ${g.drills}</p><p>Самопроверок второй части — ${g.writing}</p></section>`;
 }).join('')}</div>
 ${wins.length?`<h2>Что получилось</h2>${list(wins)}`:''}<h2>Следующая неделя</h2>${list(notes)}
 <small>Учтены сданные работы и завершённые упражнения практикума по дню завершения. Время — на экране заданий. Исправление засчитывается за уверенный ответ на то же задание. Пропуски влияют на баллы, но не входят в число ответов. Карточки и письменные упражнения оцениваются самостоятельно.</small></div>
 <div class="buttons noPrint reportActions">${btn('week','Печать / PDF','primary','data-op="print"')}${btn('week','Поделиться','soft','data-op="share"')}${btn('week','Скачать текст','soft','data-op="download"')}</div>
 <small role="status" id="shareStatus" class="noPrint">Для PDF выбери «Сохранить как PDF» в окне печати. В отчёте нет текстов ответов и черновиков.</small>`;
}
async function weeklyAction(d){
 if(['open','prev','next'].includes(d.op)){
  const latest=monday(dayIndex());
  weekStart=d.op==='open'?latest:Math.min(latest,weekStart+(d.op==='prev'?-7:7));
  page='weekly';render();return;
 }
 if(d.op==='print'){window.print();return;}
 const text=reportText(weekStart),status=$('#shareStatus');
 if(d.op==='share'){
  try{
   if(navigator.share){await navigator.share({title:'Вектор · Итоги недели',text});return;}
   await navigator.clipboard.writeText(text);status.textContent='Отчёт скопирован. Его можно вставить в сообщение.';return;
  }catch(e){if(e.name==='AbortError')return;status.textContent='Общий доступ недоступен. Скачай текст отчёта.';return;}
 }
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));
 a.download='vector-week-'+new Date(weekStart*dayMs).toISOString().slice(0,10)+'.txt';
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000);
}
