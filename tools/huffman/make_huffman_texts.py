"""Make texts.json for the Huffman Coding page (https://mr-douglas.github.io/igcse-resources/huffman/).

Each text is Huffman-coded word by word (the same way as js/huffman.js), and only the tree and
the compressed bits are saved: the text itself is not stored and no titles are kept. The page
loads huffman/texts.json and shows them as Text 1, Text 2, ... in the order they were added.

To change the texts on the website, make a new texts.json and replace huffman/texts.json in the
repository with it (on GitHub: open huffman/texts.json, then "Upload files" in the huffman folder,
or drag the new file onto the huffman folder page, and commit).

Run it with no arguments to get a window: paste a text (or open .txt files), add it, repeat,
then save.

Or use it from the command line:
    python make_huffman_texts.py text1.txt text2.txt -o texts.json
    python make_huffman_texts.py all_texts.txt -o texts.json
In a .txt file, a line containing only --- starts a new text.
Add --keep-punctuation to keep capitals and punctuation (normally they are removed, so
"The" and "the," count as the same word).
"""
import argparse
import json
import re
import sys

FORMAT = "huffman-texts"
VERSION = 1


def simplify_text(text):
    """Capitals, curly apostrophes and punctuation removed, like the website does."""
    text = text.upper().replace("\u2018", "'").replace("\u2019", "'")
    return "".join(ch if (ch.isalpha() or ch.isnumeric() or ch == "'" or ch.isspace()) else " " for ch in text)


def words_of(text, simplify=True):
    return (simplify_text(text) if simplify else text).split()


def huffman_tree(words):
    """Build the tree the same way as the website.

    Words are sorted by frequency (ties stay in the order they first appear). The first two
    nodes are joined (first = 0, second = 1) and the new node goes back in before the first
    node whose frequency is not smaller. A leaf is the word itself; any other node is
    [zero_branch, one_branch].
    """
    counts = {}
    for w in words:
        counts[w] = counts.get(w, 0) + 1
    nodes = sorted(((n, w) for w, n in counts.items()), key=lambda pair: pair[0])  # stable
    while len(nodes) > 1:
        (f1, a), (f2, b) = nodes[0], nodes[1]
        merged = (f1 + f2, [a, b])
        nodes = nodes[2:]
        i = 0
        while i < len(nodes) and nodes[i][0] < merged[0]:
            i += 1
        nodes.insert(i, merged)
    return nodes[0][1]


def codes_of(tree):
    if isinstance(tree, str):
        return {tree: "0"}  # only one different word
    codes = {}

    def walk(node, prefix):
        if isinstance(node, str):
            codes[node] = prefix
        else:
            walk(node[0], prefix + "0")
            walk(node[1], prefix + "1")

    walk(tree, "")
    return codes


def decode(tree, bits):
    if isinstance(tree, str):
        return [tree] * len(bits)
    out, node = [], tree
    for b in bits:
        node = node[0] if b == "0" else node[1]
        if isinstance(node, str):
            out.append(node)
            node = tree
    if node is not tree:
        raise ValueError("the bits end part-way through a word")
    return out


def encode_text(text, simplify=True):
    """{"tree": ..., "bits": "0101..."} for one text (the text itself is not kept)."""
    words = words_of(text, simplify)
    if not words:
        raise ValueError("the text has no words")
    tree = huffman_tree(words)
    codes = codes_of(tree)
    bits = "".join(codes[w] for w in words)
    if decode(tree, bits) != words:  # make sure it decodes back to the same words
        raise ValueError("decoding check failed")
    return {"tree": tree, "bits": bits}


def texts_file(texts):
    return {"format": FORMAT, "version": VERSION, "texts": texts}


def save(texts, path):
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        json.dump(texts_file(texts), f, ensure_ascii=False, separators=(",", ":"))
        f.write("\n")


def split_texts(text):
    """A line containing only --- starts a new text."""
    parts = re.split(r"(?m)^\s*---\s*$", text)
    return [p for p in parts if p.strip()]


def describe(item):
    words = decode(item["tree"], item["bits"])
    return f"{len(words)} words, {len(set(words))} different, {len(item['bits'])} bits"


def main_cli(argv):
    parser = argparse.ArgumentParser(description="Make texts.json (Huffman trees and bits only) for the Huffman Coding page.")
    parser.add_argument("files", nargs="+", help="text files (a line with only --- starts a new text)")
    parser.add_argument("-o", "--output", default="texts.json", help="file to write (default: texts.json)")
    parser.add_argument("--keep-punctuation", action="store_true", help="keep capitals and punctuation")
    args = parser.parse_args(argv)
    texts = []
    for name in args.files:
        with open(name, encoding="utf-8-sig") as f:
            for part in split_texts(f.read()):
                texts.append(encode_text(part, not args.keep_punctuation))
                print(f"Text {len(texts)}: {describe(texts[-1])}  ({name})")
    save(texts, args.output)
    print(f"Saved {len(texts)} text{'s' if len(texts) != 1 else ''} to {args.output}")


def main_gui():
    import tkinter as tk
    from tkinter import filedialog, messagebox, ttk

    texts = []
    root = tk.Tk()
    root.title("Make texts.json (Huffman coding)")
    root.geometry("760x560")

    ttk.Label(root, text="Paste one text, then click Add text. Only the Huffman tree and bits are saved, not the text itself.",
              wraplength=720).pack(anchor="w", padx=10, pady=(10, 4))
    box = tk.Text(root, height=12, wrap="word", undo=True)
    box.pack(fill="both", expand=True, padx=10)

    simplify = tk.BooleanVar(value=True)
    row = ttk.Frame(root)
    row.pack(fill="x", padx=10, pady=6)
    ttk.Checkbutton(row, text="Ignore capitals and punctuation", variable=simplify).pack(side="left")

    listbox = tk.Listbox(root, height=8)
    status = tk.StringVar(value="No texts yet.")

    def refresh():
        listbox.delete(0, "end")
        for i, t in enumerate(texts, 1):
            listbox.insert("end", f"Text {i}: {describe(t)}")
        status.set(f"{len(texts)} text{'s' if len(texts) != 1 else ''}" if texts else "No texts yet.")

    def add(part):
        try:
            texts.append(encode_text(part, simplify.get()))
        except ValueError as e:
            messagebox.showerror("Can't add this text", str(e))
            return False
        return True

    def add_text():
        if add(box.get("1.0", "end")):
            box.delete("1.0", "end")
            refresh()

    def add_files():
        names = filedialog.askopenfilenames(title="Text files", filetypes=[("Text files", "*.txt"), ("All files", "*.*")])
        for name in names:
            with open(name, encoding="utf-8-sig") as f:
                for part in split_texts(f.read()):
                    add(part)
        refresh()

    def remove():
        for i in reversed(listbox.curselection()):
            del texts[i]
        refresh()

    def move(step):
        sel = listbox.curselection()
        if not sel:
            return
        i, j = sel[0], sel[0] + step
        if 0 <= j < len(texts):
            texts[i], texts[j] = texts[j], texts[i]
            refresh()
            listbox.selection_set(j)

    def save_file():
        if not texts:
            messagebox.showinfo("No texts", "Add at least one text first.")
            return
        name = filedialog.asksaveasfilename(title="Save texts.json", defaultextension=".json",
                                            initialfile="texts.json", filetypes=[("JSON file", "*.json")])
        if name:
            save(texts, name)
            messagebox.showinfo("Saved", f"Saved {len(texts)} texts to\n{name}\n\nReplace huffman/texts.json in the repository with this file.")

    ttk.Button(row, text="Add text", command=add_text).pack(side="right")
    ttk.Button(row, text="Add from .txt files…", command=add_files).pack(side="right", padx=6)
    listbox.pack(fill="x", padx=10)
    buttons = ttk.Frame(root)
    buttons.pack(fill="x", padx=10, pady=8)
    ttk.Label(buttons, textvariable=status).pack(side="left")
    ttk.Button(buttons, text="Save texts.json…", command=save_file).pack(side="right")
    ttk.Button(buttons, text="Remove", command=remove).pack(side="right", padx=6)
    ttk.Button(buttons, text="Move down", command=lambda: move(1)).pack(side="right")
    ttk.Button(buttons, text="Move up", command=lambda: move(-1)).pack(side="right", padx=6)
    root.mainloop()


if __name__ == "__main__":
    if len(sys.argv) > 1:
        main_cli(sys.argv[1:])
    else:
        main_gui()
