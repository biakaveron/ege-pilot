let levelFilter=0;
function dailyPanel(){
 const {blocks,minutes,rest,exhausted,deferred}=dailyPlan();
 const manage=goBtn('settings',icon('settings')+' Настроить');
 if(!blocks.length&&deferred)return panel('На сегодня всё',empty('На оставшееся время нет подходящих заданий. Можно увеличить время в настройках или выбрать свободную тренировку.'),manage);
 if(rest||!blocks.length)return panel(rest?'Сегодня выходной':'Учебный период завершён',
  empty(rest?'Свободные тренировки и повторения доступны в любой день.':'Обнови даты экзаменов, чтобы продолжить занятия по плану.'),manage);
 const done=blocks.filter(b=>b.done&&!b.partial).length;
 return panel(`На сегодня · ${minutes} мин`,`<div class="dailyMeter"><progress value="${done}" max="${blocks.length}"></progress><small>Полностью · ${done} из ${blocks.length}</small></div>
 ${blocks.map(b=>{
 const date=b.days===null?'':b.days===0?'экзамен сегодня':`до экзамена ${b.days} дн.`;
 const info=b.draft?'Продолжи начатую работу':b.pending?'Оцени развёрнутые ответы':b.done?(b.partial?'Сдано с пропусками':'Занятие выполнено'):
 b.tasks.length?`Заданий — ${b.tasks.length} · ${esc(b.tasks[0].skill)}${b.tasks.length>1?' и ещё '+(b.tasks.length-1):''}`:'Выбери короткую тренировку';
 return `<div class="blockRow">${smallIcon(b.sub)}<div><b>${subjects[b.sub].name}</b><span>${b.minutes} мин${date?' · '+date:''}</span>
 <small>${info}</small></div>${b.done&&!b.pending&&!b.draft?`<span class="complete">${b.partial?'Частично':icon('check')+' Готово'}</span>`:
 btn('dayBlock',b.draft?'Продолжить':b.pending?'Оценить':b.tasks.length?'Начать':'Выбрать','soft',`data-subject="${b.sub}"`)}</div>`;
 }).join('')}${exhausted?empty('Лимит на сегодня исчерпан. Остальные предметы доступны в свободной тренировке.'):deferred?empty('В план включены только занятия, которые помещаются в оставшееся время.'):''}`,manage);
}
function scheduleForm(){
 const p=state.schedule;
 const weekdays=['Вс','Пн','Вт','Ср','Чт','Пт','Сб'];
 return panel('Мой учебный план',`<form id="schedule">
 <div class="two"><label>Минут в день на все предметы<input name="minutes" type="number" min="10" max="240" required value="${p.minutes}"></label>
 <div><b>Учебные дни</b><div class="week">${[1,2,3,4,5,6,0].map(d=>`<label><input type="checkbox" name="days" value="${d}" ${p.days.includes(d)?'checked':''}><span>${weekdays[d]}</span></label>`).join('')}</div></div></div>
 ${names.map(k=>`<div class="prefs"><b>${subjects[k].name}</b><label>Дата экзамена<input type="date" name="date-${k}" value="${p.dates[k]}"></label>
 <label>Приоритет<select name="weight-${k}">${['Низкий','Обычный','Высокий'].map((t,i)=>`<option value="${i+1}" ${p.weights[k]===i+1?'selected':''}>${t}</option>`).join('')}</select></label></div>`).join('')}
 <p class="quiet">Даты можно оставить пустыми. Чем ближе экзамен, выше приоритет и больше разница с целью, тем больше времени получит предмет. После даты экзамена он уйдёт из плана. Время ориентировочное, таймера нет.</p>
 <button class="primary">Сохранить план</button> <span role="status">${flash==='План обновлён'?flash:''}</span></form>`);
}
function levelControls(bank){
 return `<div class="line heading"><h2>По темам и номерам</h2><small>Заданий — ${bank.length}</small></div>
 <small>Здесь выбираешь трудность упражнения. Уровень номера по ФИПИ указан в разборе.</small>
 <div class="levels">${levels.map((text,i)=>btn('level',text,i===levelFilter?'primary':'soft',`data-level="${i}" aria-pressed="${i===levelFilter}"`)).join('')}</div>`;
}
function packSettings(){
 return panel('Дополнительные задания',`<p>Загрузи набор в формате JSON для тренировки. Копия сохранится только здесь и войдёт в резервную копию. Добавляй материалы из проверенных источников.</p>
 ${btn('addPack','Добавить набор')}<input hidden id="packFile" type="file" accept=".json,application/json">
 ${state.packs.map(p=>`<p>${esc(p.title)} · ${subjects[p.sub].name} · ${p.tasks.length}</p>`).join('')}
 <details class="packHelp"><summary>Пример файла для математики</summary><pre>${esc(JSON.stringify(samplePack,null,2))}</pre><small>Номер варианта в дополнительном наборе от 1000 до 999999. У каждой задачи должен быть свой номер варианта в рамках позиции ЕГЭ.</small></details>`);
}
function packButtons(){
 const packs=state.packs.filter(p=>p.sub===state.sub);
 if(!packs.length)return '';
 const counts=new Map();
 for(const q of training(state.sub))if(q.pack)counts.set(q.pack,(counts.get(q.pack)||0)+1);
 const hidden=packs.reduce((n,p)=>n+p.tasks.length-(counts.get(p.title)||0),0);
 const buttons=packs.filter(p=>counts.has(p.title)).map(p=>startBtn('pack',esc(p.title)+' · '+counts.get(p.title),'soft',`data-pack="${esc(p.title)}"`)).join(' ');
 return panel('Мои наборы',buttons+(hidden?`<p>Совпадений с новыми пробниками — ${hidden}. Эти задания остались в истории и исключены из тренировок.</p>`:''));
}
function repeatPanel(st){
 const queue=st.repeats,day=dayIndex(),due=queue.filter(t=>t.due<=day);
 return panel('Календарь повторений',`<p>После ошибки или ответа наугад вернись к навыку на 1-й, 3-й, 7-й, 14-й и 30-й день. Ранний ответ не заменяет проверку в срок. Новая ошибка начинает цикл заново.</p>
 ${queue.length?queue.map(t=>`<div class="item"><div><b>№ ${t.n} · ${esc(t.q.skill)}</b><small>${t.due<=day?'Пора повторить':'Следующая проверка · '+dayText(t.due)} · пройдено ${t.stage} из 5</small>
 <span class="intervals">${stages.map((s,i)=>`<span class="${i<t.stage?'passed':i===t.stage?'next':''}">${s}</span>`).join('')}</span></div>
 ${t.due<=day?startBtn('spaced','Повторить','soft',`data-n="${t.n}"`):`<span class="quiet">${dayText(t.due)}</span>`}</div>`).join(''):empty('Пока нет запланированных повторений.')}`,
 due.length?startBtn('spaced','Начать · '+Math.min(due.length,10),'primary'):'');
}
function goalSummary(){
 return panel('Результаты по предметам',`<div class="summaryTable"><div><span>Предмет</span><span>Цель</span><span>Пробник</span><span>Рост</span><span>Осталось</span></div>${names.map(k=>{
 const {last,change}=scoreTrend(k),goal=state.goals[k];
 return `<div><b>${subjects[k].name}</b><span>${goal||'—'}</span><span>${last??'—'}</span><span class="${change<0?'minus':'plus'}">${change==null?'—':change>0?'+'+change:change}</span>
 <span>${!goal||last==null?'—':Math.max(0,goal-last)}</span></div>`;
 }).join('')}</div><small>Шкала до 100. Изменение относительно предыдущего школьного пробника в другой день.</small>`);
}
function forecast(sub){
 const {samples,low,high}=scoreTrend(sub);
 return low===null?empty('Для оценки диапазона нужны школьные пробники минимум за три разных дня.'):
 `<div class="estimate"><strong>Ориентир · ${low}–${high} из 100</strong>
 <small>Учтено пробников за разные дни — ${samples.length}. Диапазон от минимума до максимума показывает разброс результатов. Первичные баллы тренировок сюда не входят.</small></div>`;
}
function gainPanel(st){
 const list=st.numbers.filter(g=>g.loss||knowledge(g).guessed).sort((a,b)=>priority(b)-priority(a)).slice(0,4);
 if(!list.length)return '';
 return panel('Где можно добрать баллы',empty('Сначала навыки с частыми потерями, неустойчивыми ответами и меньшими затратами времени. Учитываем сложность, вес задания и число разных примеров.')+
 list.map(g=>{
  const q=g.items[0].q,{unique,guessed}=knowledge(g);
  return `<div class="item"><div><b>№ ${q.n} · ${esc(q.skill)}</b>
  <small>Потеряно ${g.loss} из ${g.max} · ${duration(g.seconds/g.n)} в среднем${guessed?' · наугад '+guessed:''}</small>
  <small>${unique<3?'Мало данных, проверь ещё раз':`Средняя потеря за задание — ${(g.loss/g.n).toFixed(1).replace('.',',')} из ${q.max}`}</small></div>
  ${startBtn('similar','Попробовать','soft',`data-id="${q.id}"`)}</div>`;
 }).join(''));
}
function knowledgeMap(st){
 const sub=state.sub,groups=new Map(st.numbers.map(g=>[g.key,g]));
 const view=Array.from({length:subjects[sub].count},(_,i)=>{
  const n=i+1,g=groups.get(n),q=builtins.get(sub+'.'+n+'.1'),k=knowledge(g);
  const pct=Math.round(k.rate*100);
  const css=k.unique<3?'few':pct<50?'low':pct<80||k.guessed?'mid':'high';
  return btn('number',`<span class="position">№ ${n}</span><span class="cell"><b>${esc(q.skill)}</b>
   <small>${g?`Попыток — ${g.n} · разных заданий — ${k.unique} · ${duration(g.seconds/g.n)} в среднем${k.guessed?' · наугад '+k.guessed:''}`:'Ещё не решал'}</small></span>
   <span class="rate ${css}">${k.unique<3?'Мало данных':pct+'%'}</span>`,'mapRow',`data-n="${n}"`);
 });
 return panel('Карта знаний',`<p class="quiet">Доля первичных баллов по последним 12 ответам на каждый номер. Нужно решить хотя бы три разные задачи. Нажми на строку, чтобы потренироваться.</p>${view.join('')}`,
 `<small>Опробовано ${groups.size} из ${subjects[sub].count}</small>`);
}
const samplePack={format:'vector-1',title:'Прямоугольники',sub:'math',tasks:[
 {n:1,variant:1000,level:1,prompt:'Периметр прямоугольника равен 86. Одна сторона равна 19. Найдите вторую сторону.',answer:'24',explain:'Сумма сторон равна 86 : 2 = 43. Вторая сторона равна 43 − 19 = 24.'}
]};
