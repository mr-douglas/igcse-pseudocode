// Browser smoke test (run in CI): the home page links to each tool, the pseudocode converter works
// both ways, and the Huffman page builds and draws the tree, codes and bits.
const { chromium } = require('playwright');
const fs = require('fs');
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
  check('huffman: starts with a song in Words mode', (await page.inputValue('#text')).startsWith('Old MacDonald')
    && (await page.textContent('#sym-heading')) === 'Word' && rows > 10, rows);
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

  check('no page errors', !errors.length, errors.join('\n'));
  fs.writeFileSync(`${out}/browser.json`, JSON.stringify(checks, null, 2));
  console.log(JSON.stringify(checks, null, 2));
  await browser.close();
  process.exit(checks.every((c) => c.ok) ? 0 : 1);
})();
