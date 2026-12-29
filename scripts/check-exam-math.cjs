'use strict';
// Запуск из любого каталога: node scripts/check-exam-math.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const context = vm.createContext({window:{}, structuredClone});
function load(name) {
  const file = path.join(__dirname, '../src', name+'.js');
  vm.runInContext(fs.readFileSync(file, 'utf8'), context, {filename:file});
}
for (const name of ['planning','core','math','math-extra','packs']) load(name);
const bank = context.window.BANK.math;
const original = JSON.stringify(bank);
load('exam-math');
assert.equal(JSON.stringify(bank.slice(0,300)),original);
assert.equal(bank.length,338);
assert.equal(new Set(bank.map(q=>q.prompt)).size,338);
const variants = [3,4];
const {sin,cos,sqrt,PI,abs,hypot,log2} = Math;
const near = (x,y,eps=1e-8) => assert(abs(x-y)<eps, x+' ≠ '+y);
const sum = a => a.reduce((x,y)=>x+y,0);
const range = (a,b) => Array.from({length:b-a+1},(_,i)=>a+i);
const item = (v,n) => bank.find(q=>q.examVariant===v && q.n===n);
const drawing = (v,n) => item(v,n).figure;
const answer = (v,n,text) => assert(item(v,n).explain.endsWith(text+'.'),v+' № '+n+' — '+text);
const max = [...Array(12).fill(1),2,3,2,2,3,4,4];
for (const v of variants) {
  const rows = Array.from(bank.filter(q=>q.examVariant===v));
  assert.deepEqual(rows.map(q=>q.n),range(1,19));
  assert.deepEqual(rows.map(q=>q.max),max);
  assert.equal(sum(rows.map(q=>q.max)),32);
  assert.deepEqual(rows.filter(q=>q.figure).map(q=>q.n),[1,2,3,8,11,14,17]);
  for (const raw of rows) {
    const q={...raw,sub:'math'}, n=q.n;
    assert.equal(q.variant,900+v);
    const base=bank.find(t=>t.n===n&&t.variant===1);
    for(const k of ['topic','skill','type','minutes'])assert.equal(q[k],base[k]);
    assert(q.explain.length>(n<=12?40:250));
    assert.doesNotMatch(q.prompt+q.explain,/NaN|undefined|Infinity|\[object Object\]/);
    if(q.figure) {
      assert.match(q.figure,/^<svg viewBox="0 0 \d+ \d+" role="img" aria-label="[^"]+".*<\/svg>$/);
      assert.doesNotMatch(q.figure,/<(?:script|image|foreignObject|style)|\s(?:id|href|on\w+)=|url\(|NaN|Infinity|undefined/i);
    }
    if(n<=12) {
      assert.match(q.answer,/^-?\d+(,\d+)?$/);
      assert(q.explain.replaceAll('−','-').includes(q.answer));
      assert.equal(context.gradeShort(q,q.answer.replace(',','.')),1);
      assert.equal(context.gradeShort(q,String(Number(q.answer.replace(',','.'))+1)),0);
    } else {
      const weights=Array.from(q.criteria,c=>c[1]);
      assert.deepEqual(weights,n===16?[1,1]:n===19?[1,1,2]:[max[n-1]]);
      assert(q.criteria.every(c=>c[0].length>25));
      assert.equal(context.evaluateManual(q,[]),null);
      assert.equal(context.evaluateManual(q,weights),q.max);
      assert.equal(context.evaluateManual(q,weights.map(()=>0)),0);
      if(n===16)assert.equal(context.evaluateManual(q,[0,1]),0);
      if(n===19)assert.equal(context.evaluateManual(q,[1,1,1]),null);
      if(weights.length===1)for(const m of range(0,q.max))assert.equal(context.evaluateManual(q,[m]),m);
    }
  }
}
// Пробники доступны через штатный подбор и не подмешиваются к обычным упражнениям.
context.window.BANK.russian=[];
context.window.BANK.social=[];
context.loadBank();
for(const variant of variants) {
  const session=context.makeSession('math','exam',{variant});
  assert.equal(session.limit,235*60);
  assert.equal(context.score(session).max,32);
  assert.deepEqual(Array.from(session.rows,row=>row.id),range(1,19).map(n=>'math.'+n+'.'+(900+variant)));
}
assert.equal(vm.runInContext("training('math').filter(q=>q.variant>=903).length",context),0);

// Краткие ответы по исходным числам. Для графиков берём отмеченные точки из SVG.
const dots = svg=>Array.from(svg.matchAll(/<circle cx="([\d.]+)" cy="([\d.]+)" r="3.6"/g),m=>[+m[1],+m[2]]);
const xy = (v,n,left,top)=>dots(drawing(v,n)).map(([u,w])=>[(u-24)/30+left,top-(w-24)/30]);
const [[x1,y1],[x0,y0],[x2,y2]]=xy(4,8,-4,5);
near(x0,1);near(y0,1);near((y2-y1)/(x2-x1),(y0-y1)/(x0-x1));
const [[h,k],[x3,y3]]=xy(3,11,-4,4);
const [[u,w],[p,r],[s,t]]=xy(4,11,-2,8);
near(u*w,s*t);
const slope=(w-r)/(u-p),intercept=w-slope*u;
const meetingX=-intercept/slope-u;
assert(meetingX>u);
const f3=x=>(x*x-6*x+1)*Math.exp(x);
const f4=x=>16*sin(x)+8*sqrt(3)*(PI/6-x);
const minima=range(-200,600).filter(i=>f3(i/100)<f3((i-1)/100)&&f3(i/100)<f3((i+1)/100));
assert.equal(minima.length,1);
const same=range(1,10).flatMap(i=>range(1,10).filter(j=>abs(i-j)===1)).length;
// Векторы измеряем от начала до наконечника прямо на сетке.
function vectors(v){
  return Array.from(drawing(v,2).matchAll(/<path d="M(\d+) (\d+)L(\d+) (\d+)"/g),
    ([,x,y,u,w])=>[(u-x)/30,(y-w)/30]);
}
const [a3,b3]=vectors(3),[a4,b4]=vectors(4);
const length=hypot(2*a3[0]+b3[0],2*a3[1]+b3[1]);
const cosine=(a4[0]*b4[0]+a4[1]*b4[1])/(hypot(...a4)*hypot(...b4));
// № 8.3. Концы дуг лежат на оси. Все контрольные точки одной дуги на
// одной стороне оси, поэтому между концами дополнительных нулей нет.
function countMinima(){
  const path=drawing(3,8).match(/<path d="(M[^"]+)" stroke="#006c81"/)[1];
  const arcs=[];
  let last,previousControl;
  for(const [,cmd,coords] of path.matchAll(/([MLCS])([.\d ]+)/g)){
    const nums=coords.split(' ').map(Number);
    const points=Array.from({length:nums.length/2},(_,i)=>nums.slice(i*2,i*2+2));
    if(cmd==='S')points.unshift(last.map((q,i)=>2*q-previousControl[i]));
    if(cmd!=='M'){
      const all=[last,...points];
      for(let i=1;i<all.length;i++)assert(all[i][0]>=all[i-1][0]);
      const signs=new Set(all.map(([,y])=>Math.sign(114-y)).filter(Boolean));
      assert.equal(signs.size,1);
      arcs.push({x:(last[0]-204)/30,y:last[1],sign:[...signs][0]});
    }
    last=points.at(-1);
    previousControl=points.at(-2);
  }
  assert.deepEqual(arcs.slice(1).map(a=>a.y),Array(6).fill(114));
  return arcs.filter((a,i)=>i>0&&a.x>=-5&&a.x<=4&&a.sign===1&&arcs[i-1].sign===-1).length;
}
const short = [
  [sqrt(((25+9)/2)**2-((25-9)/2)**2)/2, length, 12**2*sin(PI/6),6/25,
    .7**3+3*.7**2*.3,8/5,25*cos(2*Math.atan(3/4)),countMinima(),18*(1+1/4),
    range(1,240).find(z=>abs(360/z-120/z-240/(z+3)-4)<1e-9),
    k+(y3-k)*sqrt((23-h)/(x3-h)),minima[0]/100],
  [2*(16+5),cosine,27*8/6,same/(10*9),(3/4*2/3)/(3/4*2/3+2/4*1/3),
    (11-5)/(5-3),16**log2(sqrt(3))+2**(1-log2(5)),(y2-y1)/(x2-x1),10**8.6/10**5.6,
    (540-20*540/36)/(20-12)*3.6,slope*meetingX+intercept,
    Math.max(...range(0,600).map(i=>f4(PI*i/1200)))]
];
short.forEach((list,j)=>list.forEach((key,i)=>near(Number(item(j+3,i+1).answer.replace(',','.')),key)));

// № 13. Подстановка в исходные уравнения на сетке π/12, включая оба конца.
for (const [v,lo,hi,fn] of [
  [3,-28,-6,x=>2*cos(2*x)-(2*sqrt(3)-2)*sin(PI-x)-2+sqrt(3)],
  [4,12,32,x=>sin(3*x)-sin(x)-cos(2*x)]
]) {
  const expected=range(lo,hi).filter(i=>abs(fn(i*PI/12))<1e-9);
  const actual=item(v,13).explain.split('Ответ к пункту б — ')[1].slice(0,-1).split('; ').map(term=>{
    const [,sign,num,den]=term.match(/^(−?)(\d+)π\/(\d+)$/);
    return (sign?-1:1)*12*num/den;
  });
  assert.deepEqual(actual,expected);
}
// № 14. Независимые векторные расчёты и проверка засечек на проекции.
const sub=(a,b)=>a.map((x,i)=>x-b[i]);
const dot=(a,b)=>sum(a.map((x,i)=>x*b[i]));
const cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u];
const norm=a=>hypot(...a);
const mix=(a,b,k)=>a.map((x,i)=>x+(b[i]-x)*k);
const closePoint=(a,b,eps=.01)=>a.forEach((x,i)=>near(x,b[i],eps));
{
  const c=[0,12,0],m=[-4*sqrt(3),0,6],n=[4*sqrt(3),0,6];
  const h=mix(c,mix(m,n,.5),.4),ch=sub(h,[0,12,12]);
  near(dot(ch,sub(m,c)),0);near(dot(ch,sub(n,c)),0);
  const line=sub([-4*sqrt(3),0,12],c);
  near(abs(dot(ch,line))/(norm(ch)*norm(line)),3/sqrt(105));
  answer(3,14,'3/√105');
  const [P,H]=dots(drawing(3,14));
  closePoint(P,mix([47,132.5],[246,132.5],.5));
  closePoint(H,mix([235,173],P,.4));
}
{
  const S=[0,0,12],D=[0,-6,0],K=mix(S,[0,6,0],1/3),M=mix(S,[-6,0,0],.5),N=mix(S,[6,0,0],.5);
  near(dot(cross(sub(M,D),sub(N,D)),sub(K,D)),0);
  near(norm(cross(sub(M,N),sub(D,K)))/2,24*sqrt(2));
  answer(4,14,'24√2');
  const [d,m,k,n]=[[155,132],[119.5,96],[189.33,83.67],[242,95.5]];
  assert(drawing(4,14).includes('M155 132L119.5 96L189.33 83.67L242 95.5Z'));
  closePoint(m,mix([182,22],[57,170],.5));closePoint(n,mix([182,22],[302,169],.5));
  closePoint(k,mix([182,22],[204,207],1/3));closePoint(mix(d,k,.75),mix(m,n,.5));
}
// № 15. Проверяем области определения и смену знаков у каждой границы.
for(const x of [...range(-100,600).map(i=>i/100),log2(3),log2(3)-1e-6,log2(3)+1e-6]){
  const t=log2(x-1);
  assert.equal(x>1&&x!==2&&t+2/t<=3,(1<x&&x<2)||(3<=x&&x<=5));
  const z=2**x;
  assert.equal(![1,2,4].includes(z)&&z/(z-2)+4/(z*z-5*z+4)>=1,x<0||(1<x&&x<=log2(3))||x>2);
}
answer(3,15,'(1; 2) ∪ [3; 5]');answer(4,15,'(−∞; 0) ∪ (1; log₂ 3] ∪ (2; +∞)');
// Ученик сам выбирает оценку. В подсказке для 1 балла нужны оба случая.
const onePoint=item(3,15).criteria[0][0].split('1 балл — ')[1].split('.')[0];
for(const example of ['(1; 2) ∪ (3; 5]', '(1; 2) ∪ [3; 5)'])assert(onePoint.includes(example));
assert(!onePoint.includes('(1; 2) ∪ (3; 5)'));
assert.match(item(4,15).criteria[0][0],/потеряна только точка log₂ 3/);
// № 16. Восстанавливаем графики по каждому месяцу или году.
let balance=2200000;
for(const pay of [990000,330000,1080000,1080000])balance=balance*1.2-pay;
near(balance,0);near(sum([990000,330000,1080000,1080000]),3480000);
answer(3,16,'3 480 000 рублей');
assert.deepEqual(range(2,100).filter(n=>{
  const d=1200000/(n+1);
  return abs(sum(range(1,n).map(i=>.02*(1200000-(i-1)*d)+(i===n?2:1)*d))-1354000)<1e-6;
}),[11]);
answer(4,16,'11 месяцев');
// № 17. Площади и радиус через определители, инцидентность на рисунках.
const det=([x,y],[u,v])=>x*v-y*u;
{
  const h=4*sqrt(6),e=[3,1.5*h],o=mix([0,0],[8,h],.75),d=[2,h];
  near(norm(d),10);near(norm([10,h]),14);
  near(abs(det(sub(d,e),sub(o,e)))/2,9*sqrt(6)/2);
  answer(3,17,'9√6/2');
  const svg=drawing(3,17);
  assert(svg.includes('M55 200L91 24L271 200Z M79 82.67H151'));
  assert(svg.includes('M55 200L151 82.67M79 82.67L271 200'));
  const [O]=dots(svg);
  closePoint(mix([91,24],[271,200],1/3),[151,82.67]);
  closePoint(mix([91,24],[55,200],1/3),[79,82.67]);
  closePoint(O,mix([55,200],[151,82.67],.75));closePoint(O,mix([271,200],[79,82.67],.75));
  closePoint(O,mix([91,24],[163,200],.5));
}
{
  const t=mix([0,4],[12,9],4/13),o=[12,9];
  near(dot(t,sub(t,[12,0])),0);
  near(norm(t)*norm(o)*norm(sub(t,o))/(2*abs(det(t,o))),15*sqrt(13)/4);
  answer(4,17,'15√13/4');
  const [o1,o2,T]=dots(drawing(4,17));
  closePoint(T,mix(o1,o2,4/13));near(norm(sub(o1,T)),36,.01);near(norm(sub(o2,T)),81,.01);
}
// № 18. Считаем решения напрямую, включая каждую границу и её окрестность.
function roots(a,b,c) {
  const d=b*b-4*a*c;
  return d < -1e-10 ? [] : abs(d)<1e-10 ? [-b/(2*a)] : [(-b-sqrt(d))/(2*a),(-b+sqrt(d))/(2*a)];
}
const nearBounds=values=>values.flatMap(a=>[a-1e-5,a,a+1e-5]);
for(const a of [...range(-360,360).map(i=>i/30),...nearBounds([-4,4,5*sqrt(2)-3,5*sqrt(2)+3,17/8,11/5,2,3])]){
  // Пересекаем прямые y = a ± (x − 3) с окружностью и проверяем подстановкой модуля.
  const points=[-1,1].flatMap(sign=>{
    const b=a-3*sign;
    return roots(2,2*sign*b,b*b-25).filter(x=>abs(abs(x-3)+sign*x+b-a)<1e-8);
  });
  const count=points.filter((x,i)=>!points.slice(0,i).some(y=>abs(x-y)<1e-8)).length;
  assert.equal(count===2,(-4<a&&a<4)||(5*sqrt(2)-3<a&&a<5*sqrt(2)+3),'3.18 a='+a);
  // Считаем положительные z = 2ˣ по уравнению z² − tz + 1 = 0.
  const solutions=roots(1,-2*(a+1),3*a+3).flatMap(t=>roots(1,-t,1)).filter(z=>z>=.5-1e-9&&z<=2+sqrt(3)+1e-9);
  for(const z of solutions)near(z*z+1/z**2-2*(a+1)*(z+1/z)+3*a+5,0);
  assert.equal(solutions.length===3,a>=17/8&&a<=11/5,'4.18 a='+a);
}
answer(3,18,'(−4; 4) ∪ (5√2 − 3; 5√2 + 3)');
answer(4,18,'[17/8; 11/5]');
// № 19. Проверяем примеры и экстремумы. Динамика по числу элементов и сумме.
const validList=l=>new Set(l).size===l.length && Math.min(...l)>0 && sum(l)===20*l.length &&
  sum(l)-Math.max(...l)===18*(l.length-1) && sum(l)-Math.min(...l)===21*(l.length-1);
assert(validList([15,16,17,18,24,30]));
const sample=[...range(1,10).map(i=>5*i),1,2,3,4,6,7,8,9,27,58];
assert(validList(sample));
assert.equal(sample.filter(i=>i%5===0).length,10);
assert(!validList(range(3,14).map(i=>3*i)));
let best=-1;
for(const n of range(2,20)){
  const lo=21-n,hi=18+2*n,target=20*n-lo-hi;
  if(target<0)continue;
  const dp=Array.from({length:n-1},()=>new Int16Array(target+1).fill(-100));
  dp[0][0]=Number(lo%5===0)+Number(hi%5===0);
  for(let x=lo+1;x<hi;x++)for(let i=n-2;i>0;i--)for(let s=target;s>=x;s--){
    dp[i][s]=Math.max(dp[i][s],dp[i-1][s-x]+Number(x%5===0));
  }
  best=Math.max(best,dp[n-2][target]);
}
assert.equal(best,10);
answer(3,19,'а) да, б) нет, в) 10');
function tournament(groups){
  const wins=Array(25).fill(0);
  let start=0;
  for(const size of groups){
    for(let i=0;i<size;i++){
      for(let j=i+1;j<size;j++)wins[start+(j-i<=size/2?i:j)]++;
      wins[start+i]+=25-start-size;
    }
    start+=size;
  }
  assert.equal(start,25);
  assert.equal(sum(wins),25*24/2);
  return wins;
}
assert.equal(tournament([14,11]).filter(x=>x===5).length,11);
assert(16*15/2>16*(24-17));
assert.equal(tournament([15,9,1]).filter(x=>x===5||x===17).length,24);
assert(!range(0,25).some(i=>5*i+17*(25-i)===300));
answer(4,19,'а) да, б) нет, в) 24');
console.log('Профильная математика — варианты 3 и 4, по 19 заданий и 32 балла. Ответы, критерии, графики и расчёты проверены.');
