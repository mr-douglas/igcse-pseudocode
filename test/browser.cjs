// Browser smoke test (run in CI): the home page links to each tool, the pseudocode converter works
// both ways, and the Huffman page draws the tree and bits from huffman/texts.json.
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

  // Huffman coding: a tree and bits from huffman/texts.json, chosen by number
  const textsFile = await (await page.request.get(new URL('huffman/texts.json', base).href)).json();
  const N = textsFile.texts.length;
  const decodeWords = (tree, bits) => {
    if (typeof tree === 'string') return Array.from(bits, () => tree);
    const out = []; let n = tree;
    for (const b of bits) { n = n[b === '0' ? 0 : 1]; if (typeof n === 'string') { out.push(n); n = tree; } }
    return out;
  };
  const codesOf = (tree) => {
    if (typeof tree === 'string') return { [tree]: '0' };
    const c = {};
    (function walk(n, p) { if (typeof n === 'string') c[n] = p; else { walk(n[0], p + '0'); walk(n[1], p + '1'); } })(tree, '');
    return c;
  };
  await page.goto(base);
  await page.click('a.card[href="huffman/"]');
  await page.waitForSelector('#bits .seg');
  const opts = await page.$$eval('#pick option', (os) => os.map((o) => o.textContent));
  check('huffman: texts listed by number only', opts.length === N && opts.every((t, i) => t === `Text ${i + 1}`), opts);
  const k = Math.min(4, N);
  await page.goto(new URL(`huffman/?text=${k}`, base).href);
  await page.waitForSelector('#bits .seg');
  check(`huffman: ?text=${k} picks text ${k}`, (await page.inputValue('#pick')) === String(k));
  const sources = [];
  for (const f of ['huffman/', 'huffman/mystery.html', 'huffman/texts.json', 'js/huffman.js', 'js/huffman-app.js', 'index.html', 'style.css']) {
    sources.push(await (await page.request.get(new URL(f, base).href)).text());
  }
  const visible = (await page.textContent('body')) + (await page.title());
  check('huffman: no mention of songs or lyrics anywhere', !/song|lyric/i.test(visible + sources.join('\n')),
    (visible + sources.join('\n')).match(/.{0,30}(song|lyric).{0,30}/i));
  check('huffman: only the tree and bits (no table, text box or stats)', !(await page.$('textarea, table, #spaces, #stats, #codes')));
  const item = textsFile.texts[k - 1];
  const words = decodeWords(item.tree, item.bits), codeMap = codesOf(item.tree);
  const shown = await page.textContent('#bits');
  check('huffman: bits shown with no gaps', shown === item.bits && (await count('#bits .seg')) === words.length, shown);
  const leaves = Object.keys(codeMap).length;
  check('huffman: tree drawn', (await count('#tree text.word')) === leaves && (await count('#tree circle')) === leaves * 2 - 1);
  const idx = words.findIndex((w) => codeMap[w].includes('0') && codeMap[w].includes('1'));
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
  const code = codeMap[words[idx]];
  const colourOf = (b) => (b === '0' ? 'rgb(0, 0, 204)' : 'rgb(204, 0, 0)');
  check('huffman: hovered bits bold, 0 blue and 1 red', lit.segs === 1 && lit.colours.map((c) => c[0]).join('') === code
    && lit.colours.every(([b, col, w]) => col === colourOf(b) && Number(w) >= 700), lit.colours);
  check('huffman: branches for those bits coloured and thicker', lit.edges.length === code.length
    && lit.edges.map((e) => e[0]).sort().join('') === code.split('').sort().join('')
    && lit.edges.every(([b, stroke, w]) => stroke === colourOf(b) && parseFloat(w) === 4), lit.edges);
  check('huffman: the word is bold', lit.words.length === 1 && lit.words[0][0] === words[idx] && Number(lit.words[0][1]) >= 700 && Number(lit.plain) < 700, [lit.words, lit.plain]);
  await page.screenshot({ path: `${out}/huffman.png`, fullPage: true });
  await page.mouse.move(5, 5);
  check('huffman: highlight clears', (await count('#tree .lit, #bits .lit')) === 0);
  if (N > 1) {
    await page.click('#random');
    check('huffman: random picks another text', (await page.inputValue('#pick')) !== String(k) && page.url().includes('text=' + (await page.inputValue('#pick'))));
  }
  await page.selectOption('#pick', String(N));
  check('huffman: choosing a number', (await page.textContent('#bits')) === textsFile.texts[N - 1].bits && page.url().endsWith(`text=${N}`));
  await page.goto(new URL('huffman/mystery.html?song=2', base).href);
  await page.waitForSelector('#bits .seg');
  check('huffman: old mystery link redirects', new URL(page.url()).pathname.endsWith('/huffman/') && (await page.inputValue('#pick')) === String(Math.min(2, N)), page.url());
  // A texts.json made by the Python program works as a drop-in replacement
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'texts-'));
  fs.writeFileSync(path.join(dir, 'mine.txt'), 'Hello hello, goodbye!\n---\nOne two three, one two, ONE.');
  execFileSync('python3', ['tools/huffman/make_huffman_texts.py', path.join(dir, 'mine.txt'), '-o', path.join(dir, 'texts.json')], { env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } });
  const replacement = fs.readFileSync(path.join(dir, 'texts.json'), 'utf8');
  await page.route('**/huffman/texts.json', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: replacement }));
  await page.goto(new URL('huffman/?text=2', base).href);
  await page.waitForSelector('#bits .seg');
  check('huffman: replacement texts.json used', (await page.$$eval('#pick option', (os) => os.length)) === 2 && (await page.inputValue('#pick')) === '2'
    && JSON.stringify(await page.$$eval('#tree text.word', (ts) => ts.map((t) => t.textContent).sort())) === '["ONE","THREE","TWO"]');
  await page.hover('#bits .seg:nth-of-type(1)');
  check('huffman: replacement hover', (await page.textContent('#tree .leaf.lit text.word')) === 'ONE' && (await count('#bits .seg')) === 6);
  await page.unroute('**/huffman/texts.json');
  await page.route('**/huffman/texts.json', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '{"hello": 1}' }));
  await page.goto(new URL('huffman/', base).href);
  await page.waitForTimeout(400);
  check('huffman: a broken texts.json is reported', (await page.textContent('#message')).includes("Couldn't load the texts"));
  await page.unroute('**/huffman/texts.json');

  // Opened straight from a folder (file:///): ask for texts.json, then work as normal
  const local = await browser.newPage({ viewport: { width: 1400, height: 900 } });
  const localErrors = [];
  local.on('pageerror', (e) => localErrors.push(String(e)));
  local.on('console', (m) => { if (m.type() === 'error') localErrors.push(m.text()); });
  await local.goto('file://' + path.resolve('huffman/index.html') + '?text=3');
  await local.waitForSelector('#local:not([hidden])');
  check('huffman (local file): asks for texts.json', await local.isVisible('#local-open') && !(await local.isVisible('#message')));
  await local.setInputFiles('#local-file', path.resolve('huffman/texts.json'));
  await local.waitForSelector('#bits .seg');
  check('huffman (local file): texts.json loaded', (await local.$$eval('#pick option', (os) => os.length)) === N
    && (await local.inputValue('#pick')) === String(Math.min(3, N)) && !(await local.isVisible('#local'))
    && (await local.textContent('#bits')) === textsFile.texts[Math.min(3, N) - 1].bits);
  await local.hover('#bits .seg:nth-of-type(1)');
  check('huffman (local file): hover works', (await local.$$eval('#tree .leaf.lit text.word', (ts) => ts.length)) === 1);
  await local.screenshot({ path: `${out}/huffman-local.png`, fullPage: true });
  check('huffman (local file): no page errors', !localErrors.length, localErrors.join('\n'));
  await local.close();

  check('no page errors', !errors.length, errors.join('\n'));
  fs.writeFileSync(`${out}/browser.json`, JSON.stringify(checks, null, 2));
  console.log(JSON.stringify(checks, null, 2));
  await browser.close();
  process.exit(checks.every((c) => c.ok) ? 0 : 1);
})();
