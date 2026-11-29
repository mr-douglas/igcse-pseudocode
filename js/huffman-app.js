// Page behaviour for huffman/index.html.
(function () {
  'use strict';
  const HUFF = window.HUFF;
  const $ = (id) => document.getElementById(id);
  const text = $('text'), slider = $('step'), svg = $('tree'), simplify = $('simplify');
  const KEY = 'igcse-huffman-v2';
  const SVG = 'http://www.w3.org/2000/svg';
  const DX = 70, DY = 24, PAD = 24;
  let result = HUFF.build('');
  let timer = null, drawing = null;

  const mode = () => document.querySelector('input[name="mode"]:checked').value;
  const unit = () => (result.mode === 'words' ? 'word' : 'character');
  const plural = (n, word) => `${n.toLocaleString()} ${word}${n === 1 ? '' : 's'}`;
  const bytes = (bits) => `${(bits / 8).toLocaleString(undefined, { maximumFractionDigits: 3 })} bytes`;
  function cell(tag, content, cls) {
    const el = document.createElement(tag);
    if (content instanceof Node) el.append(content); else el.textContent = content;
    if (cls) el.className = cls;
    return el;
  }
  function symLabel(sym) {
    const span = document.createElement('span');
    span.append(cell('code', HUFF.label(sym), 'char'));
    const d = HUFF.describe(sym);
    if (d) span.append(' ', cell('span', d, 'hint'));
    return span;
  }

  function showStats() {
    const s = result.stats, table = $('stats');
    table.innerHTML = '';
    $('count').textContent = s.symbols ? `${plural(s.symbols, unit())}, ${plural(s.distinct, 'different ' + unit())}` : '';
    if (!s.symbols) { table.append(cell('tr', cell('td', 'Paste some lyrics to see how they are compressed.'))); return; }
    const saving = 100 * (1 - s.huffmanBits / s.asciiBits);
    const rows = [
      [`Lyrics in ASCII (${plural(s.characters, 'character')} × 8 bits)`, `${plural(s.asciiBits, 'bit')} (${bytes(s.asciiBits)})`],
      [`Same-length code for every ${unit()} (${plural(s.fixedBitsPerSymbol, 'bit')} each)`, `${plural(s.fixedBits, 'bit')} (${bytes(s.fixedBits)})`],
      ['Huffman code', `${plural(s.huffmanBits, 'bit')} (${bytes(s.huffmanBits)}), on average ${s.averageBits.toFixed(2)} bits per ${unit()}`],
      ['Compared with ASCII', saving >= 0 ? `${saving.toFixed(1)}% smaller` : `${(-saving).toFixed(1)}% bigger`],
    ];
    rows.forEach(([k, v], i) => {
      const tr = document.createElement('tr');
      if (i >= 2) tr.className = 'highlight';
      tr.append(cell('th', k), cell('td', v));
      table.append(tr);
    });
  }

  function showCodes() {
    $('codes-title').textContent = result.mode === 'words' ? 'Words and codes' : 'Characters and codes';
    $('sym-heading').textContent = result.mode === 'words' ? 'Word' : 'Character';
    const body = $('codes').tBodies[0];
    body.innerHTML = '';
    const order = [...result.counts.keys()].sort((a, b) => result.counts.get(b) - result.counts.get(a)
      || result.codes.get(a).localeCompare(result.codes.get(b)));
    for (const sym of order) {
      const code = result.codes.get(sym), n = result.counts.get(sym);
      const tr = document.createElement('tr');
      tr.tabIndex = 0;
      tr.append(cell('td', symLabel(sym)), cell('td', n.toLocaleString()), cell('td', code, 'mono'),
        cell('td', String(code.length)), cell('td', (n * code.length).toLocaleString()));
      const on = () => highlight(result.paths.get(sym));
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

  // Drawn like the turtle program: root on the left, words in a column on the right in code order.
  function drawStep(k) {
    stopDrawing();
    svg.innerHTML = '';
    const step = result.steps[k];
    if (!step || !step.nodes.length) { svg.setAttribute('width', 0); svg.setAttribute('height', 0); $('step-text').textContent = ''; return; }
    const { pos, rows, maxDepth } = HUFF.layout(step.nodes);
    const px = (p) => PAD + p.x * DX, py = (p) => PAD + p.y * DY;
    let longest = 0;
    for (const n of result.leaves) longest = Math.max(longest, Array.from(HUFF.label(n.sym)).length);
    const width = PAD * 2 + maxDepth * DX + 24 + longest * 9 + 40, height = PAD * 2 + Math.max(0, rows - 1) * DY;
    svg.setAttribute('width', width);
    svg.setAttribute('height', height);
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);

    const edges = svgEl('g', { class: 'edges' }), dots = svgEl('g', { class: 'nodes' });
    (function draw(nodes) {
      for (const node of nodes) {
        const p = pos.get(node.id);
        if (node.sym === null) {
          [[node.left, '0'], [node.right, '1']].forEach(([child, bit]) => {
            const c = pos.get(child.id);
            const g = svgEl('g', { 'data-child': child.id, 'data-parent': node.id });
            g.append(svgEl('line', { x1: px(p), y1: py(p), x2: px(c), y2: py(c) }));
            g.append(svgEl('text', { x: (px(p) + px(c)) / 2, y: (py(p) + py(c)) / 2 + (bit === '0' ? -5 : 13), class: 'bit' }, bit));
            edges.append(g);
          });
          draw([node.left, node.right]);
        }
        const isNew = step.merged && node.id === step.merged.id;
        const g = svgEl('g', { 'data-id': node.id, class: (node.sym === null ? 'inner' : 'leaf') + (isNew ? ' new' : '') });
        g.append(svgEl('title', {}, node.sym === null ? `frequency ${node.freq}` : `${HUFF.label(node.sym)}: frequency ${node.freq}`));
        g.append(svgEl('circle', { cx: px(p), cy: py(p), r: node.sym === null ? 4 : 5 }));
        if (node.sym === null) g.append(svgEl('text', { x: px(p) - 6, y: py(p) - 6, class: 'freq' }, String(node.freq)));
        else {
          const t = svgEl('text', { x: px(p) + 10, y: py(p) + 5, class: 'word' });
          t.append(document.createTextNode(HUFF.label(node.sym) + ' '));
          t.append(svgEl('tspan', { class: 'freq' }, `(${node.freq})`));
          g.append(t);
        }
        dots.append(g);
      }
    })(step.nodes);
    svg.append(edges, dots);

    const last = result.steps.length - 1;
    let msg;
    if (result.singleSymbol) msg = `There is only one different ${unit()}, so the tree is a single node. Its code is 0.`;
    else if (k === 0) msg = `Start: each ${unit()} is a tree with one node, ordered from least to most frequent. ${plural(last, 'step')} to go.`;
    else {
      const name = (n) => (n.sym !== null ? `"${HUFF.label(n.sym)}" (${n.freq})` : `a tree (${n.freq})`);
      msg = `Step ${k} of ${last}: join ${name(step.merged.left)} and ${name(step.merged.right)} into a new node with frequency ${step.merged.freq}.`
        + (k === last ? ` The tree is finished: follow the branches from the root to read each ${unit()}'s code.` : '');
    }
    $('step-text').textContent = msg;
  }

  function highlight(path) {
    svg.querySelectorAll('.on').forEach((el) => el.classList.remove('on'));
    if (!path) return;
    const ids = new Set(path.map(String));
    svg.querySelectorAll('[data-id]').forEach((el) => { if (ids.has(el.dataset.id)) el.classList.add('on'); });
    svg.querySelectorAll('[data-child]').forEach((el) => { if (ids.has(el.dataset.child) && ids.has(el.dataset.parent)) el.classList.add('on'); });
  }

  // Like the turtle: start at the root for each word and draw the branches to it.
  function drawWordByWord() {
    setStep(Number(slider.max));
    if (!result.tree || result.singleSymbol) return;
    const parts = [...svg.querySelectorAll('[data-child], [data-id]')];
    parts.forEach((el) => el.classList.add('hidden'));
    svg.querySelector(`[data-id="${result.tree.id}"]`).classList.remove('hidden');
    const order = result.leaves.slice().sort((a, b) => result.codes.get(a.sym).localeCompare(result.codes.get(b.sym)));
    const queue = [];
    for (const leaf of order) {
      const path = result.paths.get(leaf.sym);
      for (let i = 1; i < path.length; i++) queue.push([path[i - 1], path[i]]);
    }
    const delay = Math.max(8, Math.min(120, 6000 / queue.length));
    $('draw').textContent = '⏹ Stop';
    $('step-text').textContent = `Drawing each ${unit()}: start at the root and follow its code.`;
    drawing = setInterval(() => {
      const next = queue.shift();
      if (!next) { stopDrawing(); $('step-text').textContent = `Finished: ${plural(order.length, unit())} drawn.`; return; }
      const [parent, child] = next;
      svg.querySelector(`[data-parent="${parent}"][data-child="${child}"]`).classList.remove('hidden');
      svg.querySelector(`[data-id="${child}"]`).classList.remove('hidden');
    }, delay);
  }
  function stopDrawing() {
    if (!drawing) return;
    clearInterval(drawing);
    drawing = null;
    svg.querySelectorAll('.hidden').forEach((el) => el.classList.remove('hidden'));
    $('draw').textContent = '✏️ Draw word by word';
  }

  function showBits() {
    const out = $('bits'), decoded = $('decoded'), number = $('number');
    if (!result.symbols.length) { out.textContent = ''; decoded.textContent = ''; number.textContent = ''; return; }
    out.textContent = $('spaces').checked ? result.symbols.map((s) => result.codes.get(s)).join(' ') : result.bits;
    number.textContent = HUFF.asNumber(result.bits);
    let ok = false;
    try { ok = HUFF.decode(result.tree, result.bits, result.separator) === result.original; } catch (e) { ok = false; }
    decoded.textContent = ok ? `✓ Decoding these bits with the tree gives back exactly the same ${unit()}s.` : '✗ Decoding failed.';
    decoded.className = 'step-text ' + (ok ? 'good' : 'bad');
  }

  function update() {
    stopDrawing();
    $('simplify-label').hidden = mode() !== 'words';
    $('draw').textContent = mode() === 'words' ? '✏️ Draw word by word' : '✏️ Draw one by one';
    result = HUFF.build(text.value, { mode: mode(), simplify: simplify.checked });
    const last = Math.max(0, result.steps.length - 1);
    slider.max = last;
    slider.value = last;
    showStats(); showCodes(); drawStep(last); showBits();
    try { localStorage.setItem(KEY, JSON.stringify({ text: text.value, mode: mode(), simplify: simplify.checked })); } catch (e) { /* ignore */ }
  }
  function setStep(k) { slider.value = Math.max(0, Math.min(Number(slider.max), k)); drawStep(Number(slider.value)); }

  text.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(update, 200); });
  document.querySelectorAll('input[name="mode"]').forEach((r) => r.addEventListener('change', update));
  simplify.addEventListener('change', update);
  slider.addEventListener('input', () => drawStep(Number(slider.value)));
  $('first').addEventListener('click', () => setStep(0));
  $('prev').addEventListener('click', () => setStep(Number(slider.value) - 1));
  $('next').addEventListener('click', () => setStep(Number(slider.value) + 1));
  $('last').addEventListener('click', () => setStep(Number(slider.max)));
  $('draw').addEventListener('click', () => { if (drawing) stopDrawing(); else drawWordByWord(); });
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
    const ex = HUFF.EXAMPLES[Number(sel.value)];
    text.value = ex.text;
    simplify.checked = ex.simplify !== false;
    sel.value = '';
    update();
  });

  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* ignore */ }
  if (saved && typeof saved.text === 'string') {
    text.value = saved.text;
    document.querySelector(`input[name="mode"][value="${saved.mode === 'chars' ? 'chars' : 'words'}"]`).checked = true;
    simplify.checked = saved.simplify !== false;
  } else {
    text.value = HUFF.EXAMPLES[2].text;
  }
  update();
})();
