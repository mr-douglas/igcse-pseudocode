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

Paste some text (song lyrics work well) to see:

- each character's frequency, Huffman code and the number of bits it uses;
- the size as ASCII, as a fixed-length code and as Huffman code;
- the Huffman tree being built step by step (hover over a character to see its path);
- the compressed bits, and a check that decoding them gives back the original text.

It follows the same steps as the Python program [`huffman/huffman_coding.py`](huffman/huffman_coding.py),
which students can download from the page. `test/huffman.js` runs that program and checks that every
character gets exactly the same code.

## Files

- `index.html` – the list of tools; `style.css` – shared styles
- `pseudocode/index.html` – the converter page
- `js/expr.js` – expression tokeniser, parser and printers
- `js/pseudo.js` – pseudocode reader/writer
- `js/python.js` – Python reader/writer
- `js/convert.js` – type inference and the two conversions
- `js/examples.js` – examples based on the syllabus guide
- `js/app.js` – converter page behaviour
- `huffman/index.html`, `js/huffman.js` (the algorithm), `js/huffman-app.js` (page behaviour), `huffman/huffman_coding.py` (the original Python program)
- `test/` – `node test/run.js` converts every example both ways, checks round trips and runs the generated Python; `node test/fuzz.js` converts every prefix of every example (as if being typed); `node test/huffman.js` compares the Huffman tool with the Python program; `test/browser.cjs` is the Chromium check used in CI.

Pushing to `main` runs the tests and publishes the site to the `gh-pages` branch. Pull requests run the tests without publishing.
