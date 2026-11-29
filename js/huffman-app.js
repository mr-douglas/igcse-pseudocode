// Page behaviour for huffman/index.html.
(function () {
  'use strict';
  const HUFF = window.HUFF;
  const $ = (id) => document.getElementById(id);
  const text = $('text'), slider = $('step'), svg = $('tree');
  const KEY = 'igcse-huffman';
  const SVG = 'http://www.w3.org/2000/svg';
  const DX = 46, DY = 64, R = 17, PAD = 28;
  let result = HUFF.build('');
  let timer = null;

  const plural = (n, word) => `${n.toLocaleString()} ${word}${n === 1 ? '' : 's'}`;
  const bytes = (bits) => `${(bits / 8).toLocaleString(undefined, { maximumFractionDigits: 3 })} bytes`;
  function cell(tag, content, cls) {
    const el = document.createElement(tag);
    if (content instanceof Node) el.append(content); else el.textContent = content;
    if (cls) el.className = cls;
    return el;
  }
  function charLabel(ch) {
    const span = document.createElement('span');
    span.append(cell('code', HUFF.label(ch), 'char'));
    const d = HUFF.describe(ch);
    if (d) span.append(' ', cell('span', d, 'hint'));
    return span;
  }

  function showStats() {
    const s = result.stats, table = $('stats');
    table.innerHTML = '';
    $('char-count').textContent = plural(s.characters, 'character');
    if (!s.characters) { table.append(cell('tr', cell('td', 'Type some text to see how it is compressed.'))); return; }
    const saving = 100 * (1 - s.huffmanBits / s.asciiBits);
    const rows = [
      ['Characters', s.characters.toLocaleString()],
      ['Different characters', s.distinct.toLocaleString()],
      ['ASCII (8 bits per character)', `${plural(s.asciiBits, 'bit')} (${bytes(s.asciiBits)})`],
      [`Fixed-length code (${plural(s.fixedBitsPerChar, 'bit')} per character)`, `${plural(s.fixedBits, 'bit')} (${bytes(s.fixedBits)})`],
      ['Huffman code', `${plural(s.huffmanBits, 'bit')} (${bytes(s.huffmanBits)}), on average ${s.averageBits.toFixed(2)} bits per character`],
      ['Saving compared with ASCII', `${saving.toFixed(1)}% smaller`],
    ];
    rows.forEach(([k, v], i) => {
      const tr = document.createElement('tr');
      if (i >= 4) tr.className = 'highlight';
      tr.append(cell('th', k), cell('td', v));
      table.append(tr);
    });
  }

  function showCodes() {
    const body = $('codes').tBodies[0];
    body.innerHTML = '';
    const order = [...result.counts.keys()].sort((a, b) => result.counts.get(b) - result.counts.get(a) || HUFF.compareChars(a, b));
    for (const ch of order) {
      const code = result.codes.get(ch), n = result.counts.get(ch);
      const tr = document.createElement('tr');
      tr.tabIndex = 0;
      tr.append(cell('td', charLabel(ch)), cell('td', n.toLocaleString()), cell('td', code, 'mono'),
        cell('td', String(code.length)), cell('td', (n * code.length).toLocaleString()));
      const on = () => highlight(result.paths.get(ch));
      tr.addEventListener('mouseenter', on);
      tr.addEventListener('focus', on);
      tr.addEventListener('mouseleave', () => highlight(null));
      tr.addEventListener('blur', () => highlight(null));
      body.append(tr);
    }
  }

  function svgEl(tag, attrs, textContent) {
    const el = document.createElementNS(SVG, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    if (textContent !== undefined) el.textContent = textContent;
    return el;
  }

  function drawStep(k) {
    svg.innerHTML = '';
    const step = result.steps[k];
    if (!step || !step.nodes.length) { svg.setAttribute('width', 0); svg.setAttribute('height', 0); return; }
    // Leaves are placed left to right; each parent sits midway between its children.
    const pos = new Map();
    let column = 0, maxDepth = 0;
    function place(node, depth) {
      maxDepth = Math.max(maxDepth, depth);
      if (node.char !== null) { pos.set(node.id, { x: column++, y: depth }); return pos.get(node.id).x; }
      const x = (place(node.left, depth + 1) + place(node.right, depth + 1)) / 2;
      pos.set(node.id, { x, y: depth });
      return x;
    }
    step.nodes.forEach((n, i) => { if (i) column += 0.4; place(n, 0); });
    const px = (p) => PAD + p.x * DX, py = (p) => PAD + p.y * DY;
    const width = PAD * 2 + (column - 1) * DX, height = PAD * 2 + maxDepth * DY + 22;
    svg.setAttribute('width', width);
    svg.setAttribute('height', height);
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);

    const edges = svgEl('g', { class: 'edges' }), circles = svgEl('g', { class: 'nodes' });
    (function draw(nodes) {
      for (const node of nodes) {
        const p = pos.get(node.id);
        if (node.char === null) {
          [[node.left, '0'], [node.right, '1']].forEach(([child, bit]) => {
            const c = pos.get(child.id);
            const g = svgEl('g', { 'data-child': child.id });
            g.append(svgEl('line', { x1: px(p), y1: py(p), x2: px(c), y2: py(c) }));
            g.append(svgEl('text', { x: (px(p) + px(c)) / 2 + (bit === '0' ? -9 : 9), y: (py(p) + py(c)) / 2 - 2, class: 'bit' }, bit));
            edges.append(g);
          });
          draw([node.left, node.right]);
        }
        const g = svgEl('g', { 'data-id': node.id, class: (node.char === null ? 'inner' : 'leaf') + (step.merged && node.id === step.merged.id ? ' new' : '') });
        g.append(svgEl('circle', { cx: px(p), cy: py(p), r: R }));
        g.append(svgEl('text', { x: px(p), y: py(p) + 5, class: 'freq' }, String(node.freq)));
        if (node.char !== null) g.append(svgEl('text', { x: px(p), y: py(p) + R + 16, class: 'char' }, HUFF.label(node.char)));
        circles.append(g);
      }
    })(step.nodes);
    svg.append(edges, circles);

    const last = result.steps.length - 1;
    let msg;
    if (result.singleSymbol) msg = 'There is only one different character, so the tree is a single node. Its code is 0.';
    else if (k === 0) msg = `Start: each character is a tree with one node, ordered from least to most frequent. ${plural(last, 'step')} to go.`;
    else {
      const name = (n) => (n.char !== null ? `"${HUFF.label(n.char)}" (${n.freq})` : `a tree (${n.freq})`);
      msg = `Step ${k} of ${last}: join ${name(step.merged.left)} and ${name(step.merged.right)} into a new node with frequency ${step.merged.freq}.`
        + (k === last ? ' The tree is finished: read the codes from the top down (left = 0, right = 1).' : '');
    }
    $('step-text').textContent = msg;
  }

  function highlight(path) {
    svg.querySelectorAll('.on').forEach((el) => el.classList.remove('on'));
    if (!path) return;
    for (const id of path) {
      svg.querySelectorAll(`[data-id="${id}"], [data-child="${id}"]`).forEach((el) => {
        // The edge into the root's top doesn't exist; edges into nodes on the path do.
        if (el.dataset.child === undefined || path.indexOf(Number(el.dataset.child)) > 0) el.classList.add('on');
      });
    }
  }

  function showBits() {
    const out = $('bits'), decoded = $('decoded');
    if (!result.chars.length) { out.textContent = ''; decoded.textContent = ''; return; }
    out.textContent = $('spaces').checked ? result.chars.map((ch) => result.codes.get(ch)).join(' ') : result.bits;
    let ok = false;
    try { ok = HUFF.decode(result.tree, result.bits) === result.text; } catch (e) { ok = false; }
    decoded.textContent = ok ? '✓ Decoding these bits with the tree gives back exactly the original text.' : '✗ Decoding failed.';
    decoded.className = 'step-text ' + (ok ? 'good' : 'bad');
  }

  function update() {
    result = HUFF.build(text.value);
    const last = Math.max(0, result.steps.length - 1);
    slider.max = last;
    slider.value = last;
    showStats(); showCodes(); drawStep(last); showBits();
    try { localStorage.setItem(KEY, text.value); } catch (e) { /* ignore */ }
  }
  const setStep = (k) => { slider.value = Math.max(0, Math.min(Number(slider.max), k)); drawStep(Number(slider.value)); };

  text.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(update, 150); });
  slider.addEventListener('input', () => drawStep(Number(slider.value)));
  $('first').addEventListener('click', () => setStep(0));
  $('prev').addEventListener('click', () => setStep(Number(slider.value) - 1));
  $('next').addEventListener('click', () => setStep(Number(slider.value) + 1));
  $('last').addEventListener('click', () => setStep(Number(slider.max)));
  $('spaces').addEventListener('change', showBits);
  $('copy-bits').addEventListener('click', async (e) => {
    const b = e.currentTarget, value = $('bits').textContent;
    try { await navigator.clipboard.writeText(value); } catch (err) { /* clipboard not allowed */ }
    const t = b.textContent; b.textContent = 'Copied'; setTimeout(() => { b.textContent = t; }, 1200);
  });
  $('clear').addEventListener('click', () => { text.value = ''; update(); text.focus(); });
  const sel = $('examples');
  HUFF.EXAMPLES.forEach((ex, i) => { const o = document.createElement('option'); o.value = i; o.textContent = ex.name; sel.append(o); });
  sel.addEventListener('change', () => {
    if (sel.value === '') return;
    text.value = HUFF.EXAMPLES[Number(sel.value)].text;
    sel.value = '';
    update();
  });

  let saved = null;
  try { saved = localStorage.getItem(KEY); } catch (e) { /* ignore */ }
  text.value = saved !== null ? saved : HUFF.EXAMPLES[0].text;
  update();
})();
