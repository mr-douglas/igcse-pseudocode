// Page behaviour for huffman/mystery.html. The songs come from a songs file that holds only each
// song's Huffman tree and compressed bits (no lyrics): huffman/songs.json by default, or a file the
// teacher made with make_mystery_songs.py and the student opened with "Open songs file".
// Hovering over the bits for a word highlights those bits, the branches they follow in the tree,
// and the word they decode to.
(function () {
  'use strict';
  const HUFF = window.HUFF;
  const $ = (id) => document.getElementById(id);
  const svg = $('tree'), bitsOut = $('bits'), picker = $('song');
  const SVG = 'http://www.w3.org/2000/svg';
  const DX = 70, DY = 24, PAD = 24;
  const KEY = 'igcse-huffman-mystery-file';
  let songs = [], result = null;

  // A tree in the songs file is either a word (a leaf) or [zero branch, one branch].
  function readSong(song) {
    if (!song || typeof song.bits !== 'string' || !/^[01]+$/.test(song.bits)) throw new Error('a song has no bits');
    let nextId = 0;
    const leaves = [];
    function node(t, depth) {
      if (depth > 200) throw new Error('the tree is too deep');
      if (typeof t === 'string') { const n = { sym: t, left: null, right: null, id: nextId++ }; leaves.push(n); return n; }
      if (Array.isArray(t) && t.length === 2) {
        const left = node(t[0], depth + 1), right = node(t[1], depth + 1);
        return { sym: null, left, right, id: nextId++ };
      }
      throw new Error('a tree is not in the right format');
    }
    const tree = node(song.tree, 0);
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
    if (tree.sym !== null) for (let i = 0; i < song.bits.length; i++) symbols.push(tree.sym); else {
      let n = tree;
      for (const b of song.bits) {
        n = b === '0' ? n.left : n.right;
        if (n.sym !== null) { symbols.push(n.sym); n = tree; }
      }
      if (n !== tree) throw new Error('the bits end part-way through a word');
    }
    return { tree, leaves, codes, paths, symbols, bits: song.bits };
  }

  function readFile(data) {
    if (!data || data.format !== 'huffman-mystery-songs' || !Array.isArray(data.songs) || !data.songs.length) {
      throw new Error('This is not a songs file. Make one with make_mystery_songs.py.');
    }
    data.songs.forEach(readSong); // check every song now, so a bad file is rejected straight away
    return data.songs;
  }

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
    result = readSong(songs[n - 1]);
    picker.value = String(n);
    drawTree();
    showBits();
    try { history.replaceState(null, '', `?song=${n}`); } catch (e) { /* ignore */ }
  }

  function message(text, isError) {
    const m = $('message');
    m.textContent = text;
    m.className = 'step-text' + (isError ? ' bad' : '');
    m.hidden = !text;
  }

  function useSongs(list, source, first) {
    songs = list;
    picker.innerHTML = '';
    songs.forEach((s, i) => {
      const o = document.createElement('option');
      o.value = String(i + 1);
      o.textContent = `Song ${i + 1}`;
      picker.append(o);
    });
    $('source').textContent = source ? `Songs from ${source}` : '';
    $('builtin').hidden = !source;
    show(Number.isInteger(first) && first >= 1 && first <= songs.length ? first : 1);
  }

  async function useBuiltIn(first) {
    try {
      const res = await fetch('songs.json', { cache: 'no-cache' });
      if (!res.ok) throw new Error(`songs.json: ${res.status}`);
      useSongs(readFile(await res.json()), '', first);
      message('');
    } catch (e) {
      message(`Couldn't load the songs (${e.message}). Use "Open songs file" instead.`, true);
    }
  }

  picker.addEventListener('change', () => show(Number(picker.value)));
  $('random').addEventListener('click', () => {
    if (!songs.length) return;
    const now = Number(picker.value);
    let n = now;
    while (songs.length > 1 && n === now) n = 1 + Math.floor(Math.random() * songs.length);
    show(n);
  });
  $('open').addEventListener('click', () => $('file').click());
  $('file').addEventListener('change', async () => {
    const f = $('file').files[0];
    $('file').value = '';
    if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      useSongs(readFile(data), f.name, 1);
      message('');
      try { localStorage.setItem(KEY, JSON.stringify({ name: f.name, data })); } catch (e) { /* too big or not allowed */ }
    } catch (e) {
      message(`Couldn't open ${f.name}: ${e instanceof SyntaxError ? 'it is not a songs file.' : e.message}`, true);
    }
  });
  $('builtin').addEventListener('click', () => {
    try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
    useBuiltIn(1);
  });

  const asked = Number(new URLSearchParams(location.search).get('song'));
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* ignore */ }
  if (saved && saved.data) {
    try { useSongs(readFile(saved.data), saved.name, asked); } catch (e) { useBuiltIn(asked); }
  } else {
    useBuiltIn(asked);
  }
})();
