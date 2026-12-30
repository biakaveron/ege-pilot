// Справочник и тренажёры работают независимо от черновиков пробников.
window.LABS={};
const countWords=s=>(s.match(/[\p{L}]+(?:[-‐‑][\p{L}]+)*/gu)||[]).length;
let labView='tools',labId='',labSearch='',labNumber=0,labTick=0;
const labData=()=>window.LABS[state.sub];
const toolCode=(sub,id)=>sub+'.'+id;
const toolFor=code=>{
 const [sub,id]=code.split('.');
 return knownSub(sub)&&window.LABS[sub]?.tools.find(t=>t.id===id&&toolCode(sub,t.id)===code);
};
const validIndex=(v,list)=>Number.isInteger(v)&&v>=0&&v<list.length;
const validIndices=(a,list)=>Array.isArray(a)&&a.every(x=>validIndex(x,list))&&new Set(a).size===a.length;
const isSeconds=n=>Number.isFinite(n)&&n>=0;
function validLabs(s){
 for(const [code,d] of Object.entries(s.labs)){
  const tool=toolFor(code);
  if(!tool||!d||!validIndices(d.order,tool.items)||!d.order.length||!Number.isInteger(d.pos)||d.pos<0||d.pos>d.order.length||
     !Array.isArray(d.results)||d.results.length!==d.pos||!d.results.every(v=>typeof v==='boolean')||
     !isSeconds(d.seconds)||typeof d.show!=='boolean'||typeof d.text!=='string'||
     !Array.isArray(d.fields)||!d.fields.every(v=>typeof v==='string')||!Array.isArray(d.picks)||!Array.isArray(d.mix)||
     typeof d.x!=='number'||!(d.x>=-6&&d.x<=6))return false;
  const item=tool.items[d.order[d.pos]];
  if(!item)continue;
  const {kind}=item;
  if(!validIndices(d.checks,item.checks||[]))return false;
  const options=labOptions(item);
  if(!validIndices(d.mix,options)||d.mix.length!==options.length)return false;
  if(kind==='match'){
   if(d.picks.length!==item.pairs.length||!d.picks.every(v=>v===-1||validIndex(v,item.pairs)))return false;
  }else if(!validIndices(d.picks,options))return false;
  if(d.fields.length!==(item.fields?.length||0))return false;
 }
 return s.labLog.every(e=>{
  if(!e||typeof e.code!=='string')return false;
  const q=toolFor(e.code)?.items?.[e.index];
  return Number.isInteger(e.index)&&q&&typeof e.ok==='boolean'&&isSeconds(e.seconds)&&Number.isFinite(e.at)&&e.at>0&&e.at<8640000000000000&&
   (e.writing===undefined||q.kind==='write'&&Array.isArray(e.writing)&&e.writing.length===q.fields.length&&e.writing.every(s=>typeof s==='string'));
 });
}
function labOptions(item){
 return item.options||item.parts||item.pairs||item.fields||item.chunks||Array.from(item.word||'');
}
function newItem(d,tool){
 const q=tool.items[d.order[d.pos]];
 d.seconds=0;d.x=0;d.show=false;d.text='';d.checks=[];
 d.fields=q?.fields?.map(()=>'')||[];
 d.picks=q?.pairs?.map(()=>-1)||[];
 d.mix=q?shuffled(labOptions(q).map((_,i)=>i)):[];
 if(q?.kind==='match'&&d.mix.length>1&&d.mix.every((v,i)=>i===v))d.mix.push(d.mix.shift());
}
function labOpen(id,order){
 const code=toolCode(state.sub,id),tool=toolFor(code);
 if(!tool)return;
 labId=id;labView='active';page='lab';
 if(!state.labs[code]||order){
  const d=state.labs[code]={order:order||tool.items.map((_,i)=>i),pos:0,results:[]};
  newItem(d,tool);save();
 }
 labTick=Date.now();render();
}
function labNow(){
 if(page!=='lab'||labView!=='active')return;
 const code=toolCode(state.sub,labId),tool=toolFor(code),d=state.labs[code];
 if(d&&tool)return {code,tool,d,q:tool.items[d.order[d.pos]]};
}
function labTime(){
 const c=labNow();
 if(c?.q&&labTick)c.d.seconds+=Math.max(0,Date.now()-labTick)/1000;
 labTick=c?.q&&!document.hidden?Date.now():0;
}
const studyButton=(action,label,cls='soft',data='')=>btn('lab',label,cls,`data-do="${action}" ${data}`);
function labShortcut(){
 const {tools,articles}=labData();
 const open=tools.find(t=>{
  const d=state.labs[toolCode(state.sub,t.id)];
  return d&&d.pos<d.order.length;
 });
 return `<section class="studyStrip"><span class="studyLogo">${icon('lab')}</span><div><b>Практикум · ${subjects[state.sub].name}</b>
 <small>${open?'Можно продолжить · '+esc(open.title):'Тренажёров — '+tools.length+' · статей — '+articles.length}</small></div>
 <div class="buttons">${open?studyButton('open','Продолжить','primary',`data-tool="${open.id}"`):studyButton('tools','Тренажёры','primary')}${studyButton('theory','Теория')}</div></section>`;
}
function articleBlock(a,i,links=true){
 const sources=(a.sources||[]).filter(s=>/^https:\/\//.test(s.url)).map(s=>`<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.title)}</a>`).join(' · ');
 return `<details class="articleBox" data-article="${i}"><summary><span>${esc(a.title)}<small>${esc(a.section)} · № ${a.nums.join(', ')}</small></span></summary>
 <article>${esc(a.body)}</article><div class="sample"><b>Пример</b><article>${esc(a.example)}</article></div>
 <p class="pitfall"><b>Частая ошибка</b><br>${esc(a.pitfall)}</p>${sources?`<p>${sources}</p>`:''}
 ${links?`<div class="buttons">${a.nums.map(n=>startBtn('number','Решать № '+n,'soft',`data-n="${n}"`)).join('')}</div>`:''}</details>`;
}
function relatedTheory(q){
 const articles=window.LABS[q.sub].articles;
 return `<details class="related"><summary>${icon('lab')} Повторить теорию · № ${q.n}</summary>
 ${articles.map((a,i)=>a.nums.includes(q.n)?articleBlock(a,i,false):'').join('')}</details>`;
}
function labFilter(){
 const term=cleanText(labSearch);let visible=0;
 document.querySelectorAll('.theoryList [data-article]').forEach(el=>{
  const a=labData().articles[+el.dataset.article];
  const match=(!labNumber||a.nums.includes(labNumber))&&cleanText([a.title,a.section,a.body,a.example,a.pitfall].join(' ')).includes(term);
  el.hidden=!match;if(match)visible++;
 });
 if($('#articleCount'))$('#articleCount').textContent=visible?'Найдено статей — '+visible:'Совпадений нет. Измени запрос или номер.';
}
function lab(){
 const {tools,articles}=labData();
 if(labNow())return workout(labNow());
 const switcher=`<div class="labSwitch">${studyButton('tools','Тренажёры · '+tools.length,labView==='tools'?'primary':'soft')}
 ${studyButton('theory','Справочник · '+articles.length,labView==='theory'?'primary':'soft')}</div>`;
 if(labView==='theory')return switcher+`<section class="panel theoryList"><div class="two">
 <label>Найти в справочнике<input id="labQuery" type="search" value="${esc(labSearch)}" placeholder="Термин, правило или пример"></label>
 <label>Номер ЕГЭ<select id="labNumber"><option value="0">Все номера</option>${Array.from({length:subjects[state.sub].count},(_,i)=>`<option value="${i+1}" ${labNumber===i+1?'selected':''}>№ ${i+1}</option>`).join('')}</select></label></div>
 <small id="articleCount"></small>${articles.map((a,i)=>articleBlock(a,i)).join('')}</section>`;
 return switcher+sectionLinks('expert')+`<div class="toolGrid">${tools.map((tool,i)=>{
  const d=state.labs[toolCode(state.sub,tool.id)],finished=d?.pos===d?.order.length&&!!d;
  return studyButton('open',`<span class="toolTop"><span class="toolNum">${String(i+1).padStart(2,'0')}</span><small>№ ${tool.nums.join(', ')}</small>${icon('arrow')}</span>
  <b>${esc(tool.title)}</b><span>${esc(tool.description)}</span>
  <small>${d?(finished?'Завершено · верно '+d.results.filter(Boolean).length:'Продолжить · пройдено '+d.pos)+' из '+d.order.length:'Заданий — '+tool.items.length}</small>
  <progress max="${d?.order.length||tool.items.length}" value="${d?.pos||0}"></progress>`,'toolCard',`data-tool="${tool.id}"`);
 }).join('')}</div>`;
}
function graphPicture(q,x){
 const {a,b,c}=q.graph;
 const y=a*x*x+b*x+c,at=v=>162+24*v,num=v=>String(Math.round(v*100)/100).replace('.',',');
 const grid=Array.from({length:13},(_,i)=>i-6);
 return `<svg viewBox="0 0 324 324" class="plot" role="img" aria-label="График функции. Перемещай точку ползунком">
 <defs><clipPath id="frame"><rect x="18" y="18" width="288" height="288"/></clipPath></defs>
 ${grid.map(k=>`<path d="M18 ${at(k)}H306 M${at(k)} 18V306" stroke="${k?'#dce4df':'#344e50'}"/>${k?`<text x="${at(k)}" y="176">${k}</text><text x="150" y="${at(-k)+4}">${k}</text>`:''}`).join('')}
 <text x="314" y="155">x</text><text x="172" y="13">y</text><text x="154" y="176">0</text>
 <g clip-path="url(#frame)"><path d="M${Array.from({length:241},(_,j)=>{const t=j/20-6;return at(t)+' '+at(-(a*t*t+b*t+c));}).join(' L')}" stroke="#17685a" stroke-width="2.8" fill="none"/>
 <path d="M${at(x)} 162 V${at(-y)} H162" stroke="#ba501f" stroke-dasharray="4 3"/><circle cx="${at(x)}" cy="${at(-y)}" r="5" fill="#dc642e"/></g></svg>
 <b>x = ${num(x)} &nbsp; · &nbsp; y = ${num(y)}</b>`;
}
function itemUI(q,d){
 const select=(i,label,on=d.picks.includes(i))=>studyButton('pick',label,on?'selected':'',`data-index="${i}" aria-pressed="${on}"`);
 switch(q.kind){
  case 'card':return d.show?`<div class="sample"><article>${esc(q.answer)}</article></div>`:'';
  case 'choice':return `<div class="toolChoices">${d.mix.map(i=>select(i,esc(q.options[i]))).join('')}</div>`;
  case 'match':return q.pairs.map(([term],i)=>`<label class="pair"><span>${esc(term)}</span><select data-pair="${i}"><option value="-1">Выбери пару</option>${d.mix.map((j,k)=>`<option value="${j}" ${d.picks[i]===j?'selected':''}>${k+1}. ${esc(q.pairs[j][1])}</option>`).join('')}</select></label>`).join('')+
   `<div class="pairKey">${d.mix.map((j,k)=>`<p><b>${k+1}.</b> ${esc(q.pairs[j][1])}</p>`).join('')}</div>`;
  case 'build':return `<div class="assembly">${d.picks.map((j,i)=>select(j,(i+1)+'. '+esc(q.parts[j])+' ×')).join('')||'Выбери первый шаг'}</div>
   <div class="toolChoices">${d.mix.filter(i=>!d.picks.includes(i)).map(i=>select(i,esc(q.parts[i]))).join('')}</div>`;
  case 'stress':return `<div class="stress">${Array.from(q.word).map((c,i)=>/[аеёиоуыэюя]/i.test(c)?select(i,esc(d.picks.includes(i)?c.toUpperCase():c)):esc(c)).join('')}</div>`;
  case 'comma':return `<div class="commas">${q.chunks.map((s,i)=>esc(s)+(i<q.chunks.length-1?select(i,d.picks.includes(i)?',':'·'):'')).join('')}</div>`;
  case 'highlight':return `<div class="highlights">${q.chunks.map((s,i)=>select(i,esc(s))).join(' ')}</div>`;
  case 'write':return q.fields.map((name,i)=>`<label>${i+1}. ${esc(name)}<textarea data-field="${i}" rows="3" placeholder="Свой вариант">${esc(d.fields[i])}</textarea></label>`).join('')+
   `<small id="draftWords">Слов в ответе — ${countWords(d.fields.join(' '))}</small>`;
  default:return (q.kind==='graph'?`<div class="figure"><div id="plot">${graphPicture(q,d.x)}</div><label>Перемещай точку по оси x<input type="range" min="-6" max="6" step="0.5" id="plotX" value="${d.x}"></label></div>`:q.kind==='geometry'?`<div class="figure">${q.svg}</div>`:'')+
   `<label>Ответ<input id="toolNumber" type="text" autocomplete="off" placeholder="Введи число" value="${esc(d.text)}"></label>`;
 }
}
function canCheck(q,d){
 if(q.kind==='write')return d.fields.every(s=>s.trim());
 if(q.kind==='card'||q.kind==='comma')return true;
 if(q.kind==='match')return d.picks.every(i=>i>=0);
 if(['graph','number','geometry'].includes(q.kind))return isNumber(d.text);
 return d.picks.length>0;
}
function gradeLab(q,d){
 if(q.kind==='match')return d.picks.every((v,i)=>i===v);
 if(q.kind==='build')return [q.answer,...(q.alternatives||[])].some(a=>d.picks.join(',')===a.join(','));
 if(q.kind==='highlight'||q.kind==='comma')return d.picks.length===q.answer.length&&q.answer.every(i=>d.picks.includes(i));
 if(q.kind==='choice'||q.kind==='stress')return d.picks[0]===q.answer;
 return gradeShort({type:'number',answer:q.answer,max:1},d.text)===1;
}
function labKey(q,d){
 switch(q.kind){
  case 'stress':return Array.from(q.word).map((c,i)=>i===q.answer?c.toUpperCase():c).join('');
  case 'choice':return q.options[q.answer];
  case 'match':return q.pairs.map(pair=>pair.join(' — ')).join('\n');
  case 'build':return (d&&gradeLab(q,d)?d.picks:q.answer).map((v,i)=>(i+1)+'. '+q.parts[v]).join('\n');
  case 'comma':return q.chunks.map((chunk,i)=>chunk+(q.answer.includes(i)?',':'')).join(' ');
  case 'highlight':return q.answer.map(i=>q.chunks[i]).join(' ');
  default:return q.answer;
 }
}
function workout({tool,d,q}){
 const head=`<div class="line">${studyButton('tools','← Все тренажёры','link')}<small>${subjects[state.sub].name} · ${d.pos} из ${d.order.length}</small></div>
 <h2 class="toolHeading">${esc(tool.title)}</h2><progress max="${d.order.length}" value="${d.pos}"></progress>`;
 if(!q){
  const hits=d.results.filter(Boolean).length;
  return head+panel('Верно · '+hits+' из '+d.pos,`<p>${hits===d.pos?'Все задания пройдены.':'Можно повторить только задания, вызвавшие трудности.'}</p>
   <div class="buttons">${hits<d.pos?studyButton('retry','Закрепить ошибки','primary'):''}${studyButton('restart','Пройти заново')}${studyButton('tools','Другие тренажёры','link')}</div>`)+savedWriting(tool);
 }
 const self=['card','write'].includes(q.kind);
 const checked=d.show&&!self;
 const feedback=checked?`<div class="feedback ${gradeLab(q,d)?'':'miss'}"><b>${gradeLab(q,d)?'Верно':'Проверь ответ'}</b><article>${esc(labKey(q,d))}</article></div>`:
  d.show&&q.kind==='write'?`<div class="sample"><h3>Вариант разбора</h3>${q.sample.map((s,i)=>`<p><b>${esc(q.fields[i])}</b></p><article>${esc(s)}</article>`).join('')}
  <h3>Проверь себя</h3>${q.checks.map((s,i)=>`<label class="paper"><input type="checkbox" data-criterion="${i}" ${d.checks.includes(i)?'checked':''}>${esc(s)}</label>`).join('')}
  <b id="criteriaCount">Выполнено ${d.checks.length} из ${q.checks.length}</b></div>`:'';
 return head+`<section class="panel itemPanel">
 ${q.passage?`<details open class="passage"><summary>Исходный текст</summary><article>${esc(q.passage)}</article></details>`:''}
 <article class="prompt">${esc(q.prompt)}</article><fieldset ${d.show?'disabled':''}>${itemUI(q,d)}</fieldset>
 <div id="labFeedback">${feedback}${d.show?`<article>${esc(q.explain)}</article>`:''}</div>
 <div class="buttons controls">${!d.show?studyButton('reveal',q.kind==='card'?'Показать ответ':q.kind==='write'?'Сверить с образцом':'Проверить','primary',canCheck(q,d)?'':'disabled'):
  self?studyButton('again','Нужно повторить')+studyButton('know',q.kind==='card'?'Знаю':'Критерии выполнены','primary',q.kind==='write'&&q.checks.length!==d.checks.length?'disabled':''):
  studyButton('next',d.pos+1===d.order.length?'К результату':'Дальше '+icon('arrow'),'primary')}</div></section>
 <details class="related"><summary>${icon('lab')} Теория по теме</summary>${labData().articles.map((a,i)=>a.nums.some(n=>tool.nums.includes(n))?articleBlock(a,i,false):'').join('')}</details>${savedWriting(tool)}`;
}
function labInput(el){
 if(el.id==='labQuery'){labSearch=el.value;labFilter();return;}
 if(el.id==='labNumber'){labNumber=+el.value;labFilter();return;}
 const c=labNow();if(!c?.q)return;
 const {q,d}=c;
 if(d.show&&el.dataset.criterion!=null){
  d.checks=Array.from(document.querySelectorAll('[data-criterion]:checked'),x=>+x.dataset.criterion);
  $('#criteriaCount').textContent=`Выполнено ${d.checks.length} из ${q.checks.length}`;
  $('[data-do=know]').disabled=d.checks.length!==q.checks.length;
  labTime();save();return;
 }
 if(d.show)return;
 if(el.id==='toolNumber')d.text=el.value;
 else if(el.id==='plotX'){d.x=+el.value;$('#plot').innerHTML=graphPicture(q,d.x);}
 else if(el.dataset.field!=null){
  d.fields[+el.dataset.field]=el.value;
  $('#draftWords').textContent='Слов в ответе — '+countWords(d.fields.join(' '));
 }else if(el.dataset.pair!=null)d.picks[+el.dataset.pair]=+el.value;
 else return;
 $('[data-do=reveal]').disabled=!canCheck(q,d);
 labTime();save();
}
function labAction(data){
 const a=data.do;
 if(['tools','theory'].includes(a)){
  page='lab';labView=a;labSearch='';labNumber=0;render();return;
 }
 if(a==='open'){labOpen(data.tool);return;}
 const c=labNow();if(!c)return;
 const {d,tool,q,code}=c;
 if(a==='retry'||a==='restart'){
  labOpen(tool.id,a==='retry'?d.order.filter((_,i)=>!d.results[i]):tool.items.map((_,i)=>i));return;
 }
 if(!q)return;
 if(a==='pick'&&!d.show){
  const i=+data.index;
  if(['choice','stress'].includes(q.kind))d.picks=[i];
  else if(d.picks.includes(i))d.picks=d.picks.filter(n=>n!==i);
  else d.picks.push(i);
  const before=$(`[data-do="pick"][data-index="${i}"]`);
  const top=before?.getBoundingClientRect().top;
  save();render(true);
  const after=$(`[data-do="pick"][data-index="${i}"]`);
  if(q.kind!=='build'&&after&&top!==undefined){window.scrollBy(0,after.getBoundingClientRect().top-top);after.focus({preventScroll:true});}
  return;
 }
 if(a==='reveal'&&!d.show&&canCheck(q,d)){
  d.show=true;save();render(true);$('#labFeedback').scrollIntoView({block:'nearest'});return;
 }
 if(d.show&&['know','again','next'].includes(a)){
  const ok=a==='next'?gradeLab(q,d):a==='know';
  state.labLog.unshift({code,index:d.order[d.pos],ok,seconds:d.seconds,at:Date.now(),...(q.kind==='write'?{writing:d.fields.slice()}:{})});
  d.results.push(ok);d.pos++;newItem(d,tool);save();render();
 }
}
function savedWriting(tool){
 const responses=state.labLog.filter(e=>e.code===toolCode(state.sub,tool.id)&&e.writing);
 if(!responses.length)return '';
 return panel('Мои письменные ответы',responses.map(e=>{
  const q=tool.items[e.index];
  return `<details class="scratch"><summary>${showDate(e.at)} · упражнение ${e.index+1}</summary>
   <article>${esc(q.prompt)}</article>${e.writing.map((text,i)=>`<p><b>${esc(q.fields[i])}</b></p><article>${esc(text)}</article>`).join('')}</details>`;
 }).join(''));
}
