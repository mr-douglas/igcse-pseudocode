// node test/huffman.js — checks js/huffman.js against the two Python programs in tools/huffman/:
//  * huffman_lyrics_turtle.py (words): same codes, same bits and number, same decoded text, and the
//    web drawing puts every node where the turtle program draws it;
//  * huffman_coding.py (characters): same codes and size.
const path = require('path');
const { execFileSync } = require('child_process');
const HUFF = require(path.join(__dirname, '../js/huffman.js'));
const DIR = path.join(__dirname, '../tools/huffman');
const ENV = { ...process.env, PYTHONIOENCODING: 'utf-8' };
let failures = 0, compared = 0;
const fail = (name, msg) => { failures++; console.log(`FAIL ${name}: ${msg}`); };
const short = (t) => JSON.stringify(t.length > 40 ? t.slice(0, 40) + '…' : t);

// ---- Words: huffman_lyrics_turtle.py --------------------------------------------------------
// Runs the program's own main() with a stand-in turtle that records what it draws, and catches
// the codes by wrapping its huffman_coding function.
const WORD_HARNESS = String.raw`
import io, json, sys, types, contextlib
events = []
pen = [True]
t = types.ModuleType("turtle")
def goto(x, y): events.append(["goto", x, y, pen[0]])
def write(s): events.append(["write", s])
def penup(): pen[0] = False
def pendown(): pen[0] = True
for name, f in dict(goto=goto, write=write, penup=penup, pendown=pendown).items(): setattr(t, name, f)
t.hideturtle = t.speed = t.done = lambda *a: None
sys.modules["turtle"] = t
sys.path.insert(0, sys.argv[1])
import huffman_lyrics_turtle as prog
real = prog.huffman_coding
caught = {}
def wrapped(node, prefix, mappings):
    result = real(node, prefix, mappings)
    if prefix == "": caught["codes"] = dict(result)
    return result
prog.huffman_coding = wrapped
texts = json.load(sys.stdin)
builtin = list(prog.LYRICS)
results = []
for text in builtin + texts:
    prog.LYRICS[:] = builtin + [text]
    events.clear()
    out = io.StringIO()
    with contextlib.redirect_stdout(out):
        prog.main(len(prog.LYRICS))
    lines = out.getvalue().split("\n")
    results.append({"text": text, "codes": caught["codes"], "bits": lines[0], "number": lines[1],
                    "decoded": lines[2], "events": events[:], "offset": prog.offset})
print(json.dumps(results))
`;

let seed = 2024;
const rand = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
const VOCAB = ['LA', 'DA', 'DEE', 'DUM', 'HEY', 'OH', 'YEAH', 'BABY', 'LOVE', 'NO', 'SING', 'ALONG', 'I', 'YOU'];
const wordTexts = ['HELLO WORLD', 'A B', 'A A B', 'GO GO GO STOP GO STOP WAIT'];
for (let t = 0; t < 50; t++) {
  const vocab = VOCAB.slice(0, 2 + rand(VOCAB.length - 1));
  const words = [];
  const n = 2 + rand(70);
  for (let i = 0; i < n; i++) words.push(vocab[rand(vocab.length)]);
  if (new Set(words).size >= 2) wordTexts.push(words.join(' '));
}
const wordResults = JSON.parse(execFileSync('python3', ['-c', WORD_HARNESS, DIR], { input: JSON.stringify(wordTexts), env: ENV, maxBuffer: 1 << 26 }).toString('utf8'));

for (const py of wordResults) {
  const name = 'words ' + short(py.text);
  const r = HUFF.build(py.text, { mode: 'words', simplify: false });
  compared++;
  const js = Object.fromEntries(r.codes);
  const keys = new Set([...Object.keys(js), ...Object.keys(py.codes)]);
  const diffs = [...keys].filter((k) => js[k] !== py.codes[k]);
  if (diffs.length) { fail(name, 'codes differ: ' + diffs.map((k) => `${k} js=${js[k]} py=${py.codes[k]}`).join(', ')); continue; }
  if ('1' + r.bits !== py.bits) fail(name, 'bits differ');
  if (HUFF.asNumber(r.bits) !== py.number) fail(name, 'number differs');
  if (py.decoded !== ' ' + py.text || HUFF.decode(r.tree, r.bits, ' ') !== py.text) fail(name, 'decoding differs');
  // Simplifying text that is already in capitals without punctuation changes nothing.
  if (/^[A-Z' ]+$/.test(py.text) && HUFF.build(py.text).bits !== r.bits) fail(name, 'simplify changed plain capitals');
  const before = failures;

  // The drawing: labels in code order at x = code length, and the tree's points.
  const n = r.codes.size, top = 10 * n / 2, off = py.offset;
  const { pos } = HUFF.layout([r.tree]);
  const lastWrite = py.events.map((e) => e[0]).lastIndexOf('write');
  const labelled = [];
  py.events.forEach((e, i) => { if (e[0] === 'write' && i > 1 && py.events[i - 1][0] === 'goto') labelled.push([e[1].trim(), py.events[i - 1]]); });
  const leafRows = new Map([...r.leaves].map((l) => [l.sym, pos.get(l.id)]));
  for (const [word, g] of labelled) {
    const p = leafRows.get(word);
    if (!p || Math.abs((g[1] - off) / 40 - p.x) > 1e-9 || Math.abs((top - g[2] - 7) / 10 - p.y) > 1e-9) { fail(name, `label ${word} is drawn somewhere else`); break; }
  }
  if (labelled.length !== n) fail(name, `${labelled.length} labels drawn, expected ${n}`);
  const turtlePoints = new Set(py.events.slice(lastWrite + 1).filter((e) => e[0] === 'goto' && e[3])
    .map((e) => `${(e[1] - off) / 40},${(top - e[2]) / 10}`));
  const webPoints = new Set([...pos.entries()].filter(([id]) => id !== r.tree.id).map(([, p]) => `${p.x},${p.y}`));
  const missing = [...turtlePoints].filter((p) => !webPoints.has(p)), extra = [...webPoints].filter((p) => !turtlePoints.has(p));
  if (missing.length || extra.length) fail(name, `tree points differ (turtle only: ${missing.slice(0, 4)}; web only: ${extra.slice(0, 4)})`);
  if (failures === before) console.log('ok  ' + name);
}

// ---- Characters: huffman_coding.py ----------------------------------------------------------
const charTexts = [
  'Twinkle, twinkle, little star, how I wonder what you are!', 'Mississippi', 'abracadabra', 'AAAAAAAABBBBCCD', 'ab',
  'naïve café crème brûlée', 'Zz Yy !! ?? 12 21', '😀😀😀 smile 😀',
];
for (let t = 0; t < 30; t++) {
  const alphabet = 'abcdeABC !.,'.slice(0, 2 + rand(11));
  let s = '';
  const len = 2 + rand(60);
  for (let i = 0; i < len; i++) s += alphabet[rand(alphabet.length)];
  if (new Set(s).size >= 2) charTexts.push(s);
}
const CHAR_PARSER = 'import ast, json, sys\nlines = sys.stdin.read().split("\\n")\n'
  + 'print(json.dumps({"codes": ast.literal_eval(lines[4]), "bytes": float(lines[6])}))';
for (const text of charTexts) {
  const name = 'chars ' + short(text);
  const r = HUFF.build(text, { mode: 'chars' });
  let py;
  try {
    const out = execFileSync('python3', [path.join(DIR, 'huffman_coding.py')], { input: text + '\n', env: ENV }).toString('utf8');
    py = JSON.parse(execFileSync('python3', ['-c', CHAR_PARSER], { input: out, env: ENV }).toString('utf8'));
  } catch (e) { fail(name, 'Python failed: ' + (e.stderr || e.message)); continue; }
  compared++;
  const js = Object.fromEntries(r.codes);
  const diffs = [...new Set([...Object.keys(js), ...Object.keys(py.codes)])].filter((k) => js[k] !== py.codes[k]);
  if (diffs.length) fail(name, 'codes differ for ' + diffs.map((k) => JSON.stringify(k)).join(', '));
  if (r.bits.length / 8 !== py.bytes) fail(name, 'size differs');
  if (HUFF.decode(r.tree, r.bits, '') !== text) fail(name, 'decoding');
  if (!diffs.length) console.log('ok  ' + name);
}

// ---- Things the Python programs don't do ----------------------------------------------------
const lyrics = HUFF.build("Never, never gonna stop!\nNEVER gonna\tstop  it’s fine\n");
if (lyrics.original !== "NEVER NEVER GONNA STOP NEVER GONNA STOP IT'S FINE") fail('simplify', lyrics.original);
if (lyrics.counts.get('NEVER') !== 3) fail('simplify', 'NEVER should appear 3 times');
const raw = HUFF.build('Never never', { simplify: false });
if (raw.counts.size !== 2) fail('simplify off', 'capitals should be kept');
const one = HUFF.build('la la la');
if (one.bits !== '000' || HUFF.decode(one.tree, one.bits, ' ') !== 'LA LA LA' || !one.singleSymbol) fail('single word', one.bits);
const none = HUFF.build('   ');
if (none.tree !== null || none.bits !== '' || none.stats.symbols !== 0) fail('empty text', 'not handled');
const st = HUFF.build('AAAAAAAABBBBCCD', { mode: 'chars' }).stats;
if (st.asciiBits !== 120 || st.fixedBits !== 30 || st.huffmanBits !== 25) fail('char stats', JSON.stringify(st));
const ws = HUFF.build('go go go stop').stats;
if (ws.symbols !== 4 || ws.distinct !== 2 || ws.characters !== 13 || ws.asciiBits !== 104 || ws.huffmanBits !== 4 || ws.fixedBits !== 4) fail('word stats', JSON.stringify(ws));
const ROUND_TRIP = [
  ['Twinkle, twinkle, little star,\nHow I wonder what you are!', true],
  ['Mary had a little lamb,\nLittle lamb, little lamb,', true],
  ['T H I S SPACE M E S S A G E SPACE H A S SPACE B E E N SPACE C O M P R E S S E D !', false],
];
for (const [text, simplify] of ROUND_TRIP) {
  for (const mode of ['words', 'chars']) {
    const r = HUFF.build(text, { mode, simplify });
    if (HUFF.decode(r.tree, r.bits, r.separator) !== r.original) fail(`round trip ${short(text)} (${mode})`, 'round trip');
  }
}
console.log(failures ? `\n${failures} FAILED` : `\nall ${compared} comparisons with the Python programs and the extra checks passed`);
process.exit(failures ? 1 : 0);
