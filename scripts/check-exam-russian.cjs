'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const context = { window: {} };
function load(name) {
  const filename = path.resolve(__dirname, '../src/' + name + '.js');
  vm.runInNewContext(fs.readFileSync(filename, 'utf8'), context, { filename });
}
for (const name of ['planning', 'core', 'russian', 'russian-extra']) load(name);
const bank = context.window.BANK.russian;
const before = JSON.stringify(bank);
const old = JSON.parse(before);
load('exam-russian');
assert.equal(bank.length, old.length + 54);
assert.equal(JSON.stringify(bank.slice(0, old.length)), before);
const added = JSON.parse(JSON.stringify(bank.slice(old.length)));
const { gradeShort, evaluateManual } = context;
const range = n => Array.from({ length: n }, (_, i) => i + 1);
const numbers = s => [...s.matchAll(/\((\d+)\)/gu)].map(m => +m[1]);
const signature = q => JSON.stringify([q.prompt, q.options?.slice().sort(), q.passage]);
const seen = new Set(old.map(signature));
const passages = new Set(old.map(q => q.passage));
const oldBodies = old.flatMap(q => q.prompt.split('\n\n').slice(1)).filter(s => s.length > 40);

// Отдельный ключ по позициям. Для рядов ниже указаны также все буквы,
// для соответствий — содержание каждой правильной пары в порядке А–Д.
const control = {
  3: {
    keys: ['чем','234','145','123','опасных','совместное','чулок','47962',
      '135','24','15','23','124','24','236','245','1478','1234','145','13','17',
      '35892','135','13','набрал в рот воды','15 17'],
    letters: ['ааа яии ооо еии еее','иие ззз иыи ъъъ ооа','ии ео еи ие ее','еи юю ии яю ия'],
    stress: ['баловАть','дОверху','понЯвший','отключИт','прибылА'],
    errors: ['Разбирая бумаги отца','«Белом пуделе»','интересуются и внимательно изучают','Каждый из ребят','Вопреки предсказаний'],
    devices: ['метонимия','многосоюзие','риторический вопрос','гипербола','сравнение'],
    nForms: ['гостиной','писанные','золочённых','кожаном','разбросаны','длинные'],
    commas: [0,1,2,1,1],
    words: ['ИСТОЧНИК','КРАЙ','ПОЛОСА','ТОЧКУ','РАЗМЕР'],
    story: { 14:'за коробкой', 15:'Эту коробку', 16:'крышку', 17:'На этой крышке',
      23:'набрал в рот воды', 34:'девочки', 36:'кто тряс коробкой', 46:'на месте Кости' },
    essay: ['несправедливо обвинённого','22–28','29–35','36–40','Чучело']
  },
  4: {
    keys: ['то','125','134','24','доверительную','памятный','восьмисот','62538',
      '234','13','23','245','14','145','16','25','347','3456','146','12346','347',
      '97315','24','134','старой новое','17'],
    letters: ['еоа ооо еее ааа иие','еее ссз ыыы ъъь аоо','ои ее ии оа еи','еи ее аю аа яя'],
    stress: ['занялА','исчЕрпать','созданА','знАчимый','зАпертый'],
    errors: ['рисунков, выполненные','что знакомы ли','Двое студенток','По возвращению','не только знал'],
    devices: ['олицетворение','анафора','риторическое обращение','градация','антитеза'],
    nForms: ['серебряного','полированном','стеклянный','наполненный','клюквенным','сушёные'],
    commas: [0,1,2,0,1],
    words: ['ВОРОТА','ЩЕЛЬ','ПОЛЯ','ГОЛОС','СИЛЫ'],
    story: { 9:'номер на калитке', 16:'пекарь в белой рубахе', 17:'Рубаха у него',
      27:'шесть картонок', 29:'в котором часу', 40:'старой знакомой что-нибудь новое', 43:'книгу' },
    essay: ['занятия живописью','1–7','16–19','22–29','«Март»','наблюдательность']
  }
};
for (const examVariant of [3, 4]) {
  const ref = control[examVariant];
  const rows = added.filter(q => q.examVariant === examVariant);
  assert.deepEqual(rows.map(q => q.n), range(27));
  const get = n => rows[n - 1];
  const intro = get(1).passage;
  const story = get(23).passage;
  for (const [passage, min] of [[intro, 185], [story, 500]]) {
    assert(!passages.has(passage));
    passages.add(passage);
    assert(passage.trim().split(/\s+/u).length >= min);
  }
  assert.equal(intro.match(/<…>/gu).length, 1);
  assert.deepEqual(intro.match(/[А-ЯЁ]{2,}/gu), ref.words);
  const fragments = story.split(/\(\d+\)/gu);
  assert.deepEqual(numbers(story), range(fragments.length - 1));
  assert(fragments.slice(1).every(s => s.trim().length > 0));
  for (const [i, text] of Object.entries(ref.story)) assert(fragments[i].includes(text), text);
  let score = 0;
  for (const q of rows) {
    const n = q.n, id = examVariant + '.' + n;
    const template = old.find(x => x.variant === 1 && x.n === n);
    for (const k of ['topic', 'skill', 'max']) assert.equal(q[k], template[k], id);
    assert.equal(q.variant, 900 + examVariant, id);
    assert.equal(q.type, n === 26 && examVariant === 4 ? 'text' : template.type, id);
    assert.equal(q.passage, n <= 3 ? intro : n >= 23 ? story : undefined, id);
    assert(q.prompt && q.explain.length > 60 && !q.prompt.includes('undefined'), id);
    assert(!oldBodies.some(s => q.prompt.includes(s)), id + ' содержит прежнее условие');
    assert(!seen.has(signature(q)), id);
    seen.add(signature(q));
    const blocks = q.prompt.split('\n\n');
    const count = n === 27 ? 4 : [8,22].includes(n) ? 3 : [5,6,7,15,17,18,19,20,21].includes(n) ? 2 : 1;
    assert.equal(blocks.length, count, id);
    const item = { ...q, sub: 'russian' };
    if (n === 27) {
      const maxima = [1,3,2,1,2,1,3,3,3,3];
      assert.deepEqual(q.criteria.map(c => c[1]), maxima);
      q.criteria.forEach(([s],i) => assert(s.startsWith('К' + (i + 1) + '.')));
      assert(q.prompt.includes('не менее 150 слов'));
      for (const text of [...ref.essay,'Как проверить работу','К1','К2','К3','К4','К5','К6','К7–К10'])
        assert((q.prompt + q.explain).includes(text), text);
      assert.equal(score, 28);
      assert.equal(evaluateManual(item, maxima), 22);
      assert.equal(evaluateManual(item, [0, ...maxima.slice(1)]), 16);
      assert.equal(evaluateManual(item, maxima, true), 0);
      assert.equal(evaluateManual(item, maxima.slice(1)), null);
      score += evaluateManual(item, maxima);
      continue;
    }
    const key = ref.keys[n - 1];
    assert.equal(q.answer, key, id);
    assert.equal(gradeShort(item, key), q.max, id);
    score += gradeShort(item, key);
    for (const invalid of ['', '!', key + '0']) assert.equal(gradeShort(item, invalid), 0, id);
    if (q.options) {
      assert.equal(q.options.length, 5, id);
      assert.equal(new Set(q.options).size, 5, id);
      assert([...key].every(i => q.options[+i - 1]), id);
    }
    if (q.type === 'set') {
      const reversed = key.includes(' ') ? key.split(' ').reverse() : [...key].reverse();
      for (const separator of ['', ' ', ',']) assert.equal(gradeShort(item, reversed.join(separator)), 1, id);
      for (const bad of [reversed.slice(1).join(' '), [...reversed, reversed[0]].join(' ')])
        assert.equal(gradeShort(item, bad), 0, id);
    }
    if (n === 4) {
      assert.deepEqual(q.options.map(s => s.toLowerCase()), ref.stress.map(s => s.toLowerCase()));
      assert.equal(q.options.map((s,i) => s === ref.stress[i] ? i + 1 : '').join(''), key);
    }
    if (n === 5 || n === 7) {
      const examples = blocks[1].split('\n');
      assert.equal(examples.length, 5);
      for (const s of examples) assert.equal(s.match(/[А-ЯЁ]{2,}/gu).length, 1);
    }
    if (n === 6) assert(blocks[1].includes(key));
    if (n === 8 || n === 22) {
      assert.deepEqual(blocks[1].split('\n').map(s => s.slice(0,2)), [...'АБВГД'].map(x => x + ')'));
      const right = blocks[2].split('\n');
      assert.equal(right.length, 9);
      assert.deepEqual(right.map(s => +s[0]), range(9));
      (n === 8 ? ref.errors : ref.devices).forEach((part,i) => assert(right[+key[i]-1].includes(part), id + ' ' + part));
      for (const errors of [1,2,3]) {
        const input = [...key].map((x,i) => i < errors ? (+x % 9) + 1 : x).join('');
        assert.equal(gradeShort(item, input), errors <= 2 ? 1 : 0, id);
      }
      assert.equal(gradeShort(item, key.slice(1)), 0);
    }
    if (n >= 9 && n <= 12) {
      const table = ref.letters[n-9].split(' ');
      q.options.forEach((s,i) => {
        let j = 0;
        const solved = s.replace(/\.\./gu, () => table[i][j++]);
        assert.equal(j, n <= 10 ? 3 : 2);
        assert.equal(q.explain.split('\n')[i].toLowerCase(), (i+1) + ') ' + solved + '.', id);
      });
      assert.equal(table.map((s,i) => new Set(s).size === 1 ? i+1 : '').join(''), key);
    }
    if (n === 15 || (n >= 17 && n <= 21)) {
      const nums = numbers(blocks[1]);
      assert.deepEqual(nums, range(nums.length), id);
      assert([...key].every(i => nums.includes(+i)), id);
      if (n === 15) {
        const solved = blocks[1].replace(/\((\d+)\)/gu, (_,i) => key.includes(i) === (examVariant === 3) ? 'нн' : 'н');
        assert.equal(nums.length, 6);
        for (const word of ref.nForms) assert(solved.includes(word), word);
      }
      if (n === 21) assert.equal(nums.length, 8);
    }
    if (n === 16) assert.equal(ref.commas.map((x,i) => x === 1 ? i+1 : '').join(''), key);
    if (examVariant === 4 && n === 20) assert.equal(gradeShort(item, '12345'), 0, id);
    if (n === 25) {
      assert.equal(gradeShort(item, key.toUpperCase().replaceAll(' ', '')), 1);
      if (examVariant === 4) assert.equal(gradeShort(item, 'новоестарой'), 1);
    }
    if (n === 26) {
      const [a,b] = q.prompt.match(/\d+/gu).map(Number);
      assert(key.split(' ').every(i => +i >= a && +i <= b));
      for (const wrong of examVariant === 3 ? ['15','17','1515','5117'] : ['71','1 7','17 17'])
        assert.equal(gradeShort(item, wrong), 0, id);
    }
  }
  assert.equal(score, 50);
  console.log('Русский язык, вариант ' + examVariant + '. Сверены 26 ключей и 10 критериев, 27 заданий, 50 баллов.');
}
