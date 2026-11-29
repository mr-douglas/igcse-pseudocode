// Page behaviour for huffman/mystery.html: pick a song by number (its name is never shown),
// then show only the Huffman tree and the compressed bits. Hovering over the bits for a word
// highlights those bits, the branches they follow in the tree, and the word they decode to.
(function () {
  'use strict';
  const HUFF = window.HUFF;
  const $ = (id) => document.getElementById(id);
  const svg = $('tree'), bitsOut = $('bits'), picker = $('song');
  const SVG = 'http://www.w3.org/2000/svg';
  const DX = 70, DY = 24, PAD = 24;
  const SONGS = HUFF.EXAMPLES;
  let result = null;

  function svgEl(tag, attrs, textContent) {
    const el = document.createElementNS(SVG, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    if (textContent !== undefined) el.textContent = textContent;
    return el;
  }

  // Drawn like the turtle program: root on the left, words in a column on the right in code order.
  function drawTree() {
    svg.innerHTML = '';
    const { pos, rows, maxDepth } = HUFF.layout([result.tree]);
    const px = (p) => PAD + p.x * DX, py = (p) => PAD + p.y * DY;
    let longest = 0;
    for (const n of result.leaves) longest = Math.max(longest, Array.from(HUFF.label(n.sym)).length);
    const width = PAD * 2 + maxDepth * DX + 24 + longest * 10, height = PAD * 2 + Math.max(0, rows - 1) * DY;
    svg.setAttribute('width', width);
    svg.setAttribute('height', height);
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    const edges = svgEl('g', {}), dots = svgEl('g', {});
    (function draw(node) {
      const p = pos.get(node.id);
      if (node.sym === null) {
        [[node.left, '0'], [node.right, '1']].forEach(([child, bit]) => {
          const c = pos.get(child.id);
          const g = svgEl('g', { class: 'edge b' + bit, 'data-child': child.id, 'data-parent': node.id });
          g.append(svgEl('line', { x1: px(p), y1: py(p), x2: px(c), y2: py(c) }));
          g.append(svgEl('text', { x: (px(p) + px(c)) / 2, y: (py(p) + py(c)) / 2 + (bit === '0' ? -5 : 13), class: 'bit' }, bit));
          edges.append(g);
          draw(child);
        });
      }
      const g = svgEl('g', { class: node.sym === null ? 'inner' : 'leaf', 'data-id': node.id });
      g.append(svgEl('circle', { cx: px(p), cy: py(p), r: node.sym === null ? 4 : 5 }));
      if (node.sym !== null) g.append(svgEl('text', { x: px(p) + 10, y: py(p) + 5, class: 'word' }, HUFF.label(node.sym)));
      dots.append(g);
    })(result.tree);
    svg.append(edges, dots);
  }

  function highlight(sym) {
    svg.querySelectorAll('.lit').forEach((el) => el.classList.remove('lit'));
    bitsOut.querySelectorAll('.seg.lit').forEach((el) => el.classList.remove('lit'));
    if (sym === null) return;
    const ids = new Set(result.paths.get(sym).map(String));
    svg.querySelectorAll('[data-child]').forEach((el) => {
      if (ids.has(el.dataset.child) && ids.has(el.dataset.parent)) el.classList.add('lit');
    });
    svg.querySelectorAll('.leaf[data-id]').forEach((el) => { if (ids.has(el.dataset.id)) el.classList.add('lit'); });
  }

  function showBits() {
    bitsOut.innerHTML = '';
    const gaps = $('spaces').checked;
    result.symbols.forEach((sym, i) => {
      if (i && gaps) bitsOut.append(' ');
      const seg = document.createElement('span');
      seg.className = 'seg';
      seg.tabIndex = 0;
      for (const b of result.codes.get(sym)) {
        const s = document.createElement('span');
        s.className = b === '0' ? 'z' : 'o';
        s.textContent = b;
        seg.append(s);
      }
      const on = () => { highlight(sym); seg.classList.add('lit'); };
      const off = () => highlight(null);
      seg.addEventListener('mouseenter', on);
      seg.addEventListener('focus', on);
      seg.addEventListener('mouseleave', off);
      seg.addEventListener('blur', off);
      bitsOut.append(seg);
    });
    $('bit-count').textContent = `${result.bits.length.toLocaleString()} bits`;
  }

  function show(n) {
    const song = SONGS[n - 1];
    result = HUFF.build(song.text, { mode: 'words', simplify: song.simplify !== false });
    picker.value = String(n);
    drawTree();
    showBits();
    try { history.replaceState(null, '', `?song=${n}`); } catch (e) { /* ignore */ }
  }

  SONGS.forEach((s, i) => {
    const o = document.createElement('option');
    o.value = String(i + 1);
    o.textContent = `Song ${i + 1}`;
    picker.append(o);
  });
  picker.addEventListener('change', () => show(Number(picker.value)));
  $('random').addEventListener('click', () => {
    const now = Number(picker.value);
    let n = now;
    while (SONGS.length > 1 && n === now) n = 1 + Math.floor(Math.random() * SONGS.length);
    show(n);
  });
  $('spaces').addEventListener('change', showBits);

  const asked = Number(new URLSearchParams(location.search).get('song'));
  show(Number.isInteger(asked) && asked >= 1 && asked <= SONGS.length ? asked : 1);
})();
