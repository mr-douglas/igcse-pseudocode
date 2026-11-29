// Huffman coding, following the same steps as the Python programs in huffman/:
//  1. split the text into symbols (words, as in huffman_lyrics_turtle.py, or characters,
//     as in huffman_coding.py) and count how often each one appears;
//  2. sort them by frequency (words: ties stay in the order they first appear;
//     characters: ties are ordered by character, like sorting (frequency, character) in Python);
//  3. repeatedly join the first two nodes into a new node (first = left/0, second = right/1)
//     and put it back before the first node whose frequency is not smaller;
//  4. read each symbol's code from the path to it (left = 0, right = 1).
(function (root) {
  'use strict';

  // Python compares one-character strings by code point, so ties are broken the same way here.
  function compareChars(a, b) { return a.codePointAt(0) - b.codePointAt(0); }

  // Capitals and punctuation make "Never" and "never," different words, so by default they are
  // removed first (the lyrics in the Python program are already in capitals with no punctuation).
  function simplifyText(text) {
    return text.toUpperCase().replace(/[\u2018\u2019]/g, "'").replace(/[^\p{L}\p{N}'\s]+/gu, ' ');
  }

  function tokenise(text, mode, simplify) {
    if (mode === 'chars') return Array.from(text); // whole characters, even emoji
    return (simplify ? simplifyText(text) : text).split(/\s+/).filter(Boolean);
  }

  function build(text, options) {
    const mode = options && options.mode === 'chars' ? 'chars' : 'words';
    const simplify = !options || options.simplify !== false;
    const symbols = tokenise(text, mode, simplify);
    const counts = new Map();
    for (const s of symbols) counts.set(s, (counts.get(s) || 0) + 1);

    let nextId = 0;
    const leaves = [...counts].map(([sym, n]) => ({ sym, freq: n, left: null, right: null }));
    // Array.prototype.sort is stable, so words with equal frequencies keep their first-appearance order.
    leaves.sort(mode === 'chars' ? (a, b) => a.freq - b.freq || compareChars(a.sym, b.sym) : (a, b) => a.freq - b.freq);
    leaves.forEach((leaf) => { leaf.id = nextId++; });

    let nodes = leaves.slice();
    const steps = [{ nodes: nodes.slice(), merged: null }];
    while (nodes.length > 1) {
      const merged = { sym: null, freq: nodes[0].freq + nodes[1].freq, left: nodes[0], right: nodes[1], id: nextId++ };
      nodes = nodes.slice(2);
      let i = 0;
      while (i < nodes.length && nodes[i].freq < merged.freq) i++;
      nodes.splice(i, 0, merged);
      steps.push({ nodes: nodes.slice(), merged });
    }
    const tree = nodes.length ? nodes[0] : null;

    const codes = new Map();
    const paths = new Map(); // symbol -> ids of the nodes from the root down to it
    const singleSymbol = !!tree && tree.sym !== null;
    if (singleSymbol) {
      // With only one different symbol the tree is a single leaf with no path. The Python
      // programs give it an empty code; here it gets "0" so the bits still show something.
      codes.set(tree.sym, '0');
      paths.set(tree.sym, [tree.id]);
    } else if (tree) {
      (function walk(node, prefix, path) {
        const here = path.concat(node.id);
        if (node.sym !== null) { codes.set(node.sym, prefix); paths.set(node.sym, here); return; }
        walk(node.left, prefix + '0', here);
        walk(node.right, prefix + '1', here);
      })(tree, '', []);
    }

    const bits = symbols.map((s) => codes.get(s)).join('');
    const separator = mode === 'words' ? ' ' : '';
    const original = symbols.join(separator);
    const distinct = counts.size;
    const fixedBitsPerSymbol = distinct <= 1 ? 1 : Math.ceil(Math.log2(distinct));
    const characters = Array.from(original).length;
    return {
      mode, simplify, text, symbols, separator, original, counts, leaves, steps, tree, codes, paths, bits, singleSymbol,
      stats: {
        symbols: symbols.length,
        distinct,
        characters,
        asciiBits: characters * 8,
        fixedBitsPerSymbol,
        fixedBits: symbols.length * fixedBitsPerSymbol,
        huffmanBits: bits.length,
        averageBits: symbols.length ? bits.length / symbols.length : 0,
      },
    };
  }

  function decode(tree, bits, separator) {
    const out = [];
    if (!tree) return '';
    if (tree.sym !== null) return Array(bits.length).fill(tree.sym).join(separator || '');
    let node = tree;
    for (const b of bits) {
      node = b === '0' ? node.left : node.right;
      if (!node) throw new Error('Invalid bit pattern');
      if (node.sym !== null) { out.push(node.sym); node = tree; }
    }
    if (node !== tree) throw new Error('The bits end part-way through a symbol');
    return out.join(separator || '');
  }

  // The Python program puts a 1 in front of the bits (so leading zeros aren't lost) and turns
  // them into one whole number.
  function asNumber(bits) {
    if (typeof BigInt === 'undefined') return '';
    return BigInt('0b1' + bits).toString();
  }

  // Where each node goes in the drawing, the same way the turtle program draws it: the root on
  // the left, leaves in a column ordered by their codes, x = depth, and each other node halfway
  // between the first and last leaf below it. Several trees (while building) are stacked.
  function layout(nodes) {
    const pos = new Map();
    let row = 0, maxDepth = 0;
    function place(node, depth) {
      maxDepth = Math.max(maxDepth, depth);
      if (node.sym !== null) { pos.set(node.id, { x: depth, y: row, first: row, last: row }); row++; return pos.get(node.id); }
      const a = place(node.left, depth + 1), b = place(node.right, depth + 1);
      const p = { x: depth, first: a.first, last: b.last };
      p.y = (p.first + p.last) / 2;
      pos.set(node.id, p);
      return p;
    }
    nodes.forEach((n, i) => { if (i) row += 0.6; place(n, 0); });
    return { pos, rows: row, maxDepth };
  }

  // How a symbol is shown in tables and the tree.
  function label(sym) {
    if (sym === ' ') return '␣';
    if (sym === '\n') return '↵';
    if (sym === '\t') return '⇥';
    return sym;
  }
  function describe(sym) {
    if (sym === ' ') return 'space';
    if (sym === '\n') return 'new line';
    if (sym === '\t') return 'tab';
    return '';
  }

  // Traditional songs that are out of copyright. Students can paste in their own favourites.
  const EXAMPLES = [
    { name: 'Never Gonna Give You Up', text: "WE'RE NO STRANGERS TO LOVE YOU KNOW THE RULES AND SO DO I A FULL COMMITMENT'S WHAT I'M THINKING OF YOU WOULDN'T GET THIS FROM ANY OTHER GUY I JUST WANNA TELL YOU HOW I'M FEELING GOTTA MAKE YOU UNDERSTAND NEVER GONNA GIVE YOU UP NEVER GONNA LET YOU DOWN NEVER GONNA RUN AROUND AND DESERT YOU NEVER GONNA MAKE YOU CRY NEVER GONNA SAY GOODBYE NEVER GONNA TELL A LIE AND HURT YOU WE'VE KNOWN EACH OTHER FOR SO LONG YOUR HEART'S BEEN ACHING BUT YOU'RE TOO SHY TO SAY IT INSIDE WE BOTH KNOW WHAT'S BEEN GOING ON WE KNOW THE GAME AND WE'RE GONNA PLAY IT AND IF YOU ASK ME HOW I'M FEELING DON'T TELL ME YOU'RE TOO BLIND TO SEE NEVER GONNA GIVE YOU UP NEVER GONNA LET YOU DOWN NEVER GONNA RUN AROUND AND DESERT YOU NEVER GONNA MAKE YOU CRY NEVER GONNA SAY GOODBYE NEVER GONNA TELL A LIE AND HURT YOU NEVER GONNA GIVE YOU UP NEVER GONNA LET YOU DOWN NEVER GONNA RUN AROUND AND DESERT YOU NEVER GONNA MAKE YOU CRY NEVER GONNA SAY GOODBYE NEVER GONNA TELL A LIE AND HURT YOU OOH GIVE YOU UP OOH GIVE YOU UP OOH NEVER GONNA GIVE NEVER GONNA GIVE GIVE YOU UP OOH NEVER GONNA GIVE NEVER GONNA GIVE GIVE YOU UP WE'VE KNOW EACH OTHER FOR SO LONG YOUR HEART'S BEEN ACHING BUT YOU'RE TOO SHY TO SAY IT INSIDE WE BOTH KNOW WHAT'S BEEN GOING ON WE KNOW THE GAME AND WE'RE GONNA PLAY IT I JUST WANNA TELL YOU HOW I'M FEELING GOTTA MAKE YOU UNDERSTAND NEVER GONNA GIVE YOU UP NEVER GONNA LET YOU DOWN NEVER GONNA RUN AROUND AND DESERT YOU NEVER GONNA MAKE YOU CRY NEVER GONNA SAY GOODBYE NEVER GONNA TELL A LIE AND HURT YOU NEVER GONNA GIVE YOU UP NEVER GONNA LET YOU DOWN NEVER GONNA RUN AROUND AND DESERT YOU NEVER GONNA MAKE YOU CRY NEVER GONNA SAY GOODBYE NEVER GONNA TELL A LIE AND HURT YOU NEVER GONNA GIVE YOU UP NEVER GONNA LET YOU DOWN NEVER GONNA RUN AROUND AND DESERT YOU NEVER GONNA MAKE YOU CRY NEVER GONNA SAY GOODBYE NEVER GONNA TELL A LIE AND HURT YOU" },
    { name: 'Song 2', text: "WOO HOO WOO HOO WOO HOO WOO HOO I GOT MY HEAD CHECKED BY A JUMBO JET IT WASN'T EASY BUT NOTHING IS NO WOO HOO WHEN I FEEL HEAVY METAL WOO HOO AND I'M PINS AND I'M NEEDLES WOO HOO WELL I LIE AND I'M EASY ALL OF THE TIME BUT I'M NEVER SURE WHY I NEED YOU PLEASED TO MEET YOU I GOT MY HEAD DONE WHEN I WAS YOUNG IT'S NOT MY PROBLEM IT'S NOT MY PROBLEM WOO HOO WHEN I FEEL HEAVY METAL WOO HOO AND I'M PINS AND I'M NEEDLES WOO HOO WELL I LIE AND I'M EASY ALL OF THE TIME BUT I'M NEVER SURE WHY I NEED YOU PLEASED TO MEET YOU YEAH YEAH YEAH YEAH YEAH YEAH OH YEAH" },
	{ name: 'What Does the Fox Say?', text: "DOG GOES WOOF CAT GOES MEOW BIRD GOES TWEET AND MOUSE GOES SQUEEK COW GOES MOO FROG GOES CROAK AND THE ELEPHANT GOES TOOT DUCKS SAY QUACK AND FISH GO BLUB AND THE SEAL GOES OW OW OW BUT THERE'S ONE SOUND THAT NO ONE KNOWS WHAT DOES THE FOX SAY RING DING DING DING DINGERINGEDING GERING DING DING DING DINGERINGEDING GERING DING DING DING DINGERINGEDING WHAT THE FOX SAY WA PA PA PA PA PA POW WA PA PA PA PA PA POW WA PA PA PA PA PA POW WHAT THE FOX SAY HATEE HATEE HATEE HO HATEE HATEE HATEE HO HATEE HATEE HATEE HO WHAT THE FOX SAY JOFF TCHOFF TCHOFFO TCHOFFO TCHOFF TCHOFF TCHOFF TCHOFFO TCHOFFO TCHOFF JOFF TCHOFF TCHOFFO TCHOFFO TCHOFF WHAT THE FOX SAY BIG BLUE EYES POINTY NOSE CHASING MICE AND DIGGING HOLES TINY PAWS UP THE HILL SUDDENLY YOU'RE STANDING STILL YOUR FUR IS RED SO BEAUTIFUL LIKE AN ANGEL IN DISGUISE BUT IF YOU MEET A FRIENDLY HORSE WILL YOU COMMUNICATE BY MORSE MORSE MORSE HOW WILL YOU SPEAK TO THAT HORSE HORSE HORSE WHAT DOES THE FOX SAY JACHA CHACHA CHACHA CHOW CHACHA CHACHA CHACHA CHOW CHACHA CHACHA CHACHA CHOW WHAT THE FOX SAY FRAKA KAKA KAKA KAKA KOW FRAKA KAKA KAKA KAKA KOW FRAKA KAKA KAKA KAKA KOW WHAT THE FOX SAY A HEE AHEE HA HEE A HEE AHEE HA HEE A HEE AHEE HA HEE WHAT THE FOX SAY A OO OO OO OOO WOO OO OO OOO WHAT DOES THE FOX SAY THE SECRET OF THE FOX ANCIENT MYSTERY SOMEWHERE DEEP IN THE WOODS I KNOW YOU'RE HIDING WHAT IS YOUR SOUND WILL WE EVER KNOW WILL ALWAYS BE A MYSTERY WHAT DO YOU SAY YOU'RE MY GUARDIAN ANGEL HIDING IN THE WOODS WHAT IS YOUR SOUND WA WA WAY DO WUB WID BID DUM WAY DO WA WA WAY DO WILL WE EVER KNOW  BAY BUDABUD DUM BAM I WANT TO MAMA DUM DAY DO I WANT TO I WANT TO KNOW ABAY BA DA BUM BUM BAY DO"},
	{ name: "Harder, Better, Faster, Stronger", text: "WORK IT MAKE IT DO IT MAKES US HARDER BETTER FASTER STRONGER MORE THAN HOUR OUR NEVER EVER AFTER WORK IS OVER WORK IT MAKE IT DO IT MAKES US HARDER BETTER FASTER STRONGER WORK IT HARDER MAKE IT BETTER DO IT FASTER MAKES US STRONGER MORE THAN EVER HOUR AFTER HOUR WORK IS NEVER OVER WORK IT HARDER MAKE IT BETTER DO IT FASTER MAKES US STRONGER MORE THAN EVER HOUR AFTER HOUR WORK IS NEVER OVER WORK IT HARDER MAKE IT BETTER DO IT FASTER MAKES US STRONGER MORE THAN EVER HOUR AFTER HOUR WORK IS NEVER OVER WORK IT HARDER MAKE IT BETTER DO IT FASTER MAKES US STRONGER MORE THAN EVER HOUR AFTER HOUR WORK IS NEVER OVER WORK IT HARDER MAKE IT BETTER DO IT FASTER MAKES US STRONGER MORE THAN EVER HOUR AFTER HOUR WORK IS NEVER OVER WORK IT HARDER MAKE IT BETTER DO IT FASTER MAKES US MORE THAN EVER HOUR AFTER HOUR WORK IS NEVER OVER WORK IT HARDER MAKE IT BETTER DO IT FASTER MAKES US STRONGER MORE THAN EVER HOUR AFTER HOUR WORK IS NEVER OVER WORK IT HARDER MAKE IT DO IT FASTER MAKES US MORE THAN EVER HOUR AFTER HOUR WORK IS NEVER OVER WORK IT HARDER MAKE IT BETTER DO IT FASTER MAKES US STRONGER MORE THAN EVER HOUR AFTER OUR WORK IS NEVER OVER WORK IT MAKE IT BETTER DO IT FASTER MAKES US STRONGER MORE THAN EVER HOUR AFTER OUR WORK IS NEVER OVER WORK IT HARDER MAKE IT BETTER DO IT FASTER MAKES US STRONGER MORE THAN EVER HOUR AFTER OUR WORK IS NEVER OVER WORK IT HARDER MAKE IT BETTER DO IT FASTER MAKES US STRONGER MORE THAN EVER HOUR AFTER OUR WORK IS NEVER OVER WORK IT HARDER DO IT FASTER MORE THAN EVER OUR WORK IS NEVER OVER WORK IT HARDER MAKE IT BETTER DO IT FASTER MAKES US STRONGER MORE THAN EVER HOUR AFTER HOUR WORK IS NEVER OVER"},
	{ name: "Around the World", text: "AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD AROUND THE WORLD" },
	{ name: "Rock Robot", text: "ROCK ROBOT ROCK ROCK ROBOT ROCK ROCK ROBOT ROCK ROCK ROBOT ROCK ROCK ROBOT ROCK ROCK ROBOT ROCK ROCK ROBOT ROCK ROCK ROBOT ROCK ROCK ROBOT ROCK ROCK ROBOT ROCK ROCK ROBOT ROCK ROCK ROBOT ROCK ROCK ROBOT ROCK ROCK ROBOT ROCK ROCK ROBOT ROCK ROCK ROBOT ROCK ROCK ROBOT ROCK ROCK ROBOT ROCK ROCK ROBOT ROCK ROCK ROBOT ROCK ROCK ROBOT ROCK ROCK ROBOT ROCK ROCK ROBOT ROCK ROCK ROBOT ROCK ROCK ROBOT ROCK ROCK ROBOT ROCK ROCK ROBOT ROCK ROCK ROBOT ROCK ROCK ROBOT ROCK ROCK ROBOT ROCK ROCK ROBOT ROCK ROCK ROBOT ROCK ROCK ROBOT ROCK ROCK ROBOT ROCK ROCK ROBOT ROCK ROCK ROBOT ROCK ROCK ROBOT ROCK ROCK ROBOT ROCK ROCK ROBOT ROCK ROCK ROBOT ROCK ROCK ROBOT ROCK ROCK ROBOT ROCK ROCK ROBOT ROCK ROCK ROBOT ROCK ROCK ROBOT ROCK ROCK ROBOT ROCK ROCK ROBOT ROCK ROCK ROBOT ROCK ROCK ROBOT ROCK ROCK ROBOT ROCK ROCK ROBOT ROCK ROCK ROBOT ROCK"}, 
	{ name: 'Twinkle, Twinkle, Little Star', text: 'Twinkle, twinkle, little star,\nHow I wonder what you are!\nUp above the world so high,\nLike a diamond in the sky.\nTwinkle, twinkle, little star,\nHow I wonder what you are!' },
    { name: 'Row, Row, Row Your Boat', text: 'Row, row, row your boat,\nGently down the stream.\nMerrily, merrily, merrily, merrily,\nLife is but a dream.\nRow, row, row your boat,\nGently down the stream.\nMerrily, merrily, merrily, merrily,\nLife is but a dream.' },
    { name: 'Old MacDonald Had a Farm', text: 'Old MacDonald had a farm, E-I-E-I-O,\nAnd on that farm he had a cow, E-I-E-I-O,\nWith a moo moo here and a moo moo there,\nHere a moo, there a moo, everywhere a moo moo,\nOld MacDonald had a farm, E-I-E-I-O.' },
    { name: 'Mary Had a Little Lamb', text: 'Mary had a little lamb,\nLittle lamb, little lamb,\nMary had a little lamb,\nIts fleece was white as snow.' },
    { name: 'Ten Green Bottles', text: "Ten green bottles hanging on the wall,\nTen green bottles hanging on the wall,\nAnd if one green bottle should accidentally fall,\nThere'll be nine green bottles hanging on the wall." },
    { name: 'A secret message (one letter at a time)', text: 'T H I S SPACE M E S S A G E SPACE H A S SPACE B E E N SPACE C O M P R E S S E D !', simplify: false },
  ];

  const HUFF = { build, decode, asNumber, layout, label, describe, compareChars, simplifyText, EXAMPLES };
  root.HUFF = HUFF;
  if (typeof module !== 'undefined' && module.exports) module.exports = HUFF;
})(typeof globalThis !== 'undefined' ? globalThis : this);
