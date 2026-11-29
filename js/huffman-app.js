// Page behaviour for huffman/index.html. Everything shown comes from huffman/texts.json, which holds
// only a Huffman tree and the compressed bits for each text (make it with
// tools/huffman/make_huffman_texts.py). Hovering over the bits for a word highlights those bits,
// the branches they follow in the tree, and the word they decode to.
(function () {
  'use strict';
  const HUFF = window.HUFF;
  const $ = (id) => document.getElementById(id);
  const svg = $('tree'), bitsOut = $('bits'), picker = $('pick');
  const SVG = 'http://www.w3.org/2000/svg';
  const DX = 70, DY = 24, PAD = 24;
  let texts = [], result = null;

  // A tree in texts.json is either a word (a leaf) or [zero branch, one branch].
  function readText(item) {
    if (!item || typeof item.bits !== 'string' || !/^[01]+$/.test(item.bits)) throw new Error('a text has no bits');
    let nextId = 0;
    const leaves = [];
    function node(t, depth) {
      if (depth > 200) throw new Error('a tree is too deep');
      if (typeof t === 'string') { const n = { sym: t, left: null, right: null, id: nextId++ }; leaves.push(n); return n; }
      if (Array.isArray(t) && t.length === 2) {
        const left = node(t[0], depth + 1), right = node(t[1], depth + 1);
        return { sym: null, left, right, id: nextId++ };
      }
      throw new Error('a tree is not in the right format');
    }
    const tree = node(item.tree, 0);
    const codes = new Map(), paths = new Map();
    if (tree.sym !== null) { codes.set(tree.sym, '0'); paths.set(tree.sym, [tree.id]); } else {
      (function walk(n, prefix, path) {
        const here = path.concat(n.id);
        if (n.sym !== null) {
          if (codes.has(n.sym)) throw new Error(`"${n.sym}" is in a tree twice`);
          codes.set(n.sym, prefix); paths.set(n.sym, here); return;
        }
        walk(n.left, prefix + '0', here);
        walk(n.right, prefix + '1', here);
      })(tree, '', []);
    }
    const symbols = [];
    if (tree.sym !== null) for (let i = 0; i < item.bits.length; i++) symbols.push(tree.sym); else {
      let n = tree;
      for (const b of item.bits) {
        n = b === '0' ? n.left : n.right;
        if (n.sym !== null) { symbols.push(n.sym); n = tree; }
      }
      if (n !== tree) throw new Error('the bits end part-way through a word');
    }
    return { tree, leaves, codes, paths, symbols, bits: item.bits };
  }

  function readFile(data) {
    if (!data || data.format !== 'huffman-texts' || !Array.isArray(data.texts) || !data.texts.length) {
      throw new Error('texts.json is not in the right format');
    }
    data.texts.forEach(readText); // check every text now
    return data.texts;
  }

  function svgEl(tag, attrs, textContent) {
    const el = document.createElementNS(SVG, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    if (textContent !== undefined) el.textContent = textContent;
    return el;
  }

  // Root on the left, words in a column on the right in code order.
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
    result.symbols.forEach((sym) => {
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
    result = readText(texts[n - 1]);
    picker.value = String(n);
    drawTree();
    showBits();
    try { history.replaceState(null, '', `?text=${n}`); } catch (e) { /* ignore */ }
  }

  picker.addEventListener('change', () => show(Number(picker.value)));
  $('random').addEventListener('click', () => {
    if (!texts.length) return;
    const now = Number(picker.value);
    let n = now;
    while (texts.length > 1 && n === now) n = 1 + Math.floor(Math.random() * texts.length);
    show(n);
  });

  function start(data) {
    texts = readFile(data);
    picker.innerHTML = '';
    texts.forEach((t, i) => {
      const o = document.createElement('option');
      o.value = String(i + 1);
      o.textContent = `Text ${i + 1}`;
      picker.append(o);
    });
    $('message').hidden = true;
    $('local').hidden = true;
    const asked = Number(new URLSearchParams(location.search).get('text'));
    show(Number.isInteger(asked) && asked >= 1 && asked <= texts.length ? asked : 1);
  }

  function problem(text) {
    const m = $('message');
    m.textContent = text;
    m.className = 'step-text bad';
    m.hidden = false;
  }

  // Opened straight from a folder (file:///...), browsers don't let the page read texts.json by
  // itself, so ask for the same file instead.
  $('local-open').addEventListener('click', () => $('local-file').click());
  $('local-file').addEventListener('change', async () => {
    const f = $('local-file').files[0];
    $('local-file').value = '';
    if (!f) return;
    try { start(JSON.parse(await f.text())); } catch (e) {
      problem(`Couldn't load ${f.name} (${e instanceof SyntaxError ? 'it is not a JSON file' : e.message}).`);
    }
  });

  (async () => {
    // Opened from a folder: the browser would block reading texts.json (and log an error), so
    // don't try; ask for the file instead.
    if (location.protocol === 'file:') { $('local').hidden = false; return; }
    let data;
    try {
      const res = await fetch('texts.json', { cache: 'no-cache' });
      if (!res.ok) throw new Error(`texts.json: ${res.status}`);
      data = await res.json();
    } catch (e) {
      problem(`Couldn't load the texts (${e.message}).`);
      return;
    }
    try { start(data); } catch (e) { problem(`Couldn't load the texts (${e.message}).`); }
  })();
})();
