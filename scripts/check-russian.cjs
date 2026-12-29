'use strict';
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const context = {window:{}, assert, console};
for (const name of ['planning','core','russian','russian-extra']) {
  vm.runInNewContext(fs.readFileSync('src/'+name+'.js','utf8'), context, {filename:name+'.js'});
}
function checkRussian() {
  const bank = window.BANK.russian;
  const extra = bank.filter(q => q.variant >= 3);
  assert.equal(bank.length, 300);
  assert.equal(extra.length, 246);
  const seen = new Set();
  for (let n = 1; n <= 27; n++) {
    const rows = bank.filter(q => q.n === n);
    assert.deepEqual(rows.map(q => q.variant), Array.from({length:rows.length}, (_,i) => i+1));
    assert(rows.length >= 5);
    for (const q of rows.slice(2)) {
      const id = n+'.'+q.variant;
      assert([1,2,3].includes(q.level), id);
      for (const field of ['topic','skill','max']) assert.equal(q[field], rows[0][field], id);
      assert(q.explain && q.prompt && !JSON.stringify(q).includes('undefined'), id);
      const signature = JSON.stringify([q.prompt,q.options?.slice().sort(),q.passage]);
      assert(!seen.has(signature), id);
      seen.add(signature);
      const item = {...q,sub:'russian'};
      if (q.type === 'manual') {
        assert.equal(evaluateManual(item, q.criteria.map(c => c[1])), 22, id);
        assert(q.explain.includes('Как проверить работу') && q.passage.length > 900, id);
        continue;
      }
      assert.equal(gradeShort(item,q.answer), q.max, id);
      assert.equal(gradeShort(item,''), 0, id);
      assert.equal(gradeShort(item,'!'), 0, id);
      if (q.options) {
        assert.equal(q.options.length, 5, id);
        assert.equal(new Set(q.options).size, 5, id);
        assert([...q.answer].every(c => q.options[+c-1]), id);
      }
      if (q.type === 'sequence') assert.equal(new Set(q.answer).size, 5, id);
      if (n === 4) {
        const words = q.explain.split(' — ')[1].slice(0,-1).split(', ');
        assert.deepEqual(words.map(w => w.toLowerCase()), q.options.map(w => w.toLowerCase()), id);
        assert.equal(words.map((w,i) => w === q.options[i] ? i+1 : '').join(''), q.answer, id);
      }
      if (n >= 9 && n <= 12) {
        const groups = [...q.explain.matchAll(/([1-5])\) ([^.]+)\./g)];
        assert.equal(groups.length, 5, id);
        let key = '';
        for (const [,j,words] of groups) {
          assert.equal(words.replace(/[А-ЯЁ]/gu,'..'), q.options[j-1], id);
          const letters = words.match(/[А-ЯЁ]/gu);
          assert.equal(letters.length, n <= 10 ? 3 : 2, id);
          if (new Set(letters).size === 1) key += j;
        }
        assert.equal(key, q.answer, id);
      }
      if (n >= 15 && n <= 20 && !q.options) {
        for (const d of q.answer) assert(q.prompt.includes('('+d+')'), id);
      }
    }
  }
  console.log('Русский язык. Проверено',extra.length,'новых заданий. По уровням', [1,2,3].map(l => extra.filter(q => q.level === l).length));
}
vm.runInNewContext('('+checkRussian.toString()+')()', context);
