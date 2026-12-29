'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const ctx = vm.createContext({window: {}, console, document: {getElementById: () => null}, localStorage: {getItem: () => null}});
function load(name) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../src/' + name + '.js'), 'utf8'), ctx, {filename: name + '.js'});
}
for (const name of ['planning', 'core', 'social', 'social-extra', 'packs']) load(name);
const original = JSON.stringify(ctx.window.BANK.social);
const old = JSON.parse(original);
load('exam-social');
assert.equal(ctx.window.BANK.social.length, old.length + 50);
assert.equal(JSON.stringify(ctx.window.BANK.social.slice(0, old.length)), original);
const {mocks, practice, gradeShort, evaluateManual} = vm.runInContext(
  "window.BANK.math=[]; window.BANK.russian=[]; loadBank(); ({mocks:[3,4].map(variant=>plan('social','exam',{variant})),practice:training('social'),gradeShort,evaluateManual})", ctx);
const get = (v, n) => mocks[v - 3][n - 1];
const points = [1,2,1,2,2,2,2,2,1,2,2,1,2,2,2,2,2,2,3,3,3,4,3,4,6];
const rubrics = [[2],[1,1],[3],[3],[1,1,1],[1,1,1,1],[1,1,1],[3,1],[2,1,3]];
const prompts = new Set(old.map(q => q.prompt));
const solutions = new Set(old.map(q => q.explain));
const shortChecked = new Set();
assert.equal(practice.length, old.filter(q => q.variant > 2).length);
assert(!practice.some(q => q.examVariant));
for (const [i, mock] of mocks.entries()) {
  const v = i + 3;
  assert.equal(mock.length, 25);
  assert.equal(mock.reduce((s, q) => s + q.max, 0), 58);
  for (const [index, q] of mock.entries()) {
    const n = index + 1;
    assert.equal(q.examVariant, v);
    assert.equal(q.id, 'social.' + n + '.' + (900 + v));
    assert.equal(q.n, n);
    assert.equal(q.max, points[index], q.id);
    assert(q.topic && q.skill && q.prompt && q.explain, q.id);
    assert(!prompts.has(q.prompt) && !solutions.has(q.explain), q.id);
    prompts.add(q.prompt);
    solutions.add(q.explain);
    assert.equal(Boolean(q.figure), n === 9 || n === 21, q.id);
    assert.equal(Boolean(q.passage), n >= 17 && n <= 20, q.id);
    assert.doesNotMatch(JSON.stringify(q), /undefined|NaN|<script|<foreignObject|\bon\w+\s*=|\bhref=|<image|<style|url\(/i, q.id);
    if (q.figure) assert.match(q.figure, /^<svg viewBox="0 0 \d+ \d+" role="img" aria-label="[^"]+" .*<\/svg>$/);
    if (n <= 16) {
      assert.equal(q.type, [3,6,13,15].includes(n) ? 'sequence' : 'set');
      assert.equal(q.criteria, undefined);
      continue;
    }
    assert.equal(q.type, 'manual');
    assert.equal(q.answer, undefined);
    assert.equal(q.options, undefined);
    const marks = Array.from(q.criteria, c => c[1]);
    assert.deepEqual(marks, rubrics[n - 17], q.id);
    assert(q.criteria.every(c => c[0].length > 20), q.id);
    assert.equal(evaluateManual(q, marks), q.max);
    assert.equal(evaluateManual(q, marks.map(() => 0)), 0);
    assert.equal(evaluateManual(q, marks.slice(1)), null);
    if (n === 24) for (let k = 0; k < 3; k++) assert.equal(evaluateManual(q, [k, 1]), k);
  }
}

// Ключи привязаны к содержанию вариантов и групп, а не только к их порядковым номерам.
function checkKey(q, key) {
  assert(!shortChecked.has(q.id));
  shortChecked.add(q.id);
  assert.equal(q.answer, key, q.id);
  assert.equal(gradeShort(q, key), q.max, q.id);
  assert.equal(gradeShort(q, ''), 0);
  if (q.type === 'set') {
    assert.equal(q.options.length, [1,4,7,11,16].includes(q.n) ? 6 : 5);
    assert.equal(new Set(q.options).size, q.options.length);
    assert(key.length >= 2 && key.length <= (q.n === 1 ? 2 : 4));
    assert.equal(gradeShort(q, [...key].reverse().join('')), q.max);
    assert.equal(gradeShort(q, key.slice(1)), q.max - 1);
    const extra = q.options.findIndex((_, i) => !key.includes(String(i+1))) + 1;
    assert.equal(gradeShort(q, extra + key), q.max - 1);
    assert.equal(gradeShort(q, key.slice(1) + extra), q.max - 1);
  } else {
    assert.equal(key.length, 5);
    const wrong = key[0] === '1' ? '2' : '1';
    assert.equal(gradeShort(q, wrong + key.slice(1)), q.max - 1);
    assert.equal(gradeShort(q, key + '1'), 0);
  }
}
function choose(v, n, ...right) {
  const q = get(v, n);
  const indices = right.map(part => {
    const hits = q.options.flatMap((s, i) => s.includes(part) ? [i + 1] : []);
    assert.equal(hits.length, 1, q.id + ' ' + part);
    return hits[0];
  });
  assert.equal(new Set(indices).size, right.length);
  checkKey(q, indices.sort().join(''));
}
function matching(v, n, groups) {
  const q = get(v,n);
  const items = Array.from(q.prompt.matchAll(/^([АБВГД])\) (.+)$/gm));
  const labels = Array.from(q.prompt.matchAll(/^(\d)\) (.+)$/gm));
  assert.equal(items.map(m => m[1]).join(''), 'АБВГД');
  assert.equal(labels.length, groups.length);
  const assigned = new Map();
  for (const [group, ...members] of groups) {
    const labelsFound = labels.filter(m => m[2].startsWith(group));
    assert.equal(labelsFound.length, 1, q.id + ' ' + group);
    for (const part of members) {
      const hits = items.filter(m => m[2].includes(part));
      assert.equal(hits.length, 1, q.id + ' ' + part);
      assert(!assigned.has(hits[0][1]), q.id);
      assigned.set(hits[0][1], labelsFound[0][1]);
    }
  }
  checkKey(q, items.map(m => assigned.get(m[1])).join(''));
}
choose(3,1,'медалью','выговор');
choose(3,2,'независимость содержания','учитывать условия','предсказанный теорией');
matching(3,3,[['академическое','исследования','библиотеками'],['обязанность','состояние здоровья','осмотры','достоинство']]);
choose(3,4,'вымышленного лодочника','цветовых пятен');
choose(3,5,'промежуточного потребления','услуги посредника','Номинальный ВВП');
matching(3,6,[['потребительские','шкаф','стрижку'],['валовые','печатную машину','запасы'],['государственные','бумагу']]);
const bag = get(3,7);
assert.match(bag.prompt, /со 100 до 150.*60 тыс.*800 руб.*1600 руб/);
const profit = count => (1600 - 800) * count - 60000;
assert.deepEqual([60000/100 - 60000/150, 60000/150 + 800, profit(150)/profit(100), (150-100)*800], [200,1200,3,40000]);
choose(3,7,'снизились на 200','1200 руб.','в три раза','увеличили общие издержки на 40');
choose(3,8,'несколькими группами','Престиж','ожидания по отношению');
choose(3,10,'через своих представителей','согласовывать требования','отборе политической элиты');
choose(3,11,'коалиции большинства','утрате доверия','подписи министра');
choose(3,12,'наследия','природным богатствам','налоги');
matching(3,13,[['ведение Российской','интеллектуальной','метеорологическая'],['совместное','разграничение','стихийными','жилищное']]);
choose(3,14,'иметь имущество','расторжении брака','решить суд');
matching(3,15,[['обязанность','угрозе жизни','нормы труда'],['право','информацию','профессиональный союз','переговоры']]);
choose(3,16,'вклад','акции');
choose(4,1,'дивидендов','ремонт');
choose(4,2,'нескольких сфер','изменением их функций');
matching(4,3,[['суждение','Береговая','вода холоднее'],['понятие','географическая карта'],['умозаключение','Вера','меди']]);
choose(4,4,'правила поведения','уважать достоинство','чистоту','готовиться');
choose(4,5,'продаже дополнительных акций инвесторам за деньги','Амортизационные');
matching(4,6,[['рост спроса','офисы'],['сокращение спроса','фильтры'],['рост предложения','дешёвые','две службы'],['сокращение предложения','моста']]);
choose(4,7,'барьеры','олигополистическая','взаимозависимость');
choose(4,8,'взрослых детей','структурной','армия');
choose(4,10,'влияние лидера','исключительные качества','интеграции','рационально-легального');
choose(4,11,'5200 из 10 000','ровно сто');
choose(4,12,'смягчении','в пользу обвиняемого','супруга');
matching(4,13,[['Президент','помилования'],['Правительство','собственностью','научно-технологического'],['Государственная Дума','амнистии','доверии']]);
choose(4,14,'лично присутствовать','в день подачи','обжаловать');
matching(4,15,[['только Мария','права автора','стипендией'],['оба школьника','булочку','набор красок','лыж']]);
choose(4,16,'удобное','обязательный медицинский','31 календарный');

// Повторно вычисляем истинность каждого вывода № 9 по изображённым данным.
for (const v of [3,4]) {
  const q = get(v,9);
  const bars = Array.from(q.figure.matchAll(/<rect x="14" y="(\d+)" width="(\d+)" height="15".*?<text [^>]+>(\d+)%<\/text>/g));
  assert.equal(bars.length,8);
  assert.doesNotMatch(q.prompt, /%/);
  const data = [[],[]];
  for (const [i, [,y,w,p]] of bars.entries()) {
    assert.equal(+y, 80 + 78 * Math.floor(i/2) + 21 * (i%2));
    assert.equal(+w, 5 * p);
    data[i%2].push(+p);
  }
  for (const series of data) assert.equal(series.reduce((a,b) => a+b), 100);
  const [a,b] = data;
  const verdicts = v === 3 ? [
    a[1] === 2*a[2], b[0]-a[0] === 8, b[1] === b[2], data.every(d => d[1]+d[2]>d[0]), a[3] === 1.5*b[3]
  ] : [
    a[0] === 2*b[0], b[1] === Math.min(...b), a[0]+a[1] === 50, b[3] === b[0]+b[1], b[2]-a[2] === a[0]+a[1]-b[0]-b[1]
  ];
  checkKey(q,verdicts.map((ok,i) => ok ? i+1 : '').join(''));
  const market = get(v,21);
  const curves = Array.from(market.figure.matchAll(/<path d="M(\d+) (\d+)L(\d+) (\d+)".*?<text [^>]+>([DS]₁?)<\/text>/g));
  assert.equal(curves.length,3);
  const [d,s,moved] = curves;
  const base = v === 3 ? d : s;
  assert.equal(moved[5], base[5] + '₁');
  assert.equal(moved[2],base[2]);
  assert.equal(moved[4],base[4]);
  assert.equal(moved[1]-base[1],moved[3]-base[3]);
  assert(+moved[1] < +base[1]);
  const priceRises = base === s;
  assert.match(market.explain.split('\n')[0], priceRises ? /выросла/ : /снизилась/);
  assert.match(market.explain.split('\n')[1], v === 3 ? /Спрос на ремонт сократился/ : /предложение сократилось/);
  assert.match(market.explain.split('\n')[2], v === 3 ? /предложение услуг сократится.*цена повысится/ : /Спрос.*сократится.*цена снизится/);
}
assert.equal(shortChecked.size, 32);

// В каждой строке проверяется свой смысловой элемент образца, включая оба комплекса.
const answers = [
  [
    [/требование.*благо/, /несколько дней.*снега/, /отвечает.*проверять/],
    [/две.*противоречие.*противодействуют/, /безопасность.*дни и условия/],
    [/Прямые переговоры.*сами договорились/, /Посредничество.*сами группы/, /Арбитраж.*обязательными/],
    [/недовольство.*сведения/, /правила.*повторения/, /координируют.*солидарность/],
    null,
    [/взаимозаменяемы/, /неценовая.*тариф/, /прибыль.*кредит/, /вырастет.*дешевле/],
    [/выбирать профессию/, /минимального размера/, /оплачиваемый отпуск/],
    [/Признаки/, /Виды инфляции/, /Причины инфляции спроса/, /Причины инфляции издержек/, /Последствия/],
    [/реальный.*наборов/, /Работники.*кредиторы.*производители/, /неизменный оклад/, /8%.*15%/, /430 до 520.*20 руб/]
  ], [
    [/впервые.*период/, /Заселение.*закрытие/, /до открытия.*после/],
    [/объективному.*системное.*проверяемость/, /выдач.*впервые/],
    [/Изучение документов.*отчёты/, /Наблюдение.*отмечали/, /Опрос.*причину/],
    [/повторить.*воспроизводимость/, /отбора.*обобщение/, /регионах.*местных/],
    null,
    [/нуклеарная/, /партнёрская.*расходах/, /ансамбле.*семье/, /формальная позитивная/],
    [/референдуме/, /коллективные обращения/, /государственной службе/],
    [/Отличительные признаки/, /Внутренние функции/, /Внешние функции/, /формы государства/],
    [/налоговые поступления.*бюджете/, /Социальная.*правопорядка.*среды/, /Социальная функция.*бюджета/, /правопорядка.*бюджетные/, /среды.*бюджета/]
  ]
];
for (const v of [3,4]) {
  const passage = get(v,17).passage;
  assert(passage.split(/\s+/).length >= 240);
  assert(!old.some(q => q.passage === passage));
  for (const n of [18,19,20]) assert.equal(get(v,n).passage, passage);
  assert.equal(get(v,17).prompt.match(/\?/g).length,3);
  assert.match(get(v,17).criteria[0][0], /три полных.*2 балла.*два.*1.*один.*0/);
  assert.match(get(v,18).criteria[0][0], /три.*хотя бы два/);
  for (const n of [19,20]) assert.match(get(v,n).criteria[0][0], /сверх трёх.*1 балл.*двух.*0/);
  assert.equal(get(v,22).prompt.match(/\?/g).length,4);
  const plan = get(v,24), report = get(v,25);
  assert.equal(plan.prompt.match(/«([^»]+)»/)[1], report.prompt.match(/«([^»]+)»/)[1]);
  assert.match(plan.criteria[0][0], /трёх существенных.*трёх детализированных/);
  assert.match(report.criteria[0][0], /бытовое/);
  assert.match(report.criteria[1][0], /Отдельно от примеров/);
  assert.match(report.criteria[2][0], /сверх трёх.*1 при двух.*0/);
  for (const [i, expected] of answers[v-3].entries()) {
    if (!expected) continue;
    const q = get(v,17+i);
    const lines = q.explain.split('\n').filter(s => q.n === 25 ? /^(?:[12]\. |[абв]\) )/.test(s) : /^\d+\. /.test(s));
    assert.equal(lines.length, expected.length, q.id);
    expected.forEach((re,j) => assert.match(lines[j],re,q.id));
    if (q.n === 24) for (const section of q.explain.split(/^\d+\. /m).slice(1)) {
      assert((section.match(/^[абвгд]\) /gm) || []).length >= 3);
    }
  }
}
assert.notEqual(get(3,17).passage,get(4,17).passage);
assert.match(get(4,22).criteria[0][0], /нуклеарная.*полная/);
assert.match(get(3,25).criteria[2][0], /свой механизм потерь.*один раз/);
assert.match(get(4,25).criteria[2][0], /использование бюджетных средств/);
console.log('Обществознание. Пробники 3 и 4 по 25 заданий и 58 баллов. Проверены 32 ключа, 4 рисунка, 18 развёрнутых решений и критерии.');
