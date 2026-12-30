// История назначений отделена от факта сдачи. День без запуска приложения
// наследует график последнего снимка, а до первого снимка план неизвестен.
const calISO=day=>new Date(day*dayMs).toISOString().slice(0,10);
const calWeekday=day=>new Date(day*dayMs).getUTCDay();
const calKeys=(v,keys)=>!!v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const calInt=(x,min,max)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const calDate=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\d$/.test(s)&&Number.isFinite(fromDate(s))&&calISO(fromDate(s))===s;
const calButton=(op,text,css='soft',data='')=>btn('calendar',text,css,`data-op="${op}" ${data}`);
let calendarDay=null,parentMonth='',parentRemote=false,parentNotice='';
function validAgenda(s){
 const a=s.agenda;
 return a&&typeof a==='object'&&!Array.isArray(a)&&Object.entries(a).every(([day,p])=>
  calDate(day)&&calKeys(p,['minutes','days','dates','blocks'])&&calKeys(p.dates,studyOrder)&&
  validSchedule({...p,weights:defaultSchedule().weights})&&calKeys(p.blocks,studyOrder)&&
  studyOrder.every(k=>calInt(p.blocks[k],0,240)));
}
function agendaHistory(){
 const entries=Object.entries(state.agenda||{}).map(([iso,p])=>({day:fromDate(iso),p})).sort((a,b)=>b.day-a.day);
 return day=>{
  const entry=entries.find(x=>x.day<=day);
  if(!entry)return null;
  const {p}=entry;
  if(entry.day===day)return p.blocks;
  const eligible=studyOrder.filter(k=>p.days.includes(calWeekday(day))&&(!p.dates[k]||day<=fromDate(p.dates[k])));
  return Object.fromEntries(eligible.map((k,i)=>[k,Math.floor(p.minutes/eligible.length)+(i<p.minutes%eligible.length?1:0)]));
 };
}
function calendarContext(){
 const history=agendaHistory(),now=dayIndex(),stats={},completed=new Map(),missed={},trend={};
 for(const r of state.runs){
  if(r.kind!=='daily'||!r.rows.some(isAnswered))continue;
  const id=dayIndex(r.finished)+r.sub;
  if(!completed.has(id)||r.rows.every(isAnswered))completed.set(id,r);
 }
 const done=(day,sub)=>completed.get(day+sub);
 for(const sub of studyOrder){
  stats[sub]=statistics(sub);
  trend[sub]=state.mocks.filter(m=>m.sub===sub&&fromDate(m.date)<=now).sort((a,b)=>b.date.localeCompare(a.date))[0]?.score;
  missed[sub]=0;
  for(let day=now-14;day<now;day++)if(history(day)?.[sub]&&!done(day,sub)?.rows.every(isAnswered))missed[sub]++;
 }
 return {history,done,now,stats,missed,trend};
}
function calendarPlan(day,ctx=calendarContext()){
 const p=state.schedule,minutes=p.minutes,blocks=[];
 if(!p.days.includes(calWeekday(day)))return {rest:true,blocks,minutes};
 for(const sub of studyOrder){
  const days=p.dates[sub]?fromDate(p.dates[sub])-day:null;
  if(days!==null&&days<0)continue;
  const st=ctx.stats[sub],due=st.repeats.filter(t=>t.due<=day).length;
  const goal=state.goals[sub],gap=goal?Math.max(0,goal-(ctx.trend[sub]??60)):0;
  const missed=ctx.missed[sub],weak=st.weak.length;
  const weight=p.weights[sub]*(1+gap/60)*(1+Math.min(due,5)/5)*(days===null?1:1+30/(days+15))*
   (1+Math.min(weak,5)/10)*(1+Math.min(missed,5)/5);
  const completed=ctx.done(day,sub);
  blocks.push({sub,st,days,weight,due,weak,missed,done:!!completed,partial:!!completed&&!completed.rows.every(isAnswered),minutes:completed?.budget||0});
 }
 blocks.sort((a,b)=>b.weight-a.weight);
 const todo=blocks.filter(b=>!b.done),available=Math.max(0,minutes-total(blocks,b=>b.minutes));
 const base=Math.min(3,Math.floor(available/Math.max(1,todo.length))),sum=total(todo,b=>b.weight);
 let left=available;
 for(const b of todo){
  b.minutes=base+Math.floor((available-base*todo.length)*b.weight/sum);
  left-=b.minutes;
 }
 for(let i=0;i<left&&todo.length;i++)todo[i%todo.length].minutes++;
 for(const b of blocks){
  b.tasks=b.done?[]:dayTasks(b.sub,b.st,b.minutes,day);
  if(day===ctx.now){
   b.draft=state.active[b.sub];
   b.pending=b.st.runs.find(r=>r.rows.some(row=>row.points==null));
  }
 }
 const visible=blocks.filter(b=>b.done||b.tasks.length);
 return {rest:false,blocks:visible,minutes,exhausted:todo.length>0&&available===0,deferred:blocks.length-visible.length};
}
function captureAgenda(force=false){
 const day=dayIndex(),iso=calISO(day),p=state.schedule;
 state.agenda??={};
 if(!force&&state.agenda[iso])return;
 const blocks=Object.fromEntries(studyOrder.map(k=>[k,0]));
 for(const b of calendarPlan(day).blocks)blocks[b.sub]=b.minutes;
 const dates=Object.fromEntries(studyOrder.map(k=>[k,p.dates[k]]));
 state.agenda[iso]={minutes:p.minutes,days:p.days.slice(),dates,blocks};
 save();
}
function calendarDrills(){
 return [...state.labLog.map(e=>({sub:e.code.split('.')[0],at:e.at,seconds:e.seconds,ok:e.ok})),
  ...(typeof expertLog==='function'?expertLog():[])];
}
const calSkill=q=>typeof skillLabel==='function'?skillLabel(q):q.skill;
function calendarPage(){
 const ctx=calendarContext(),now=ctx.now,selected=calendarDay??now,start=monday(selected),drills=calendarDrills();
 const days=Array.from({length:7},(_,i)=>{
  const day=start+i,plan=day>=now?calendarPlan(day,ctx):null;
  const targets=plan?Object.fromEntries(plan.blocks.map(b=>[b.sub,b.minutes])):ctx.history(day);
  const runs=state.runs.filter(r=>dayIndex(r.finished)===day),practice=drills.filter(e=>dayIndex(e.at)===day);
  return {day,plan,targets,runs,practice};
 });
 const goals=studyOrder.map(sub=>{
  const planned=days.filter(d=>d.targets?.[sub]),full=planned.filter(d=>ctx.done(d.day,sub)?.rows.every(isAnswered)).length;
  const partial=planned.filter(d=>ctx.done(d.day,sub)).length-full;
  return `<div>${smallIcon(sub)}<b>${subjects[sub].name}</b>
   <strong>${full} из ${planned.length}</strong><small>Блоков полностью · план ${total(planned,d=>d.targets[sub])} мин${partial?' · частично '+partial:''}</small>
   <progress value="${full}" max="${planned.length||1}"></progress></div>`;
 }).join('');
 const rows=days.map(({day,plan,targets,runs,practice})=>{
  const exams=studyOrder.filter(k=>state.schedule.dates[k]===calISO(day));
  const title=['Вс','Пн','Вт','Ср','Чт','Пт','Сб'][calWeekday(day)]+', '+dayText(day);
  const blocks=(plan?.blocks||[]).map(b=>{
   const {sub,minutes,days,missed,weak,due,tasks,done,draft,pending}=b;
   const why=[days===null?'':days?'до экзамена '+days+' дн.':'день экзамена',due?'к повторению '+due:'',weak?'слабых номеров '+weak:'',missed?'пропуски и неполные блоки за 14 дней · '+missed:''].filter(Boolean).join(' · ');
   const label=draft?'Продолжить работу':pending?'Оценить':done?'':'Начать';
   const taskList=tasks.map(q=>`<li>№ ${q.n} · ${esc(calSkill(q))} · ${estimatedMinutes(q)} мин</li>`).join('');
   return `<div class="blockRow">${smallIcon(sub)}<div><b>${subjects[sub].name}</b><span>${minutes} мин</span>
    ${done?'<small>'+ (ctx.done(day,sub).rows.every(isAnswered)?'Выполнено':'Сдано частично')+'</small>':
    `<details><summary>${esc(calSkill(tasks[0]))} · заданий ${tasks.length}</summary><ul>${taskList}</ul></details>`}
    ${why?'<small>'+why+'</small>':''}</div>
    ${day===now&&label?btn('dayBlock',label,'primary',`data-subject="${sub}"`):''}</div>`;
  }).join('');
  const actual=runs.map(r=>`<div class="calActual">${runBtn(r,subjects[r.sub].name+' · '+esc(modes[r.kind]))}
   <small>Ответов ${r.rows.filter(isAnswered).length} из ${r.rows.length} · ${duration(total(r.rows,row=>row.seconds))}</small></div>`).join('');
  const extra=studyOrder.map(k=>{
   const list=practice.filter(e=>e.sub===k);
   return list.length?`<small>${subjects[k].name} · упражнений ${list.length} · ${duration(total(list,e=>e.seconds))}</small>`:'';
  }).join('');
  const past=day<now&&targets?studyOrder.filter(k=>targets[k]).map(k=>{
   const r=ctx.done(day,k);
   return subjects[k].name+' · '+(r?r.rows.every(isAnswered)?'выполнено':'частично':'пропуск');
  }).join(' / '):'';
  return `<article class="calDay ${day===now?'calNow':''}" ${day===now?'aria-current="date"':''}>
   <div class="line"><h3>${title}${day===now?' · Сегодня':''}</h3>
   ${exams.length?'<b>Экзамен · '+exams.map(k=>subjects[k].name).join(', ')+'</b>':''}</div>
   ${past?'<small>'+past+'</small>':''}${blocks}${blocks||past?'':empty(!targets?'План не записан':!plan||plan.rest?'Выходной':plan.deferred?'Нет заданий в пределах лимита':'Подготовка завершена')}
   ${actual}${extra}</article>`;
 }).join('');
 return `<div class="line calNav"><div class="buttons">${calButton('back','← Неделя')}${calButton('today','Сегодня')}${calButton('ahead','Неделя →')}</div>
  <label>Перейти к дате<input type="date" id="calendarDate" value="${calISO(selected)}" min="0001-01-08" max="9999-12-24"></label></div>
  ${panel('Цели недели',`<p>${weekRange(start)}</p><div class="calGoals">${goals}</div>
   <p class="quiet">Полный блок — занятие по плану с ответами на все задания. Пропущенные дни учитываем по последнему расписанию, до первого сохранения план неизвестен. Время ориентировочное.</p>
   <div class="buttons">${studyOrder.filter(k=>state.schedule.dates[k]).map(k=>calButton('exam',subjects[k].name+' · '+dayText(fromDate(state.schedule.dates[k])),'soft',`data-subject="${k}"`)).join('')}</div>`,goBtn('settings','Изменить план'))}
  <p>План меняется с учётом приоритета, цели, ошибок, повторений, пропусков и близости экзамена. После сдачи работы задания на будущие дни могут измениться.</p>
  ${rows}<div class="buttons">${goBtn('parent','Отчёт для родителей','soft')}${goBtn('progress','Мой прогресс')}</div>`;
}

// Формат отчёта содержит только агрегаты. Названия навыков берём из встроенного
// справочника и при чтении снова сверяем с ним. Произвольных текстовых полей нет.
const parentKey='vector-ege-parent-v1';
const calMonth=day=>calISO(day).slice(0,7);
const monthStart=month=>fromDate(month+'-01');
const nextMonth=month=>monthStart(calMonth(monthStart(month)+31));
const parentCounters=['seconds','answered','blank','pending','guessed','manual','auto','full','controls','drills','hits','ungraded'];
function parentLabels(sub){
 const labels=new Set();
 for(const q of builtins.values())if(q.sub===sub)labels.add(calSkill(q));
 for(let n=1;n<=subjects[sub].count;n++)labels.add('№ '+n);
 return labels;
}
function reportPeriod(sub,start,end,ctx,drills,labels){
 const g=Object.fromEntries(parentCounters.map(k=>[k,0]));
 const active=new Set(),skills=new Map(),school=new Map();
 Object.assign(g,{planned:[],done:[],partial:[],reasons:reasons.map(()=>0)});
 for(let d=start;d<=end;d++){
  if(!ctx.history(d)?.[sub])continue;
  const n=d-start+1,r=ctx.done(d,sub);
  g.planned.push(n);
  if(r)(r.rows.every(isAnswered)?g.done:g.partial).push(n);
 }
 for(const m of state.mocks){
  const day=fromDate(m.date);
  if(m.sub===sub&&day>=start&&day<=end&&!school.has(day))school.set(day,m.score);
 }
 for(const r of state.runs){
  const day=dayIndex(r.finished);
  if(r.sub!==sub||day<start||day>end)continue;
  if(isControl(r))g.controls++;
  for(const row of r.rows){
   const q=taskForRun(r,row),answered=isAnswered(row);
   g.seconds+=row.seconds;
   if(answered){
    active.add(day-start+1);g.answered++;
    if(row.guessed)g.guessed++;
    if(q.type==='manual')g.manual++;
    else if(!row.guessed){
     g.auto++;
     if(row.points===q.max)g.full++;
    }
   }else g.blank++;
   if(row.points==null){g.pending++;continue;}
   if(row.points<q.max&&reasons.includes(row.reason))g.reasons[reasons.indexOf(row.reason)]++;
   const name=calSkill(q),label=labels.has(name)?name:'№ '+q.n;
   if(!skills.has(label))skills.set(label,{label,count:0,earned:0,max:0,misses:0});
   const skill=skills.get(label);
   skill.count++;skill.earned+=row.points;skill.max+=q.max;
   if(row.points<q.max)skill.misses++;
  }
 }
 for(const e of drills){
  const day=dayIndex(e.at);
  if(e.sub!==sub||day<start||day>end)continue;
  active.add(day-start+1);g.drills++;g.seconds+=e.seconds;
  if(e.ok===true)g.hits++;
  if(e.ok==null)g.ungraded++;
 }
 g.seconds=Math.round(g.seconds);
 g.days=[...active].sort((a,b)=>a-b);
 g.school=[...school].sort((a,b)=>a[0]-b[0]).map(([d,score])=>({day:d-start+1,score}));
 g.skills=[...skills.values()].sort((a,b)=>(b.max-b.earned)-(a.max-a.earned)||b.count-a.count);
 return g;
}
function parentReport(month){
 const ctx=calendarContext(),start=monthStart(month),end=Math.min(ctx.now,nextMonth(month)-1);
 const through=end-start+1,prev=monthStart(calMonth(start-1)),drills=calendarDrills();
 const data={};
 for(const sub of studyOrder){
  const labels=parentLabels(sub);
  data[sub]={goal:state.goals[sub]??null,current:reportPeriod(sub,start,end,ctx,drills,labels),
   previous:reportPeriod(sub,prev,Math.min(start-1,prev+through-1),ctx,drills,labels)};
 }
 return {format:'vector-parent-1',month,through,data};
}
function validParentReport(report){
 if(!calKeys(report,['format','month','through','data'])||report.format!=='vector-parent-1'||
  typeof report.month!=='string'||!calDate(report.month+'-01')||report.month<'1900-01'||report.month>'9998-12'||
  !calInt(report.through,1,nextMonth(report.month)-monthStart(report.month))||!calKeys(report.data,studyOrder))return false;
 const start=monthStart(report.month),prevDays=start-monthStart(calMonth(start-1));
 function period(g,limit,labels){
  if(!calKeys(g,[...parentCounters,'days','planned','done','partial','reasons','skills','school'])||
   parentCounters.some(k=>!calInt(g[k],0,1e9)))return false;
  const ordered=a=>Array.isArray(a)&&a.length<=limit&&a.every((d,i)=>calInt(d,1,limit)&&(!i||a[i-1]<d));
  if(![g.days,g.planned,g.done,g.partial].every(ordered)||
   ![...g.done,...g.partial].every(d=>g.planned.includes(d)&&g.days.includes(d))||g.done.some(d=>g.partial.includes(d))||
   g.days.length>g.answered+g.drills||(!g.days.length&&g.answered+g.drills>0)||
   g.full>g.auto||g.auto+g.manual>g.answered||g.guessed>g.answered-g.auto||g.answered-g.manual-g.auto>g.guessed||
   g.pending>g.manual||g.hits+g.ungraded>g.drills||g.controls>g.answered+g.blank)return false;
  if(!Array.isArray(g.school)||!g.school.every(m=>calKeys(m,['day','score'])&&validScore(m.score))||
   !ordered(g.school.map(m=>m.day)))return false;
  if(!Array.isArray(g.skills)||g.skills.length>labels.size||!g.skills.every(x=>
   calKeys(x,['label','count','earned','max','misses'])&&labels.has(x.label)&&calInt(x.count,1,1e9)&&
   calInt(x.max,x.count,x.count*100)&&calInt(x.earned,0,x.max)&&calInt(x.misses,0,Math.min(x.count,x.max-x.earned))&&
   (x.earned===x.max)===(x.misses===0))||new Set(g.skills.map(x=>x.label)).size!==g.skills.length||
   total(g.skills,x=>x.count)!==g.answered+g.blank-g.pending)return false;
  return Array.isArray(g.reasons)&&g.reasons.length===reasons.length&&g.reasons.every(x=>calInt(x,0,1e9))&&
   total(g.reasons,x=>x)<=total(g.skills,x=>x.misses);
 }
 return studyOrder.every(sub=>{
  const item=report.data[sub],labels=parentLabels(sub);
  return calKeys(item,['goal','current','previous'])&&(item.goal===null||calInt(item.goal,1,100))&&
   period(item.current,report.through,labels)&&period(item.previous,Math.min(report.through,prevDays),labels);
 });
}
function storedParent(){
 try{
  const raw=localStorage.getItem(parentKey);
  if(!raw||raw.length>512000)return null;
  const report=JSON.parse(raw);
  return validParentReport(report)?report:null;
 }catch{return null;}
}
function parentSubject(sub,item){
 const {goal,current:g,previous:p}=item;
 const pct=a=>a.skills.length?Math.round(100*total(a.skills,x=>x.earned)/total(a.skills,x=>x.max))+'%':'—';
 const last=g.school.at(-1),before=p.school.at(-1),gap=last&&goal?goal-last.score:null;
 const difference=last&&before?last.score-before.score:null;
 const trend=difference===null?'':` · изменение ${difference>0?'+':''}${difference}`;
 const lead=g.skills.find(x=>x.misses),advice=[];
 if(!g.days.length)advice.push('Начать с короткой диагностики и договориться об удобных днях занятий.');
 if(g.pending)advice.push('Завершить проверку развёрнутых ответов.');
 if(lead)advice.push('Разобрать ошибки по навыку «'+esc(lead.label)+'» и решить похожее задание без подсказки.');
 if(g.guessed)advice.push('Повторить ответы наугад и объяснить ход решения.');
 if(g.done.length<g.planned.length)advice.push('Обсудить, удобно ли заниматься по расписанию. При необходимости сократить дневную нагрузку.');
 if(!last)advice.push('Добавить результат следующего школьного пробника для сравнения с целью.');
 if(!advice.length)advice.push('Закрепить результат на новом варианте с ограничением времени.');
 const issues=g.reasons.map((n,i)=>n?reasons[i]+' · '+n:'').filter(Boolean);
 return panel(subjects[sub].name,`
  <div class="calSchool"><b>Школьный пробник · ${last?last.score+' из 100':'нет результата за период'}</b>
  <small>Цель · ${goal??'не задана'}${gap===null?'':gap>0?' · осталось '+gap: ' · достигнута'}${trend}</small>
  ${g.school.length?'<p>'+g.school.map(m=>m.day+'-е число — '+m.score).join(' / ')+'</p>':''}</div>
  <div class="calCompare">${[['Показатель','Сейчас','Ранее'],['Дней с занятиями',g.days.length,p.days.length],['Время',duration(g.seconds),duration(p.seconds)],['Ответов в работах',g.answered,p.answered],['Доля первичных баллов',pct(g),pct(p)],['Школьный пробник',last?.score??'—',before?.score??'—'],['Полных блоков по плану',g.done.length+' / '+g.planned.length,p.done.length+' / '+p.planned.length]].map(row=>'<div>'+row.map(x=>'<span>'+x+'</span>').join('')+'</div>').join('')}</div>
  <p>Короткие ответы без отметки «наугад» · полный балл за ${g.full} из ${g.auto}. Ответов наугад во всех работах — ${g.guessed}. Пропусков заданий — ${g.blank}.</p>
  <details><summary>Навыки, ошибки и регулярность</summary>
  <p>Дни с ответами · ${g.days.join(', ')||'нет'}. Частичных блоков — ${g.partial.length}. Не начато или сдано пустыми — ${g.planned.length-g.partial.length-g.done.length}.</p>
  <p>Контрольных — ${g.controls}. Развёрнутых ответов — ${g.manual}, ждут оценки — ${g.pending}. Упражнений вне работ — ${g.drills}, верно — ${g.hits}, без оценки — ${g.ungraded}.</p>
  ${issues.length?'<p>Отмеченные причины · '+issues.join(', ')+'</p>':''}
  ${g.skills.map(x=>`<div class="calSkill"><b>${esc(x.label)}</b><small>Первичные баллы · ${x.earned} из ${x.max} · потери в ${x.misses} из ${x.count} заданий</small><progress max="${x.max}" value="${x.earned}"></progress></div>`).join('')||empty('Пока нет проверенных заданий.')}
  </details><h3>Как помочь</h3><ul>${advice.map(t=>'<li>'+t+'</li>').join('')}</ul>`,smallIcon(sub));
}

function calendarPeriod(month,through){
 const suffix=new Date(month+'-01T00:00:00Z').toLocaleDateString('ru-RU',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).replace(/^1 /,'');
 return (through===1?'1':'1–'+through)+' '+suffix;
}
function parentPage(){
 const stored=storedParent(),month=parentMonth||calMonth(dayIndex());
 const report=parentRemote?stored:parentReport(month);
 const tools=`<div class="buttons noPrint">${calButton('local','Мои итоги',parentRemote?'soft':'primary')}
  ${stored?calButton('remote','Полученный отчёт',parentRemote?'primary':'soft'):''}
  ${calButton('import','Открыть файл JSON')}<input hidden type="file" id="parentFile" accept=".json,application/json">
  ${stored?calButton('remove','Удалить полученный файл','link'):''}</div>
  <small role="status" id="parentStatus">${esc(parentNotice)}</small>`;
 if(!report)return tools+empty('Не удалось открыть сохранённый отчёт. Загрузите файл ещё раз.');
 const {data,through}=report,groups=studyOrder.map(k=>data[k].current);
 const prev=calMonth(monthStart(report.month)-1),prevLength=monthStart(report.month)-monthStart(prev);
 const active=new Set(groups.flatMap(g=>g.days)),planned=total(groups,g=>g.planned.length),complete=total(groups,g=>g.done.length);
 return tools+`<div class="calParent">${parentRemote?'<p class="calSchool"><b>Режим просмотра · полученный отчёт</b><br>Это отдельная копия на этом устройстве. Данные ученика не меняются.</p>':
  `<div class="line noPrint calNav"><label>Месяц<input type="month" id="parentMonth" min="1900-01" max="${calMonth(dayIndex())}" value="${month}"></label>
  <div class="buttons">${calButton('download','Скачать JSON','primary')}${calButton('share','Поделиться')}</div></div>
  <small>В файле только сводка за два периода и текущие цели. Ответы, тексты заданий, заметки и черновики не передаются. Полученный файл хранится отдельно до замены или удаления.</small>`}
  <h2>Итоги за ${calendarPeriod(report.month,through)}</h2>
  <p>Для сравнения взят период ${calendarPeriod(prev,Math.min(through,prevLength))}. Учтены сданные работы и завершённые упражнения по дню завершения.</p>
  <div class="calGoals"><div><strong>${active.size} из ${through}</strong><small>Дней с ответами</small></div>
  <div><strong>${duration(total(groups,g=>g.seconds))}</strong><small>Время занятий</small></div>
  <div><strong>${planned?complete+' из '+planned:'—'}</strong><small>Полных блоков по плану</small></div></div>
  <div class="calRibbon" aria-label="Дни занятий">${Array.from({length:through},(_,i)=>`<span class="${active.has(i+1)?'studied':''}" title="${active.has(i+1)?'Были ответы':'Нет ответов'}">${i+1}</span>`).join('')}</div>
  <small>Цветом отмечены дни с ответами. Полный блок — все задания по плану получили ответ. Дни до первого сохранения расписания в план не входят. Пропущенные дни учитываем по последнему расписанию.</small>
  <p>С целью сравниваем только внесённые школьные пробники, берём последний результат за день. Цели указаны на момент создания отчёта. Процент первичных баллов зависит от набора заданий, включает пропуски и самопроверку, исключает ответы без оценки.</p>
  <p>Самостоятельность нельзя проверить автоматически. Короткие ответы без отметки «наугад» дают лишь ориентир. Ученик сам отмечает догадки и оценивает развёрнутые решения.</p>
  ${studyOrder.map(k=>parentSubject(k,data[k])).join('')}</div>`;
}
async function calendarInput(el){
 if(el.id==='calendarDate'){
  if(calDate(el.value)&&el.value>='0001-01-08'&&el.value<='9999-12-24')calendarDay=fromDate(el.value);
 }else if(el.id==='parentMonth'){
  if(calDate(el.value+'-01')&&el.value>='1900-01'&&el.value<=calMonth(dayIndex()))parentMonth=el.value;
 }else if(el.id==='parentFile'){
  const file=el.files[0];if(!file)return;
  el.value='';
  try{
   if(file.size>512000)throw Error();
   const report=JSON.parse(await file.text());
   if(!validParentReport(report))throw Error();
   if(storedParent()&&!confirm('Заменить прошлый полученный отчёт? Данные ученика сохранятся.'))return;
   localStorage.setItem(parentKey,JSON.stringify(report));parentRemote=true;parentNotice='Отчёт открыт.';
  }catch{parentNotice='Не удалось открыть отчёт. Проверьте формат JSON и свободное место в браузере.';}
 }else return;
 render(true);
}
async function calendarAction(d){
 parentNotice='';
 if(d.op==='import'){$('#parentFile').click();return;}
 if(d.op==='remote')parentRemote=true;
 if(d.op==='local')parentRemote=false;
 if(d.op==='remove'&&confirm('Удалить полученный отчёт с этого устройства?')){
  try{localStorage.removeItem(parentKey);parentRemote=false;}catch{parentNotice='Не удалось удалить отчёт.';}
 }
 if(d.op==='back'||d.op==='ahead')calendarDay=Math.min(fromDate('9999-12-24'),Math.max(fromDate('0001-01-08'),(calendarDay??dayIndex())+(d.op==='back'?-7:7)));
 if(d.op==='today')calendarDay=null;
 if(d.op==='exam'&&knownSub(d.subject)&&state.schedule.dates[d.subject])calendarDay=fromDate(state.schedule.dates[d.subject]);
 if(['download','share'].includes(d.op)&&!parentRemote){
  const report=parentReport(parentMonth||calMonth(dayIndex())),name='vector-parent-'+report.month+'.json';
  const blob=new Blob([JSON.stringify(report)],{type:'application/json'});
  if(d.op==='share'){
   try{
    const files=[new File([blob],name,{type:blob.type})];
    if(navigator.share&&(!navigator.canShare||navigator.canShare({files}))){
     await navigator.share({files,title:'Вектор · Итоги месяца'});return;
    }
   }catch(e){if(e.name==='AbortError')return;}
   parentNotice='Передача файлов недоступна. Скачанный JSON можно отправить вручную.';
  }
  const link=document.createElement('a');link.download=name;link.href=URL.createObjectURL(blob);
  link.click();setTimeout(()=>URL.revokeObjectURL(link.href),10000);
 }
 render(true);
}
