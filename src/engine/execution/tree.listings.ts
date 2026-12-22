import { makeListing } from "./listing";

const BST_COMMON_JS = `
class Node {
  constructor(value) {
    this.value = value;
    this.left = null;
    this.right = null;
  }
}
`;

export const BST_LISTING = makeListing({
  pseudocode: `
class BST
  root ← null                        // @init
  procedure insert(v)
    if root = null then root ← new Node(v) and stop     // @ins-root
    cur ← root
    loop
      if v = cur.value then stop                        // @ins-dup
      go ← left if v < cur.value else right             // @ins-compare
      if cur.go = null then
        cur.go ← new Node(v) and stop                   // @ins-left,ins-right
      cur ← cur.go
  procedure search(v)
    cur ← root
    while cur ≠ null do
      if v = cur.value then return true                 // @s-compare,s-found
      cur ← left or right child by comparing v
    return false                                        // @s-miss
  procedure delete(node, v)
    if node = null then return null                     // @del-miss
    if v < node.value then node.left ← delete(node.left, v)    // @del-compare
    else if v > node.value then node.right ← delete(node.right, v)
    else
      if node has no children then return null          // @del-leaf
      if node has one child then return that child      // @del-one
      s ← smallest node in node.right                   // @del-succ
      node.value ← s.value                              // @del-two
      node.right ← delete(node.right, s.value)
    return node                                         // @del-done
  procedure inorder(node)
    inorder(node.left)                                  // @in-left
    visit node                                          // @in-visit
    inorder(node.right)                                 // @in-right
  procedure preorder(node)
    visit node                                          // @pre-visit
    preorder(node.left)                                 // @pre-left
    preorder(node.right)                                // @pre-right
  procedure postorder(node)
    postorder(node.left)                                // @post-left
    postorder(node.right)                               // @post-right
    visit node                                          // @post-visit
  procedure bfs()
    queue ← [root]                                      // @bfs-init
    while queue not empty do
      node ← dequeue(queue)                             // @bfs-dequeue
      visit node                                        // @bfs-visit
      enqueue the children of node                      // @bfs-enqueue
  // each traversal ends by reporting its output        // @in-done,pre-done,post-done,bfs-done`,
  javascript: `${BST_COMMON_JS}
class BST {
  constructor() {
    this.root = null; // @init
  }

  insert(value) {
    if (this.root === null) { this.root = new Node(value); return; } // @ins-root
    let cur = this.root;
    while (true) {
      if (value === cur.value) return; // @ins-dup
      const dir = value < cur.value ? "left" : "right"; // @ins-compare
      if (cur[dir] === null) { cur[dir] = new Node(value); return; } // @ins-left,ins-right
      cur = cur[dir];
    }
  }

  search(value) {
    let cur = this.root;
    while (cur !== null) {
      if (value === cur.value) return true; // @s-compare,s-found
      cur = value < cur.value ? cur.left : cur.right;
    }
    return false; // @s-miss
  }

  delete(value) {
    this.root = this._delete(this.root, value);
  }

  _delete(node, value) {
    if (node === null) return null; // @del-miss
    if (value < node.value) node.left = this._delete(node.left, value); // @del-compare
    else if (value > node.value) node.right = this._delete(node.right, value);
    else {
      if (node.left === null && node.right === null) return null; // @del-leaf
      if (node.left === null) return node.right; // @del-one
      if (node.right === null) return node.left;
      let succ = node.right;
      while (succ.left !== null) succ = succ.left; // @del-succ
      node.value = succ.value; // @del-two
      node.right = this._delete(node.right, succ.value);
    }
    return node; // @del-done
  }

  inorder(node = this.root, out = []) {
    if (node === null) return out;
    this.inorder(node.left, out); // @in-left
    out.push(node.value); // @in-visit
    this.inorder(node.right, out); // @in-right
    return out; // @in-done
  }

  preorder(node = this.root, out = []) {
    if (node === null) return out;
    out.push(node.value); // @pre-visit
    this.preorder(node.left, out); // @pre-left
    this.preorder(node.right, out); // @pre-right
    return out; // @pre-done
  }

  postorder(node = this.root, out = []) {
    if (node === null) return out;
    this.postorder(node.left, out); // @post-left
    this.postorder(node.right, out); // @post-right
    out.push(node.value); // @post-visit
    return out; // @post-done
  }

  bfs() {
    const out = [];
    const queue = this.root ? [this.root] : []; // @bfs-init
    while (queue.length) {
      const node = queue.shift(); // @bfs-dequeue
      out.push(node.value); // @bfs-visit
      if (node.left) queue.push(node.left); // @bfs-enqueue
      if (node.right) queue.push(node.right);
    }
    return out; // @bfs-done
  }
}`,
  python: `
class Node:
    def __init__(self, value):
        self.value = value
        self.left = None
        self.right = None


class BST:
    def __init__(self):
        self.root = None  # @init

    def insert(self, value):
        if self.root is None:  # @ins-root
            self.root = Node(value)
            return
        cur = self.root
        while True:
            if value == cur.value:  # @ins-dup
                return
            side = "left" if value < cur.value else "right"  # @ins-compare
            if getattr(cur, side) is None:  # @ins-left,ins-right
                setattr(cur, side, Node(value))
                return
            cur = getattr(cur, side)

    def search(self, value):
        cur = self.root
        while cur is not None:
            if value == cur.value:  # @s-compare,s-found
                return True
            cur = cur.left if value < cur.value else cur.right
        return False  # @s-miss

    def delete(self, value):
        self.root = self._delete(self.root, value)

    def _delete(self, node, value):
        if node is None:  # @del-miss
            return None
        if value < node.value:  # @del-compare
            node.left = self._delete(node.left, value)
        elif value > node.value:
            node.right = self._delete(node.right, value)
        else:
            if node.left is None and node.right is None:  # @del-leaf
                return None
            if node.left is None:  # @del-one
                return node.right
            if node.right is None:
                return node.left
            succ = node.right
            while succ.left is not None:  # @del-succ
                succ = succ.left
            node.value = succ.value  # @del-two
            node.right = self._delete(node.right, succ.value)
        return node  # @del-done

    def inorder(self, node="root", out=None):
        node = self.root if node == "root" else node
        out = [] if out is None else out
        if node is None:
            return out
        self.inorder(node.left, out)  # @in-left
        out.append(node.value)  # @in-visit
        self.inorder(node.right, out)  # @in-right
        return out  # @in-done

    def preorder(self, node="root", out=None):
        node = self.root if node == "root" else node
        out = [] if out is None else out
        if node is None:
            return out
        out.append(node.value)  # @pre-visit
        self.preorder(node.left, out)  # @pre-left
        self.preorder(node.right, out)  # @pre-right
        return out  # @pre-done

    def postorder(self, node="root", out=None):
        node = self.root if node == "root" else node
        out = [] if out is None else out
        if node is None:
            return out
        self.postorder(node.left, out)  # @post-left
        self.postorder(node.right, out)  # @post-right
        out.append(node.value)  # @post-visit
        return out  # @post-done

    def bfs(self):
        out = []
        queue = [self.root] if self.root else []  # @bfs-init
        while queue:
            node = queue.pop(0)  # @bfs-dequeue
            out.append(node.value)  # @bfs-visit
            if node.left:  # @bfs-enqueue
                queue.append(node.left)
            if node.right:
                queue.append(node.right)
        return out  # @bfs-done`,
});

export const AVL_LISTING = makeListing({
  pseudocode: `
procedure Insert(node, v)
  if node = null then return new Node(v)                    // @avl-place
  if v < node.value then node.left ← Insert(node.left, v)   // @avl-compare
  else if v > node.value then node.right ← Insert(node.right, v)
  else return node                                          // @avl-dup
  node.height ← 1 + max(height(left), height(right))        // @avl-update
  b ← height(left) − height(right)
  if b > 1 and v < left.value then return RotateRight(node)       // @avl-ll
  if b < −1 and v > right.value then return RotateLeft(node)      // @avl-rr
  if b > 1 and v > left.value then                                // @avl-lr
    node.left ← RotateLeft(node.left); return RotateRight(node)
  if b < −1 and v < right.value then                              // @avl-rl
    node.right ← RotateRight(node.right); return RotateLeft(node)
  return node                                               // @avl-done
procedure RotateRight(y)
  x ← y.left                                                // @rot-right
  y.left ← x.right; x.right ← y
  update heights of y then x; return x
procedure RotateLeft(x)
  y ← x.right                                               // @rot-left
  x.right ← y.left; y.left ← x
  update heights of x then y; return y
// an empty tree is the start state                         // @init
// searches and traversals work exactly as in a BST          // @s-compare,s-found,s-miss,in-left,in-visit,in-right,in-done,pre-visit,pre-left,pre-right,pre-done,post-left,post-right,post-visit,post-done,bfs-init,bfs-dequeue,bfs-visit,bfs-enqueue,bfs-done`,
  javascript: `
class AVLNode {
  constructor(value) {
    this.value = value;
    this.left = null;
    this.right = null;
    this.height = 1;
  }
}

const h = (n) => (n ? n.height : 0); // @init
const update = (n) => { n.height = 1 + Math.max(h(n.left), h(n.right)); };
const balance = (n) => h(n.left) - h(n.right);

function rotateRight(y) {
  const x = y.left; // @rot-right
  y.left = x.right;
  x.right = y;
  update(y);
  update(x);
  return x;
}

function rotateLeft(x) {
  const y = x.right; // @rot-left
  x.right = y.left;
  y.left = x;
  update(x);
  update(y);
  return y;
}

function insert(node, value) {
  if (node === null) return new AVLNode(value); // @avl-place
  if (value < node.value) node.left = insert(node.left, value); // @avl-compare
  else if (value > node.value) node.right = insert(node.right, value);
  else return node; // @avl-dup
  update(node); // @avl-update
  const b = balance(node);
  if (b > 1 && value < node.left.value) return rotateRight(node); // @avl-ll
  if (b < -1 && value > node.right.value) return rotateLeft(node); // @avl-rr
  if (b > 1 && value > node.left.value) { // @avl-lr
    node.left = rotateLeft(node.left);
    return rotateRight(node);
  }
  if (b < -1 && value < node.right.value) { // @avl-rl
    node.right = rotateRight(node.right);
    return rotateLeft(node);
  }
  return node; // @avl-done
}

// Searching and traversing an AVL tree is identical to a BST. // @s-compare,s-found,s-miss,in-left,in-visit,in-right,in-done,pre-visit,pre-left,pre-right,pre-done,post-left,post-right,post-visit,post-done,bfs-init,bfs-dequeue,bfs-visit,bfs-enqueue,bfs-done`,
  python: `
class AVLNode:
    def __init__(self, value):
        self.value = value
        self.left = None
        self.right = None
        self.height = 1


def h(n):  # @init
    return n.height if n else 0


def update(n):
    n.height = 1 + max(h(n.left), h(n.right))


def balance(n):
    return h(n.left) - h(n.right)


def rotate_right(y):
    x = y.left  # @rot-right
    y.left = x.right
    x.right = y
    update(y)
    update(x)
    return x


def rotate_left(x):
    y = x.right  # @rot-left
    x.right = y.left
    y.left = x
    update(x)
    update(y)
    return y


def insert(node, value):
    if node is None:  # @avl-place
        return AVLNode(value)
    if value < node.value:  # @avl-compare
        node.left = insert(node.left, value)
    elif value > node.value:
        node.right = insert(node.right, value)
    else:  # @avl-dup
        return node
    update(node)  # @avl-update
    b = balance(node)
    if b > 1 and value < node.left.value:  # @avl-ll
        return rotate_right(node)
    if b < -1 and value > node.right.value:  # @avl-rr
        return rotate_left(node)
    if b > 1 and value > node.left.value:  # @avl-lr
        node.left = rotate_left(node.left)
        return rotate_right(node)
    if b < -1 and value < node.right.value:  # @avl-rl
        node.right = rotate_right(node.right)
        return rotate_left(node)
    return node  # @avl-done


# Searching and traversing an AVL tree is identical to a BST.  # @s-compare,s-found,s-miss,in-left,in-visit,in-right,in-done,pre-visit,pre-left,pre-right,pre-done,post-left,post-right,post-visit,post-done,bfs-init,bfs-dequeue,bfs-visit,bfs-enqueue,bfs-done`,
});

export const HEAP_TREE_LISTING = makeListing({
  pseudocode: `
class MaxHeap
  a ← empty array                    // @init
  procedure insert(x)
    append x to a                    // @ins-place
    i ← last index
    while i > 0 do
      p ← ⌊(i − 1) / 2⌋
      if a[p] ≥ a[i] then stop       // @up-compare
      swap a[p] and a[i]             // @up-swap
      i ← p
  procedure extract()
    if a is empty then return null   // @ext-empty
    top ← a[0]                       // @ext-top
    last ← remove the last item
    if a not empty then a[0] ← last  // @ext-move
      i ← 0
      loop
        big ← i                      // @down-start
        if left child > a[big] then big ← left      // @down-left
        if right child > a[big] then big ← right    // @down-right
        if big = i then stop         // @down-done
        swap a[i] and a[big]         // @down-swap
        i ← big
    return top`,
  javascript: `
class MaxHeap {
  constructor() {
    this.a = []; // @init
  }

  insert(x) {
    this.a.push(x); // @ins-place
    let i = this.a.length - 1;
    while (i > 0) {
      const p = Math.floor((i - 1) / 2);
      if (this.a[p] >= this.a[i]) break; // @up-compare
      [this.a[p], this.a[i]] = [this.a[i], this.a[p]]; // @up-swap
      i = p;
    }
  }

  extract() {
    if (this.a.length === 0) return null; // @ext-empty
    const top = this.a[0]; // @ext-top
    const last = this.a.pop();
    if (this.a.length > 0) {
      this.a[0] = last; // @ext-move
      let i = 0;
      while (true) {
        let big = i; // @down-start
        const l = 2 * i + 1, r = 2 * i + 2;
        if (l < this.a.length && this.a[l] > this.a[big]) big = l; // @down-left
        if (r < this.a.length && this.a[r] > this.a[big]) big = r; // @down-right
        if (big === i) break; // @down-done
        [this.a[i], this.a[big]] = [this.a[big], this.a[i]]; // @down-swap
        i = big;
      }
    }
    return top;
  }
}`,
  python: `
class MaxHeap:
    def __init__(self):
        self.a = []  # @init

    def insert(self, x):
        self.a.append(x)  # @ins-place
        i = len(self.a) - 1
        while i > 0:
            p = (i - 1) // 2
            if self.a[p] >= self.a[i]:  # @up-compare
                break
            self.a[p], self.a[i] = self.a[i], self.a[p]  # @up-swap
            i = p

    def extract(self):
        if not self.a:  # @ext-empty
            return None
        top = self.a[0]  # @ext-top
        last = self.a.pop()
        if self.a:
            self.a[0] = last  # @ext-move
            i = 0
            while True:
                big = i  # @down-start
                l, r = 2 * i + 1, 2 * i + 2
                if l < len(self.a) and self.a[l] > self.a[big]:  # @down-left
                    big = l
                if r < len(self.a) and self.a[r] > self.a[big]:  # @down-right
                    big = r
                if big == i:  # @down-done
                    break
                self.a[i], self.a[big] = self.a[big], self.a[i]  # @down-swap
                i = big
        return top`,
});
