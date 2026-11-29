// Browser smoke test (run in CI): the home page links to each tool, the pseudocode converter works
// both ways, and the Huffman page builds and draws the tree, codes and bits.
const { chromium } = require('playwright');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
(async () => {
  const base = process.env.URL || 'http://localhost:8000/';
  const out = process.env.OUT || 'results';
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('response', (r) => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
  const checks = [];
  const check = (name, ok, detail) => checks.push({ name, ok: !!ok, detail });
  const count = (sel) => page.$$eval(sel, (els) => els.length);

  // Home page
  await page.goto(base);
  const links = await page.$$eval('.card', (as) => as.map((a) => a.getAttribute('href')));
  check('home page lists the tools', links.includes('pseudocode/') && links.includes('huffman/'), links);
  await page.screenshot({ path: `${out}/home.png` });

  // Pseudocode converter (reached by clicking its card)
  await page.click('a.card[href="pseudocode/"]');
  await page.waitForTimeout(500);
  check('first example converted', (await page.inputValue('#python')).includes('HOURLY_RATE = 6.50'));
  await page.fill('#python', 'total = 0\nfor i in range(1, 6):\n    total += i\nprint("Total:", total)\n');
  await page.waitForTimeout(500);
  const ps = await page.inputValue('#pseudo');
  check('python -> pseudocode', ps.includes('FOR i ← 1 TO 5') && ps.includes('DECLARE Total : INTEGER'), ps);
  await page.click('#clear');
  await page.click('#pseudo');
  await page.keyboard.type('DECLARE X : INTEGER\nX <- 5\nOUTPUT X * 2');
  await page.waitForTimeout(500);
  check('typing <- becomes ←', (await page.inputValue('#pseudo')).includes('X ← 5'));
  const py = await page.inputValue('#python');
  check('pseudocode -> python', py.includes('X = 5') && py.includes('print(X * 2)'), py);
  await page.selectOption('#examples', { label: 'REPEAT and WHILE loops' });
  await page.waitForTimeout(400);
  check('examples menu', (await page.inputValue('#python')).includes('while True:'));
  await page.screenshot({ path: `${out}/screenshot.png` });
  await page.click('a.home');
  check('back link goes home', new URL(page.url()).pathname.endsWith('/') && (await page.$('.cards')) !== null, page.url());

  // Huffman coding: starts with a song, compressed word by word
  await page.goto(new URL('huffman/', base).href);
  await page.waitForTimeout(500);
  const rows = await count('#codes tbody tr');
  const startText = await page.inputValue('#text');
  check('huffman: starts with a song in Words mode', (await page.evaluate((t) => HUFF.EXAMPLES.some((e) => e.text === t), startText))
    && (await page.textContent('#sym-heading')) === 'Word' && rows > 1, rows);
  check('huffman: tree drawn', (await count('#tree circle')) === rows * 2 - 1 && (await count('#tree text.word')) === rows);
  await page.screenshot({ path: `${out}/huffman.png`, fullPage: true });

  await page.fill('#text', 'Go, go, GO! Stop.');
  await page.waitForTimeout(600);
  let codes = await page.$$eval('#codes tbody tr', (trs) => trs.map((tr) => [...tr.cells].map((td) => td.textContent.trim())));
  check('huffman: words and codes', JSON.stringify(codes.map((r) => r.slice(0, 3))) === JSON.stringify([['GO', '3', '1'], ['STOP', '1', '0']]), codes);
  let stats = await page.textContent('#stats');
  check('huffman: word stats', stats.includes('104 bits') && stats.includes('4 bits') && stats.includes('96.2% smaller'), stats);
  check('huffman: bits and number', (await page.textContent('#bits')) === '1 1 1 0' && (await page.textContent('#number')) === '30');
  check('huffman: decodes', (await page.textContent('#decoded')).includes('✓'));
  await page.uncheck('#simplify');
  await page.waitForTimeout(400);
  check('huffman: keeping capitals and punctuation', (await count('#codes tbody tr')) === 4);
  await page.check('#simplify');

  // Characters mode
  await page.check('input[name="mode"][value="chars"]', { force: true });
  await page.fill('#text', 'AAAAAAAABBBBCCD');
  await page.waitForTimeout(600);
  codes = await page.$$eval('#codes tbody tr', (trs) => trs.map((tr) => [...tr.cells].map((td) => td.textContent.trim())));
  check('huffman: character codes', JSON.stringify(codes.map((r) => r.slice(0, 3))) === JSON.stringify([['A', '8', '1'], ['B', '4', '01'], ['C', '2', '001'], ['D', '1', '000']]), codes);
  stats = await page.textContent('#stats');
  check('huffman: character stats', stats.includes('120 bits') && stats.includes('25 bits') && stats.includes('30 bits') && stats.includes('79.2% smaller'), stats);
  await page.uncheck('#spaces');
  check('huffman: bits without gaps', (await page.textContent('#bits')) === '1111111101010101001001000');
  await page.check('#spaces');
  await page.click('#first');
  check('huffman: step 0', (await page.textContent('#step-text')).startsWith('Start') && (await count('#tree circle')) === 4);
  await page.click('#next');
  check('huffman: step 1', (await page.textContent('#step-text')).includes('join "D" (1) and "C" (2)'), await page.textContent('#step-text'));
  await page.click('#last');
  await page.hover('#codes tbody tr:nth-child(4)');
  check('huffman: hover highlights the path', (await count('#tree g.on circle')) === 4 && (await count('#tree g.on line')) === 3);

  // Back to words: draw the tree one word at a time
  await page.check('input[name="mode"][value="words"]', { force: true });
  await page.selectOption('#examples', { label: 'Twinkle, Twinkle, Little Star' });
  await page.waitForTimeout(400);
  const total = await count('#tree circle');
  await page.click('#draw');
  await page.waitForTimeout(300);
  const partway = await count('#tree .hidden');
  check('huffman: drawing word by word hides the tree first', partway > 0 && partway < total * 2, partway);
  await page.waitForFunction(() => document.getElementById('step-text').textContent.startsWith('Finished'), null, { timeout: 15000 });
  check('huffman: drawing finishes with the whole tree', (await count('#tree .hidden')) === 0 && (await count('#tree circle')) === total);
  await page.selectOption('#examples', { label: 'A secret message (one letter at a time)' });
  await page.waitForTimeout(400);
  check('huffman: example without simplifying', !(await page.isChecked('#simplify')) && (await page.$$eval('#codes tbody tr', (trs) => trs.some((tr) => tr.cells[0].textContent.trim() === '!'))));

  for (const file of ['huffman_lyrics_turtle.py', 'huffman_coding.py']) {
    const res = await page.request.get(new URL('huffman/' + file, base).href);
    check('huffman: download ' + file, res.ok() && (await res.text()).includes('def huffman_coding('));
  }
  check('huffman: download links', (await count('a[download][href="huffman_lyrics_turtle.py"]')) === 1);

  // Mystery song: only the tree and bits, the song chosen by number
  await page.goto(new URL('huffman/', base).href);
  await page.click('a[href="mystery.html"]');
  await page.waitForTimeout(400);
  const names = await page.evaluate(() => HUFF.EXAMPLES.map((e) => e.name));
  const opts = await page.$$eval('#song option', (os) => os.map((o) => o.textContent));
  check('mystery: songs listed by number only', opts.length === 6 && opts.every((t, i) => t === `Song ${i + 1}`), opts);
  await page.goto(new URL('huffman/mystery.html?song=4', base).href);
  await page.waitForSelector('#bits .seg');
  const body = await page.evaluate(() => { const b = document.body.cloneNode(true); b.querySelectorAll('select, script').forEach((e) => e.remove()); return b.textContent + document.title; });
  const words = await page.evaluate(() => HUFF.EXAMPLES[3].text.split(/\s+/).slice(0, 4).join(' '));
  check('mystery: ?song=4 picks song 4', (await page.inputValue('#song')) === '4');
  check('mystery: song name, lyrics, table and stats hidden', names.every((n) => !body.includes(n)) && !(await page.$('textarea, table'))
    && !body.toUpperCase().includes(words.toUpperCase()), words);
  const songsFile = await (await page.request.get(new URL('huffman/songs.json', base).href)).json();
  check('mystery: songs.json has trees and bits only', songsFile.songs.length === 6 && songsFile.songs.every((s) => Object.keys(s).sort().join() === 'bits,tree'));
  const expect = await page.evaluate(() => { const r = HUFF.build(HUFF.EXAMPLES[3].text); return { bits: r.bits, n: r.symbols.length, words: r.symbols, codes: r.symbols.map((s) => r.codes.get(s)), leaves: r.leaves.length }; });
  const shown = await page.textContent('#bits');
  check('mystery: bits match the song', shown === expect.bits && !(await page.$('#spaces')) && (await count('#bits .seg')) === expect.n, shown);
  check('mystery: tree drawn', (await count('#tree text.word')) === expect.leaves && (await count('#tree circle')) === expect.leaves * 2 - 1);
  const idx = expect.codes.findIndex((c) => c.includes('0') && c.includes('1'));
  await page.hover(`#bits .seg:nth-of-type(${idx + 1})`);
  const lit = await page.evaluate(() => {
    const seg = document.querySelector('#bits .seg.lit');
    const colours = [...seg.children].map((s) => [s.textContent, getComputedStyle(s).color, getComputedStyle(s).fontWeight]);
    const edges = [...document.querySelectorAll('#tree .edge.lit')].map((g) => [g.querySelector('text').textContent,
      getComputedStyle(g.querySelector('line')).stroke, getComputedStyle(g.querySelector('line')).strokeWidth]);
    const words = [...document.querySelectorAll('#tree .leaf.lit text.word')].map((t) => [t.textContent, getComputedStyle(t).fontWeight]);
    const plain = getComputedStyle(document.querySelector('#tree .leaf:not(.lit) text.word')).fontWeight;
    return { segs: document.querySelectorAll('#bits .seg.lit').length, colours, edges, words, plain };
  });
  const code = expect.codes[idx];
  const colourOf = (b) => (b === '0' ? 'rgb(0, 0, 204)' : 'rgb(204, 0, 0)');
  check('mystery: hovered bits bold, 0 blue and 1 red', lit.segs === 1 && lit.colours.map((c) => c[0]).join('') === code
    && lit.colours.every(([b, col, w]) => col === colourOf(b) && Number(w) >= 700), lit.colours);
  check('mystery: branches for those bits coloured and thicker', lit.edges.length === code.length
    && lit.edges.map((e) => e[0]).sort().join('') === code.split('').sort().join('')
    && lit.edges.every(([b, stroke, w]) => stroke === colourOf(b) && parseFloat(w) === 4), lit.edges);
  check('mystery: the word is bold', lit.words.length === 1 && lit.words[0][0] === expect.words[idx] && Number(lit.words[0][1]) >= 700 && Number(lit.plain) < 700, [lit.words, lit.plain]);
  await page.screenshot({ path: `${out}/mystery.png`, fullPage: true });
  await page.mouse.move(5, 5);
  check('mystery: highlight clears', (await count('#tree .lit, #bits .lit')) === 0);
  await page.click('#random');
  check('mystery: random picks another song', (await page.inputValue('#song')) !== '4' && page.url().includes('song=' + (await page.inputValue('#song'))));
  await page.selectOption('#song', '6');
  check('mystery: choosing a number', (await page.textContent('#bits')).length > 0 && page.url().endsWith('song=6'));
  // A songs file made by the teacher with make_mystery_songs.py
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'songs-'));
  fs.writeFileSync(path.join(dir, 'mine.txt'), 'Hello hello, goodbye!\n---\nOne two three, one two, ONE.');
  execFileSync('python3', ['huffman/make_mystery_songs.py', path.join(dir, 'mine.txt'), '-o', path.join(dir, 'class 7B.json')], { env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } });
  await page.setInputFiles('#file', path.join(dir, 'class 7B.json'));
  await page.waitForTimeout(300);
  check('mystery: open a songs file', (await page.$$eval('#song option', (os) => os.length)) === 2 && (await page.inputValue('#song')) === '1'
    && (await page.textContent('#source')).includes('class 7B.json') && await page.isVisible('#builtin'));
  check('mystery: own song 1 decoded', JSON.stringify(await page.$$eval('#tree text.word', (ts) => ts.map((t) => t.textContent).sort())) === '["GOODBYE","HELLO"]'
    && (await count('#bits .seg')) === 3, await page.textContent('#bits'));
  await page.selectOption('#song', '2');
  await page.hover('#bits .seg:nth-of-type(1)');
  check('mystery: own song 2 hover', (await page.textContent('#tree .leaf.lit text.word')) === 'ONE' && (await count('#bits .seg')) === 6);
  await page.screenshot({ path: `${out}/mystery-own.png`, fullPage: true });
  await page.reload();
  await page.waitForTimeout(400);
  check('mystery: songs file remembered after reload', (await page.$$eval('#song option', (os) => os.length)) === 2 && (await page.inputValue('#song')) === '2');
  fs.writeFileSync(path.join(dir, 'bad.json'), '{"hello": 1}');
  await page.setInputFiles('#file', path.join(dir, 'bad.json'));
  await page.waitForTimeout(300);
  check('mystery: a wrong file is rejected', (await page.textContent('#message')).includes('not a songs file') && (await page.$$eval('#song option', (os) => os.length)) === 2);
  await page.click('#builtin');
  await page.waitForTimeout(400);
  check('mystery: back to the built-in songs', (await page.$$eval('#song option', (os) => os.length)) === 6 && !(await page.isVisible('#builtin')));
  const dl = await page.request.get(new URL('huffman/make_mystery_songs.py', base).href);
  check('mystery: python program downloadable', dl.ok() && (await dl.text()).includes('def huffman_tree(') && (await count('a[download][href="make_mystery_songs.py"]')) === 1);

  await page.goto(base);
  check('home page links to the mystery song', (await count('a.card[href="huffman/mystery.html"]')) === 1);

  check('no page errors', !errors.length, errors.join('\n'));
  fs.writeFileSync(`${out}/browser.json`, JSON.stringify(checks, null, 2));
  console.log(JSON.stringify(checks, null, 2));
  await browser.close();
  process.exit(checks.every((c) => c.ok) ? 0 : 1);
})();
