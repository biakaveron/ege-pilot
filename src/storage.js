// Снимок хранится целиком. Сверка версии и замена проходят в одной транзакции,
// поэтому две вкладки не могут незаметно затереть ответы друг друга.
const progressStore=(()=>{
 const dbName='vector-ege-2027';
 const signal=key+'-revision',recordKey='student',journal=key+'-pending-',fragments=[];
 const owner=Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
 let missing=false,db=null,revision=0,pending=Promise.resolve(),active=false,legacyRaw=null;
 let committed=0,baseOwner=null,closing=false,restoring=false;
 const conflict='Данные изменились в другой вкладке. Скачай копию текущей работы и обнови страницу.';
 function notice(text,stop=false){
  warning=text;if(stop)blocked=true;
  const el=document.getElementById('warning');
  if(el){el.textContent=warning;el.hidden=!warning;}
 }
 function open(){
  return new Promise((ok,fail)=>{
   const req=indexedDB.open(dbName,1);
   req.onupgradeneeded=()=>req.result.createObjectStore('progress');
   req.onerror=()=>fail(req.error);
   req.onsuccess=()=>ok(req.result);
  });
 }
 function read(){
  return new Promise((ok,fail)=>{
   const req=db.transaction('progress').objectStore('progress').get(recordKey);
   req.onsuccess=()=>ok(req.result);
   req.onerror=()=>fail(req.error);
  });
 }
 function write(raw){
  const before=revision,old=lastStored;
  if(raw===old&&!damaged&&revision)return pending;
  let tx;
  try{tx=db.transaction('progress','readwrite');}
  catch{notice('Нет доступа к хранилищу. Скачай копию перед выходом.',true);return Promise.resolve(false);}
  revision=before+1;lastStored=raw;
  const rev=revision;
  pending=new Promise(resolve=>{
   let stale=false;
   const table=tx.objectStore('progress'),req=table.get(recordKey);
   req.onsuccess=()=>{
    if((req.result?.rev??0)!==before||before&&req.result?.raw!==old){
     stale=true;tx.abort();return;
    }
    if(!before)table.put(legacyRaw,'migrated');
    const put=table.put({rev,raw,owner},recordKey);
    put.onsuccess=()=>{
     if(!before||damaged!==null){
      const verify=table.get(recordKey);
      verify.onsuccess=()=>{if(verify.result?.raw!==raw)tx.abort();};
     }
    };
   };
   tx.onabort=()=>{
    notice(stale?conflict:'Изменения не сохранены. Скачай резервную копию до выхода и проверь свободное место.',true);
    resolve(false);
   };
   tx.oncomplete=()=>{
    committed=rev;baseOwner=owner;
    try{localStorage.setItem(signal,String(rev));}catch{/* Сверка в IndexedDB работает и без уведомлений. */}
    resolve(true);
   };
  });
  return pending;
 }
 // При закрытии обычная транзакция может не дождаться ответа на get().
 // Синхронно оставляем только незавершённое сохранение до следующего открытия.
 // При нехватке места используем put с явным commit без ожидания событий.
 function checkpointExit(){
  if(!db||!active||blocked||committed===revision||!lastStored||closing||restoring)return;
  const draft={from:committed,baseOwner,owner,rev:revision,raw:lastStored};
  try{localStorage.setItem(journal+owner,JSON.stringify(draft));closing=true;return;}catch{}
  try{
   const tx=db.transaction('progress','readwrite');
   tx.objectStore('progress').put(draft,'exit:'+owner);
   tx.commit?.();closing=true;
  }catch{notice('Не удалось записать черновик. Скачай резервную копию перед выходом.',true);}
 }
 window.addEventListener('pageshow',()=>{closing=false;});
 async function recovery(){
  const tx=db.transaction('progress'),table=tx.objectStore('progress');
  const keys=table.getAllKeys(),records=table.getAll();
  await new Promise((ok,fail)=>{tx.oncomplete=ok;tx.onabort=fail;});
  const snapshot=records.result[keys.result.indexOf(recordKey)];
  const migrated=records.result[keys.result.indexOf('migrated')];
  const drafts=keys.result.flatMap((id,i)=>String(id).startsWith('exit:')?[{...records.result[i],id,local:null}]:[]);
  try{
   for(let i=0;i<localStorage.length;i++){
    const id=localStorage.key(i);
    if(!id?.startsWith(journal))continue;
    const local=localStorage.getItem(id);
    try{drafts.push({...JSON.parse(local),id,local});}catch{fragments.push(local);}
   }
  }catch{/* Доступ к локальному буферу может быть ограничен. */}
  const rev=snapshot?.rev??0;
  const eligible=[],confirmed=[];
  for(const d of drafts){
   if(typeof d.raw!=='string'){fragments.push(d.local||JSON.stringify(d));continue;}
   if(d.raw===snapshot?.raw||d.owner===snapshot?.owner&&rev>=d.rev){confirmed.push(d);continue;}
   if(typeof d.owner==='string'&&Number.isSafeInteger(d.rev)&&d.rev>rev&&
     ((rev===d.from&&(snapshot?.owner??null)===d.baseOwner)||(rev>d.from&&snapshot?.owner===d.owner))){
    try{validateSave(JSON.parse(d.raw));eligible.push(d);continue;}catch{}
   }
   fragments.push(d.raw);
  }
  // Несколько разных продолжений одной работы оставляем для ручного выбора.
  if(eligible.length===1)confirmed.push(eligible[0]);
  else for(const d of eligible)fragments.push(d.raw);
  return {snapshot,migrated,confirmed,recovered:eligible.length===1?eligible[0]:null};
 }
 async function start(){
  try{db=await open();}
  catch{
   try{
    if(localStorage.getItem(signal)!==null)throw Error();
    restore();
    if(!blocked)save();
   }catch{notice('Хранилище недоступно. Проверь разрешения браузера и скачай копию перед выходом.',true);}
   return;
  }
  active=true;
  db.onversionchange=()=>{db.close();notice('Обнови страницу перед продолжением. Скачай копию текущих ответов.',true);};
  try{
   const {snapshot,migrated,confirmed,recovered}=await recovery();
   try{legacyRaw=localStorage.getItem(key);}catch{if(!snapshot)throw Error();}
   if(snapshot&&legacyRaw!==null&&legacyRaw!==migrated&&legacyRaw!==snapshot.raw)fragments.push(legacyRaw);
   if(snapshot===undefined&&localStorage.getItem(signal)!==null){
    missing=true;notice('Не удалось найти текущую базу. Восстанови проверенную копию в настройках.',true);
    return;
   }
   if(snapshot!==undefined&&(!Number.isSafeInteger(snapshot?.rev)||snapshot.rev<1||typeof snapshot.raw!=='string'))throw Error();
   revision=committed=snapshot?.rev??0;baseOwner=snapshot?.owner??null;
   lastStored=snapshot?.raw??null;
   const raw=recovered?.raw??snapshot?.raw??legacyRaw;
   if(raw!==null){
    try{state=validateSave(JSON.parse(raw));installPacks();}
    catch{damaged=raw;notice('Не удалось прочитать данные. Автосохранение отключено. Скачай оригинал в настройках.',true);return;}
   }
   if(!snapshot||JSON.stringify(state)!==lastStored){
    if(!await write(JSON.stringify(state)))return;
   }
   for(const d of confirmed){
    if(d.local===null)db.transaction('progress','readwrite').objectStore('progress').delete(d.id);
    else if(localStorage.getItem(d.id)===d.local)localStorage.removeItem(d.id);
   }
   if(fragments.length)notice('Найдены другие сохранения. В настройках можно скачать их отдельно. Открыта основная версия.');
  }catch{notice('Не удалось прочитать базу занятий. Скачай копию до выхода и проверь доступ к хранилищу.',true);}
 }
 function persist(){
  if(!blocked&&!restoring)return write(JSON.stringify(state));
  return Promise.resolve(false);
 }
 async function replace(next){
  const raw=JSON.stringify(next);
  if(blocked&&damaged===null&&!missing)throw Error('Перезагрузи страницу перед восстановлением.');
  if(active){
   restoring=true;
   try{if(!await write(raw))throw Error('Не удалось заменить данные.');}
   finally{restoring=false;}
  }else{
   if(localStorage.getItem(key)!==lastStored)throw Error('Данные изменились.');
   localStorage.setItem(key,raw);lastStored=raw;
  }
  state=next;installPacks();missing=false;damaged=null;blocked=false;notice('');
 }
 window.addEventListener('storage',e=>{
  if(!active)return;
  if(e.key===null||e.key===signal&&+e.newValue>revision||e.key===key&&e.newValue!==legacyRaw)notice(conflict,true);
 });
 return {start,save:persist,replace,read,checkpointExit,fragments,get active(){return active;},flush:()=>pending};
})();
function backupHint(settings=false){
 const {last,interval}=state.backups;
 const history=[state.runs.at(-1)?.finished,state.labLog.at(-1)?.at,...expertLog().map(x=>x.at),...Object.values(state.active).map(r=>r.started)].filter(Number.isFinite);
 const first=history.reduce((a,b)=>Math.min(a,b),Date.now());
 const due=interval&&dayIndex()-dayIndex(last||first)>=interval;
 const date=last?'Последний запрос копии — '+showDate(last):'Резервная копия ещё не запрашивалась';
 if(!settings)return due?`<div class="backupHint"><div><b>Пора сохранить прогресс</b><small>${date}</small></div>${btn('export','Скачать копию')}</div>`:'';
 return `<p>${progressStore.active?'Хранилище браузера · IndexedDB':'Резервное хранилище браузера · localStorage'}</p>
 ${progressStore.fragments.map((_,i)=>btn('fragment','Скачать отдельное сохранение № '+(i+1),'soft',`data-i="${i}"`)).join('')}
 <label>Напоминать о копии<select id="backupInterval">${[7,14,30,0].map(n=>`<option value="${n}" ${interval===n?'selected':''}>${n?'Каждые '+n+' дн.':'Не напоминать'}</option>`).join('')}</select></label>
 <small>${date}. Убедись, что файл сохранился. Полная копия содержит ответы и черновики.</small>`;
}
