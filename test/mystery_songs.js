// Checks make_mystery_songs.py against the website's Huffman coding (js/huffman.js): the same
// trees and bits for many texts, and huffman/songs.json is exactly the built-in example songs.
const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const HUFF = require('../js/huffman.js');

const root = path.join(__dirname, '..');
let failures = 0;
const ok = (cond, name) => { console.log(`${cond ? 'ok ' : 'FAIL'} ${name}`); if (!cond) failures++; };

// The tree as the songs file stores it: a word, or [zero branch, one branch].
const plain = (n) => (n.sym !== null ? n.sym : [plain(n.left), plain(n.right)]);
const fromJs = (text, simplify) => { const r = HUFF.build(text, { mode: 'words', simplify }); return { tree: plain(r.tree), bits: r.bits }; };

// Texts: the examples, awkward punctuation and capitals, and random word soups.
const texts = HUFF.EXAMPLES.map((e) => [e.text, e.simplify !== false]);
texts.push(["Don't stop, DON'T stop! It\u2019s “fine” — really... 99 red balloons (99)", true]);
texts.push(['Na\u00efve caf\u00e9: CR\u00c8ME br\u00fbl\u00e9e, cr\u00e8me!', true]);
texts.push(['Hello, hello, HELLO world', false]);
texts.push(['la la la la', true]);
texts.push(['one', true]);
let seed = 7;
const rand = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
const vocab = ['LA', 'DEE', 'HEY', 'LOVE', 'YEAH', 'OH', 'BABY', 'NO', 'SING', 'DA', 'DUM', 'I'];
for (let t = 0; t < 40; t++) {
  const k = 1 + rand(vocab.length), n = 1 + rand(60);
  texts.push([Array.from({ length: n }, () => vocab[rand(k)]).join(rand(3) ? ' ' : '  \n'), true]);
}

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mystery-'));
const script = path.join(root, 'huffman', 'make_mystery_songs.py');
for (const simplify of [true, false]) {
  const group = texts.filter(([, s]) => s === simplify);
  const input = path.join(dir, `in-${simplify}.txt`), output = path.join(dir, `out-${simplify}.json`);
  fs.writeFileSync(input, group.map(([t]) => t).join('\n---\n'));
  execFileSync('python3', [script, input, '-o', output].concat(simplify ? [] : ['--keep-punctuation']), { env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } });
  const made = JSON.parse(fs.readFileSync(output, 'utf8'));
  ok(made.format === 'huffman-mystery-songs' && made.version === 1 && made.songs.length === group.length, `python: ${group.length} songs written (simplify=${simplify})`);
  group.forEach(([t], i) => {
    ok(JSON.stringify(made.songs[i]) === JSON.stringify(fromJs(t, simplify)), `python matches website: ${JSON.stringify(t.slice(0, 40))}`);
  });
}

const builtIn = JSON.parse(fs.readFileSync(path.join(root, 'huffman', 'songs.json'), 'utf8'));
ok(builtIn.format === 'huffman-mystery-songs' && builtIn.songs.length === HUFF.EXAMPLES.length, 'songs.json has one song per example');
HUFF.EXAMPLES.forEach((e, i) => {
  ok(JSON.stringify(builtIn.songs[i]) === JSON.stringify(fromJs(e.text, e.simplify !== false)), `songs.json song ${i + 1} is "${e.name}"`);
});
ok(JSON.stringify(Object.keys(builtIn).sort()) === '["format","songs","version"]'
  && builtIn.songs.every((s) => JSON.stringify(Object.keys(s).sort()) === '["bits","tree"]'), 'songs.json has only trees and bits (no names or lyrics)');

console.log(failures ? `\n${failures} mystery song check(s) failed` : '\nall mystery song checks passed');
process.exit(failures ? 1 : 0);
