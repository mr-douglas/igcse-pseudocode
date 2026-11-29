// Browser smoke test (run in CI): the home page links to each tool, the pseudocode converter works
// both ways, and the Huffman page builds the tree, codes and bits.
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

  // Huffman coding
  await page.goto(new URL('huffman/', base).href);
  await page.waitForTimeout(400);
  const rows = await page.$$eval('#codes tbody tr', (trs) => trs.length);
  check('huffman: first example has a code table', rows > 10, rows);
  check('huffman: tree drawn', (await page.$$eval('#tree circle', (c) => c.length)) === rows * 2 - 1);
  await page.fill('#text', 'AAAAAAAABBBBCCD');
  await page.waitForTimeout(500);
  const codes = await page.$$eval('#codes tbody tr', (trs) => trs.map((tr) => [...tr.cells].map((td) => td.textContent.trim())));
  check('huffman: codes', JSON.stringify(codes.map((r) => [r[0], r[1], r[2]])) === JSON.stringify([['A', '8', '1'], ['B', '4', '01'], ['C', '2', '001'], ['D', '1', '000']]), codes);
  const stats = await page.textContent('#stats');
  check('huffman: stats', stats.includes('120 bits') && stats.includes('25 bits') && stats.includes('30 bits') && stats.includes('79.2% smaller'), stats);
  check('huffman: bits', (await page.textContent('#bits')).startsWith('1 1 1 1 1 1 1 1 01 01 01 01 001 001 000'));
  await page.uncheck('#spaces');
  check('huffman: bits without spaces', (await page.textContent('#bits')) === '1111111101010101001001000');
  check('huffman: decodes', (await page.textContent('#decoded')).includes('✓'));
  await page.click('#first');
  check('huffman: step 0', (await page.textContent('#step-text')).startsWith('Start') && (await page.$$eval('#tree circle', (c) => c.length)) === 4);
  await page.click('#next');
  check('huffman: step 1', (await page.textContent('#step-text')).includes('join "D" (1) and "C" (2)'), await page.textContent('#step-text'));
  await page.click('#last');
  await page.hover('#codes tbody tr:nth-child(4)');
  check('huffman: hover highlights the path', (await page.$$eval('#tree .on circle', (c) => c.length)) === 4);
  await page.selectOption('#examples', { label: 'Mississippi' });
  await page.waitForTimeout(300);
  check('huffman: examples menu', (await page.inputValue('#text')) === 'Mississippi');
  await page.fill('#text', 'zzzz');
  await page.waitForTimeout(400);
  check('huffman: one character', (await page.textContent('#step-text')).includes('only one different character'));
  await page.fill('#text', HUFF_LYRICS);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${out}/huffman.png`, fullPage: true });
  const dl = await page.request.get(new URL('huffman/huffman_coding.py', base).href);
  check('huffman: Python download', dl.ok() && (await dl.text()).includes('def huffman_coding('));

  check('no page errors', !errors.length, errors.join('\n'));
  fs.writeFileSync(`${out}/browser.json`, JSON.stringify(checks, null, 2));
  console.log(JSON.stringify(checks, null, 2));
  await browser.close();
  process.exit(checks.every((c) => c.ok) ? 0 : 1);
})();

// Public-domain lyrics for the screenshot.
const HUFF_LYRICS = 'Twinkle, twinkle, little star,\nHow I wonder what you are!\nUp above the world so high,\nLike a diamond in the sky.';
