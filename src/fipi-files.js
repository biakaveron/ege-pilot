// Принимаем только проверенный оригинал, даже если его выбрали из чужого архива.
const paperFiles=new Map();
async function originalMatches(m,bytes){
 if(bytes.byteLength!==m.size)return false;
 const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
 return Array.from(digest,x=>x.toString(16).padStart(2,'0')).join('')===m.sha;
}
async function originalPdf(m,file){
 if(file.size>12*1024*1024)throw Error('Выбери ZIP или PDF с сайта ФИПИ размером до 12 МБ.');
 const bytes=await file.arrayBuffer();
 const wrong='Файл не совпадает с вариантом «'+fipiTitle(m)+'» по предмету «'+subjects[m.sub].name+'». Выбери оригинальный ZIP или PDF по ссылке на карточке.';
 if(await originalMatches(m,bytes))return bytes;
 // Ищем запись в центральном каталоге ZIP по размеру и проверяем по хешу.
 // Имена могут быть в CP866 или UTF-8. Пути из архива не используем.
 const view=new DataView(bytes);
 const u16=i=>view.getUint16(i,true),u32=i=>view.getUint32(i,true);
 let end=bytes.byteLength-22;
 while(end>=0&&end>=bytes.byteLength-65557&&u32(end)!==0x06054b50)end--;
 if(end<0||end<bytes.byteLength-65557||u16(end+10)>100)throw Error(wrong);
 let at=u32(end+16);
 for(let i=0;i<u16(end+10);i++){
  if(at+46>end||u32(at)!==0x02014b50)break;
  const method=u16(at+10),len=u32(at+20),size=u32(at+24),header=u32(at+42);
  at+=46+u16(at+28)+u16(at+30)+u16(at+32);
  if(size!==m.size||header+30>end||u32(header)!==0x04034b50)continue;
  const pos=header+30+u16(header+26)+u16(header+28);
  if(pos+len>end)continue;
  let pdf;
  if(method===0)pdf=bytes.slice(pos,pos+len);
  else if(method===8){
   try{
    const pipe=new Blob([bytes.slice(pos,pos+len)]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    const reader=pipe.getReader(),out=new Uint8Array(size);
    let offset=0;
    for(;;){
     const {done,value}=await reader.read();
     if(done)break;
     if(offset+value.length>size){await reader.cancel();throw Error();}
     out.set(value,offset);offset+=value.length;
    }
    pdf=out.buffer;
   }catch{throw Error('Не удалось распаковать ZIP. Распакуй его на устройстве и выбери оригинальный PDF.');}
  }
  if(pdf&&await originalMatches(m,pdf))return pdf;
 }
 throw Error(wrong);
}
function paperDB(run){
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open('vector-fipi-1',1);
  req.onupgradeneeded=()=>req.result.createObjectStore('pdf');
  req.onerror=()=>reject(req.error);
  req.onsuccess=()=>{
   const db=req.result;
   try{
    const tx=db.transaction('pdf','readwrite'),action=run(tx.objectStore('pdf'));
    tx.oncomplete=()=>resolve(action.result);
    tx.onabort=()=>reject(tx.error);
   }catch(err){reject(err);}finally{db.close();}
  };
 });
}
async function restorePapers(){
 try{
  const ids=await paperDB(store=>store.getAllKeys());
  await Promise.all(ids.filter(id=>Object.hasOwn(fipiCatalog,id)).map(async id=>{
   const pdf=await paperDB(store=>store.get(id));
   if(pdf&&await originalMatches(fipiCatalog[id],pdf))paperFiles.set(id,pdf);
  }));
 }catch{/* При отключённом хранилище документ можно выбрать на время занятия. */}
}
function fileControls(m){
 const ready=paperFiles.has(m.id);
 return `<div class="paperFiles">${ready?`<strong>✓ PDF подключён</strong>
  ${btn('paperRemove','Убрать PDF','link','data-doc="'+m.id+'"')}`:
  `<a href="${m.url}" target="_blank" rel="noopener">1. Скачать ZIP ФИПИ ↗</a>
  ${btn('paperPick','2. Выбрать ZIP или PDF','soft')}
  <input hidden type="file" data-import="${m.id}" accept=".pdf,.zip,application/zip,application/pdf">`}</div>`;
}
async function importPaper(input){
 const file=input.files[0],id=input.dataset.import;
 if(!file)return;
 input.value='';
 try{
  const data=await originalPdf(fipiCatalog[id],file);
  try{await paperDB(store=>store.put(data,id));}
  catch{alert('Файл доступен в этой вкладке. Для следующего занятия его придётся выбрать снова.');}
  paperFiles.set(id,data);
  if(page==='review')render(true,[...document.querySelectorAll('.result[open]')].map(e=>+e.dataset.index));
  else render(true);
 }catch(e){alert(e.message);}
}
let pdfModule,loadedPaper;
async function pdfDocument(id){
 if(!pdfModule){
  const source=name=>{
   const embedded=document.getElementById(name);
   if(!embedded)return new URL('./'+name,location.href).href;
   const data=Uint8Array.from(atob(embedded.textContent),c=>c.charCodeAt(0));
   return URL.createObjectURL(new Blob([data],{type:'text/javascript'}));
  };
  pdfModule=import(source('pdf.min.js')).then(lib=>{
   lib.GlobalWorkerOptions.workerSrc=source('pdf.worker.min.js');return lib;
  });
 }
 const lib=await pdfModule;
 if(loadedPaper?.id!==id){
  loadedPaper?.task.destroy().catch(()=>{});
  loadedPaper={id,task:lib.getDocument({data:paperFiles.get(id).slice(0),isEvalSupported:false,useSystemFonts:true})};
 }
 return loadedPaper.task.promise;
}
function paperViewer(q,solution=false){
 const m=fipiCatalog[q.fipi];
 const number=solution?(m.solutions[q.paperN-m.auto-1]??m.starts.length+1):
  m.starts.reduce((p,start,i)=>start&&start<=q.paperN?i+1:p,1);
 const max=page==='test'?m.starts.length:m.pages;
 // Разворот состоит из двух полос. Знак координаты выбирает полосу,
 // абсолютное значение — отступ до номера в процентах от высоты листа.
 const target=solution?0:m.targets[q.paperN-1];
 const text=solution?null:q.sub==='russian'?(q.paperN<=3?m.texts[0]:q.paperN>=(m.year<2025?22:23)?m.texts[1]:null):
  q.sub==='social'&&q.n>=17&&q.n<=20?m.texts[0]:null;
 return `<div class="pdfPane" data-doc="${m.id}" data-p="${number}" data-pages="${max}" data-scale="${target?2:1}" data-anchor="${target}" data-origin="${number}" data-task="${target}">
 <div class="pdfBar">${btn('pdfPrev','‹','soft','aria-label="Предыдущая страница"')}<span></span>${btn('pdfNext','›','soft','aria-label="Следующая страница"')}
 ${btn('pdfOut','−','soft','aria-label="Уменьшить"')}${btn('pdfIn','+','soft','aria-label="Увеличить"')}
 ${btn('pdfFull','На весь экран','link')}
 ${text?btn('pdfText','К тексту','soft',`data-p="${text[0]}" data-anchor="${text[1]}"`):''}
 ${target?btn('pdfTask','К № '+q.paperN,'link'):''}</div>
 <div class="pageScroll" tabindex="0" aria-label="Страница PDF"><small role="status">Открываем PDF…</small></div></div>`;
}
async function drawPaper(el){
 const {doc,p,pages,scale}=el.dataset;
 const box=el.querySelector('.pageScroll'),bar=el.querySelector('.pdfBar');
 bar.querySelector('span').textContent=p+' / '+pages;
 const limit=(action,disabled)=>{bar.querySelector('[data-act="'+action+'"]').disabled=disabled;};
 limit('pdfPrev',+p<=1);limit('pdfNext',+p>=+pages);limit('pdfOut',+scale<=1);limit('pdfIn',+scale>=4);
 el.drawTask?.cancel();
 const token=el.token=Symbol();
 if(box.dataset.page!==p){box.textContent='Открываем PDF…';box.dataset.page=p;}
 try{
  const pdf=await pdfDocument(doc),sheet=await pdf.getPage(+p);
  if(!el.isConnected||el.token!==token)return;
  const view=sheet.getViewport({scale:1}),width=Math.max(300,box.clientWidth)*Number(scale);
  const viewport=sheet.getViewport({scale:Math.min(3200,width*Math.min(devicePixelRatio,2))/view.width});
  const canvas=document.createElement('canvas');
  canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
  canvas.style.width=100*Number(scale)+'%';
  canvas.setAttribute('aria-label','Страница '+p+' из '+pages);
  el.drawTask=sheet.render({canvasContext:canvas.getContext('2d'),viewport});
  await el.drawTask.promise;
  if(el.token!==token)return;
  box.replaceChildren(canvas);
  const target=+el.dataset.anchor;
  const x=target<0?0.505:0.028;
  box.scrollTo(target?canvas.clientWidth*x:0,canvas.clientHeight*Math.max(0,Math.abs(target)-5)/100);
 }catch(err){
  if(el.token!==token||!el.isConnected)return;
  box.textContent='Не удалось показать PDF. Открой скачанный файл на устройстве и продолжай заполнять бланк.';
 }
}
function paperDialog(content){
 const dlg=document.createElement('dialog');
 dlg.className='paperDialog';
 dlg.innerHTML='<form method="dialog"><button autofocus>Закрыть ×</button></form>'+content;
 $('#app').append(dlg);
 dlg.querySelector('[data-act=pdfFull]').hidden=true;
 dlg.addEventListener('close',()=>dlg.remove(),{once:true});
 dlg.showModal();drawPaper(dlg.querySelector('.pdfPane'));
}
async function paperAction(b){
 const {act,group,doc,id,solution}=b.dataset;
 if(act==='paperTab'){examGroup=group;render(true);}
 if(act==='paperPick')b.parentNode.querySelector('input').click();
 if(act==='paperRemove'&&confirm('Убрать этот PDF с устройства? Ответы и результаты сохранятся.')){
  try{await paperDB(store=>store.delete(doc));}catch{alert('Не удалось изменить хранилище.');return;}
  paperFiles.delete(doc);
  if(loadedPaper?.id===doc){loadedPaper.task.destroy().catch(()=>{});loadedPaper=null;}
  render(true);
 }
 if(act==='paperStart'){
  const m=fipiCatalog[doc];
  if(!paperFiles.has(doc)&&!confirm('PDF не выбран. Если у тебя уже есть распечатка или файл с заданиями, можно начать с отдельным бланком. Запустить таймер?'))return;
  launch('exam',{variant:m.year});
 }
 if(act==='paperView')paperDialog(paperViewer(questions.get(id),!!solution));
 if(act.startsWith('pdf')){
  const pane=b.closest('.pdfPane'),d=pane.dataset;
  if(act==='pdfFull'){paperDialog(pane.outerHTML);return;}
  if(act==='pdfPrev'||act==='pdfNext'){
   d.p=+d.p+(act==='pdfNext'?1:-1);d.anchor=0;
  }
  if(act==='pdfText'||act==='pdfTask'){
   d.p=act==='pdfText'?b.dataset.p:d.origin;
   d.anchor=act==='pdfText'?b.dataset.anchor:d.task;d.scale=2;
  }
  if(act==='pdfIn'||act==='pdfOut')d.scale=+d.scale+(act==='pdfIn'?0.5:-0.5);
  drawPaper(pane);
 }
}
