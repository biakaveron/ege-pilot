'use strict';
  // Запуск из любого каталога: node scripts/check-math.cjs
  const assert = require('node:assert/strict');
  const fs = require('node:fs');
  const path = require('node:path');
  const vm = require('node:vm');
  function load() {
    const context = vm.createContext({window:{}});
    for (const name of ['planning','core','math','math-extra','lab','lab-math']) {
      const file = path.join(__dirname, '../src', name+'.js');
      vm.runInContext(fs.readFileSync(file, 'utf8'), context, {filename:file});
    }
    return context;
  }

  const context = load();
  const bank = context.window.BANK.math;
  assert.equal(bank.length, 300);
  assert.equal(new Set(bank.map(q => q.prompt)).size, 300);
  assert.equal(JSON.stringify(bank), JSON.stringify(load().window.BANK.math));

  for (let n=1; n<=19; n++) {
    const rows = bank.filter(q => q.n===n);
    const count = n<=12 ? 21 : [13,15,16].includes(n) ? 8 : 6;
    assert.equal(rows.length, count);
    rows.forEach((q,i) => {
      const label = `${n}.${q.variant}`;
      assert.equal(q.variant, i+1, label);
      for (const key of ['topic','skill','type','minutes','max']) assert.equal(q[key], rows[0][key], label);

      if (q.level != null) assert([1,2,3].includes(q.level), label);
      assert(q.explain.length>40 && !/undefined|NaN|Infinity|\$\{/.test(q.prompt+q.explain), label);
      if (n>12) {
        assert(q.explain.length>250, label);
        assert.equal(context.evaluateManual(q,q.criteria.map(c=>c[1])), q.max, label);
      } else {
        assert.equal(context.gradeShort(q,q.answer), 1, label);
        assert(q.explain.replaceAll('−','-').includes(q.answer), label);
      }
    });
  }

  // Независимое вычисление по данным условий, в порядке вариантов 1–21.
  const {sin,cos,tan,sqrt,PI,min,max} = Math;
  const log = (v,b) => Math.log(v)/Math.log(b);
  const round = x => Math.round(x*100)/100;
  const expected = [
    [2*sqrt(13**2-5**2), 2*108/6-22, 20*15/25, (360-116)/2, 7*9/2, 54/(9*.5), 180-2*60, 10*12/16, 5/2, sqrt(13**2-5**2), 15**2/25, sqrt(9*16), 2+6*8/2, sqrt(3*27), (sqrt(4**2+4*45)-4)/2, 3*4/8, (6+8-10), (10+16)/2, 4**2*8/20, 4*9, 18/(1+2)],
    [(-3)*4+5*2, sqrt(6**2+8**2), -6*5/4, 9+25-15, 2*(-5)+7*3, 3*(-3)-2*1, (17-5)/3, sqrt(5**2+12**2), 3*2/5, -6/4, (12-4)/4, sqrt(10**2-8**2), sqrt((3+5)**2+(4+2)**2), sqrt(3**2+4**2), (-1-3)*2+(4-6)*3, 4*6-36, 120, 5**2-40, 25+4*49+2*(25+49-64), (36-25-27)/2, (64+36)/2],
    [7*((30/2-7)/2)**2, 72*sqrt(100-36)/3, 135/27, 300/60*40, (10**2-6**2)*6/3, sqrt((60/6)**2-36), 81-81/3, (12/2)**3/3, sqrt(5**2+12**2), 3*4*5, sqrt((6**2-2**2)/2), 6*48/3, 4*(4+5), 4*5**2, (24/6)**2*3, 189*(1-(2/3)**3), 8*27, 36/4, 36+4*6*5/2, sqrt(13**2-5**2), 4*6],
    [14/40, 5/25, 10/80, round(4/9), 13/20, (4+3)/25, 12/40, (50-31)/50, 1/8, 6/16, 2/4, 1-2/16, round(3/36), 9/36, round(16/36), (3+3)/20, 2/20, 3/20, 16/40, round(59/120), 60/100],
    [.06/(.06+.06), 3*3*7*6/720, .8**4+4*.8**3*.2, round(.06/(1-.8*.7)), 1-.3*.2, .7*.4+.3*.6, 1-.08/.4, 1-.4*.7, round(2*4*6/90), round((6*5+4*3)/(10*9)), round(6*5/(8*7)), round(1-5*4/(10*9)), .2*.7+.8*.8, (.68-.5)/(.8-.5), .25*.9/(.25*.9+.75*.1), round(.189/.657), 4*.4**3*.6, round(4/7), .9*.1+.1*.2, 1-.8*.5-.2*.2, .3**2+.7*.1],
    [(9-5)/2, (-5+sqrt(49))/2, -5/2, -17/2, 8-5, -3/2, log(81,3), 5/2, (4-5)/2, (7-1)/2, (16+2)/3, 3+sqrt(16), (7+6)/(2-1), sqrt(81), (3-.5)/5, (3+7)/2, (1-10)/3, (7-4)/2, 7-2, 2-5, 3*4-2*2],
    [(sqrt(27)-sqrt(12))*sqrt(48), 16/2, log(12*25/60,5), 3+2, (sqrt(44)+sqrt(8))*(sqrt(11)-sqrt(2))/2, 3*(sqrt(75)-sqrt(3))/sqrt(3), (sqrt(5)+sqrt(3))**2-2*sqrt(15)-6, (54*32/8)**(1/3), 3-4, -12/2, 8*.5, 10*.5, log(8,2), -3, log(36/4,3), 2**6, 2**(-3), 3**2, 7/(3-sqrt(2))-sqrt(2), 2*4/(16-15), sqrt(14-6*sqrt(5))+sqrt(5)],
    [(-5-7)/8, 1+1, 2+3, 1+3*8/4, 1+1, (1+3)/8, 2+1, 1-(-5)-1, 4-2, 4+4, 1+2, 2*(6/4)+2, -2, -6-1, 5-(-1), 5-3, 4-(-4), 5-4, -2+6/.75, -2+7, 1+2*(-1.5)],
    [2-1, sqrt(800*50), 8*log(96/12,2), 100*sqrt(2/(4*50)), sqrt(2*4*18), 20**2/(2*40), (16-sqrt(256-4*39))/2, sqrt(15**2-2*2*50), 10/(4*.5), 60, (3+1)*2, 100/(10*.5), min(3,5), 6-2, (2+sqrt(4+32))/2, 3*7, 24/4, 48/2**4, 12*7.2/(12-7.2), 15*10/(15-10), (9-5)*12/(12-(9-5))],
    [(7+sqrt(49+120))/2, (15+sqrt(225+64))/4, 40*(1-sqrt(19.2/30)), (-11+sqrt(121+840))/2, 100*sqrt(1-.96), 100*(sqrt(1452/1200)-1), 100*(1-.9/1.2), 100*(1-sqrt(289/400)), (24/.75+4)/2, (-6+sqrt(36+864))/2, (24/.5-24/3)/2, 60*12/(24-8), (6-.1*30)/.3, 12*.2/.1+8, (.3*40-(.3*45-5))/.2, (7+sqrt(49-24))/2, (10+sqrt(100-64))/2, 1/(1/4-1/6), (sqrt(10**2+4*300*10)-10)/2, (124+sqrt(124**2-4*7*192))/14, 2*40*120/(40+120)],
    [(3+5)/4*9-5, 1+6/(-12), 2*(6/2)**3, 1+sqrt(1+8), 5-2*11, -1-16/2, (15/3)**2-2, (3+1)/(1-.5), 2*(-4)/.25, -.5*8*2, 2**(7-2), -2, (5+sqrt(25+24))/2, -2+sqrt(16), 2+(-4)**3/2, (11+sqrt(121-96))/2, 1+sqrt(16), 4/.25-1, 3, 2*12/2, 2*5+2],
    [min(6,13,-19,-12), 8/2-3, 12-2*sqrt(9), -5/2, 2**3-3*2**2, -sqrt(12/3), 12/2-3, 6*sqrt(9)-9, 5/2-1, -1, 1, 0, 3+4/2, -1+4/(-2), 1/2, 6/2-1, 5-3, 2**2, max(12,19,-13,19), 2**4-8*2**2+8, max(0,4,0,20)],
  ];
  expected.forEach((answers,i) => {
    const rows = bank.filter(q=>q.n===i+1);
    assert.equal(rows.length, answers.length);
    rows.forEach((q,j) => assert(Math.abs(Number(q.answer.replace(',','.'))-answers[j]) < 1e-9, `${q.n}.${q.variant}: ${q.answer} / ${answers[j]}`));
  });

  // Независимая подстановка по сетке π/12 с проверкой обеих границ и ОДЗ.
  const trig = [
    [-24,-6,x=>sin(2*x)+sqrt(3)*cos(x)],
    [12,36,x=>cos(2*x)-sin(x)],
    [-24,6,x=>sin(2*x)-sin(x)],
    [12,40,x=>2*cos(x)**2+3*cos(x)+1],
    [-21,21,x=>sqrt(2)*sin(x)-cos(2*x)-1],
    [-36,-6,x=>Math.abs(cos(x))<1e-8 ? Infinity : (2*cos(x)-sqrt(3))*tan(x)],
    [15,36,x=>cos(3*x)+cos(x)],
    [-30,-2,x=>Math.abs(cos(x))<1e-8 ? Infinity : (2*sin(x)**2-3*sin(x)+1)/cos(x)]
  ];
  trig.forEach(([a,b,f],i) => {
    const q = bank.find(q=>q.n===13&&q.variant===i+1);
    const answer = q.explain.split('Ответ к пункту б — ')[1].replace(', включая правый конец','').slice(0,-1).split(', ').map(term => {
      if (term==='0') return 0;
      const [,sign,num,den] = term.match(/^(−?)(\d*)π(?:\/(\d+))?$/);
      return (sign?-1:1)*12*Number(num||1)/Number(den||1);
    });
    const good = [];
    for (let k=a;k<=b;k++) if (Math.abs(f(k*PI/12))<1e-8) good.push(k);
    assert.deepEqual(answer, good);
  });
  const get = (n,v) => bank.find(q=>q.n===n&&q.variant===v);
  const figures = bank.filter(q=>q.figure);
  assert.equal(figures.length,69);
  for (const q of figures) {
    const raw = q.figure;
    assert.match(raw,/^<svg viewBox="0 0 \d+ \d+" role="img" aria-label="[^"]+"/);
    assert.doesNotMatch(raw,/NaN|undefined|Infinity|<script|<style|<foreignObject|\shref=|\son\w+=|url\(/i);
    assert(raw.endsWith('</svg>'));
  }
  for(const [n,total] of [[8,21],[11,21],[14,6],[17,6]]) {
    const drawings = bank.filter(q=>q.n===n).map(q=>q.figure);
    assert(drawings.every(Boolean));
    assert.equal(new Set(drawings).size,total);
  }
  // По меткам сетки проверяем наклон независимо от функции, рисующей касательные.
  const markers = q => Array.from(q.figure.matchAll(/<circle cx="([\d.]+)" cy="([\d.]+)"/g),m=>[+m[1],+m[2]]);
  for (const [v,m] of [[1,-1.5],[4,2],[6,.5],[9,-2],[12,1.5],[16,-.5],[19,.75],[21,-1.5]]) {
    const [[a,b],[c,d]] = markers(get(8,v));
    assert.equal((b-d)/(c-a),m,'Касательная 8.'+v);
  }
  // На чертежах с окружностью каждая из указанных точек должна лежать на ней.
  for (const [n,v,indices] of [[1,1,[1,2]],[1,4,[1,2,3]],[17,1,[0,1,2]],[17,2,[0,1,2,3]],[17,4,[1,2,3]],[17,5,[0,1,2,3]]]) {
    const q=get(n,v);
    const [,cx,cy,r]=q.figure.match(/<circle cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)" fill="none"/);
    const pts=markers(q).slice(1);
    for(const i of indices){
      const [x,y]=pts[i];
      assert(Math.abs(Math.hypot(x-cx,y-cy)-r)<0.05,n+'.'+v);
    }
  }
  for(const n of [15,16,18]){
    const variants=bank.filter(q=>q.n===n);
    assert.equal(new Set(variants.map(q=>JSON.stringify(q.criteria))).size,variants.length);
  }
  for(const q of bank.filter(q=>q.n===16||q.n===19)){
    const task={...q,sub:'math'};
    if(q.n===16){
      assert.deepEqual(Array.from(q.criteria,c=>c[1]),[1,1]);
      assert.equal(context.evaluateManual(task,[0,1]),0);
      assert.equal(context.evaluateManual(task,[1,0]),1);
    }else{
      assert.deepEqual(Array.from(q.criteria,c=>c[1]),[1,1,2]);
      assert.equal(context.evaluateManual(task,[1,1,1]),null);
      assert.equal(context.evaluateManual(task,[1,0,2]),3);
    }
  }
  assert.equal(new Set(bank.filter(q=>q.n===19).map(q=>q.explain.match(/Ответы — (.+), в\)/)[1])).size,4);
  const labs = context.window.LABS.math.tools;
  let exercises=0;
  for (const t of labs) for(const q of t.items){
    exercises++;
    const draft={picks:q.kind==='build'?q.answer:[q.answer],text:q.answer};
    assert(context.gradeLab(q,draft),t.id);
  }
  assert.equal(exercises,78);
  const last = labs.find(t=>t.id==='steps').items[7];
  assert(context.gradeLab(last,{picks:[2,3,1,0]}));
  assert(!context.gradeLab(last,{picks:[2,3,0,1]}));
  assert.equal(context.labKey(last,{picks:[2,3,1,0]}).split('\n')[1],'2. '+last.parts[3]);
  console.log('Математика — 300 заданий, 252 числовых ответа, 8 отборов корней, 69 рисунков, шкалы и 78 упражнений проверены.');
