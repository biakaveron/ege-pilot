'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const context = { window: {}, console, document: { getElementById: () => null }, localStorage: { getItem: () => null } };
for (const name of ['planning', 'core', 'social', 'social-extra', 'packs', 'lab', 'lab-social']) {
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../src/' + name + '.js'), 'utf8'), context, {filename: name + '.js'});
}
const {bank, gradeShort, evaluateManual} = vm.runInNewContext(
  'window.BANK.math=[]; window.BANK.russian=[]; loadBank(); ({bank:catalog.social, gradeShort, evaluateManual})', context);
const ids = new Map(bank.map(q => [q.id, q]));
const get = (n, v) => ids.get('social.' + n + '.' + v);
assert.equal(bank.length, 300);
assert.equal(ids.size, bank.length);

// Эталон после предметной сверки. В каждом ряду — 15 вариантов одного номера.
const keys = [
  '25 26 36 25 34 14 16 25 14 16 16 35 35 36 23',
  '135 234 345 145 135 234 134 345 235 124 14 245 123 234 345',
  '21221 12122 31213 33112 12231 12133 12132 12232 22131 21133 11221 32311 12213 12132 33122',
  '1346 2356 146 256 45 1245 346 136 1235 135 126 124 1235 136 136',
  '15 245 134 125 13 134 345 125 124 34 345 235 134 145 145',
  '21121 23123 31243 23131 21133 21323 12231 12331 11122 21121 23131 13213 12122 11221 21211',
  '2356 14 245 136 256 2345 145 146 25 345 136 34 1236 146 126',
  '124 235 134 145 124 145 235 23 134 345 125 124 14 245 123',
  '13 245 14 134 23 124 123 145 134 234 235 135 1235 125 134',
  '135 235 134 124 125 25 2345 1345 23 245 124 14 1345 345 134',
  '14 2356 146 1356 136 236 145 1256 36 1245 245 45 135 134 136',
  '1345 24 124 1345 145 135 1234 1245 1235 125 123 23 1235 134 123',
  '21122 21121 12122 12122 22111 22211 22113 11221 21321 22113 12212 13132 12221 12212 32112',
  '135 245 124 345 35 145 124 145 25 234 134 145 125 12 145',
  '23132 32132 21231 13312 22211 11222 31122 12121 23231 11122 12121 12221 12112 11122 21132',
  '2456 134 135 145 156 3456 124 14 1236 125 13 1356 356 1356 156'
];
for (const [i, row] of keys.entries()) {
  const values = row.split(' ');
  assert.equal(values.length, 15);
  for (const [j, key] of values.entries()) {
    const q = get(i + 1, j + 1);
    assert.equal(q.answer, key, q.id);
    assert.equal(gradeShort(q, key), q.max, q.id);
    if (q.type === 'set') {
      assert.equal(new Set(q.options).size, q.options.length, q.id);
      assert.equal(q.options.length, [1, 4, 7, 11, 16].includes(q.n) ? 6 : 5, q.id);
      assert.equal(key, [...new Set(key)].sort().join(''), q.id);
      assert(key.length >= 2 && key.length <= (q.n === 1 ? 2 : 4), q.id);
      assert([...key].every(c => q.options[Number(c) - 1]), q.id);
    } else {
      assert.equal(q.type, 'sequence', q.id);
      assert.equal((q.prompt.match(/^[АБВГД]\) /gm) || []).length, 5, q.id);
      const groups = q.prompt.match(/^[1-4]\) /gm);
      assert.equal(key.length, 5, q.id);
      assert([...key].every(c => +c <= groups.length && +c > 0), q.id);
    }
  }
  if ([4, 7, 11, 12, 16].includes(i + 1)) assert.equal(new Set(values.map(k => k.length)).size, 3);
}
for (const v of [1, 2]) {
  const mock = bank.filter(q => q.variant === v);
  assert.equal(mock.length, 25);
  assert.equal(mock.reduce((s, q) => s + q.max, 0), 58);
  assert.match(get(3, v).explain, /образовани/);
}
assert.match(get(14, 14).prompt, /от 6 до 14 лет/);
assert.match(get(14, 14).options[0], /от 6 до 14 лет/);
assert.match(get(14, 14).explain, /ст\. 28 ГК РФ/);
assert(!bank.some(q => /очеред[ьи] наслед|наследник.*очеред/i.test(q.prompt)));
for (const q of bank.filter(q => q.type === 'manual')) {
  assert.equal(evaluateManual(q, q.criteria.map(c => c[1])), q.max, q.id);
  if (q.n === 24) assert.equal(evaluateManual(q, [2, 1]), 2);
}
for (let v = 1; v <= 8; v++) {
  const text = get(17, v).passage;
  assert(text.split(/\s+/).length >= 200); // Контроль полноты авторских фрагментов, не требование ФИПИ.
  for (const n of [18, 19, 20]) assert.equal(get(n, v).passage, text);
  assert.equal(get(17, v).prompt.match(/\?/g).length, 3);
  assert.match(get(18, v).criteria[0][0], /хотя бы два/);
  for (const n of [19, 20]) assert.equal(get(n, v).explain.match(/^[123]\. /gm).length, 3);
}
for (let v = 1; v <= 5; v++) {
  const theme = q => q.prompt.match(/«([^»]+)»/)[1];
  assert.equal(theme(get(24, v)), theme(get(25, v)));
  assert.match(get(25, v).criteria[0][0], /бытовое/);
  assert.match(get(25, v).criteria[1][0], /примеров/);
}
assert.match(get(24, 4).explain, /равновесной цены/);
assert.equal(bank.filter(q => q.figure).length, 21);
for (const q of bank.filter(q => [9, 21].includes(q.n))) {
  assert.match(q.figure, /^<svg viewBox="0 0 \d+ \d+" role="img" aria-label="[^"]+" .*<\/svg>$/);
  assert.doesNotMatch(q.figure, /<script|<foreignObject|\bon\w+\s*=|\bhref=|<image|<style|url\(|NaN|undefined/i);
  if (q.n === 9) {
    assert.doesNotMatch(q.prompt, /%/);
    const bars = [...q.figure.matchAll(/<rect x="14" y="\d+" width="(\d+)" height="15".*?<\/?text [^>]+>(\d+)%<\/text>/g)];
    assert.equal(bars.length, 8, q.id);
    for (const [, width, percent] of bars) assert.equal(+width, 5 * percent, q.id);
    for (const k of [0, 1]) assert.equal(bars.reduce((sum, m, i) => sum + (i % 2 === k ? +m[2] : 0), 0), 100, q.id);
    continue;
  }
  assert.doesNotMatch(q.prompt, /вправо|влево|при каждой цене/i);
  const curves = [...q.figure.matchAll(/<path d="M(\d+) (\d+)L(\d+) (\d+)".*?<text [^>]+>([DS]₁?)<\/text>/g)];
  assert.equal(curves.length, 3, q.id);
  const [,x,y,endX,endY,label] = curves[2];
  const moved = label[0] === 'D' ? 0 : 1;
  assert.equal(curves[moved][5] + '₁', label);
  assert.equal(y, curves[moved][2]);
  assert.equal(endY, curves[moved][4]);
  assert.equal(+x - curves[moved][1], +endX - curves[moved][3]);
  const right = +x > +curves[moved][1];
  const rise = (moved === 0) === right;
  assert.equal(label + (right ? '+' : '-'), ['S₁+', 'D₁+', 'D₁-', 'S₁-', 'D₁+', 'S₁+'][q.variant - 1]);
  assert.match(q.explain.split('\n')[0], rise ? /повысилась|выросла/ : /снизилась/);
}
const tools = context.window.LABS.social.tools;
const lab = tools.flatMap(t => t.items);
assert.equal(lab.length, 90);
assert.equal(lab.filter(x => x.kind === 'choice').map(x => x.answer).join(''), '10210210201201201201031231');
const terms = tools.find(t => t.id === 'social-terms').items;
assert.match(terms[19].explain, /три года подряд/);
assert.match(terms[22].explain, /потерял работу.*ищет место.*готов приступить/);
const family = tools.find(t => t.id === 'social-plan').items[3];
assert.equal(family.fields[2], 'Третий пункт плана');
assert.match(family.sample[2], /Признаки семьи как социального института/);
console.log('Обществознание. Проверены 240 ключей, 60 развёрнутых заданий, 21 рисунок, 2 пробника по 58 баллов и состав 90 упражнений.');
