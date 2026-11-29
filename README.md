# IGCSE Computer Science Resources

**https://mr-douglas.github.io/igcse-resources/**

Interactive tools for Cambridge IGCSE Computer Science (0478) students. Everything runs in the browser
(plain HTML/JS, no build step) and nothing is uploaded.

| Tool | Page |
|---|---|
| Pseudocode ⇄ Python | [`pseudocode/`](https://mr-douglas.github.io/igcse-resources/pseudocode/) |
| Huffman Coding | [`huffman/`](https://mr-douglas.github.io/igcse-resources/huffman/) |

## Pseudocode ⇄ Python

Two boxes side by side: type Cambridge IGCSE Computer Science (0478) pseudocode on the left or Python on the right, and the other box updates as you type.

It sticks to the pseudocode defined in the syllabus pseudocode guide:

- `DECLARE`, `CONSTANT`, `←`, 1D/2D `ARRAY[l:u] OF <type>`
- `INPUT`, `OUTPUT`
- arithmetic `+ - * / ^`, `DIV`, `MOD`; comparisons `= <> < <= > >=`; `AND OR NOT`
- `LENGTH`, `LCASE`, `UCASE`, `SUBSTRING`, `ROUND`, `RANDOM`
- `IF … THEN … ELSE … ENDIF`, `CASE OF … OTHERWISE … ENDCASE`
- `FOR … TO … STEP … NEXT`, `REPEAT … UNTIL`, `WHILE … DO … ENDWHILE`
- `PROCEDURE`/`CALL`, `FUNCTION … RETURNS`/`RETURN`
- `OPENFILE … FOR READ/WRITE`, `READFILE`, `WRITEFILE`, `CLOSEFILE`
- `//` comments

Python with no pseudocode equivalent is flagged rather than guessed. When Python becomes pseudocode, `DECLARE` statements, parameter types and return types are worked out from the code (type hints are used if present), `snake_case` becomes `PascalCase`, and `CAPITALS` names given one value become constants.

## Huffman Coding

The page shows a Huffman tree and some text compressed with it, chosen by number (Text 1, Text 2, ...).
Students follow the bits through the tree to decode the text. Moving the mouse over part of the bits
makes that word's bits bold (0s blue, 1s red), colours and thickens the branches they follow, and makes the
word bold.

### Changing the texts

Everything the page shows comes from one file, **`huffman/texts.json`**. It holds only each text's tree and
bits (no titles and no plain text). To change the texts, make a new `texts.json` and replace that file:

1. Run `python tools/huffman/make_huffman_texts.py` (it opens a window). Paste a text, click **Add text**,
   repeat, then **Save texts.json…**. Or from the command line:
   `python tools/huffman/make_huffman_texts.py texts.txt -o texts.json` (a line containing only `---`
   starts a new text; add `--keep-punctuation` to keep capitals and punctuation).
2. Replace `huffman/texts.json` in the repository with the new file and commit. The tests check it and the
   site updates about a minute later.

Words are counted after removing capitals and punctuation (unless `--keep-punctuation` is used); words with the
same frequency stay in the order they first appear.

`tools/huffman/` also has the original Python programs the algorithm follows (`huffman_lyrics_turtle.py`
draws the tree with turtle, `huffman_coding.py` works with characters). They are not published on the site.

## Files

- `index.html` – the list of tools; `style.css` – shared styles
- `pseudocode/index.html` – the converter page
- `js/expr.js` – expression tokeniser, parser and printers
- `js/pseudo.js` – pseudocode reader/writer
- `js/python.js` – Python reader/writer
- `js/convert.js` – type inference and the two conversions
- `js/examples.js` – examples based on the syllabus guide
- `js/app.js` – converter page behaviour
- `huffman/index.html`, `huffman/texts.json` (the texts), `js/huffman.js` (the algorithm and tree layout), `js/huffman-app.js` (page behaviour); `huffman/mystery.html` sends old links to the page
- `tools/huffman/` – `make_huffman_texts.py` (makes `texts.json`) and the original Python programs (not published)
- `test/` – `node test/run.js` converts every example both ways, checks round trips and runs the generated Python; `node test/fuzz.js` converts every prefix of every example (as if being typed); `node test/huffman.js` compares the Huffman coding with the Python programs; `node test/texts.js` checks `make_huffman_texts.py` against the website and checks `huffman/texts.json`; `test/browser.cjs` is the Chromium check used in CI.

Pushing to `main` runs the tests and publishes the site to the `gh-pages` branch. Pull requests run the tests without publishing.
