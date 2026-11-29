"""Make a songs file for the Huffman "Mystery Song" page.

Each song is Huffman-coded word by word (the same way as the website and
huffman_lyrics_turtle.py), and only the tree and the compressed bits are saved.
Students open the file on the Mystery Song page ("Open songs file") and decode it.

Run it with no arguments to get a window: paste lyrics (or open .txt files), add them as
songs, then save the songs file.

Or use it from the command line:
    python make_mystery_songs.py song1.txt song2.txt -o my_songs.json
    python make_mystery_songs.py all_songs.txt -o my_songs.json
In a .txt file, a line containing only --- starts a new song.
Add --keep-punctuation to keep capitals and punctuation (normally they are removed, so
"Never" and "never," count as the same word).
"""
import argparse
import json
import re
import sys

FORMAT = "huffman-mystery-songs"
VERSION = 1


def simplify_text(text):
    """Capitals, curly apostrophes and punctuation removed, like the website does."""
    text = text.upper().replace("\u2018", "'").replace("\u2019", "'")
    return "".join(ch if (ch.isalpha() or ch.isnumeric() or ch == "'" or ch.isspace()) else " " for ch in text)


def words_of(text, simplify=True):
    return (simplify_text(text) if simplify else text).split()


def huffman_tree(words):
    """Build the tree the same way as the website and the turtle program.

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


def encode_song(text, simplify=True):
    """{"tree": ..., "bits": "0101..."} for one song (no lyrics are kept)."""
    words = words_of(text, simplify)
    if not words:
        raise ValueError("the song has no words")
    tree = huffman_tree(words)
    codes = codes_of(tree)
    bits = "".join(codes[w] for w in words)
    if decode(tree, bits) != words:  # make sure it decodes back to the same words
        raise ValueError("decoding check failed")
    return {"tree": tree, "bits": bits}


def songs_file(songs):
    return {"format": FORMAT, "version": VERSION, "songs": songs}


def save(songs, path):
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        json.dump(songs_file(songs), f, ensure_ascii=False, separators=(",", ":"))
        f.write("\n")


def split_songs(text):
    """A line containing only --- starts a new song."""
    parts = re.split(r"(?m)^\s*---\s*$", text)
    return [p for p in parts if p.strip()]


def describe(song):
    words = decode(song["tree"], song["bits"])
    return f"{len(words)} words, {len(set(words))} different, {len(song['bits'])} bits"


def main_cli(argv):
    parser = argparse.ArgumentParser(description="Make a songs file (Huffman trees and bits only) for the Mystery Song page.")
    parser.add_argument("files", nargs="+", help="text files with lyrics (a line with only --- starts a new song)")
    parser.add_argument("-o", "--output", default="mystery_songs.json", help="songs file to write (default: mystery_songs.json)")
    parser.add_argument("--keep-punctuation", action="store_true", help="keep capitals and punctuation")
    args = parser.parse_args(argv)
    songs = []
    for name in args.files:
        with open(name, encoding="utf-8-sig") as f:
            for text in split_songs(f.read()):
                songs.append(encode_song(text, not args.keep_punctuation))
                print(f"Song {len(songs)}: {describe(songs[-1])}  ({name})")
    save(songs, args.output)
    print(f"Saved {len(songs)} song{'s' if len(songs) != 1 else ''} to {args.output}")


def main_gui():
    import tkinter as tk
    from tkinter import filedialog, messagebox, ttk

    songs = []
    root = tk.Tk()
    root.title("Make mystery songs (Huffman coding)")
    root.geometry("760x560")

    ttk.Label(root, text="Paste the lyrics of one song, then click Add song. Only the Huffman tree and bits are saved, not the lyrics.",
              wraplength=720).pack(anchor="w", padx=10, pady=(10, 4))
    text = tk.Text(root, height=12, wrap="word", undo=True)
    text.pack(fill="both", expand=True, padx=10)

    simplify = tk.BooleanVar(value=True)
    row = ttk.Frame(root)
    row.pack(fill="x", padx=10, pady=6)
    ttk.Checkbutton(row, text="Ignore capitals and punctuation", variable=simplify).pack(side="left")

    listbox = tk.Listbox(root, height=8)
    status = tk.StringVar(value="No songs yet.")

    def refresh():
        listbox.delete(0, "end")
        for i, s in enumerate(songs, 1):
            listbox.insert("end", f"Song {i}: {describe(s)}")
        status.set(f"{len(songs)} song{'s' if len(songs) != 1 else ''}" if songs else "No songs yet.")

    def add_text(lyrics):
        try:
            songs.append(encode_song(lyrics, simplify.get()))
        except ValueError as e:
            messagebox.showerror("Can't add this song", str(e))
            return False
        return True

    def add_song():
        if add_text(text.get("1.0", "end")):
            text.delete("1.0", "end")
            refresh()

    def add_files():
        names = filedialog.askopenfilenames(title="Lyrics files", filetypes=[("Text files", "*.txt"), ("All files", "*.*")])
        for name in names:
            with open(name, encoding="utf-8-sig") as f:
                for part in split_songs(f.read()):
                    add_text(part)
        refresh()

    def remove():
        for i in reversed(listbox.curselection()):
            del songs[i]
        refresh()

    def move(step):
        sel = listbox.curselection()
        if not sel:
            return
        i, j = sel[0], sel[0] + step
        if 0 <= j < len(songs):
            songs[i], songs[j] = songs[j], songs[i]
            refresh()
            listbox.selection_set(j)

    def save_file():
        if not songs:
            messagebox.showinfo("No songs", "Add at least one song first.")
            return
        name = filedialog.asksaveasfilename(title="Save songs file", defaultextension=".json",
                                            initialfile="mystery_songs.json", filetypes=[("Songs file", "*.json")])
        if name:
            save(songs, name)
            messagebox.showinfo("Saved", f"Saved {len(songs)} songs to\n{name}\n\nStudents open this file on the Mystery Song page with \"Open songs file\".")

    ttk.Button(row, text="Add song", command=add_song).pack(side="right")
    ttk.Button(row, text="Add from .txt files…", command=add_files).pack(side="right", padx=6)
    listbox.pack(fill="x", padx=10)
    buttons = ttk.Frame(root)
    buttons.pack(fill="x", padx=10, pady=8)
    ttk.Label(buttons, textvariable=status).pack(side="left")
    ttk.Button(buttons, text="Save songs file…", command=save_file).pack(side="right")
    ttk.Button(buttons, text="Remove", command=remove).pack(side="right", padx=6)
    ttk.Button(buttons, text="Move down", command=lambda: move(1)).pack(side="right")
    ttk.Button(buttons, text="Move up", command=lambda: move(-1)).pack(side="right", padx=6)
    root.mainloop()


if __name__ == "__main__":
    if len(sys.argv) > 1:
        main_cli(sys.argv[1:])
    else:
        main_gui()
