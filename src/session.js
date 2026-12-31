let tickAt=0;
const clockLeft=r=>Math.max(0,Math.ceil((r.started+r.limit*1000-Date.now())/1000));
function accrue(){
 const end=Date.now();
 if(page==='test'&&tickAt&&current===state.active[state.sub]){
  const r=current,until=r.limit?Math.min(end,r.started+r.limit*1000):end;
  r.rows[r.index].seconds+=Math.max(0,until-tickAt)/1000;
 }
 tickAt=document.hidden?0:end;
}
function expire(){
 const expired=Object.values(state.active).filter(r=>r.limit&&!clockLeft(r));
 if(!expired.length)return false;
 accrue();
 for(const r of expired){r.expired=true;finish(r);}
 if(page==='test'&&expired.includes(current)){
  page='review';filter='all';render();return true;
 }
 if(['home','practice','mistakes','exams','progress','controls','skills','calendar','parent'].includes(page))render();
 if(page==='weekly')render(true);
 return false;
}
function launch(kind,config){
 const sub=state.sub,r=makeSession(sub,kind,config);
 if(!r){alert('Нет подходящих заданий. Проверь выбранную тему или период.');return;}
 if(state.active[sub]&&!confirm('Уже есть незаконченная работа по этому предмету. Удалить её ответы и начать новую?'))return;
 expire();
 r.started=Date.now();state.active[sub]=r;save();openTest();
}
function openTest(){
 current=state.active[state.sub];page='test';tickAt=Date.now();render();
}
function taskText(q,showAll=false){
 if(q.fipi)return paperHint(q,showAll);
 const figure=q.figure&&builtins.get(q.id)===q?`<button type="button" class="taskFigure" data-act="zoom" aria-haspopup="dialog">${q.figure}<span>Увеличить рисунок ↗</span></button>`:'';
 const options=q.options&&(showAll||q.type!=='set')?`<ol>${q.options.map(t=>`<li>${esc(t)}</li>`).join('')}</ol>`:'';
 const long=q.passage?.length>900;
 return (q.passage?`<details open class="passage"><summary>Текст к заданию</summary>${long?btn('toQuestion','К заданию ↓','link'):''}<article>${esc(q.passage)}</article>${long?btn('toPassage','К началу текста ↑','link'):''}</details>`:'')+
 `<article class="prompt" tabindex="-1">${esc(q.prompt)}</article>${figure}${options}`;
}
function enlargeFigure(b){
 const dialog=document.createElement('dialog');
 dialog.className='largeFigure';
 dialog.setAttribute('aria-label','Увеличенный рисунок');
 dialog.innerHTML='<form method="dialog"><button autofocus>Закрыть ×</button></form><div tabindex="0"></div>';
 dialog.querySelector('div').append(b.querySelector('svg').cloneNode(true));
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});
 $('#app').append(dialog);
 dialog.showModal();
}
function archiveNote(r){
 return r.edition?'':'<p class="archive">Архив 1.6 · Сохранены прежние условия и полученные баллы. Для новой тренировки открой обновлённый вариант.</p>';
}
function correction(q,row){
 if(!q.archived||row.points==null||!isAnswered(row))return '';
 const now=q.type==='manual'?evaluateManual(q,row.marks,row.invalid):gradeShort(q,row.value);
 return row.points===now?'':`<p class="archive">По прежней проверке — ${row.points} б. ${now===null?'Проверь решение по уточнённым критериям.':'По исправленной проверке — '+now+' б.'}</p>`;
}
function answerUI(q,row){
 if(q.type==='manual')return `<label>Свой ответ<textarea id="answer" rows="7" placeholder="Запиши решение или выполни задание на бумаге">${esc(row.value)}</textarea></label>
 ${q.sub==='russian'?`<small id="words">Примерно слов — ${countWords(row.value)}. Проверь объём самостоятельно.</small>`:''}
 <label class="paper"><input type="checkbox" id="paper" ${row.paper?'checked':''}> Решил на бумаге</label><small>После сдачи оцени решение по критериям.</small>`;
 if(q.type==='set'&&q.options)return `<div class="answers">${q.options.map((t,i)=>{
 const active=row.value.includes(String(i+1));
 return `<label><input type="checkbox" name="choice" value="${i+1}" ${active?'checked':''}><strong>${i+1}</strong>${esc(t)}</label>`;
 }).join('')}</div>`;
 const help=q.sub==='russian'&&q.n===26?'Номер или номера слитно либо через пробел':q.type==='number'?'Число, можно с запятой или точкой':q.type==='text'?'Ответ словом или фразой':q.type==='sequence'?'Цифры в нужном порядке':/\s/.test(q.answer)?'Номера через пробел':'Цифры без пробелов';
 return `<label>Твой ответ<input type="text" id="answer" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${help}" value="${esc(row.value)}"></label>`;
}
function feedback(q,row){
 if(correction(q,row))return correction(q,row)+feedback(q,{...row,points:gradeShort(q,row.value)});
 return `<div class="feedback ${isMiss(row)?'miss':''}"><b>${isMiss(row)?row.points?'Частично верно':'Пока неверно':'Верно'} · ${row.points} из ${q.max}</b>
 <p>Твой ответ — ${esc(row.value)||'пропуск'}. Правильный ответ — <b>${esc(q.answer)}</b></p><article>${esc(q.explain)}</article></div>${relatedTheory(q)}`;
}
function test(){
 const r=current,i=r.index,row=r.rows[i],q=taskForRun(r,row);
 const instant=!checkpoint(r)&&!['diagnostic','timed'].includes(r.kind)&&q.type!=='manual';
 return `<div class="line testBar ${r.limit?'sticky':''}"><div>${goBtn('home','← К обзору')}<h2 class="testTitle">${subjects[r.sub].name} · ${esc(r.title)}</h2></div>
 ${r.limit?`<div class="clockBox"><b id="timer">${duration(clockLeft(r))}</b><small role="status" id="clockNote"></small></div>`:'<small>Без таймера</small>'}</div>
 <div class="steps">${r.rows.map((v,j)=>btn('jump',j+1,(i===j?'here ': '')+(isAnswered(v)?'filled ':'')+(v.flagged?'flagged':''),`data-i="${j}" aria-label="Задание ${j+1}${v.flagged?', отмечено':''}"`)).join('')}</div>
 ${archiveNote(r)}${checkpoint(r)?examControls(r,row):''}
 <section class="panel"><div class="line"><h2>Задание № ${paperNumber(q)}</h2><small>${checkpoint(r)?'':levels[q.level]+' · '}${i+1} из ${r.rows.length} · до ${q.max} б.</small></div>
 ${r.kind==='remedy'?skillLesson(r,q):''}${taskText(q,row.locked)}${row.locked?feedback(q,row):answerUI(q,row)}
 ${checkpoint(r)?scratchpad(row):''}
 ${row.locked?(row.guessed?'<small>Ответ наугад · вернёмся к этому навыку</small>':''):`<label class="paper guess"><input type="checkbox" id="guess" ${row.guessed?'checked':''}>Ответил наугад</label>`}
 <div class="buttons controls">${i?btn('jump','Назад','soft',`data-i="${i-1}"`):''}
 ${instant&&!row.locked?btn('check','Проверить','primary',isAnswered(row)?'':'disabled'):''}
 ${i<r.rows.length-1?btn('jump','Далее '+icon('arrow'),instant&&!row.locked?'soft':'primary',`data-i="${i+1}"`):btn('finish','Сдать работу','primary')}</div></section>
 <div class="line"><small>${r.limit?'Таймер идёт и после выхода.':'Можно выйти и продолжить позже.'}</small>${i<r.rows.length-1?btn('finish','Завершить досрочно','link'):''}</div>`;
}
function marksUI(q,row,i){
 const ru=q.sub==='russian',oldRu=ru&&q.fipi&&q.examVariant<2026;
 return `<div class="criteria"><h3>Самопроверка</h3>
 ${oldRu?`<p>Проверь требования к объёму по демоверсии ${q.examVariant} года. ${q.examVariant<2025?'При нуле за К1 обнуляются К2–К4. При нуле за К3 обнуляется К4.':'При нуле за К1 обнуляются К2 и К3.'} В поле ответа примерно ${countWords(row.value)} слов.</p><label class="paper"><input type="checkbox" data-invalid="${i}" ${row.invalid?'checked':''}>Работа целиком оценивается в 0 баллов по правилам этого года</label>`:ru?`<p>Примерно слов в поле ответа — ${countWords(row.value)}. Подсчитай собственные слова по правилам экзамена, включая написанное на бумаге. Если К1 равен нулю, К2 и К3 тоже дают ноль.</p>
 <p>При подсчёте слов исключи полностью переписанные из задания сведения об авторе и формулировку проблемы. Для К3 нужен пример из жизни, чтения или истории и культуры. Проверь его смысл, факты и соблюдение этических норм. Примеры из игр, комиксов, манги, аниме и фанфиков не засчитываются.</p>
 <label class="paper"><input type="checkbox" data-invalid="${i}" ${row.invalid?'checked':''}>Менее 150 слов, нет опоры на исходный текст или вся работа сводится к переписыванию либо пересказу без комментария. За всё сочинение 0 баллов.</label>`:''}
 ${q.sub==='math'&&q.n===16&&(!q.fipi||q.examVariant===2027)?'<p>Без обоснованной математической модели за один числовой ответ балл не начисляется.</p>':''}
 ${q.sub==='math'&&q.n===19&&!q.fipi?'<p>За пункт «в» можно получить 0 или 2 балла. Нужно полное обоснование.</p>':''}
 ${q.fipi==='ru2023'?'<p>За К6 можно получить 2 балла только при 2 баллах за К10. Если снизишь К10, проверь оценку К6.</p>':''}
 ${q.criteria.map(([title,max],j)=>{
 const disabled=row.invalid||excludedCriterion(q,row.marks,j);
 return `<label class="criterion"><span>${esc(title)}</span><select data-mark="${j}" data-i="${i}" ${disabled?'disabled':''}>
 <option value="">—</option>${Array.from({length:max+1},(_,v)=>v).filter(v=>validMark(q,j,v,row.marks)).map(v=>`<option value="${v}" ${(disabled?0:row.marks?.[j])===v?'selected':''}>${v} / ${max}</option>`).join('')}</select></label>`;
 }).join('')}
 <strong>${row.points==null?'Выбери баллы по каждому критерию':'Самооценка · '+row.points+' из '+q.max}</strong>
 ${reviewService.enabled&&row.value.trim()?`<div>${btn('external','Отправить ответ на внешнюю проверку','soft',`data-i="${i}"`)}<article role="status"></article></div>`:''}</div>`;
}
function reviewItem(r,row,i,open){
 const q=taskForRun(r,row),miss=isMiss(row),pending=row.points==null,manual=q.type==='manual';
 return `<details class="result" data-index="${i}" ${open?'open':''}><summary><span>№ ${paperNumber(q)} · ${esc(q.skill)}</span><span class="tag ${pending?'wait':miss?'bad':''}">${pending?'Оценить':row.points+' / '+q.max}</span></summary>
 <div class="resultBody">${row.guessed?'<p class="tag wait">Ответ наугад учтён в баллах и добавлен в повторение.</p>':''}${taskText(q,true)}
 <div class="feedback ${miss?'miss':''}"><b>Твой ответ · ${duration(row.seconds)}</b><article>${esc(row.value)}${row.paper?' (на бумаге)':isAnswered(row)?'':'Пропуск'}</article>
 <b>${manual?(q.fipi?'Как проверить':'Разбор решения'):'Правильный ответ — '+esc([q.answer,...(q.aliases||[])].join(' или '))}</b><article>${esc(q.explain)}</article></div>
 ${correction(q,row)}<small>${q.fipi?'Ориентировочная оценка · '+q.examVariant:'Уровень номера по ФИПИ · '+examLevel(q.sub,q.n)}</small>
 ${manual&&isAnswered(row)?marksUI(q,row,i):''}
 ${row.scratch?`<details class="scratch"><summary>Мой черновик</summary><article>${esc(row.scratch)}</article></details>`:''}
 ${relatedTheory(q)}
 ${miss?`<div class="two"><label>Причина ошибки<select data-reason="${i}"><option value="">Выбери причину</option>${reasons.map(t=>`<option ${row.reason===t?'selected':''}>${t}</option>`).join('')}</select></label>
 <label>Что запомнить<input data-note="${i}" value="${esc(row.note)}" placeholder="Короткая заметка"></label></div>`:''}
 ${startBtn('similar','Похожее задание '+icon('arrow'),'soft',`data-id="${q.id}"`)}</div></details>`;
}
function review(target){
 const r=current,s=score(r);
 const losses=new Map();
 for(const row of r.rows.filter(row=>isMiss(row)||row.guessed&&row.points!=null)){
  const q=taskForRun(r,row);
  if(!losses.has(q.n))losses.set(q.n,{q,loss:0});
  losses.get(q.n).loss+=q.max-row.points;
 }
 const focus=[...losses.values()].sort((a,b)=>b.loss-a.loss)[0];
 const advice=s.pending?btn('filter','Перейти к самопроверке','soft','data-filter="pending"'):
  focus?`<div class="item"><div><b>Стоит повторить · № ${paperNumber(focus.q)}</b><small>${esc(focus.q.skill)}. ${focus.loss?'Потеря баллов в этой работе — '+focus.loss+'.':'Верный ответ наугад. Проверь себя ещё раз.'}</small></div>
  ${startBtn('similar','Решить похожее','soft',`data-id="${focus.q.id}"`)}</div>`:'';
 return `<div class="line">${goBtn('progress','← Все результаты')}${goBtn('home','К обзору')}</div>
 <h1>${esc(r.title)}</h1><p>${subjects[r.sub].name} · ${showDate(r.finished)}${r.expired?' · время истекло':''}</p>${archiveNote(r)}
 <section class="panel"><div class="line"><div><h2>${s.graded?s.earned+' из '+s.graded+' первичных баллов':'Оцени решение по критериям'}</h2>${s.pending?`<p>Пока учтены только проверенные задания. Максимум за всю работу — ${s.max}. Ждут оценки — ${s.pending}.</p>`:''}</div>
 <strong class="big">${s.pct==null?'—':s.pct+'%'}</strong></div>
 <progress value="${s.earned}" max="${s.graded||1}"></progress>
 <p>Полностью верно — ${s.correct}. С потерей баллов — ${s.missed}. Самопроверка — ${s.self}. Наугад — ${r.rows.filter(row=>row.guessed).length}.</p>
 <small>Процент от проверенной части работы. Для сравнения с целью используй результат школьного пробника по шкале до 100.</small>
 ${advice?`<div class="nextStep">${advice}</div>`:''}</section>
 ${checkpoint(r)?skillReview(r)+examReport(r):''}
 <div class="line heading"><h2>Разбор</h2>${goBtn('mistakes','Журнал ошибок')}</div>
 <div class="tabs">${[['all','Все'],['missed','Ошибки · '+s.missed],['pending','Оценить · '+s.pending]].map(([k,t])=>btn('filter',t,k===filter?'on':'',`data-filter="${k}"`)).join('')}</div>
 ${r.rows.map((row,i)=>filter==='all'||filter==='missed'&&isMiss(row)||filter==='pending'&&row.points==null?reviewItem(r,row,i,target?.includes(i)): '').join('')||empty('В этом списке больше нет заданий.')}`;
}
let shownDay=dayIndex();
function render(keep=false,target){
 shownDay=dayIndex();
 const sub=state.sub,st=statistics(sub),view={home,practice,exams,mistakes,progress,settings,lab,controls:controlsPage,skills:skillsPage,expert:expertPage,calendar:calendarPage,parent:parentPage};
 const body=page==='test'?test():page==='review'?review(target):page==='weekly'?weekly():
 `<div class="line title"><h1>${page==='home'?'Мой план':sections[page]?.title||nav[page]}</h1><span>${new Date().toLocaleDateString('ru-RU',{weekday:'long',day:'numeric',month:'long'})}</span></div>
 ${sections[page]?goBtn(sections[page].parent,'← '+nav[sections[page].parent]):''}
 ${['home','settings','calendar','parent'].includes(page)||labNow()?'':tabs()}${view[page](st)}`;
 $('#app').innerHTML=`${menu()}<main>${body}</main>`;status();
 if(page==='lab'&&labView==='theory')labFilter();
 if(page==='test'&&current.limit)paintTimer(current);
 const pane=$('.pdfPane');if(pane)drawPaper(pane);
 const w=$('#warning');w.hidden=!warning;w.textContent=warning;
 if(!keep)window.scrollTo(0,0);
}
function saveAnswer(el){
 if(page!=='test'||expire())return;
 const row=current.rows[current.index];
 if(row.locked)return;
 if(el.id==='answer')row.value=el.value;
 else if(el.id==='scratch'){row.scratch=el.value;accrue();save();return;}
 else if(el.id==='guess')row.guessed=el.checked;
 else if(el.id==='paper')row.paper=el.checked;
 else if(el.name==='choice')row.value=[...document.querySelectorAll('[name=choice]:checked')].map(e=>e.value).join('');
 else return;
 if($('#words'))$('#words').textContent='Примерно слов — '+countWords(row.value)+'. Проверь объём самостоятельно.';
 $('.here').classList.toggle('filled',isAnswered(row));
 if($('#blankCount'))$('#blankCount').textContent=current.rows.filter(row=>!isAnswered(row)).length;
 const c=$('[data-act=check]');if(c)c.disabled=!isAnswered(row);
 accrue();save();
}
document.addEventListener('input',e=>{
 const el=e.target;
 if(page==='expert')expertInput(el);
 if(page==='lab')labInput(el);
 if(page==='test')saveAnswer(el);
 if(page==='review'&&el.dataset.note!=null){current.rows[+el.dataset.note].note=el.value;save();}
});
document.addEventListener('change',async e=>{
 const el=e.target,d=el.dataset;
 if(d.import){await importPaper(el);return;}
 if(page==='expert')expertInput(el);
 if(['parentFile','parentMonth','calendarDate'].includes(el.id)){await calendarInput(el);return;}
 if(el.id==='backupInterval'){state.backups.interval=+el.value;save();return;}
 if(el.id==='compareA'||el.id==='compareB'){refreshComparison();return;}
 if(el.id==='packFile'&&el.files[0]){
  try{await addPack(el.files[0]);}catch(error){alert(error.message);}
  el.value='';return;
 }
 if(el.id==='backup'&&el.files[0]){
  try{
   const next=validateSave(JSON.parse(await el.files[0].text()));
   if(confirm('Заменить текущие результаты и черновики данными из этой копии?')){
    await progressStore.replace(next);current=null;page='settings';flash='Копия загружена';expire();captureAgenda();render();
   }
  }catch{alert('Не удалось загрузить копию. Проверь файл и свободное место в браузере.');}
  el.value='';return;
 }
 if(page!=='review')return;
 if(d.reason!=null){current.rows[+d.reason].reason=el.value;save();if(checkpoint(current))refreshSkillReasons(current);}
 if(d.mark==null&&d.invalid==null)return;
 const i=+(d.i??d.invalid),row=current.rows[i],q=taskForRun(current,row);
 row.marks??=q.criteria.map(()=>null);
 if(d.invalid!=null)row.invalid=el.checked;
 else row.marks[+d.mark]=el.value===''?null:+el.value;
 row.marks.forEach((v,j)=>{
  if(excludedCriterion(q,row.marks,j))row.marks[j]=0;
  else if(!validMark(q,j,v,row.marks))row.marks[j]=null;
 });
 row.points=evaluateManual(q,row.marks,row.invalid);save();
 const opened=[...document.querySelectorAll('.result[open]')].map(x=>+x.dataset.index);
 if(filter==='pending'&&row.points!=null)filter='all';
 const top=el.getBoundingClientRect().top;render(true,opened);
 const next=$(d.mark!=null?`[data-mark="${d.mark}"][data-i="${i}"]`:`[data-invalid="${i}"]`);
 if(next){window.scrollBy(0,next.getBoundingClientRect().top-top);next.focus({preventScroll:true});}
});
document.addEventListener('submit',e=>{
 if(!['schedule','goals','mock'].includes(e.target.id))return;
 e.preventDefault();const form=e.target,f=new FormData(form);
 if(form.id==='schedule'){
  const p={minutes:+f.get('minutes'),days:f.getAll('days').map(Number),dates:{},weights:{}};
  for(const k of names){p.dates[k]=f.get('date-'+k);p.weights[k]=+f.get('weight-'+k);}
  if(!validSchedule(p)){alert('Выбери хотя бы один учебный день и проверь даты и время.');return;}
  state.schedule=p;flash='План обновлён';
 }else if(form.id==='goals'){
  state.goals={};for(const k of names)if(f.get(k))state.goals[k]=+f.get(k);flash='Цели сохранены';
 }else{state.mocks.unshift({sub:f.get('sub'),date:f.get('date'),score:+f.get('score')});flash='Результат добавлен';}
 captureAgenda(true);save();if(warning)flash='Изменения только в этой вкладке';render(true);
});
document.addEventListener('click',async e=>{
 const b=e.target.closest('button[data-act]');if(!b||expire())return;
 const d=b.dataset,a=d.act;
 if(a==='zoom'){enlargeFigure(b);return;}
 if(a==='toQuestion'||a==='toPassage'){
  const passage=b.closest('details');
  const target=a==='toQuestion'?passage.nextElementSibling:passage.querySelector('summary');
  target.focus({preventScroll:true});target.scrollIntoView({block:'start'});return;
 }
 flash='';
 if(page==='test'){accrue();save();}
 if(labNow()){labTime();save();}
 if(page==='expert'){expertTime();save();}
 if(a.startsWith('paper')||a.startsWith('pdf')){await paperAction(b);return;}
 if(a==='skill'){handleSkill(d);return;}
 if(a==='expert'){handleExpert(d);return;}
 if(a==='calendar'){await calendarAction(d);return;}
 if(a==='go'){page=d.page;current=null;labView='tools';labSearch='';labNumber=0;render();}
 if(a==='sub'){state.sub=d.sub;levelFilter=0;labSearch='';labNumber=0;save();render(true);}
 if(a==='lab')labAction(d);
 if(a==='week')await weeklyAction(d);
 if(a==='flag'){current.rows[current.index].flagged=!current.rows[current.index].flagged;save();render(true);}
 if(a==='inspect'){filter='all';render(true,[+d.i]);$(`[data-index="${d.i}"]`)?.scrollIntoView();}
 if(a==='level'){levelFilter=+d.level;render(true);}
 if(a==='addPack')$('#packFile').click();
 if(a==='dayBlock'){
  const block=dailyPlan().blocks.find(x=>x.sub===d.subject);
  if(!block){render();return;}
  state.sub=block.sub;save();
  if(block.draft)openTest();
  else if(block.pending){current=block.pending;page='review';filter='pending';render(false,[current.rows.findIndex(row=>row.points==null)]);}
  else if(block.tasks.length)launch('daily',{minutes:block.minutes});
  else{page='practice';levelFilter=0;render();}
 }
 if(a==='start')launch(d.mode,{n:+d.n,topic:d.mode==='themeControl'?$('#controlTopic').value:d.topic,variant:+d.variant,id:d.id,pack:d.pack,
  level:page==='practice'&&['number','topic'].includes(d.mode)?levelFilter:0});
 if(a==='resume'&&state.active[state.sub])openTest();
 if(a==='jump'){current.index=+d.i;save();render();}
 if(a==='check'){
  const row=current.rows[current.index];row.points=gradeShort(taskForRun(current,row),row.value);
  row.locked=true;save();render(true);
 }
 if(a==='finish'){
  const blank=current.rows.filter(row=>!isAnswered(row)).length;
  const flagged=current.rows.filter(x=>x.flagged).length;
  if((blank||flagged)&&!confirm(`Без ответа — ${blank}. Отмечено флажком — ${flagged}. За пропуски будет 0 баллов. Сдать работу?`))return;
  if(expire())return;
  accrue();finish(current);page='review';filter='all';render();
 }
 if(a==='review'){
  current=state.runs.find(x=>x.id===d.id);state.sub=current.sub;page='review';filter=d.filter||'all';
  render(false,[+d.row]);if(d.row!=null)$(`[data-index="${d.row}"]`)?.scrollIntoView();
 }
 if(a==='filter'){
  filter=d.filter;
  const i=filter==='pending'?current.rows.findIndex(row=>row.points==null):-1;
  render(true,[i]);if(i>=0)$(`[data-index="${i}"]`)?.scrollIntoView();
 }
 if(a==='delete'&&confirm('Удалить результат школьного пробника?')){state.mocks.splice(+d.i,1);captureAgenda(true);save();render(true);}
 if(a==='import')$('#backup').click();
 if(a==='export'||a==='original'||a==='fragment'){
  if(a==='export'){state.backups.last=Date.now();save();}
  const data=a==='original'?damaged:a==='fragment'?progressStore.fragments[+d.i]:JSON.stringify(state);
  const link=document.createElement('a');link.download=(a==='original'?'vector-damaged-':a==='fragment'?'vector-extra-'+d.i+'-':'vector-')+today()+'.json';
  link.href=URL.createObjectURL(new Blob([data],{type:'application/json'}));link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),10000);
  if(a==='export')render(true);
 }
 if(a==='external'){
  const row=current.rows[+d.i];b.disabled=true;
  try{b.nextElementSibling.textContent=await reviewService.request(taskForRun(current,row),row);}
  catch{b.nextElementSibling.textContent='Не удалось получить отзыв.';}finally{b.disabled=false;}
 }
});
function updateTimer(){
 if(!started)return;
 if(expire())return;
 if(shownDay!==dayIndex()){
  shownDay=dayIndex();captureAgenda();if(['home','mistakes','weekly','calendar','parent','controls','skills'].includes(page))render(true);
 }
 if(page==='test'&&current.limit)paintTimer(current);
}
document.addEventListener('visibilitychange',()=>{if(!started)return;accrue();labTime();if(page==='expert')expertTime();if(page==='test'||labNow()||page==='expert')save();updateTimer();});
window.addEventListener('pagehide',()=>{if(!started)return;if(page==='test'||labNow()||page==='expert'){accrue();labTime();if(page==='expert')expertTime();save();}progressStore.checkpointExit();});
window.addEventListener('pageshow',updateTimer);
window.addEventListener('storage',e=>{
 if(started&&!progressStore.active&&(e.key===key||e.key===null)&&e.newValue!==lastStored)save();
});
let started=false;
loadBank();loadFipi();
window.vectorReady=Promise.all([progressStore.start(),restorePapers()]).then(()=>{
 started=true;expire();if(!blocked)captureAgenda();render();setInterval(updateTimer,1000);
});
if(location.protocol!=='file:'){
 if('serviceWorker' in navigator){
  navigator.serviceWorker.register('./sw.js').then(()=>navigator.serviceWorker.ready).then(()=>{ready=true;status();}).catch(()=>{offlineText='Офлайн-копия недоступна';status();});
 }else{offlineText='Для офлайн-режима нужен HTTPS';status();}
 window.addEventListener('online',status);window.addEventListener('offline',status);
}
