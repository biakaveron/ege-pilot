// Импортируются только данные. Идентификаторы 1000+ зарезервированы
// для локальных наборов, контрольные задания нельзя заменить.
const builtins=new Map();
function readPacks(packs,savedCount=0){
 const extra=new Map(),titles=new Set(),seen=new Set();
 const requireValue=v=>{if(!v)throw Error('Проверь формат, номера, ответы и уникальность заданий в наборе.');};
 const text=(x,max=6000)=>typeof x==='string'&&x.trim().length>0&&x.length<=max;
 requireValue(Array.isArray(packs)&&packs.length<=50);
 const signature=q=>JSON.stringify([q.sub,q.prompt.trim(),q.passage||'',(q.options||[]).slice().sort()]);
 // Совпадение с новым пробником не должно мешать открыть старую историю.
 // Исходный ответ оставляем в архиве, в новые тренировки его не выдаём.
 const newExams=new Map();
 if(packs.length)for(const item of builtins.values()){
  if(item.fipi)continue;
  if(item.examVariant>2)newExams.set(signature(item),item.examVariant);
  else seen.add(signature(item));
 }
 for(const [index,pack] of packs.entries()){
  requireValue(pack?.format==='vector-1'&&knownSub(pack.sub)&&text(pack.title,60)&&!titles.has(pack.title));
  titles.add(pack.title);
  requireValue(Array.isArray(pack.tasks)&&pack.tasks.length&&pack.tasks.length<=100);
  const sub=pack.sub;
  for(const item of pack.tasks){
   requireValue(item&&Number.isInteger(item.n)&&Number.isInteger(item.variant)&&item.variant>=1000&&item.variant<=999999);
   const id=sub+'.'+item.n+'.'+item.variant;
   const base=builtins.get(sub+'.'+item.n+'.1');
   requireValue(base&&!extra.has(id)&&[1,2,3].includes(item.level)&&text(item.prompt)&&text(item.explain)&&
    (item.passage==null||text(item.passage,15000)));
   const q={id,sub,n:item.n,variant:item.variant,skill:base.skill,topic:base.topic,max:base.max,level:item.level,
    prompt:item.prompt,passage:item.passage||'',type:base.type,explain:item.explain,pack:pack.title};
   if(q.type==='manual'){
    requireValue(Array.isArray(item.criteria)&&item.criteria.length===base.criteria.length&&item.criteria.every((c,i)=>
     Array.isArray(c)&&text(c[0])&&c[1]===base.criteria[i][1]));
    q.criteria=item.criteria;
   }else{
    requireValue(text(item.answer,180));
    q.answer=item.answer.trim();
    // В №26 номера предложений могут быть двузначными. «12» — один
    // номер, а «12 14» — набор из двух номеров в любом порядке.
    if(sub==='russian'&&q.n===26&&item.options==null){
     requireValue(/^[1-9]\d*(?:\s+[1-9]\d*)*$/.test(q.answer));
     q.type=/\s/.test(q.answer)?'set':'text';
    }
    if(q.type==='sequence')requireValue(/^[1-9]{5}$/.test(q.answer));
    if(q.type==='set'){
     if(item.options!=null){
      requireValue(Array.isArray(item.options)&&item.options.length>=2&&item.options.length<=9&&
       item.options.every(t=>text(t,1000))&&new Set(item.options).size===item.options.length);
      q.options=item.options;
      requireValue(/^[1-9]+$/.test(q.answer)&&[...q.answer].every(c=>+c<=q.options.length));
     }
     const digits=parts(q.answer,q.answer);
     requireValue(new Set(digits).size===digits.length);
    }
    requireValue(gradeShort(q,q.answer)===q.max);
   }
   const key=signature(q);
   if(newExams.has(key)){
    requireValue(index<savedCount);
    q.examVariant=newExams.get(key);
   }
   requireValue(!seen.has(key));seen.add(key);extra.set(id,q);
  }
 }
 return extra;
}
function installPacks(){
 const extra=readPacks(state.packs,state.packs.length);
 questions.clear();
 for(const [id,q] of builtins)questions.set(id,q);
 for(const [id,q] of extra)questions.set(id,q);
 for(const sub of Object.keys(subjects))catalog[sub]=[...questions.values()].filter(q=>q.sub===sub&&!q.fipi);
}
async function addPack(file){
 if(blocked)throw Error('Сначала устрани ошибку сохранения.');
 if(file.size>500000)throw Error('Допустимый размер файла — до 500 КБ.');
 let pack;
 try{pack=JSON.parse(await file.text());}catch{throw Error('Не удалось прочитать файл JSON.');}
 const packs=[...state.packs,pack];
 readPacks(packs,state.packs.length);
 if(!confirm(`Добавить набор «${pack.title}»? Заданий — ${pack.tasks.length}.`))return;
 const prev=state.packs;
 state.packs=packs;save();
 if(warning){state.packs=prev;throw Error(warning);}
 installPacks();state.sub=pack.sub;save();page='practice';levelFilter=0;render();
}
