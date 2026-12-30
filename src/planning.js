// Считаем календарные дни по местной дате, чтобы смена часового пояса
// и переход на летнее время не сдвигали интервал на час.
function dayIndex(ms=Date.now()){
 const d=new Date(ms);
 return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000;
}
const fromDate=value=>Date.parse(value)/86400000;
const dayText=d=>new Date(d*86400000).toLocaleDateString('ru-RU',{day:'numeric',month:'short',timeZone:'UTC'});
const levels=['Все уровни','Базовый','Средний','Высокий'];
const stages=[1,3,7,14,30];
function defaultSchedule(){
 return {minutes:45,days:[1,2,3,4,5,6,0],dates:{math:'',russian:'',social:''},weights:{math:2,russian:2,social:2}};
}
function validSchedule(p){
 return !!p&&Number.isInteger(p.minutes)&&p.minutes>=10&&p.minutes<=240&&
  Array.isArray(p.days)&&p.days.length>0&&new Set(p.days).size===p.days.length&&p.days.every(d=>Number.isInteger(d)&&d>=0&&d<=6)&&
  Object.keys(subjects).every(k=>{
   const date=p.dates?.[k];
   return [1,2,3].includes(p.weights?.[k])&&typeof date==='string'&&
    (!date||/^\d{4}-\d\d-\d\d$/.test(date)&&Number.isFinite(Date.parse(date))&&new Date(date).toISOString().slice(0,10)===date);
  });
}
// Каждая позиция экзамена — один навык. Пересчёт по истории учитывает
// позднюю оценку развёрнутого ответа и исправления оценок без дублей.
function reviewQueue(runs){
 const queue=new Map();
 for(const r of runs.slice().reverse()){
  const day=dayIndex(r.finished);
  for(const row of r.rows){
   if(row.points==null)continue;
   const q=questions.get(row.id),n=q.n;
   if(isMiss(row)||row.guessed){
    queue.set(n,{n,q,row,r,stage:0,due:day+1,last:row.id,immediate:false});
    continue;
   }
   const t=queue.get(n);
   if(!t)continue;
   t.immediate=true;
   if(day<t.due)continue;
   t.last=row.id;
   t.stage++;
   if(t.stage===stages.length)queue.delete(n);
   else t.due=day+stages[t.stage]-stages[t.stage-1];
  }
 }
 return [...queue.values()].sort((a,b)=>a.due-b.due||a.n-b.n);
}
function nextReview(t,st){
 const pool=variants(t.q.sub,t.n).filter(q=>q.id!==t.last);
 return pool.sort((a,b)=>(st.latest.get(a.id)?.r.finished||0)-(st.latest.get(b.id)?.r.finished||0))[0];
}
function estimatedMinutes(q){
 if(q.type==='manual')return q.minutes||({russian:75,math:20,social:q.n>=24?18:10}[q.sub]);
 return q.minutes||[0,2,3,5][q.level];
}
function knowledge(g){
 if(!g)return {rate:0,unique:0,guessed:0,spread:0};
 const rate=g.earned/g.max,unique=new Set(g.items.map(x=>x.row.id)).size;
 const guessed=g.items.filter(x=>x.row.guessed).length;
 const spread=total(g.items,x=>Math.abs(x.row.points/x.q.max-rate))/g.n;
 return {rate,unique,guessed,spread};
}
// Не прогноз балла, а порядок повторения. Надёжность растёт с числом
// разных примеров. Очень долгие задания не вытесняют все короткие.
function priority(g){
 const {rate,unique,guessed,spread}=knowledge(g);
 const difficulty=total(g.items,x=>x.q.level)/g.n;
 const cost=g.max/g.n;
 const time=Math.max(1,g.seconds/(60*g.n),estimatedMinutes(g.items[0].q));
 return (1-rate+.4*guessed/g.n+.25*spread)*Math.sqrt(cost)*(1+Math.min(unique,5)/5)/
  (Math.sqrt(time)*(.8+.2*difficulty));
}
function scoreTrend(sub){
 const sorted=state.mocks.filter(x=>x.sub===sub).sort((a,b)=>b.date.localeCompare(a.date));
 const samples=sorted.filter((m,i)=>sorted.findIndex(x=>x.date===m.date)===i).slice(0,5);
 const points=samples.map(m=>m.score);
 return {samples,last:points[0],change:points.length>1?points[0]-points[1]:null,
  low:points.length>=3?Math.min(...points):null,high:points.length>=3?Math.max(...points):null};
}
function dayTasks(sub,st,budget,day=dayIndex()){
 const selected=[],used=new Set();
 const pick=q=>{
  if(!q||used.has(q.n)||selected.length>=20)return;
  const time=estimatedMinutes(q);
  if(time>budget)return;
  used.add(q.n);selected.push(q);budget-=time;
 };
 for(const t of st.repeats.filter(t=>t.due<=day))pick(nextReview(t,st));
 for(const g of st.weak){
  const t=st.repeats.find(t=>t.n===g.key);
  if(t&&!t.immediate)pick(nextReview(t,st));
 }
 const goal=state.goals[sub]||75;
 const prefer=goal>=85?3:goal>=65?2:1;
 const order=q=>[st.latest.has(q.id)?1:0,st.numbers.find(g=>g.key===q.n)?.n||0,
  Math.abs(q.level-prefer),(q.n+day)%subjects[sub].count,q.variant];
 const list=training(sub).filter(q=>!st.repeats.some(t=>t.n===q.n&&t.due>day&&t.immediate))
  .map(q=>({q,rank:order(q)})).sort((a,b)=>{
   for(let i=0;i<a.rank.length;i++)if(a.rank[i]!==b.rank[i])return a.rank[i]-b.rank[i];
   return 0;
  });
 for(const {q} of list)pick(q);
 return selected;
}
function dailyPlan(){
 if(typeof calendarPlan==='function')return calendarPlan(dayIndex());
 const p=state.schedule,day=dayIndex(),weekday=new Date(day*86400000).getUTCDay();
 if(!p.days.includes(weekday))return {rest:true,blocks:[],minutes:p.minutes};
 const blocks=[];
 for(const sub of studyOrder){
  const days=p.dates[sub]?fromDate(p.dates[sub])-day:null;
  if(days!==null&&days<0)continue;
  const st=statistics(sub),due=st.repeats.filter(t=>t.due<=day).length;
  const goal=state.goals[sub],last=scoreTrend(sub).last;
  const gap=goal?Math.max(0,goal-(last??60)):0;
  const weight=p.weights[sub]*(1+gap/60)*(1+Math.min(due,5)/5)*(days===null?1:1+30/(days+15));
  const completed=st.runs.find(r=>r.kind==='daily'&&dayIndex(r.finished)===day&&r.rows.some(isAnswered));
  blocks.push({sub,st,days,weight,due,done:!!completed,minutes:completed?.budget||0});
 }
 blocks.sort((a,b)=>b.weight-a.weight);
 const todo=blocks.filter(b=>!b.done);
 const totalWeight=total(todo,b=>b.weight);
 const available=Math.max(0,p.minutes-total(blocks,b=>b.minutes));
 const base=Math.min(3,Math.floor(available/Math.max(1,todo.length)));
 let left=available;
 for(const b of todo){
  b.minutes=base+Math.floor((available-base*todo.length)*b.weight/totalWeight);
  left-=b.minutes;
 }
 for(let i=0;i<left&&todo.length;i++)todo[i%todo.length].minutes++;
 for(const b of blocks){
  b.tasks=dayTasks(b.sub,b.st,b.minutes);
  b.draft=state.active[b.sub];
  b.pending=b.st.runs.find(r=>score(r).pending);
 }
 const visible=blocks.filter(b=>b.done||b.tasks.length);
 const exhausted=todo.length>0&&available===0;
 return {rest:false,blocks:visible,minutes:p.minutes,exhausted,deferred:blocks.length-visible.length};
}
