function paintTimer(r){
 const left=clockLeft(r);
 $('#timer').textContent=duration(left);
 const at=[1,5,10,30].find(m=>left<=m*60&&r.limit>m*60);
 const msg=at?(at===1?'Последняя минута':at<=5?'Проверь пропуски':at===10?'Вернись к флажкам':'Не больше 30 минут'):'';
 if($('#clockNote').textContent!==msg)$('#clockNote').textContent=msg;
 $('.clockBox').classList.toggle('urgent',!!at);
}
function examControls(r,row){
 const next=r.rows.map((v,i)=>i).slice(r.index+1).concat(Array.from({length:r.index},(_,i)=>i)).find(i=>r.rows[i].flagged);
 return `<div class="examRibbon"><div class="buttons">${btn('flag',icon('flag')+(row.flagged?'Снять флажок':'Отметить'),row.flagged?'marked':'soft',`aria-pressed="${!!row.flagged}"`)}
 ${next!=null?btn('jump','К флажку № '+(next+1),'link',`data-i="${next}"`):''}</div>
 <small>Без ответа — <b id="blankCount">${r.rows.filter(v=>!isAnswered(v)).length}</b> · флажков — ${r.rows.filter(v=>v.flagged).length}</small></div>`;
}
function scratchpad(row){
 return `<details class="scratch" ${row.scratch?'open':''}><summary>Черновик к заданию</summary>
 <small>Только для тебя. Записи не проверяются и не заменяют ответ.</small>
 <textarea rows="4" id="scratch" aria-label="Черновик" placeholder="Вычисления, тезисы, промежуточный ответ">${esc(row.scratch)}</textarea></details>`;
}
const studyTime=r=>total(r.rows,row=>row.seconds);
const examElapsed=r=>Math.max(0,Math.min(r.limit,(r.finished-r.started)/1000));
function strategy(r){
 const graded=r.rows.filter(v=>v.points!=null);
 const slow=graded.filter(v=>isMiss(v)&&isAnswered(v)).sort((a,b)=>b.seconds-a.seconds)[0];
 const blanks=r.rows.filter(v=>!isAnswered(v));
 const flagged=r.rows.filter(v=>v.flagged&&isMiss(v));
 const notes=[];
 if(slow&&slow.seconds>=60){
  const q=questions.get(slow.id);
  const skipped=blanks.filter(v=>v!==slow&&v.seconds<slow.seconds).slice(0,3);
  notes.push(`В № ${paperNumber(q)} за ${duration(slow.seconds)} получено ${slow.points} из ${q.max} б. ${skipped.length?'Без ответа остались № '+skipped.map(v=>paperNumber(questions.get(v.id))).join(', ')+'. В следующий раз поставь флажок и сначала попробуй эти задания.':'Разбери решение и проверь, какой шаг отнял больше всего времени.'}`);
 }else if(blanks.length){
  notes.push(`Пропущено заданий — ${blanks.length}. Попробуй сначала пройти все знакомые номера, а в последние 10 минут вернись к пропускам.`);
 }
 if(flagged.length)notes.push(`Отмеченные номера с потерей баллов — ${flagged.map(v=>paperNumber(questions.get(v.id))).join(', ')}. Отработай их отдельно без таймера.`);
 if(score(r).pending)notes.push('Часть решений пока без оценки. После самопроверки советы и баллы обновятся.');
 if(!notes.length)notes.push(score(r).missed?'Начни с разбора номера с наибольшей потерей баллов. Перед сдачей оставь время на проверку записи ответа.':'Все ответы оценены на полный балл. Сравни время решения с другим вариантом.');
 return notes;
}
function examReport(r){
 const peak=Math.max(1,...r.rows.map(row=>row.seconds));
 const timeList=r.rows.map((row,i)=>{
  const q=questions.get(row.id);
  return btn('inspect',`<b>№ ${paperNumber(q)}${row.flagged?' ⚑':''}</b><progress value="${row.seconds}" max="${peak}"></progress><span>${duration(row.seconds)}</span>
  <span class="tag ${row.points==null?'wait':isMiss(row)?'bad':''}">${row.points==null?'Оценить':!isAnswered(row)?'Пропуск':row.points+' / '+q.max}</span>`,'timeRow',`data-i="${i}"`);
 }).join('');
 return panel(isControl(r)?'Как распределилось время':'Стратегия пробника',`<div class="strip"><div><b>${duration(examElapsed(r))}</b>Прошло по таймеру</div><div><b>${duration(studyTime(r))}</b>На экране заданий</div></div>
 ${strategy(r).map(t=>`<p>${esc(t)}</p>`).join('')}
 <details class="timings"><summary>Время по каждому номеру</summary><p class="quiet">Полосы показывают время относительно самого долгого задания. Выбери номер для разбора.</p>${timeList}</details>`,isControl(r)?goBtn('controls','К контрольным'):goBtn('exams','Сравнение'));
}
const examList=()=>state.runs.filter(r=>r.sub===state.sub&&r.kind==='exam');
function comparison(a,b){
 if(!a||!b||a===b)return empty('Выбери две разные попытки.');
 const sa=score(a),sb=score(b);
 const diff=n=>(n>0?'+':'')+n;
 const line=(label,x,y)=>`<div><b>${label}</b><span>${x}</span><span>${y}</span></div>`;
 const hit=s=>s.earned+' / '+s.graded+(s.pending?'*':'');
 const delta=examElapsed(b)-examElapsed(a);
 return `<div class="compareTable">${line('Показатель','А','Б')}${line('Первичные баллы',hit(sa),hit(sb))}
 ${line('Время',duration(examElapsed(a)),duration(examElapsed(b)))}${line('Пропуски',a.rows.filter(v=>!isAnswered(v)).length,b.rows.filter(v=>!isAnswered(v)).length)}
 ${line('Ждут оценки',sa.pending,sb.pending)}</div>
 ${sa.max!==sb.max?empty('В этих работах разные максимумы. Сравнивай доли баллов за оценённую часть — '+(sa.pct??'—')+'% и '+(sb.pct??'—')+'%.'):sa.pending||sb.pending?empty('* Показаны баллы только за оценённую часть. Заверши самопроверку для сравнения итогов.'):
 `<p>Б относительно А · изменение баллов ${diff(sb.earned-sa.earned)} · ${delta===0?'одинаковое время':(delta>0?'дольше на ':'быстрее на ')+duration(Math.abs(delta))}</p>`}
 <div class="buttons">${runBtn(a,'Разбор А') }${runBtn(b,'Разбор Б')}</div>
 <details><summary>Сравнить по номерам</summary><div class="compareTable">${line('Балл и время','А','Б')}
 ${[...new Set([...a.rows,...b.rows].map(v=>questions.get(v.id).n))].sort((x,y)=>x-y).map(n=>{
  const find=r=>r.rows.find(x=>questions.get(x.id).n===n);
  const row=find(a),other=find(b);
  const cell=v=>v?(v.points??'—')+' б. · '+duration(v.seconds):'—';
  const label=v=>v?'№ '+paperNumber(questions.get(v.id)):'—';
  return line(label(row)===label(other)?label(row):label(row)+' / '+label(other),cell(row),cell(other));
 }).join('')}</div></details>`;
}
function comparePanel(){
 const runs=examList();
 if(runs.length<2)return panel('Сравнение пробников',empty('Пройди два пробника по этому предмету. Здесь можно будет сравнить баллы, пропуски и время для каждого номера.'));
 const picker=(letter,index)=>`<label>Попытка ${letter==='A'?'А':'Б'}<select id="compare${letter}">${runs.map((r,i)=>`<option value="${r.id}" ${i===index?'selected':''}>${runs.length-i}. ${showDate(r.finished)}${r.edition?'':' · архив 1.6'} · ${examNumber(r)>=2023?esc(r.title):'вариант '+(examNumber(r)??'—')}</option>`).join('')}</select></label>`;
 return panel('Сравнение пробников',`<div class="two">${picker('A',1)}${picker('B',0)}</div><div id="comparison">${comparison(runs[1],runs[0])}</div>`);
}
function refreshComparison(){
 const runs=examList(),get=id=>runs.find(r=>r.id===$(id).value);
 $('#comparison').innerHTML=comparison(get('#compareA'),get('#compareB'));
}
