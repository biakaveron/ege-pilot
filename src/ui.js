const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const paths={
 calendar:'M3 5h18v16H3z M7 3v4 M17 3v4 M3 10h18 M7 15l3 3 6-5',
 expert:'M4 3h16v18H4z M8 8h8 M8 14l3 3 5-6',
 skills:'M12 3l9 5-9 5-9-5z M3 12l9 5 9-5 M3 16l9 5 9-5',
 parent:'M4 20v-1a6 6 0 0 1 12 0v1 M6 7a4 4 0 1 0 8 0 4 4 0 1 0-8 0 M17 4q6 4 0 7 M18 14q4 1 4 6',
 controls:'M9 2h6 M12 2v3 M18 7l2-2 M20 13a8 8 0 1 0-16 0 8 8 0 1 0 16 0 M12 9v4l3 2',
 lab:'M2 5q5-2 10 1 5-3 10-1v15q-5-2-10 1-5-3-10-1z M12 6v15 M5 10h4 M5 14h4 M15 10h4 M15 14h4',
 flag:'M5 22V3q4-2 8 0t7 0v11q-3 2-7 0t-8 0',
 home:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
 practice:'M3 6l9-4 9 4-9 4z M3 11l9 4 9-4 M3 16l9 4 9-4',
 exams:'M7 4H4v17h16V4h-3 M8 2h8v5H8z M8 12h8 M8 16h6',
 mistakes:'M5 5a10 10 0 1 1-2 12 M5 1v5H1 M12 7v6 M12 17v.1',
 progress:'M3 3v18h18 M7 16v-5 M12 16V4 M17 16V8',
 settings:'M3 6h6 M13 6h8 M3 18h10 M17 18h4 M9 3v6h4V3z M13 15v6h4v-6z',
 arrow:'M4 12h16 M14 6l6 6-6 6',math:'M3 19L16 4l5 15z M12 19l4-15 M5 10h5',
 russian:'M2 19L9 4l7 15 M5 14h8 M16 11c7-4 6 5 5 8 M21 15c-8-2-7 6 0 3',
 social:'M2 8l10-5 10 5z M3 21h18 M5 18v-7 M12 18v-7 M19 18v-7',
 clock:'M12 2a10 10 0 1 0 .01 0 M12 6v6l4 2',
 aim:'M12 2a10 10 0 1 0 10 10 M12 7a5 5 0 1 0 5 5 M12 12L22 2 M17 2h5v5',
 check:'M4 12l5 5L20 6',edit:'M4 20l5-1L21 7l-4-4L5 15z M14 6l4 4',
};
const icon=k=>`<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[k]}"/></svg>`;
const nav={home:'Обзор',lab:'Практикум',practice:'Тренировка',exams:'Пробники',mistakes:'Ошибки',progress:'Прогресс',settings:'Настройки'};
const names=studyOrder;
const sections={
 calendar:{title:'Календарь',parent:'home',hint:'Занятия и цели на неделю'},
 skills:{title:'Карта навыков',parent:'progress',hint:'Прогресс и повторение'},
 controls:{title:'Контрольные',parent:'exams',hint:'Срезы и части экзамена'},
 expert:{title:'Вторая часть',parent:'lab',hint:'Проверь работу как эксперт'},
 parent:{title:'Для родителей',parent:'progress',hint:'Отчёт за месяц и обмен файлом'}
};
function sectionLinks(...keys){
 return `<div class="sectionLinks">${keys.map(k=>goBtn(k,icon(k)+`<span><b>${sections[k].title}</b><small>${sections[k].hint}</small></span>`+icon('arrow'),'action')).join('')}</div>`;
}
const showDate=ms=>new Date(ms).toLocaleDateString('ru-RU',{day:'numeric',month:'short',year:'numeric'});
const today=()=>new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10);
const minuteTime=n=>Math.floor(n/60)+' ч '+n%60+' мин';
const duration=n=>[...(n>=3600?[Math.floor(n/3600)]:[]),Math.floor(n/60)%60,Math.floor(n%60)].map(v=>String(v).padStart(2,'0')).join(':');
const btn=(a,t,c='soft',data='')=>`<button class="${c}" data-act="${a}" ${data}>${t}</button>`;
const startBtn=(mode,title,cls='primary',extra='')=>btn('start',title,cls,`data-mode="${mode}" ${extra}`);
const goBtn=(p,title,c='link')=>btn('go',title,c,`data-page="${p}"`);
const runBtn=(r,label,c='link',extra='')=>btn('review',label,c,`data-id="${r.id}" ${extra}`);
const panel=(title,body,action='')=>`<section class="panel"><div class="line"><h2>${title}</h2>${action}</div>${body}</section>`;
const empty=msg=>`<p class="quiet">${msg}</p>`;
const getMocks=k=>state.mocks.filter(x=>x.sub===k).sort((a,b)=>b.date.localeCompare(a.date));
const smallIcon=k=>`<span class="symbol ${k}">${icon(subjects[k].icon)}</span>`;
function logo(){
 return `<div class="brand"><svg viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="12" fill="#153f3d"/><path d="M7 12l10 19L32 8 17 21z" fill="#c1f782"/><path d="M21 27l11-12v12z" fill="#71c7af"/></svg><div>Вектор<small>ЕГЭ 2027</small></div></div>`;
}
function art(){
 return `<svg class="art" viewBox="0 0 320 260" aria-hidden="true">
 <g fill="none" stroke="#92d7bb" stroke-width="1" opacity=".5">${[36,65,94,123,152,181].map(r=>`<circle cx="181" cy="126" r="${r}"/>`).join('')}
 <path stroke-dasharray="3 6" d="M0 126h320 M181 0v260 M60 5l242 242 M58 249L304 3"/></g>
 <g fill="#bff797">${Array.from({length:48},(_,i)=>`<rect transform="rotate(${7.5*i} 181 126)" x="180" y="12" width="1.4" height="${i%3?4:9}"/>`).join('')}</g>
 <path d="M18 238L90 215L123 157L181 126L258 50" fill="none" stroke="#c1f782" stroke-width="3"/>
 <path d="M225 58L271 37L252 85L248 60Z" fill="#c1f782"/>
 ${[[90,215],[123,157],[181,126]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="6" fill="#184442" stroke="#c1f782" stroke-width="3"/>`).join('')}</svg>`;
}
let page='home',current=null,filter='all',ready=location.protocol==='file:',offlineText='',flash='';
function menu(){
 return `<aside>${logo()}<nav>${Object.entries(nav).filter(([k])=>k!=='settings').map(([k,v])=>goBtn(k,icon(k)+`<span>${v}</span>`,(sections[page]?.parent||page)===k?'on':'')).join('')}</nav>
 ${goBtn('settings',icon('settings')+'<span>Настройки</span>','sidePrefs '+(page==='settings'?'on':''))}<div class="status"></div></aside>`;
}
function status(){
 document.querySelectorAll('.status').forEach(el=>{
  el.classList.toggle('ready',ready);
  el.textContent=ready?(location.protocol==='file:'?'Автономный файл':navigator.onLine?'Доступно офлайн':'Офлайн'):offlineText||'Подготовка офлайн…';
 });
}
function tabs(){
 return `<div class="tabs">${names.map(k=>btn('sub',subjects[k].name,k===state.sub?'on':'',`data-sub="${k}" aria-pressed="${k===state.sub}"`)).join('')}</div>`;
}
function subjectCards(){
 return `<div class="line heading"><h2>Мои предметы</h2>${goBtn('settings',icon('edit')+' Настроить цели')}</div><div class="cards">${names.map(k=>{
  const active=k===state.sub,goal=state.goals[k],mock=getMocks(k)[0],r=state.runs.find(x=>x.sub===k);
  return btn('sub',`<span class="line">${smallIcon(k)}<span class="radio">${active?icon('check'):''}</span></span><b>${subjects[k].name}</b>
  <span>${subjects[k].label}</span><span class="foot"><span>Цель <strong>${goal?goal+' / 100':'не задана'}</strong></span>
  <small>${mock?'Пробник · '+mock.score+' / 100':r?'Последний тест · '+score(r).earned+' из '+score(r).graded:'Нет результатов'}</small></span>`,
  'card '+(active?'active':''),`data-sub="${k}" aria-pressed="${active}"`);
 }).join('')}</div>`;
}
function recommendation(st){
 const sub=state.sub,r=state.active[sub],pending=st.runs.find(x=>score(x).pending),weak=st.weak[0];
 if(r)return [esc(r.title),`Заполнено ${r.rows.filter(isAnswered).length} из ${r.rows.length}. ${r.limit?'Таймер идёт.':warning?'Ответы в этой вкладке.':'Ответы сохранены на устройстве.'}`,btn('resume','Продолжить '+icon('arrow'),'lime')];
 if(pending)return ['Проверь решения',`Осталось оценить заданий — ${score(pending).pending}. Сверь свои ответы с разбором и критериями.`,runBtn(pending,'К самопроверке '+icon('arrow'),'lime','data-filter="pending"')];
 const due=st.repeats.filter(t=>t.due<=dayIndex());
 if(due.length)return ['Время повторить',`Навыков на сегодня — ${due.length}. Начни с № ${due[0].n} · ${esc(due[0].q.skill)}.`,startBtn('spaced','Начать повторение '+icon('arrow'),'lime')];
 if(weak){
  const {q,r:attempt}=st.mistakes.find(x=>x.q.n===weak.key);
  if(!q.examVariant&&weak.items.some(x=>x.r.finished>=attempt.finished&&x.q.id!==q.id&&!isMiss(x.row)&&!x.row.guessed)){
   return [`№ ${q.n} · ${esc(q.skill)}`, 'Похожее задание получилось. Теперь реши исходное ещё раз без подсказок.',startBtn('errors','Исправить ошибку '+icon('arrow'),'lime',`data-id="${q.id}"`)];
  }
  return [`№ ${q.n} · ${esc(q.skill)}`,weak.loss?`По этому номеру потеряно ${weak.loss} из ${weak.max} первичных баллов. Попробуй похожее задание.`:'В прошлый раз ты ответил наугад. Проверь себя на новом примере.',startBtn('similar','Решить похожее '+icon('arrow'),'lime',`data-id="${q.id}"`)];
 }
 if(st.runs.length)return ['Закрепи результат','10 заданий из разных тем. Сначала попадутся те, которые ты ещё не решал.',startBtn('quick','Начать тренировку '+icon('arrow'),'lime')];
 return ['С чего начать?','Реши 8 заданий без таймера. Узнаешь, что уже получается и какие темы стоит повторить.',startBtn('diagnostic','Начать диагностику '+icon('arrow'),'lime')];
}
function home(st){
 const [title,desc,action]=recommendation(st);
 return `<section class="hero">${art()}<div><div class="eyebrow">${icon('aim')} Рекомендация <i></i> ${subjects[state.sub].name}</div>
 <h2>${title}</h2><p>${desc}</p>${action}</div></section>${backupHint()}${sectionLinks('calendar','controls','expert')}${dailyPanel()}${subjectCards()}${labShortcut()}${sectionLinks('skills','parent')}
 <div class="heading line"><h2>Быстрый старт</h2></div><div class="cards actions">
 ${[['practice','По теме','Выбери навык или номер'],['exams','Пробный ЕГЭ','Четыре варианта с таймером'],['mistakes','Разбор ошибок',st.mistakes.length?'К повторению · '+st.mistakes.length:'Ответы и объяснения']].map(([p,t,h])=>goBtn(p,icon(p)+`<span><b>${t}</b><small>${h}</small></span>`+icon('arrow'),'action')).join('')}</div>`;
}
function draft(){
 const r=state.active[state.sub];
 return r?panel('Есть незавершённая работа',`${esc(r.title)} · ${r.rows.filter(isAnswered).length} из ${r.rows.length} заполнено${r.limit?' · таймер идёт':''}`,btn('resume','Продолжить','primary')):'';
}
function practice(st){
 const bank=training(state.sub).filter(q=>!levelFilter||q.level===levelFilter),topics=[...new Set(bank.map(q=>q.topic))];
 return draft()+`<div class="cards actions">${[['diagnostic','8 заданий без подсказок'],['quick','10 заданий с проверкой'],['timed','5 заданий за 10 минут']].map(([k,h])=>startBtn(k,`<span><b>${modes[k]}</b><small>${h}</small></span>${icon('arrow')}`,'action')).join('')}</div>`+
 (st.weak.length?panel('Что повторить',weakList(st),startBtn('weak','Смешанная тренировка')):'')+
 sectionLinks('skills','controls')+labShortcut()+packButtons()+levelControls(bank)+
 panel('Выбери тему',`<div class="two">${topics.map(topic=>startBtn('topic',`<span>${esc(topic)}</span>${icon('arrow')}`,'pick',`data-topic="${esc(topic)}"`)).join('')}</div>`)+
 panel('Задания по номеру',`<div class="two">${Array.from({length:subjects[state.sub].count},(_,i)=>{
 const a=bank.filter(q=>q.n===i+1);return a.length?startBtn('number',`<strong>№ ${i+1}</strong><span>${esc(a[0].skill)}</span><small>×${a.length}</small>`,'pick',`data-n="${i+1}"`):'';
 }).join('')}</div>`);
}
function examCard(n,st,active){
 const currentRun=examNumber(active)===n;
 const attempts=st.runs.filter(r=>examNumber(r)===n);
 const last=attempts[0],result=last&&score(last);
 const seen=!last&&st.runs.some(r=>r.kind!=='exam'&&r.rows.some(row=>questions.get(row.id).examVariant===n));
 let badge='',detail='Ещё не пройден',action='',review='';
 if(currentRun){
  badge='<span class="tag wait">В работе</span>';
  detail=`Заполнено ${active.rows.filter(isAnswered).length} из ${active.rows.length} · таймер идёт`;
  action=btn('resume','Продолжить '+icon('arrow'),'primary',`aria-label="Продолжить вариант ${n}"`);
 }else{
  if(result){
   badge=result.pending?'<span class="tag wait">Самопроверка</span>':`<span class="tag">${result.earned} из ${result.max} б.</span>`;
   detail=`${showDate(last.finished)} · ${last.edition?'Попыток — '+attempts.length:'Архив 1.6'}`;
   if(result.pending)detail+=' · Оценить ещё '+result.pending;
  }else if(seen)detail='Часть заданий встречалась в прошлой версии';
  else if(n>=3)badge='<span class="tag fresh">Новый</span>';
  action=startBtn('exam',(last?'Пройти ещё раз':'Начать пробник')+' '+icon('arrow'),last?'soft':'primary',
   `data-variant="${n}" aria-label="${last?'Пройти ещё раз':'Начать пробник'} · вариант ${n}"`);
 }
 if(last)review=result.pending?
  runBtn(last,'Оценить решения',currentRun?'link':'primary',`data-filter="pending" data-row="${last.rows.findIndex(row=>row.points==null)}"`):
  runBtn(last,'Разбор','link');
 return `<section class="examCard${currentRun?' inProgress':''}" data-exam="${n}">
  <div class="line"><h3>Вариант ${n}</h3>${badge}</div><small>${detail}</small>
  <div class="buttons">${result?.pending&&!currentRun?review+action:action+review}</div></section>`;
}
function exams(st){
 const s=subjects[state.sub],active=state.active[state.sub],numbers=examNumbers(state.sub);
 const ongoing=examNumber(active);
 if(examGroup!=='training')return examTabs()+(ongoing>=2023&&(ongoing===2027)===(examGroup==='demo')?'':draft())+fipiPanel(st)+comparePanel();
 // Незавершённая работа и новые варианты видны без долгой прокрутки на телефоне.
 const rank=n=>n===ongoing?0:n>=3?1:2;
 numbers.sort((a,b)=>rank(a)-rank(b)||a-b);
 const completed=numbers.filter(n=>st.runs.some(r=>examNumber(r)===n&&!score(r).pending)).length;
 return examTabs()+(ongoing&&ongoing<2000?'':draft())+panel('Пробный экзамен',`
 <div class="examFacts"><b>${icon('clock')}${minuteTime(s.minutes)}</b><span>${s.count} заданий</span><span>До ${s.max} первичных баллов</span></div>
 <p>Таймер идёт и после закрытия приложения.</p>
 <div class="two examGrid">${numbers.map(n=>examCard(n,st,active)).join('')}</div>
 <details class="examRules"><summary>Как проходит пробник</summary>
 <p>Отмечай сложные задания флажком, веди черновик и возвращайся к пропускам. Таймер предупредит за 30, 10, 5 и 1 минуту. Когда время закончится, работа сдастся автоматически.</p>
 <p>Первые ${s.auto} заданий проверяются автоматически. Остальные оцени по критериям после сдачи. Можно писать на бумаге.</p>
 <p>Эти задания не встречаются в тренировках. При повторном прохождении варианта условия останутся прежними.</p></details>`,
 `<small>Оценено вариантов · ${completed} из ${numbers.length}</small>`)+sectionLinks('controls')+comparePanel()+panel('Как считаются баллы',`<p>Это авторские тренировочные варианты по структуре ЕГЭ 2027. Разбор и критерии адаптированы для самопроверки. Результат в первичных баллах ориентировочный.</p><p>Если есть результат школьного пробника по шкале до 100, ${goBtn('settings','внеси его в настройки')}, чтобы сравнить с целью.</p>`);
}
function weakList(st){
 return st.weak.slice(0,4).map(g=>{
 const q=st.mistakes.find(x=>x.q.n===g.key).q;
 return `<div class="item"><div><b>№ ${q.n} · ${esc(q.skill)}</b><small>Потеряно ${g.loss} из ${g.max} первичных баллов за последние попытки (${g.n})</small></div>${startBtn('similar','Решить похожее','soft',`data-id="${q.id}"`)}</div>`;
 }).join('');
}
function mistakes(st){
 const list=st.mistakes;
 return draft()+repeatPanel(st)+(list.length?panel('Разобрать сейчас · '+list.length,`<p>Исправь ответ без угадывания. Для ошибок из пробников получишь похожую задачу. Дальше навык останется в календаре повторений.</p>`+list.map(({q,row,r})=>`<div class="item"><div><b>№ ${paperNumber(q)} · ${esc(q.skill)}</b><small>${q.fipi?esc(r.title)+' · ':''}${showDate(r.finished)} · ${row.points} из ${q.max} ${row.guessed?' · наугад':''}${row.reason?' · '+esc(row.reason):''}</small>${row.note?`<p>${esc(row.note)}</p>`:''}</div><div class="buttons">${runBtn(r,'Разбор','link',`data-row="${r.rows.indexOf(row)}"`)}${startBtn('errors',q.examVariant?'Похожее':'Повторить','soft',`data-id="${q.id}"`)}</div></div>`).join(''),startBtn('errors','Решить до 10 заданий','primary')):
 panel('Ошибок для повторения пока нет',empty('Здесь появятся задания с потерянными баллами, твои заметки и причины ошибок.')+goBtn('practice','К тренировкам','primary')));
}
function progress(st){
 const sub=state.sub,mocks=getMocks(sub),m=mocks[0],goal=state.goals[sub];
 const entries=st.runs.filter(r=>!isControl(r)).map(r=>{
 const s=score(r);return `<div class="item"><div><b>${esc(r.title)}</b><small>${showDate(r.finished)}${s.graded?' · '+s.earned+' из '+s.graded+' первичных':''}${s.pending?' · ждут оценки '+s.pending:''}</small></div>${runBtn(r,'Разбор '+icon('arrow'))}</div>`;
 });
 const history=entries.slice(0,3).join('')+(entries.length>3?`<details><summary>Предыдущие занятия · ${entries.length-3}</summary>${entries.slice(3).join('')}</details>`:'');
 return sectionLinks('skills','parent')+weeklyShortcut()+goalSummary()+panel('Цель и школьные пробники',`<h3>${goal?goal+' / 100':'Цель не задана'}${m&&goal?(m.score>=goal?' · цель достигнута':' · до цели ещё '+(goal-m.score)):''}</h3>${forecast(sub)}
 ${m?`<div class="strip">${mocks.map(x=>`<div><b>${x.score}</b>${showDate(x.date+'T12:00')}</div>`).join('')}</div>`:empty('Добавь результат по 100-балльной шкале. Процент за тренировку считается отдельно.')}`,goBtn('settings','Изменить'))+
 gainPanel(st)+controlHistory(sub)+
 panel('История занятий',history||empty('Пройди первую тренировку, чтобы увидеть результат.'),goBtn('practice','К тренировкам'))+
 knowledgeMap(st)+
 (st.topics.length?panel('Успехи по темам',empty('До 12 последних проверенных ответов по каждой теме. Полоса показывает долю полученных первичных баллов.')+
 st.topics.map(g=>`<div class="item"><div class="grow"><b>${esc(g.key)}</b><small>${g.earned} из ${g.max} · среднее время ${duration(g.seconds/g.n)}</small><progress max="${g.max}" value="${g.earned}"></progress></div>${startBtn('topic','Повторить','link',`data-topic="${esc(g.key)}"`)}</div>`).join('')):'');
}
function settings(){
 return panel('Цели на ЕГЭ',`<form id="goals"><p>Укажи цель для каждого предмета от 1 до 100 или оставь поле пустым.</p>
 <div class="cards">${names.map(k=>`<label>${subjects[k].name}<input name="${k}" type="number" min="1" max="100" placeholder="Не задана" value="${state.goals[k]||''}"></label>`).join('')}</div>
 <button class="primary">Сохранить цели</button> <span role="status">${flash}</span></form>`)+scheduleForm()+
 panel('Школьные пробники',`<form id="mock"><div class="cards"><label>Предмет<select name="sub">${names.map(k=>`<option value="${k}" ${state.sub===k?'selected':''}>${subjects[k].name}</option>`).join('')}</select></label>
 <label>Дата<input type="date" name="date" required max="${today()}" value="${today()}"></label><label>Балл из 100<input type="number" name="score" min="0" max="100" required></label></div>
 <button class="primary">Добавить результат</button></form>
 ${state.mocks.map((x,i)=>`<div class="item">${subjects[x.sub].name} · ${showDate(x.date+'T12:00')} · ${x.score} / 100 ${btn('delete','Удалить','link',`data-i="${i}"`)}</div>`).join('')}`)+
 panel('Сохранение и перенос',`<div class="status"></div>${backupHint(true)}<p>Ответы хранятся только в этом браузере на устройстве. Перед очисткой данных, обновлением автономного файла или переходом на другое устройство скачай копию.</p>
 <div class="buttons">${btn('export','Скачать копию','primary')}${btn('import','Загрузить копию')}${damaged!==null?btn('original','Скачать повреждённый оригинал'):''}<input hidden type="file" id="backup" accept=".json,application/json"></div>`)+
 sectionLinks('parent')+packSettings()+panel('Что нового',`<b>Вектор · 1.18</b><p>В «Пробниках» появились 12 открытых вариантов 2023–2026 годов и три демоверсии ФИПИ 2027. Загрузи ZIP или PDF один раз, чтобы решать без интернета.</p><b>1.17</b><p>Сформируй отчёт за месяц или открой полученный файл отдельно от своих занятий. История и черновики переносятся в IndexedDB. Появились напоминания о резервных копиях.</p><b>1.16</b><p>Открой календарь с главного экрана. В нём видны нагрузка по дням, цели на неделю и выполнение плана.</p><b>1.15</b><p>Пять контрольных режимов с таймером и отдельной историей.</p><b>1.14</b><p>В практикуме можно оценить чужое решение по критериям и подготовить собственное.</p><b>1.13</b><p>Карта навыков показывает, где теряются баллы и что пора повторить.</p><b>1.12</b><p>Из разбора пробника можно начать занятие по своим ошибкам.</p><b>1.11</b><p>По два новых пробника на каждый предмет. Открой варианты 3 и 4 в разделе «Пробники». На карточках теперь видны последняя оценка и незавершённые работы.</p><b>1.10</b><p>Профильная математика. Добавлены чертежи и графики с увеличением. Обновлены задачи и критерии самопроверки.</p><b>1.9</b><p>Русский язык. Стало больше работы с текстом и контекстом. В № 26 можно писать номера слитно или через пробел.</p><b>1.8</b><p>Обществознание. Анализируй диаграммы опросов, графики рынка и тексты, обосновывай ответы.</p><b>1.7</b><p>Исправлены ключи и начисление баллов. Прежние попытки доступны в истории со своими условиями.</p><b>1.6</b><p>Флажки и черновики в пробниках, предупреждения таймера, анализ времени и сравнение попыток. В прогрессе доступен недельный отчёт для печати и отправки.</p><b>1.5</b><p>Предметные тренажёры с сохранением ответов и повторением трудных упражнений.</p><b>1.4</b><p>Справочник по всем номерам ЕГЭ с поиском, примерами и разбором частых ошибок.</p><b>1.3</b><p>Карта знаний по каждому номеру, динамика пробников и подсказки для повторения.</p><b>1.2</b><p>План на день, интервальные повторения и отметка «Ответил наугад».</p><b>1.1</b><p>900 встроенных заданий, три уровня сложности, отдельные контрольные варианты и импорт наборов.</p><b>1.0</b><p>Три предмета, самопроверка, журнал ошибок и автономная работа.</p>`);
}
