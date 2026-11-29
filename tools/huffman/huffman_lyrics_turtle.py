import turtle
offset = -700

class Node:
    def __init__(self, character, frequency, left, right):
        self.character = character
        self.frequency = frequency
        self.left = left
        self.right = right

    def __str__(self):
        output = "-"
        if self.character is not None:
            output = output + self.character + " " + str(self.getFreq())
        if self.left is not None:
            output = output + "\n" + str(self.left)
        if self.right is not None:
            output = output + "\n" + str(self.right)
        return output

    def getFreq(self):
        if self.frequency == 0:
            return self.left.getFreq() + self.right.getFreq()
        else:
            return self.frequency

    def getChar(self):
        if self.character is not None:
            return self.character
        else:
            return None

    def hasLeft(self):
        if self.left is not None:
            return True
        else:
            return False

    def hasRight(self):
        if self.right is not None:
            return True
        else:
            return False

def huffman_coding(node, prefix, mappings):
    character = node.getChar()
    if character is not None:
        mappings[character] = prefix
    else:
        if node.hasLeft():
            mappings = huffman_coding(node.left, prefix + "0", mappings)
        if node.hasRight():
            mappings = huffman_coding(node.right, prefix + "1", mappings)
    return mappings

# Songs to compress. These are traditional (public domain) songs; add your own
# favourite lyrics to the list, in capitals with single spaces between the words.
LYRICS = []
LYRICS.append("TWINKLE TWINKLE LITTLE STAR HOW I WONDER WHAT YOU ARE UP ABOVE THE WORLD SO HIGH LIKE A DIAMOND IN THE SKY TWINKLE TWINKLE LITTLE STAR HOW I WONDER WHAT YOU ARE")
LYRICS.append("ROW ROW ROW YOUR BOAT GENTLY DOWN THE STREAM MERRILY MERRILY MERRILY MERRILY LIFE IS BUT A DREAM ROW ROW ROW YOUR BOAT GENTLY DOWN THE STREAM MERRILY MERRILY MERRILY MERRILY LIFE IS BUT A DREAM")
LYRICS.append("OLD MACDONALD HAD A FARM E I E I O AND ON THAT FARM HE HAD A COW E I E I O WITH A MOO MOO HERE AND A MOO MOO THERE HERE A MOO THERE A MOO EVERYWHERE A MOO MOO OLD MACDONALD HAD A FARM E I E I O")
LYRICS.append("MARY HAD A LITTLE LAMB LITTLE LAMB LITTLE LAMB MARY HAD A LITTLE LAMB ITS FLEECE WAS WHITE AS SNOW")
LYRICS.append("TEN GREEN BOTTLES HANGING ON THE WALL TEN GREEN BOTTLES HANGING ON THE WALL AND IF ONE GREEN BOTTLE SHOULD ACCIDENTALLY FALL THERE'LL BE NINE GREEN BOTTLES HANGING ON THE WALL")
LYRICS.append("T H I S SPACE M E S S A G E SPACE H A S SPACE B E E N SPACE C O M P R E S S E D !")

def main(choice):

    #Compressing

    lyrics = LYRICS
    orig_lyrics = lyrics[choice - 1]
    sorted_lyrics = orig_lyrics.split(" ")
    lyrictionary = {}
    for i in sorted_lyrics:
        if i in lyrictionary:
            lyrictionary[i] = lyrictionary[i] + 1
        else:
            lyrictionary[i] = 1
    freq_sorted_lyrics = list(lyrictionary.items())
    freq_sorted_lyrics.sort(key=lambda tup: tup[1])
    unattachedNodes = []
    attachedNodes = []
    for i in freq_sorted_lyrics:
        unattachedNodes.append(Node(i[0],i[1],None,None))
    while len(unattachedNodes) > 1:
        new_node = Node(None,0,unattachedNodes[0],unattachedNodes[1])
        unattachedNodes.remove(unattachedNodes[0])
        unattachedNodes.remove(unattachedNodes[0])
        if len(unattachedNodes) == 0:
            unattachedNodes.append(new_node)
        else:
            i = 0
            while i < len(unattachedNodes) and unattachedNodes[i].getFreq() < new_node.getFreq():
                i = i + 1
            unattachedNodes.insert(i,new_node)
    tree_root = unattachedNodes[0]
    mappings = {}
    mappings = huffman_coding(tree_root, "", {})
    compression_as_string = ""

    for i in orig_lyrics.split(" "):
        compression_as_string = compression_as_string + mappings.get(i)
    #Add an extra 1 in case the first bit is a 0
    compression_as_string = "1" + compression_as_string
    print(compression_as_string)

    compressed_as_int = int(compression_as_string,2)

    print(str(compressed_as_int))
    #Remove the extra characters at the beginning and the extra 1"
    compression_as_string = bin(compressed_as_int)[3:]

    #Decompressing
    mappings_list=list(mappings.items())
    for i in range(len(mappings_list)):
        mappings_list[i] = (mappings_list[i][0],mappings_list[i][1])
#    print(mappings_list)

    currently_decrypting = ""
    decrypted = ""
    compression_as_string_copy = compression_as_string
    while len(compression_as_string) > 0:
        currently_decrypting = currently_decrypting + compression_as_string[:1]
        compression_as_string = compression_as_string[1:]
        for i in mappings_list:
            if i[1]==currently_decrypting:
                decrypted = decrypted + " " + i[0]
                currently_decrypting = ""
    print(decrypted)


    mappings_list.sort(key=lambda tup: tup[1])
    y_difference = 10
    x_difference = 40
    top_y = y_difference*len(mappings_list)/2
    max_length = 0
    turtle.penup()
    turtle.goto(offset+0,top_y+y_difference)
    turtle.pendown()
    turtle.write(compression_as_string_copy)
    for i in range(len(mappings_list)):
        if len(mappings_list[i][1])>max_length:
            max_length = len(mappings_list[i][1])
        turtle.penup()
        turtle.goto(offset+x_difference*len(mappings_list[i][1]),top_y - i*y_difference-7)
        turtle.pendown()
#        turtle.write(mappings_list[i][1]+": " +mappings_list[i][0])
        turtle.write(" " + mappings_list[i][0])
        path_copy = mappings_list[i][1]
        levels_passed = 0
    print("Max length: " + str(max_length))

    #Drawing tree
    for k in mappings_list:
        turtle.penup()
        turtle.goto(offset+0,0)
        turtle.pendown()
        num_bin_string = k[1]
        for j in range(len(num_bin_string)):
            first = -1
            last = 0
            for i in range(len(mappings_list)):
                if mappings_list[i][1][:(j+1)]==num_bin_string[:(j+1)]:
                    if first < 0:
                        first = i
                    last = i
            if first >=0:
                turtle.goto(offset+x_difference*(j+1),top_y - y_difference*(first + last)/2)
    turtle.hideturtle()
if __name__ == "__main__":
    choice = int(input("Enter a number from 1 to " + str(len(LYRICS)) + "\n"))
    turtle.speed(0)
    main(choice)
    turtle.done()
