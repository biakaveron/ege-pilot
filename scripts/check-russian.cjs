'use strict';
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const context = {window:{LABS:{}}, assert, console};
for (const name of ['planning','core','russian','russian-extra','lab-russian']) {
  vm.runInNewContext(fs.readFileSync('src/'+name+'.js','utf8'), context, {filename:name+'.js'});
}
function checkRussian() {
  const bank = window.BANK.russian;
  const extra = bank.filter(q => q.variant >= 3);
  assert.equal(bank.length, 300);
  assert.equal(extra.length, 246);
  const lab = window.LABS.russian.tools;
  assert.equal(lab.flatMap(t => t.items).length, 80);
  const agent = lab.find(t => t.id === 'grammar').items[6];
  assert(agent.prompt.includes('группе лиц') && agent.options[agent.answer].includes('мы увидели'));
  const seen = new Set();
  const deviceLists = new Set();
  for (let n = 1; n <= 27; n++) {
    const rows = bank.filter(q => q.n === n);
    assert.deepEqual(rows.map(q => q.variant), Array.from({length:rows.length}, (_,i) => i+1));
    assert(rows.length >= 5);
    const forms = new Set();
    for (const q of rows) {
      const id = n+'.'+q.variant;
      if (q.variant >= 3) assert([1,2,3].includes(q.level), id);
      if (n <= 3 || n >= 23) {
        const first = bank.find(t => t.variant === q.variant && t.n === (n <= 3 ? 1 : 23));
        assert.equal(q.passage, first.passage, id);
        if (n === 1) {
          assert.equal(q.passage.match(/<…>/gu)?.length, 1, id);
          assert.equal(q.passage.match(/[А-ЯЁ]{2,}/gu)?.length, 5, id);
          assert(q.passage.split(/\s+/u).length >= 185, id);
        }
        if (n === 23) {
          const nums = Array.from(q.passage.matchAll(/\((\d+)\)/gu), x => +x[1]);
          assert.deepEqual(nums, Array.from({length:nums.length}, (_,i) => i+1), id);
          assert(q.passage.split(/\s+/u).length >= 500, id);
        }
      }
      for (const field of ['topic','skill','max']) assert.equal(q[field], rows[0][field], id);
      assert(q.explain && q.prompt && !JSON.stringify(q).includes('undefined'), id);
      const signature = JSON.stringify([q.prompt,q.options?.slice().sort(),q.passage]);
      assert(!seen.has(signature), id);
      seen.add(signature);
      const item = {...q,sub:'russian'};
      if (q.type === 'manual') {
        assert.equal(evaluateManual(item, q.criteria.map(c => c[1])), 22, id);
        assert.deepEqual(q.criteria.map(c => c[1]), [1,3,2,1,2,1,3,3,3,3], id);
        for (const text of ['Как проверить работу', 'формулировку проблемы', 'концептуальную фактическую ошибку', 'этические нормы']) {
          assert(q.explain.includes(text), id);
        }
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
      if (n === 5 || n === 7) {
        const examples = q.prompt.split('\n\n')[1].split('\n');
        assert.equal(examples.length, 5, id);
        assert.equal(new Set(examples).size, 5, id);
        for (const sentence of examples) assert.equal(sentence.match(/[А-ЯЁ]{2,}/gu)?.length, 1, id);
      }
      if (n === 21) {
        const indices = Array.from(q.prompt.matchAll(/\((\d+)\)/gu), x=>+x[1]);
        assert(indices.length >= 8, id);
        assert.deepEqual(indices, Array.from({length:indices.length},(_,i)=>i+1), id);
      }
      if (n === 22) {
        const terms = q.prompt.split('\n\n').at(-1).split('\n');
        assert.equal(terms.length, 9, id);
        assert.equal(new Set(terms.map(x=>x.slice(3))).size, 9, id);
        assert(!deviceLists.has(terms.join('|')), id);
        deviceLists.add(terms.join('|'));
      }
      if (n === 26) {
        const [low,high] = q.prompt.match(/\d+/gu).map(Number);
        const nums = q.answer.split(' ');
        assert(nums.every(x => +x >= low && +x <= high), id);
        if (nums.length > 1) {
          assert.equal(q.type,'set',id);
          const reversed = [...nums].reverse();
          for (const input of [nums.join(''), reversed.join(' '), reversed.join('')])
            assert.equal(gradeShort(item,input), 1, id);
          for (const input of [nums[0], nums[0]+nums[0], nums.join('')+'0'])
            assert.equal(gradeShort(item,input), 0, id);
        }
      }
      if (n === 4 && q.variant >= 3) {
        const words = q.explain.split(' — ')[1].slice(0,-1).split(', ');
        assert.deepEqual(words.map(w => w.toLowerCase()), q.options.map(w => w.toLowerCase()), id);
        assert.equal(words.map((w,i) => w === q.options[i] ? i+1 : '').join(''), q.answer, id);
      }
      if (n >= 9 && n <= 12 && q.variant >= 3) {
        const groups = [...q.explain.matchAll(/([1-5])\) ([^.]+)\./g)];
        assert.equal(groups.length, 5, id);
        let key = '';
        for (const [,j,words] of groups) {
          assert.equal(words.replace(/[А-ЯЁ]/gu,'..'), q.options[j-1], id);
          for (const word of words.split(', ')) {
            assert(!forms.has(word), id+' '+word);
            forms.add(word);
          }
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
  for (const [n,variant,clarifications] of [
    [9,3,['ч..стота (колебаний в герцах)']],
    [12,4,['он дыш..т','замет..шь (ошибку)']],
    [12,8,['отмет..шь (дату в календаре)']],
    [12,9,['он обид..тся']]
  ]) {
    const q=bank.find(x=>x.n===n&&x.variant===variant);
    for (const text of clarifications) assert(q.options.some(row=>row.includes(text)),text);
  }
  const joint = bank.find(q => q.n === 14 && q.variant === 12);
  assert.equal(joint.answer, '24');
  assert(joint.explain.toLowerCase().includes('наотрез'));
  console.log('Русский язык. Проверено',bank.length,'заданий и 80 упражнений по составу. Дополнительные по уровням', [1,2,3].map(l => extra.filter(q => q.level === l).length));
}
vm.runInNewContext('('+checkRussian.toString()+')()', context);
