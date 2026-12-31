// Оригинальные документы остаются у ученика. Банк содержит только бланки и ключи.
let examGroup='training';
const fipiTitle=m=>m.year===2027?'Демоверсия ФИПИ 2027':'Открытый ЕГЭ '+m.year;
function loadFipi(){
 for(const [id,m] of Object.entries(fipiCatalog)){
  const {sub,year}=m,data=fipiAnswers[id.slice(0,2)][year];
  const {answers,rules,max,topics,minutes}=data;
  m.id=id;m.auto=answers.length;m.total=max.reduce((a,b)=>a+b);m.minutes=minutes;
  const list=max.map((points,i)=>{
   const paperN=i+1;
   // В 2024 добавили векторы. С 2025 русский №26 стал №22, а №22–25 сдвинулись.
   let n=paperN;
   if(sub==='math'&&year===2023&&n>1)n++;
   if(sub==='russian'&&year<2025&&n>=22&&n<=26)n=n===26?22:n+1;
   const base=builtins.get(sub+'.'+n+'.1');
   const type=i>=answers.length?'manual':rules[i]==='seq'?'sequence':rules[i];
   const q={sub,id:'fipi.'+id+'.'+paperN,variant:year,examVariant:year,fipi:id,paperN,n,
    level:base.level,topic:base.topic,skill:topics[i],max:points,type,
    prompt:fipiTitle(m)+' · задание № '+paperN};
   if(type==='manual'){
    q.criteria=fipiCriteria(q);
    q.explain=fipiGuide(q);
   }else{
    const [key,why]=answers[i];
    [q.answer,...q.aliases]=key.split('|').map(v=>v.trim());q.explain=why;
   }
   questions.set(q.id,q);builtins.set(q.id,q);
   return q;
  });
  examSets[sub].set(year,list);
 }
}
function fipiCriteria(q){
 if(q.sub==='russian'){
  const old=q.examVariant<2025;
  const labels=old?['Проблема','Комментарий','Авторская позиция','Своё отношение','Логика и связность',q.examVariant===2024?'Богатство речи':'Точность речи','Орфография','Пунктуация','Грамматика','Речевые нормы','Этические нормы','Фактическая точность']:
   ['Позиция автора','Комментарий','Своё отношение и обоснование','Фактическая точность','Логичность','Этические нормы','Орфография','Пунктуация','Грамматика','Речевые нормы'];
  const points=q.examVariant===2023?[1,5,1,1,2,2,3,3,2,2,1,1]:old?[1,3,1,1,2,1,3,3,2,2,1,1]:[1,3,2,1,2,1,3,3,3,3];
  return labels.map((label,i)=>['К'+(i+1)+' · '+label,points[i]]);
 }
 if(q.sub==='social'&&q.n===18)return [['Признаки понятия',1],['Объяснение связи',1]];
 if(q.sub==='social'&&q.n===21)return [['Изменение равновесной цены',1],['Фактор и его влияние',1],['Прогноз по условию',1]];
 if(q.sub==='social'&&q.n===22)return Array.from({length:4},(_,i)=>['Ответ на вопрос '+(i+1),1]);
 if(q.sub==='math'&&q.n===16&&q.examVariant===2027)return [['Обоснованная математическая модель',1],['Вычисления и итоговый ответ',1]];
 if(q.sub==='social'&&q.n===24)return [['Раскрытие темы в плане',3],['Корректность формулировок',1]];
 if(q.sub==='social'&&q.n===25)return [['Обоснование',2],['Ответ на вопрос',1],['Примеры',3]];
 return [['Балл за решение по критериям своего года',q.max]];
}
function fipiGuide(q){
 const demo=q.examVariant===2027;
 const advice=q.sub==='russian'?'Проверь объём, работу с исходным текстом и обоснование собственной позиции. Оцени содержание и грамотность отдельно.':
 q.sub==='math'?({
  13:'Сверь все серии корней и отбор на заданном отрезке.'+(demo?' За верный пункт «а» или только вычислительную ошибку при верном ходе обоих пунктов можно получить 1 балл.':''),
  14:'Проверь доказательство и обоснование каждого шага вычислений.',
  15:'Учти область определения, знаки и включение граничных точек.',
  16:'Сопоставь модель с условием по периодам и проверь единицы измерения.',
  17:'Разбери доказательство отдельно от расчётов. Проверь геометрические обоснования.',
  18:'Проверь полноту разбора случаев и граничные значения параметра.',
  19:'Для каждого пункта нужны обоснование и ответ. Проверь, доказана ли невозможность остальных случаев.'
 })[q.n]:({
  17:'Отметь ответы на каждый вопрос по тексту. Проверь, не искажена ли мысль автора.'+(demo?' Три верных ответа дают 2 балла, два — 1 балл, меньше двух — 0.':''),
  18:'Сверь число требуемых признаков и объяснение связи понятий.',
  19:'Проверь каждый пример отдельно. Назови участника, его действие и связь с условием.',
  20:'Каждое суждение должно содержать самостоятельный довод и объяснение.',
  21:'Проверь направление изменения цены, фактор с объяснением и прогноз при новом условии.',
  22:'Раздели ответ по вопросам. Проверь каждое требуемое положение и его обоснование.',
  23:'Свяжи каждое объяснение с конкретным конституционным положением.',
  24:'Проверь существенные пункты, детализацию и точность формулировок по требованиям своего года.',
  25:'Раздели обоснование, ответ на вопрос и конкретные примеры. Для каждого примера проверь связь с вопросом.'
 })[q.n];
 return advice+(demo?' Сверь с разделом оценивания в PDF.':' В открытом варианте нет эталона. Используй критерии демоверсии этого года как ориентир или оставь задание до проверки учителем.');
}
function fipiPanel(st){
 const items=Object.values(fipiCatalog).filter(m=>m.sub===state.sub&&(m.year===2027)===(examGroup==='demo')).sort((a,b)=>b.year-a.year);
 const demo=examGroup==='demo';
 const cards=items.map(m=>{
  const active=examNumber(state.active[state.sub])===m.year;
  const last=st.runs.find(r=>examNumber(r)===m.year),result=last&&score(last);
  const status=active?'Таймер идёт':!last?'':result.pending?'Оценить ещё '+result.pending:result.earned+' из '+result.max+' б.';
  return `<section class="fipiCard" data-paper="${m.id}"><div class="line"><h3>${fipiTitle(m)}</h3>${status?'<span class="tag">'+status+'</span>':''}</div>
   <small>${minuteTime(m.minutes)} · Заданий — ${itemsCount(m)} · До ${m.total} первичных баллов</small>
   ${fileControls(m)}
   <div class="buttons">${active?btn('resume','Продолжить','primary'):btn('paperStart',last?'Пройти ещё раз':'Начать пробник','primary','data-doc="'+m.id+'"')}
   ${last?runBtn(last,result.pending?'Оценить решения':'Разбор','soft',result.pending?'data-filter="pending" data-row="'+last.rows.findIndex(v=>v.points==null)+'"':''):''}</div></section>`;
 }).join('');
 return panel(demo?'Демоверсия ФИПИ · 2027':'Открытые варианты ФИПИ',`
  <p>Скачай ZIP с сайта ФИПИ и выбери его здесь. Нужный PDF откроется рядом с бланком и останется на устройстве для занятий без интернета.</p>
  <small>Можно решать и с распечаткой. Таймер запустится только после старта и продолжит идти при выходе.</small>
  <div class="two fipiGrid">${cards}</div>
  <p>Автопроверка охватывает № 1–${subjects[state.sub].auto}${!demo&&state.sub==='math'?' (в 2023 году — № 1–11)':''}. ${demo?'Ключи и критерии взяты из демоверсии. Если есть «ИЛИ», решай первый пример.':'Ключи и пояснения составлены для «Вектора». Официальных ответов в этих файлах нет.'}</p>
  <small>Развёрнутые ответы оцени самостоятельно или вместе с учителем. Баллы за пробник ориентировочные. PDF хранится отдельно от резервной копии прогресса.</small>`);
}
const itemsCount=m=>examSets[m.sub].get(m.year).length;
function examTabs(){
 return '<div class="tabs paperTabs">'+[['training','Тренировочные'],['open','ЕГЭ прошлых лет'],['demo','Демоверсия ФИПИ']].map(([key,title])=>
  btn('paperTab',title,key===examGroup?'on':'',`data-group="${key}" aria-pressed="${key===examGroup}"`)).join('')+'</div>';
}
function paperHint(q,review){
 const m=fipiCatalog[q.fipi],demo=m.year===2027;
 const extra=demo?'Если есть «ИЛИ», используй первый пример.':'';
 if(review)return `<div class="paperHint"><small>${demo?'Ключи ФИПИ · первый пример':'Открытый вариант · авторская проверка'}${q.paperN!==q.n?' · В программе 2027 это № '+q.n:''}</small>
  ${paperFiles.has(m.id)?btn('paperView','Условие в PDF','link','data-id="'+q.id+'"')+(demo?btn('paperView','Проверка по PDF','link','data-solution="1" data-id="'+q.id+'"'):''):fileControls(m)}
  ${!demo&&q.type==='manual'?`<a href="https://doc.fipi.ru/ege/demoversii-specifikacii-kodifikatory/${m.year}/${m.id.slice(0,2)}_11_${m.year}.zip" target="_blank" rel="noopener">Демоверсия ${m.year} с критериями (ZIP)</a>`:''}</div>`;
 return `<div class="paperHint">${extra?'<small>'+extra+'</small>':''}${paperFiles.has(m.id)?paperViewer(q):'<p>Найди № '+q.paperN+' в своём экземпляре.</p>'+fileControls(m)}</div>`;
}
