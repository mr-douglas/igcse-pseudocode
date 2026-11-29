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

def main():
    #Get text from user
    text_to_compress = input("Gimme some text!\n")
    text_dict = {}
    #Create dictionary with frequencies of each letter
    for i in text_to_compress:
        if i in text_dict:
            text_dict[i] = text_dict[i] + 1
        else:
            text_dict[i] = 1
    print(text_dict)
    #Create a list from the dictionary (purely to sort)
    text_list = []
    for i,j in text_dict.items():
        text_list.append((j,i))
    text_list.sort()
    #Create a huffman tree
    print(text_list)
    unattachedNodes = []
    attachedNodes = []
    for i in text_list:
        unattachedNodes.append(Node(i[1],i[0],None,None))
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

    print(unattachedNodes[0].getFreq())
    #print(str(unattachedNodes[0]))
    tree_root = unattachedNodes[0]
    #create dictionary, which maps letters to their position in the huffman tree
    mappings = {}
    mappings = huffman_coding(tree_root, "", {})
    print(mappings)
    compression_as_string = ""
    for i in text_to_compress:
        compression_as_string = compression_as_string + mappings.get(i)
    print(str(len(text_to_compress)))
    print(str(len(compression_as_string)/8.0))
    print(int(compression_as_string, base=2))








main()
