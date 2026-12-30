// Длительность частей — ориентир для занятий. На экзамене действует единый таймер.
function controlMinutes(sub,kind){
 const first={social:60,russian:110,math:60}[sub];
 return {express:15,themeControl:30,firstPart:first,secondPart:subjects[sub].minutes-first,weekTest:30}[kind];
}
function controlWeek(sub){
 const day=dayIndex(),recent=ms=>dayIndex(ms)>day-7&&dayIndex(ms)<=day;
 const studied=new Set(),difficult=new Set(),examples=new Set(),labels=new Set();
 for(const r of state.runs){
  if(r.sub!==sub||!recent(r.finished))continue;
  for(const row of r.rows){
   const q=questions.get(row.id);
   if(!isAnswered(row)&&!row.seconds)continue;
   studied.add(q.n);examples.add(q.id);labels.add(skillLabel(q));
   if(isMiss(row)||row.guessed)difficult.add(q.n);
  }
 }
 for(const e of state.labLog){
  if(!e.code.startsWith(sub+'.')||!recent(e.at))continue;
  for(const n of toolFor(e.code)?.nums||[]){
   studied.add(n);if(e.ok===false)difficult.add(n);
  }
 }
 for(const e of expertLog()){
  if(e.sub!==sub||!recent(e.at))continue;
  studied.add(e.n);if(e.ok===false)difficult.add(e.n);
 }
 return {studied,difficult,examples,labels};
}
function controlTasks(sub,kind,{topic}={}){
 const s=subjects[sub],st=statistics(sub);
 // Контрольные составляем из проверенного тренировочного банка, без локальных наборов.
 const pool=shuffled(training(sub).filter(q=>!q.pack));
 const seen=q=>st.latest.get(q.id)?.r.finished||0;
 pool.sort((a,b)=>seen(a)-seen(b));
 if(kind==='firstPart'||kind==='secondPart'){
  const result=[],passages=new Map();
  for(let n=kind==='firstPart'?1:s.auto+1;n<=(kind==='firstPart'?s.auto:s.count);n++){
   const group=pool.filter(q=>q.n===n);
   const fromText=group.find(q=>q.passage&&passages.has(q.passage));
   const pick=fromText||group[0];
   if(!pick)return [];
   if(pick.passage)passages.set(pick.passage,true);
   result.push(pick);
  }
  return result;
 }
 if(kind==='express')return [...new Set(pool.filter(q=>q.n<=s.auto).map(q=>q.n))].slice(0,5).map(n=>pool.find(q=>q.n===n));
 const selected=[],take=q=>{selected.push(q);left-=estimatedMinutes(q);};
 let left=controlMinutes(sub,kind);
 if(kind==='themeControl'){
  const list=pool.filter(q=>q.topic===topic&&estimatedMinutes(q)<=left);
  const added=new Set();
  for(const q of list)if(!added.has(q.n)&&estimatedMinutes(q)<=left&&selected.length<8){take(q);added.add(q.n);}
  for(const q of list)if(!selected.includes(q)&&estimatedMinutes(q)<=left&&selected.length<8)take(q);
 }else if(kind==='weekTest'){
  const {studied,difficult,examples,labels}=controlWeek(sub);
  const order=shuffled([...studied]).sort((a,b)=>Number(difficult.has(b))-Number(difficult.has(a)));
  for(const n of order){
   const options=pool.filter(q=>q.n===n&&estimatedMinutes(q)<=left);
   const fresh=options.filter(q=>!examples.has(q.id));
   const q=fresh.find(t=>labels.has(skillLabel(t)))||fresh[0]||options[0];
   if(q&&selected.length<8)take(q);
  }
 }
 return selected;
}
function validControl(r,extra){
 const s=subjects[r.sub],qs=r.rows.map(x=>builtins.get(x.id));
 if(r.limit!==60*controlMinutes(r.sub,r.kind)||qs.some(q=>!q||q.sub!==r.sub||q.examVariant||extra.has(q.id)))return false;
 if(r.kind==='express')return qs.length===5&&new Set(qs.map(q=>q.n)).size===5&&qs.every(q=>q.n<=s.auto);
 if(r.kind==='firstPart'||r.kind==='secondPart'){
  const start=r.kind==='firstPart'?0:s.auto;
  return qs.length===(start?s.count-start:s.auto)&&qs.every((q,i)=>q.n===start+1+i);
 }
 if(qs.length>8||total(qs,estimatedMinutes)>30)return false;
 return r.kind==='weekTest'?new Set(qs.map(q=>q.n)).size===qs.length:qs.every(q=>q.topic===r.topic);
}
function controlHistory(sub){
 const records=state.runs.filter(r=>r.sub===sub&&isControl(r));
 const summary=records.slice(0,3).map(r=>{
  const s=score(r);
  return `<div class="item"><div><b>${esc(r.title)}</b><small>${showDate(r.finished)} · ${s.pending?'Оценить ещё '+s.pending:s.earned+' из '+s.max+' б. · '+s.pct+'%'}</small></div>${runBtn(r,s.pending?'Оценить':'Разбор','soft',s.pending?'data-filter="pending"':'')}</div>`;
 });
 if(records.length>3)summary.push(`<details><summary>Предыдущие контрольные · ${records.length-3}</summary>${records.slice(3).map(r=>`<div class="item">${runBtn(r,esc(r.title)+' · '+showDate(r.finished))}${score(r).pending?'Самопроверка':score(r).pct+'%'}</div>`).join('')}</details>`);
 return panel('Результаты контрольных',summary.join('')||empty('Здесь появятся сданные контрольные по выбранному предмету. Оценки тренировок и полных пробников учитываются отдельно.'));
}
function controlsPage(){
 const sub=state.sub,s=subjects[sub],week=controlWeek(sub);
 const pool=training(sub).filter(q=>!q.pack&&estimatedMinutes(q)<=30);
 const topics=[...new Set(pool.map(q=>q.topic))];
 const weekly=pool.some(q=>week.studied.has(q.n));
 const card=(kind,body,enabled=true)=>`<section class="panel controlCard">
 <div class="line"><h2>${modes[kind]}</h2><span class="timePill">${icon('clock')}${controlMinutes(sub,kind)} мин</span></div>
 ${body}${enabled?startBtn(kind,'Начать '+icon('arrow')):''}</section>`;
 return draft()+`<p class="quiet">Таймер идёт и после выхода. Проверка откроется после сдачи. Срезы собираются из тренировок, поэтому задания могут повторяться.</p>
 <div class="controlGrid">${card('express','<p>Пять разных номеров из первой части. Быстрая проверка без подсказок.</p>')}
 ${card('weekTest',weekly?'<p>До восьми заданий по номерам, которые ты разбирал за последние семь дней. Сначала трудные.</p>':'<p>Пока нет подходящих заданий за семь дней. Реши короткий тест или позанимайся в практикуме.</p>'+goBtn('practice','К тренировкам'),weekly)}
 ${card('firstPart',`<p>Все номера с 1 по ${s.auto}. Проверка кратких ответов сразу после сдачи.</p>`)}
 ${card('secondPart',`<p>${sub==='russian'?'Сочинение № 27':'Все номера с '+(s.auto+1)+' по '+s.count}. Пиши здесь или на бумаге, затем оцени работу по критериям.</p>`)}
 ${card('themeControl',`<label>Тема<select id="controlTopic">${topics.map(t=>`<option>${esc(t)}</option>`).join('')}</select></label><small>От одного до восьми заданий с учётом времени на решение.</small>`,!!topics.length)}
 </div><small>Время на каждую часть выбрано для занятий. В полном пробнике таймер общий.</small>`+controlHistory(sub);
}
