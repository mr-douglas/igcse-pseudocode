// node test/texts.js — checks tools/huffman/make_huffman_texts.py against the website's Huffman
// coding (js/huffman.js) on many texts, and checks that huffman/texts.json is valid: every entry
// has only a tree and bits, the bits decode cleanly, and the tree is the Huffman tree of the words.
const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const HUFF = require('../js/huffman.js');

const root = path.join(__dirname, '..');
let failures = 0;
const ok = (cond, name) => { console.log(`${cond ? 'ok ' : 'FAIL'} ${name}`); if (!cond) failures++; };

// The tree as texts.json stores it: a word, or [zero branch, one branch].
const plain = (n) => (n.sym !== null ? n.sym : [plain(n.left), plain(n.right)]);
const fromJs = (text, simplify) => { const r = HUFF.build(text, { mode: 'words', simplify }); return { tree: plain(r.tree), bits: r.bits }; };
function decode(tree, bits) {
  if (typeof tree === 'string') return Array.from(bits, () => tree);
  const out = [];
  let n = tree;
  for (const b of bits) {
    n = n[b === '0' ? 0 : 1];
    if (typeof n === 'string') { out.push(n); n = tree; }
  }
  if (n !== tree) throw new Error('bits end part-way through a word');
  return out;
}

const texts = [
  ['Twinkle, twinkle, little star,\nHow I wonder what you are!\nTwinkle, twinkle, little star,', true],
  ['Mary had a little lamb,\nLittle lamb, little lamb,\nMary had a little lamb,', true],
  ["Don't stop, DON'T stop! It\u2019s \u201cfine\u201d \u2014 really... 99 red balloons (99)", true],
  ['Na\u00efve caf\u00e9: CR\u00c8ME br\u00fbl\u00e9e, cr\u00e8me!', true],
  ['Hello, hello, HELLO world', false],
  ['T H I S SPACE M E S S A G E SPACE H A S SPACE B E E N SPACE C O M P R E S S E D !', false],
  ['la la la la', true],
  ['one', true],
];
let seed = 7;
const rand = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
const vocab = ['LA', 'DEE', 'HEY', 'LOVE', 'YEAH', 'OH', 'BABY', 'NO', 'SING', 'DA', 'DUM', 'I'];
for (let t = 0; t < 40; t++) {
  const k = 1 + rand(vocab.length), n = 1 + rand(60);
  texts.push([Array.from({ length: n }, () => vocab[rand(k)]).join(rand(3) ? ' ' : '  \n'), true]);
}

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'texts-'));
const script = path.join(root, 'tools', 'huffman', 'make_huffman_texts.py');
for (const simplify of [true, false]) {
  const group = texts.filter(([, s]) => s === simplify);
  const input = path.join(dir, `in-${simplify}.txt`), output = path.join(dir, `out-${simplify}.json`);
  fs.writeFileSync(input, group.map(([t]) => t).join('\n---\n'));
  execFileSync('python3', [script, input, '-o', output].concat(simplify ? [] : ['--keep-punctuation']), { env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } });
  const made = JSON.parse(fs.readFileSync(output, 'utf8'));
  ok(made.format === 'huffman-texts' && made.version === 1 && made.texts.length === group.length, `python: ${group.length} texts written (simplify=${simplify})`);
  group.forEach(([t], i) => {
    ok(JSON.stringify(made.texts[i]) === JSON.stringify(fromJs(t, simplify)), `python matches website: ${JSON.stringify(t.slice(0, 40))}`);
  });
}

// huffman/texts.json (the file the website loads)
const file = JSON.parse(fs.readFileSync(path.join(root, 'huffman', 'texts.json'), 'utf8'));
ok(file.format === 'huffman-texts' && file.version === 1 && Array.isArray(file.texts) && file.texts.length > 0, `texts.json: ${file.texts.length} texts`);
ok(JSON.stringify(Object.keys(file).sort()) === '["format","texts","version"]'
  && file.texts.every((t) => JSON.stringify(Object.keys(t).sort()) === '["bits","tree"]'), 'texts.json has only trees and bits');
file.texts.forEach((t, i) => {
  let words = null;
  try { words = decode(t.tree, t.bits); } catch (e) { /* reported below */ }
  ok(words && words.length > 0, `texts.json text ${i + 1} decodes (${words ? words.length : 0} words)`);
  // Re-coding the decoded words must give exactly the same tree and bits.
  if (words) ok(JSON.stringify(fromJs(words.join(' '), false)) === JSON.stringify(t), `texts.json text ${i + 1} is the Huffman tree of its words`);
});

console.log(failures ? `\n${failures} text check(s) failed` : '\nall text checks passed');
process.exit(failures ? 1 : 0);
