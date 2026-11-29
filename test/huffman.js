// node test/huffman.js — checks js/huffman.js against the original Python program
// (huffman/huffman_coding.py): every character must get exactly the same code.
const path = require('path');
const { execFileSync } = require('child_process');
const HUFF = require(path.join(__dirname, '../js/huffman.js'));
const PY = path.join(__dirname, '../huffman/huffman_coding.py');
let failures = 0;
const fail = (name, msg) => { failures++; console.log(`FAIL ${name}: ${msg}`); };

// The Python program reads one line, so these have no new lines.
const texts = [
  'Twinkle, twinkle, little star, how I wonder what you are!',
  'Row, row, row your boat, gently down the stream. Merrily, merrily, merrily, merrily, life is but a dream.',
  'Mississippi', 'abracadabra', 'AAAAAAAABBBBCCD', 'ab', 'aabbccdd', 'the quick brown fox jumps over the lazy dog',
  'naïve café crème brûlée', 'Zz Yy !! ?? 12 21', '😀😀😀 smile 😀',
];
// Random text with lots of equal frequencies, to test how ties are broken.
let seed = 12345;
const rand = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
for (let t = 0; t < 60; t++) {
  const alphabet = 'abcdeABC !.,'.slice(0, 2 + rand(11));
  let s = '';
  const len = 2 + rand(60);
  for (let i = 0; i < len; i++) s += alphabet[rand(alphabet.length)];
  if (new Set(s).size >= 2) texts.push(s);
}

const parser = 'import ast, json, sys\nlines = sys.stdin.read().split("\\n")\n'
  + 'print(json.dumps({"codes": ast.literal_eval(lines[4]), "bytes": float(lines[6]), "total": int(lines[3])}))';

for (const text of texts) {
  const name = JSON.stringify(text.length > 40 ? text.slice(0, 40) + '…' : text);
  const r = HUFF.build(text);
  let py;
  try {
    const out = execFileSync('python3', [PY], { input: text + '\n', env: { ...process.env, PYTHONIOENCODING: 'utf-8' } }).toString('utf8');
    py = JSON.parse(execFileSync('python3', ['-c', parser], { input: out, env: { ...process.env, PYTHONIOENCODING: 'utf-8' } }).toString('utf8'));
  } catch (e) { fail(name, 'Python failed: ' + (e.stderr || e.message)); continue; }
  const js = Object.fromEntries(r.codes);
  const keys = new Set([...Object.keys(js), ...Object.keys(py.codes)]);
  const diffs = [...keys].filter((k) => js[k] !== py.codes[k]);
  if (diffs.length) fail(name, 'codes differ for ' + diffs.map((k) => `${JSON.stringify(k)} js=${js[k]} py=${py.codes[k]}`).join(', '));
  if (r.bits.length / 8 !== py.bytes) fail(name, `size ${r.bits.length / 8} bytes != Python ${py.bytes}`);
  if (r.tree.freq !== py.total || py.total !== r.chars.length) fail(name, 'root frequency is wrong');
  if (HUFF.decode(r.tree, r.bits) !== text) fail(name, 'decoding does not give the original text');
  const codes = [...r.codes.values()];
  if (codes.some((a) => codes.some((b) => a !== b && b.startsWith(a)))) fail(name, 'codes are not prefix-free');
  if (!diffs.length) console.log('ok  ' + name);
}

// Things the Python version can't do: new lines, one repeated character, empty text.
const multi = HUFF.build(HUFF.EXAMPLES[0].text);
if (HUFF.decode(multi.tree, multi.bits) !== HUFF.EXAMPLES[0].text || !multi.codes.has('\n')) fail('multi-line', 'not handled');
const one = HUFF.build('zzzz');
if (one.bits !== '0000' || HUFF.decode(one.tree, one.bits) !== 'zzzz' || !one.singleSymbol) fail('single character', JSON.stringify(one.bits));
const none = HUFF.build('');
if (none.tree !== null || none.bits !== '' || none.stats.characters !== 0) fail('empty text', 'not handled');
const st = HUFF.build('AAAAAAAABBBBCCD').stats;
if (st.asciiBits !== 120 || st.fixedBits !== 30 || st.huffmanBits !== 25) fail('stats', JSON.stringify(st));
for (const ex of HUFF.EXAMPLES) {
  const r = HUFF.build(ex.text);
  if (HUFF.decode(r.tree, r.bits) !== ex.text) fail('example ' + ex.name, 'round trip');
}
console.log(failures ? `\n${failures} FAILED` : `\nall ${texts.length} Python comparisons and extra checks passed`);
process.exit(failures ? 1 : 0);
