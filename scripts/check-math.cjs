'use strict';
  // Запуск из любого каталога: node scripts/check-math.cjs
  const assert = require('node:assert/strict');
  const fs = require('node:fs');
  const path = require('node:path');
  const vm = require('node:vm');
  function load() {
    const context = vm.createContext({window:{}});
    for (const name of ['planning','core','math','math-extra']) {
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
  const training = bank.slice(62);
  for (let n=1; n<=19; n++) {
    const rows = bank.filter(q => q.n===n);
    const count = n<=12 ? 21 : [13,15,16].includes(n) ? 8 : 6;
    assert.equal(rows.length, count);
    rows.forEach((q,i) => {
      const label = `${n}.${q.variant}`;
      assert.equal(q.variant, i+1, label);
      for (const key of ['topic','skill','type','minutes','max']) assert.equal(q[key], rows[0][key], label);
      if (!training.includes(q)) return;
      assert([1,2,3].includes(q.level), label);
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

  // Контрольные значения вычислены отдельно по условиям, в порядке вариантов 5–21.
  const round = x => Math.round(x*100)/100;
  const expected = [
    [63/2,143/2,60,153,5/2,13/2,17/2,25/2,2+48/2,3+108/3,6+120/6,12/8,48/16,60/25,64/10,12,round(416/18)],
    [21-10,54-8,32-21,14-30,6/5,round(18/7),40/2,54/4,round(Math.sqrt(116)),round(Math.sqrt(580)),34,24-36,-40-25,63-49,25+4*49+2*10,36+4*64,64+4*81-48],
    [21,48,135,384,7,9,13,26,4*9,12*25,15*32,7*(27-8),5*(64-27),9*(125-8),36+60,100+260,256+544],
    [13/20,17/25,27/40,31/50,1/8,1/16,1/32,1/64,round(3/36),round(10/36),round(21/36),6/20,7/40,7/50,16/40,30/60,30/100],
    [1-.06,1-.035,1-.02,1-.0375,round(24/45),round(35/66),round(54/105),round(70/136),.14+.64,.36+.36,.52+.175,round(189/657),round(432/936),round(384/992),.09+.02,.08+.08+.02,.21+.09],
    [8-5,5-3,7-2,7-3,round(-1/3),2/5,21/2,-5/4,13,29/2,7,10/2,14/2,19/2,15/3,28/4,27/3],
    [11-2,32-7,53-4,87-6,3-4,5-7,8-11,6-13,3,4,2,4**5*8/2**7,9**4*9/3**5,25**6*625/5**9,3,5,6],
    [12+7,40+6,40+8,84+4,3+10,6+28,8+6,7+24,-2,-4,-5,20/4,24/6,48/8,3-2/4,5-3/2,round(2-4/7)],
    [144/8,400/10,256/16,900/12,10/2,21/3,24/4,40/5,3,4,6,3*7,4*8,6*2,18,30,25],
    [144*.9,200*.8,264*.85,368*.75,180,240,300,420,120/15,60/15,180/12,40,45,40,300/6,300/5,560/8],
    [10+3,21+4,32+5,54+7,2*7*2,2*11*3,2*13*3,2*15*3,4+3,9+4,25+6,-3-2,-4-3,-6-4,-10,round(-140/3),-90],
    [8-9,3-16,14-25,10-49,5/2-1,9/3-1,6/4-1,4/5-1,3+2,5+3,9+5,3-1,5-1,4-1,64-48+3,216-162+4,729-432+7]
  ];
  expected.forEach((answers,i) => {
    const rows = training.filter(q=>q.n===i+1);
    assert.equal(rows.length, answers.length);
    rows.forEach((q,j) => assert(Math.abs(Number(q.answer.replace(',','.'))-answers[j]) < 1e-9, `${q.n}.${q.variant}: ${q.answer} / ${answers[j]}`));
  });

  // Независимая подстановка по сетке π/12 с проверкой обеих границ и ОДЗ.
  const {sin,cos,tan,sqrt,PI} = Math;
  const trig = [
    [-24,6,x=>sin(2*x)-sin(x)],
    [12,40,x=>2*cos(x)**2+3*cos(x)+1],
    [-21,21,x=>sqrt(2)*sin(x)-cos(2*x)-1],
    [-36,-6,x=>Math.abs(cos(x))<1e-8 ? Infinity : (2*cos(x)-sqrt(3))*tan(x)],
    [15,36,x=>cos(3*x)+cos(x)],
    [-30,-2,x=>Math.abs(cos(x))<1e-8 ? Infinity : (2*sin(x)**2-3*sin(x)+1)/cos(x)]
  ];
  trig.forEach(([a,b,f],i) => {
    const q = training.find(q=>q.n===13&&q.variant===i+3);
    const answer = q.explain.split('Ответ к пункту б — ')[1].slice(0,-1).split(', ').map(term => {
      if (term==='0') return 0;
      const [,sign,num,den] = term.match(/^(−?)(\d*)π(?:\/(\d+))?$/);
      return (sign?-1:1)*12*Number(num||1)/Number(den||1);
    });
    const good = [];
    for (let k=a;k<=b;k++) if (Math.abs(f(k*PI/12))<1e-8) good.push(k);
    assert.deepEqual(answer, good);
  });
  console.log('Математика: 300 заданий, 238 новых, 204 числовых ответа и 6 отборов корней проверены.');
