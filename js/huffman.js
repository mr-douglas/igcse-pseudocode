// Huffman coding, following the same steps as huffman/huffman_coding.py:
//  1. count how often each character appears;
//  2. sort the characters by (frequency, character);
//  3. repeatedly join the first two nodes into a new node (first = left/0, second = right/1)
//     and put it back before the first node whose frequency is not smaller;
//  4. read each character's code from the path to it (left = 0, right = 1).
(function (root) {
  'use strict';

  // Python compares one-character strings by code point, so ties are broken the same way here.
  function compareChars(a, b) { return a.codePointAt(0) - b.codePointAt(0); }

  function countFrequencies(chars) {
    const counts = new Map();
    for (const ch of chars) counts.set(ch, (counts.get(ch) || 0) + 1);
    return counts;
  }

  function build(text) {
    const chars = Array.from(text); // whole characters, even emoji
    const counts = countFrequencies(chars);
    let nextId = 0;
    const leaves = [...counts].map(([ch, n]) => ({ char: ch, freq: n, left: null, right: null }));
    leaves.sort((a, b) => a.freq - b.freq || compareChars(a.char, b.char));
    leaves.forEach((leaf) => { leaf.id = nextId++; });

    let nodes = leaves.slice();
    const steps = [{ nodes: nodes.slice(), merged: null }];
    while (nodes.length > 1) {
      const merged = { char: null, freq: nodes[0].freq + nodes[1].freq, left: nodes[0], right: nodes[1], id: nextId++ };
      nodes = nodes.slice(2);
      let i = 0;
      while (i < nodes.length && nodes[i].freq < merged.freq) i++;
      nodes.splice(i, 0, merged);
      steps.push({ nodes: nodes.slice(), merged });
    }
    const tree = nodes.length ? nodes[0] : null;

    const codes = new Map();
    const paths = new Map(); // character -> ids of the nodes from the root down to it
    const singleSymbol = !!tree && tree.char !== null;
    if (singleSymbol) {
      // With only one different character the tree is a single leaf, so there is no path.
      // The Python program gives it an empty code (and then fails); here it gets "0".
      codes.set(tree.char, '0');
      paths.set(tree.char, [tree.id]);
    } else if (tree) {
      (function walk(node, prefix, path) {
        const here = path.concat(node.id);
        if (node.char !== null) { codes.set(node.char, prefix); paths.set(node.char, here); return; }
        walk(node.left, prefix + '0', here);
        walk(node.right, prefix + '1', here);
      })(tree, '', []);
    }

    const bits = chars.map((ch) => codes.get(ch)).join('');
    const distinct = counts.size;
    const fixedBitsPerChar = distinct <= 1 ? 1 : Math.ceil(Math.log2(distinct));
    return {
      text, chars, counts, leaves, steps, tree, codes, paths, bits, singleSymbol,
      stats: {
        characters: chars.length,
        distinct,
        asciiBits: chars.length * 8,
        fixedBitsPerChar,
        fixedBits: chars.length * fixedBitsPerChar,
        huffmanBits: bits.length,
        averageBits: chars.length ? bits.length / chars.length : 0,
      },
    };
  }

  function decode(tree, bits) {
    if (!tree) return '';
    if (tree.char !== null) return tree.char.repeat(bits.length);
    let out = '', node = tree;
    for (const b of bits) {
      node = b === '0' ? node.left : node.right;
      if (!node) throw new Error('Invalid bit pattern');
      if (node.char !== null) { out += node.char; node = tree; }
    }
    if (node !== tree) throw new Error('The bits end part-way through a character');
    return out;
  }

  // How a character is shown in tables and the tree.
  function label(ch) {
    if (ch === ' ') return '␣';
    if (ch === '\n') return '↵';
    if (ch === '\t') return '⇥';
    return ch;
  }
  function describe(ch) {
    if (ch === ' ') return 'space';
    if (ch === '\n') return 'new line';
    if (ch === '\t') return 'tab';
    return '';
  }

  const EXAMPLES = [
    { name: 'Twinkle, Twinkle, Little Star', text: 'Twinkle, twinkle, little star,\nHow I wonder what you are!\nUp above the world so high,\nLike a diamond in the sky.\nTwinkle, twinkle, little star,\nHow I wonder what you are!' },
    { name: 'Row, Row, Row Your Boat', text: 'Row, row, row your boat,\nGently down the stream.\nMerrily, merrily, merrily, merrily,\nLife is but a dream.' },
    { name: 'Mary Had a Little Lamb', text: 'Mary had a little lamb,\nLittle lamb, little lamb,\nMary had a little lamb,\nIts fleece was white as snow.' },
    { name: 'Mississippi', text: 'Mississippi' },
    { name: 'abracadabra', text: 'abracadabra' },
    { name: 'AAAAAAAABBBBCCD', text: 'AAAAAAAABBBBCCD' },
  ];

  const HUFF = { build, decode, label, describe, compareChars, EXAMPLES };
  root.HUFF = HUFF;
  if (typeof module !== 'undefined' && module.exports) module.exports = HUFF;
})(typeof globalThis !== 'undefined' ? globalThis : this);
