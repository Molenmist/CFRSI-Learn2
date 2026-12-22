# Original CFRSI Learn problems, part B.
import heapq
from collections import deque, defaultdict
from problem_defs_a import add, rng_for, ints, arr_input

# ---------- 12 subarray-sum-equals-k ----------
def solve_subk(s):
    t = list(map(int, s.split()))
    n, k = t[0], t[1]
    a = t[2:2 + n]
    seen = defaultdict(int)
    seen[0] = 1
    pre = cnt = 0
    for x in a:
        pre += x
        cnt += seen[pre - k]
        seen[pre] += 1
    return f"{cnt}\n"

def brute_subk(a, k):
    return sum(1 for i in range(len(a)) for j in range(i + 1, len(a) + 1) if sum(a[i:j]) == k)

def gen_subk():
    r = rng_for("subarray-sum-equals-k")
    hid = ["1 0\n0\n", "1 5\n4\n", "3 0\n0 0 0\n", "5 0\n1 -1 1 -1 1\n", "4 3\n1 2 3 0\n"]
    for n in (12, 60):
        a = ints(r, n, -5, 5)
        k = r.randint(-5, 5)
        assert solve_subk(arr_input(a, f" {k}")) == f"{brute_subk(a, k)}\n"
        hid.append(arr_input(a, f" {k}"))
    hid.append(arr_input([0] * 50000, " 0"))
    hid.append(arr_input(ints(r, 100000, -100, 100), " 17"))
    return hid

add(slug="subarray-sum-equals-k", title="Subarrays With Sum K", difficulty="MEDIUM", category="HASHING",
    tags=["hash-table", "prefix-sum", "array"],
    description="Given a list of integers (which may be negative) and a number `k`, count how many contiguous, non-empty subarrays have a sum exactly equal to `k`.",
    inputFormat="First line: `n` and `k`. Second line: `n` integers.",
    outputFormat="One integer: the number of subarrays whose sum is `k`.",
    constraints="- `1 ≤ n ≤ 10^5`\n- `-1000 ≤ a[i] ≤ 1000`\n- `-10^9 ≤ k ≤ 10^9`\n- The answer can be as large as about `n²/2`.",
    samples=["3 2\n1 1 1\n", "4 3\n1 2 3 0\n"],
    sample_notes=["The subarrays `[1,1]` at positions 0-1 and 1-2 both sum to 2.", "Three subarrays sum to 3: `[1,2]`, `[3]` and `[3,0]`."],
    hints=["Let `prefix[i]` be the sum of the first `i` elements. A subarray `(i, j]` has sum `prefix[j] - prefix[i]`.", "For each `j`, count earlier prefixes equal to `prefix[j] - k`. Store prefix counts in a map, starting with `{0: 1}`."],
    editorial="Maintain a running prefix sum and a hash map counting how many times each prefix value has occurred. At each position, add `count[prefix - k]` to the answer, then record the new prefix. Negative numbers rule out a sliding window, which is why hashing is needed.",
    time="O(n)", space="O(n)", related=["two-sum", "max-subarray-sum"],
    py="import sys\n\ndef solve(a, k):\n    # return the number of contiguous subarrays with sum k\n    return 0\n\ndata = sys.stdin.read().split()\nn, k = int(data[0]), int(data[1])\nprint(solve(list(map(int, data[2:2 + n])), k))\n",
    js="const t = require('fs').readFileSync(0, 'utf8').trim().split(/\\s+/).map(Number);\nconst n = t[0], k = t[1];\nconst a = t.slice(2, 2 + n);\n\nfunction solve(a, k) {\n  // return the number of contiguous subarrays with sum k\n  return 0;\n}\n\nconsole.log(String(solve(a, k)));\n",
    solve=solve_subk, hidden=gen_subk)

# ---------- tree helpers ----------
def build_tree(tokens):
    nodes = [None if x == "null" else {"v": int(x), "l": None, "r": None} for x in tokens]
    q = deque([nodes[0]])
    i = 1
    while q and i < len(nodes):
        cur = q.popleft()
        for side in ("l", "r"):
            if i < len(nodes):
                cur[side] = nodes[i]
                if nodes[i] is not None:
                    q.append(nodes[i])
                i += 1
    return nodes[0]

def tree_input(tokens):
    return f"{len(tokens)}\n" + " ".join(map(str, tokens)) + "\n"

def random_tree_tokens(r, n_nodes, lo, hi, bst=False):
    """Level-order tokens for a random tree with n_nodes real nodes. If bst, values obey BST order."""
    # build shape by random insertion into a binary tree
    root = {"l": None, "r": None}
    all_nodes = [root]
    for _ in range(n_nodes - 1):
        while True:
            p = r.choice(all_nodes)
            side = r.choice("lr")
            if p[side] is None:
                node = {"l": None, "r": None}
                p[side] = node
                all_nodes.append(node)
                break
    if bst:
        vals = sorted(r.sample(range(lo, hi), n_nodes))
        it = iter(vals)
        def inorder(nd):
            if nd is None:
                return
            inorder(nd["l"]); nd["v"] = next(it); inorder(nd["r"])
        # iterative to avoid deep recursion
        stack, nd = [], root
        while stack or nd:
            while nd:
                stack.append(nd); nd = nd["l"]
            nd = stack.pop(); nd["v"] = next(it); nd = nd["r"]
    else:
        for nd in all_nodes:
            nd["v"] = r.randint(lo, hi)
    out, q = [], deque([root])
    while q:
        nd = q.popleft()
        if nd is None:
            out.append("null")
        else:
            out.append(str(nd["v"]))
            q.append(nd["l"]); q.append(nd["r"])
    while out and out[-1] == "null":
        out.pop()
    return out

def tree_depth(tokens):
    root = build_tree(tokens)
    depth, q = 0, deque([root])
    while q:
        depth += 1
        for _ in range(len(q)):
            nd = q.popleft()
            if nd["l"]: q.append(nd["l"])
            if nd["r"]: q.append(nd["r"])
    return depth

# ---------- 13 max-depth-binary-tree ----------
def solve_depth(s):
    t = s.split()
    return f"{tree_depth(t[1:1 + int(t[0])])}\n"

def gen_depth():
    r = rng_for("max-depth-binary-tree")
    hid = [tree_input(["1"]), tree_input(["1", "2"]), tree_input(["1", "null", "2", "null", "3"]),
           tree_input(["1", "2", "3", "4", "5", "6", "7"]), tree_input(["5", "4", "null", "3", "null", "2"])]
    for n in (10, 40, 300):
        hid.append(tree_input(random_tree_tokens(r, n, -100, 100)))
    # a long chain (depth 2000) to punish naive recursion limits
    chain = ["0"]
    for i in range(1, 2000):
        chain += [str(i), "null"]
    chain.pop()
    hid.append(tree_input(chain))
    return hid

add(slug="max-depth-binary-tree", title="Depth of a Binary Tree", difficulty="EASY", category="TREES",
    tags=["tree", "binary-tree", "bfs", "dfs"],
    description="A binary tree is given in **level order**. Print its depth: the number of nodes on the longest path from the root down to a leaf.\n\n**Level-order format.** The tokens list the root first, then the tree level by level from left to right. The token `null` marks a missing child. Process the nodes in order and give each real node the next two tokens as its left and right child; missing children still use a `null` token, but `null` nodes have no children of their own and consume no further tokens. Trailing `null` tokens may be omitted.",
    inputFormat="First line: `m`, the number of tokens. Second line: `m` tokens, each an integer or `null`. The first token is never `null`.",
    outputFormat="One integer: the depth of the tree.",
    constraints="- `1 ≤ m ≤ 5000`\n- Node values are between `-10^9` and `10^9`.",
    samples=["7\n3 9 20 null null 15 7\n", "5\n1 null 2 null 3\n"],
    sample_notes=["The path 3 → 20 → 15 has 3 nodes.", "The tree is a chain 1 → 2 → 3, depth 3."],
    hints=["Build the nodes first. A queue of nodes that still need children makes this easy.", "depth(node) = 1 + max(depth(left), depth(right)), and depth(null) = 0. Or count levels with a BFS."],
    editorial="Construct the tree by walking the tokens with a queue of parents awaiting children. For the depth, run a breadth-first search and count levels (avoids recursion limits on deep chains), or use the recursion `1 + max(left, right)`.",
    time="O(n)", space="O(n)", related=["validate-bst", "number-of-islands"],
    py="import sys\nfrom collections import deque\n\nclass Node:\n    def __init__(self, val):\n        self.val = val\n        self.left = None\n        self.right = None\n\ndef build(tokens):\n    # build the tree from level-order tokens and return the root\n    return None\n\ndef depth(root) -> int:\n    # return the number of nodes on the longest root-to-leaf path\n    return 0\n\ndata = sys.stdin.read().split()\nm = int(data[0])\nprint(depth(build(data[1:1 + m])))\n",
    js="const t = require('fs').readFileSync(0, 'utf8').trim().split(/\\s+/);\nconst m = Number(t[0]);\nconst tokens = t.slice(1, 1 + m);\n\nfunction build(tokens) {\n  // build the tree from level-order tokens and return the root\n  return null;\n}\n\nfunction depth(root) {\n  // return the number of nodes on the longest root-to-leaf path\n  return 0;\n}\n\nconsole.log(String(depth(build(tokens))));\n",
    solve=solve_depth, hidden=gen_depth)

# ---------- 14 validate-bst ----------
def is_bst(root):
    stack, prev, nd = [], None, root
    while stack or nd:
        while nd:
            stack.append(nd); nd = nd["l"]
        nd = stack.pop()
        if prev is not None and nd["v"] <= prev:
            return False
        prev = nd["v"]
        nd = nd["r"]
    return True

def solve_bst(s):
    t = s.split()
    return ("true" if is_bst(build_tree(t[1:1 + int(t[0])])) else "false") + "\n"

def gen_bst():
    r = rng_for("validate-bst")
    hid = [tree_input(["1"]), tree_input(["2", "1", "3"]), tree_input(["2", "2", "2"]), tree_input(["5", "1", "4", "null", "null", "3", "6"]),
           tree_input(["5", "4", "6", "null", "null", "3", "7"]), tree_input(["10", "5", "15", "null", "null", "6", "20"]),
           tree_input(["3", "1", "5", "0", "2", "4", "6"]), tree_input(["2", "1", "3", "null", "null", "null", "2"])]
    for n in (15, 60, 500):
        tokens = random_tree_tokens(r, n, 0, 100000, bst=True)
        hid.append(tree_input(tokens))
        bad = random_tree_tokens(r, n, 0, 50)
        hid.append(tree_input(bad))
    # valid BST that is a long chain, and one broken at the very bottom
    chain = []
    for i in range(1500):
        chain += [str(i), "null"]
    chain.pop()
    hid.append(tree_input(chain))
    chain2 = chain[:]
    chain2[-1] = "0"
    hid.append(tree_input(chain2))
    return hid

add(slug="validate-bst", title="Is It a Binary Search Tree?", difficulty="MEDIUM", category="TREES",
    tags=["tree", "binary-search-tree", "dfs"],
    description="A binary tree is given in level-order format (see *Depth of a Binary Tree*: the root first, then each level left to right, `null` for a missing child).\n\nA tree is a **binary search tree** when, for every node, all values in its left subtree are **strictly smaller** and all values in its right subtree are **strictly larger** than the node's value. Duplicates therefore make a tree invalid.\n\nPrint whether the tree is a valid binary search tree.",
    inputFormat="First line: `m`, the number of tokens. Second line: `m` tokens, each an integer or `null`. The first token is never `null`.",
    outputFormat="Print `true` or `false`.",
    constraints="- `1 ≤ m ≤ 5000`\n- Node values are between `-10^9` and `10^9`.",
    samples=["3\n2 1 3\n", "7\n5 1 4 null null 3 6\n"],
    sample_notes=["Left child 1 < 2 < right child 3.", "Node 3 sits in the right subtree of 5 but is smaller than 5, so the tree is invalid even though 3 < 4 locally."],
    hints=["Checking only each node against its direct children is not enough.", "An in-order traversal of a valid BST visits values in strictly increasing order."],
    editorial="Do an in-order traversal and check that each value is strictly greater than the previous one. Alternatively, pass down an allowed open interval `(low, high)` to each subtree. Use an explicit stack for deep, chain-shaped trees.",
    time="O(n)", space="O(h) for height h", related=["max-depth-binary-tree", "kth-largest-element"],
    py="import sys\nfrom collections import deque\n\nclass Node:\n    def __init__(self, val):\n        self.val = val\n        self.left = None\n        self.right = None\n\ndef build(tokens):\n    # build the tree from level-order tokens and return the root\n    return None\n\ndef is_bst(root) -> bool:\n    # return True if the tree is a valid binary search tree\n    return False\n\ndata = sys.stdin.read().split()\nm = int(data[0])\nprint('true' if is_bst(build(data[1:1 + m])) else 'false')\n",
    js="const t = require('fs').readFileSync(0, 'utf8').trim().split(/\\s+/);\nconst m = Number(t[0]);\nconst tokens = t.slice(1, 1 + m);\n\nfunction build(tokens) {\n  // build the tree from level-order tokens and return the root\n  return null;\n}\n\nfunction isBst(root) {\n  // return true if the tree is a valid binary search tree\n  return false;\n}\n\nconsole.log(isBst(build(tokens)) ? 'true' : 'false');\n",
    solve=solve_bst, hidden=gen_bst)

# ---------- 15 kth-largest-element ----------
def solve_kth(s):
    t = list(map(int, s.split()))
    n, k = t[0], t[1]
    a = t[2:2 + n]
    return f"{sorted(a, reverse=True)[k - 1]}\n"

def gen_kth():
    r = rng_for("kth-largest-element")
    hid = ["1 1\n5\n", "3 1\n1 2 3\n", "3 3\n1 2 3\n", "5 2\n4 4 4 4 4\n", "6 3\n3 2 3 1 2 4\n", "4 2\n-1 -5 -3 -2\n"]
    for n in (20, 300):
        a = ints(r, n, -50, 50)
        hid.append(arr_input(a, f" {r.randint(1, n)}"))
    hid.append(arr_input(ints(r, 100000, -10**9, 10**9), " 1"))
    hid.append(arr_input(ints(r, 100000, -10**9, 10**9), " 100000"))
    hid.append(arr_input(ints(r, 100000, -10**9, 10**9), " 500"))
    return hid

add(slug="kth-largest-element", title="K-th Largest Element", difficulty="MEDIUM", category="HEAPS",
    tags=["heap", "priority-queue", "sorting"],
    description="Given a list of integers (duplicates allowed), print the `k`-th largest value. The largest value is the 1st largest. Equal values each count separately, so in `[4, 4, 3]` the 2nd largest is `4`.",
    inputFormat="First line: `n` and `k`. Second line: `n` integers.",
    outputFormat="One integer: the `k`-th largest value.",
    constraints="- `1 ≤ k ≤ n ≤ 10^5`\n- `-10^9 ≤ a[i] ≤ 10^9`",
    samples=["6 3\n3 2 3 1 2 4\n", "5 2\n4 4 4 4 4\n"],
    sample_notes=["Sorted descending: 4 3 3 2 2 1. The 3rd is 3.", "All values are 4, so every rank is 4."],
    hints=["Sorting the whole list works. Can you avoid storing and sorting everything?", "Keep a min-heap of the `k` largest values seen so far. Its smallest element is the answer."],
    editorial="Maintain a min-heap of size `k`. For each value, push it, and if the heap grows beyond `k`, pop the smallest. After processing everything, the heap's minimum is the `k`-th largest. This uses O(k) memory and O(n log k) time, which is better than sorting when `k` is small.",
    time="O(n log k)", space="O(k)", related=["validate-bst", "merge-intervals"],
    py="import sys \n import heapq\n\ndef solve(a, k):\n    # return the k-th largest value in a\n    return 0\n\ndata = sys.stdin.read().split()\nn, k = int(data[0]), int(data[1])\nprint(solve(list(map(int, data[2:2 + n])), k))\n",
    js="const t = require('fs').readFileSync(0, 'utf8').trim().split(/\\s+/).map(Number);\nconst n = t[0], k = t[1];\nconst a = t.slice(2, 2 + n);\n\nfunction solve(a, k) {\n  // return the k-th largest value in a\n  return 0;\n}\n\nconsole.log(String(solve(a, k)));\n",
    solve=solve_kth, hidden=gen_kth)

# ---------- 16 number-of-islands ----------
def solve_islands(s):
    lines = s.split("\n")
    r, c = map(int, lines[0].split())
    g = [list(lines[1 + i]) for i in range(r)]
    seen = [[False] * c for _ in range(r)]
    cnt = 0
    for i in range(r):
        for j in range(c):
            if g[i][j] == "1" and not seen[i][j]:
                cnt += 1
                seen[i][j] = True
                st = [(i, j)]
                while st:
                    x, y = st.pop()
                    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                        nx, ny = x + dx, y + dy
                        if 0 <= nx < r and 0 <= ny < c and g[nx][ny] == "1" and not seen[nx][ny]:
                            seen[nx][ny] = True
                            st.append((nx, ny))
    return f"{cnt}\n"

def grid_input(g):
    return f"{len(g)} {len(g[0])}\n" + "\n".join(g) + "\n"

def gen_islands():
    r = rng_for("number-of-islands")
    hid = [grid_input(["0"]), grid_input(["1"]), grid_input(["101", "010", "101"]), grid_input(["111", "111", "111"]),
           grid_input(["1010", "0101", "1010", "0101"]), grid_input(["1", "0", "1"]), grid_input(["110", "001", "001"])]
    for (h, w, p) in ((8, 8, 0.4), (30, 25, 0.5), (60, 60, 0.45)):
        hid.append(grid_input(["".join("1" if r.random() < p else "0" for _ in range(w)) for _ in range(h)]))
    hid.append(grid_input(["".join("1" if r.random() < 0.6 else "0" for _ in range(500)) for _ in range(500)]))
    hid.append(grid_input(["1" * 500 for _ in range(500)]))
    return hid

add(slug="number-of-islands", title="Count the Islands", difficulty="MEDIUM", category="GRAPHS",
    tags=["graph", "grid", "dfs", "bfs"],
    description="A map is a grid of `0` (water) and `1` (land). An **island** is a maximal group of land cells connected horizontally or vertically (not diagonally). Print the number of islands.",
    inputFormat="First line: `R` and `C`. Then `R` lines, each a string of `C` characters, `0` or `1`.",
    outputFormat="One integer: the number of islands.",
    constraints="- `1 ≤ R, C ≤ 500`\n- Deep recursion may overflow the stack on the largest grids. Prefer an explicit stack or queue.",
    samples=["4 5\n11000\n11000\n00100\n00011\n", "3 3\n101\n010\n101\n"],
    sample_notes=["Three islands: the top-left block, the single middle cell, and the bottom-right pair.", "Diagonal neighbours do not connect, so every `1` is its own island: 5 islands."],
    hints=["Scan the grid. When you meet unvisited land, you found a new island.", "Flood-fill from that cell (DFS or BFS) and mark every connected land cell as visited."],
    editorial="Treat the grid as a graph where land cells are vertices and 4-neighbour adjacency gives edges. The answer is the number of connected components. Loop over cells; each unvisited land cell starts a new component, which a BFS or an iterative DFS marks completely. Every cell is visited once.",
    time="O(R·C)", space="O(R·C)", related=["shortest-path-unweighted", "max-depth-binary-tree"],
    py="import sys\n\ndef solve(grid):\n    # return the number of islands in grid (a list of strings)\n    return 0\n\nlines = sys.stdin.read().split('\\n')\nr, c = map(int, lines[0].split())\nprint(solve(lines[1:1 + r]))\n",
    js="const lines = require('fs').readFileSync(0, 'utf8').split('\\n');\nconst [r, c] = lines[0].split(' ').map(Number);\nconst grid = lines.slice(1, 1 + r);\n\nfunction solve(grid) {\n  // return the number of islands in grid (an array of strings)\n  return 0;\n}\n\nconsole.log(String(solve(grid)));\n",
    solve=solve_islands, hidden=gen_islands)

# ---------- 17 shortest-path-unweighted ----------
def solve_sp(s):
    t = list(map(int, s.split()))
    n, m = t[0], t[1]
    adj = [[] for _ in range(n + 1)]
    for i in range(m):
        u, v = t[2 + 2 * i], t[3 + 2 * i]
        adj[u].append(v); adj[v].append(u)
    dist = [-1] * (n + 1)
    dist[1] = 0
    q = deque([1])
    while q:
        u = q.popleft()
        for v in adj[u]:
            if dist[v] == -1:
                dist[v] = dist[u] + 1
                q.append(v)
    return f"{dist[n]}\n"

def graph_input(n, edges):
    return f"{n} {len(edges)}\n" + "".join(f"{u} {v}\n" for u, v in edges)

def gen_sp():
    r = rng_for("shortest-path-unweighted")
    hid = [graph_input(1, []), graph_input(2, []), graph_input(2, [(1, 2)]), graph_input(4, [(1, 2), (3, 4)]),
           graph_input(5, [(1, 2), (2, 3), (3, 5), (1, 4), (4, 5)]), graph_input(3, [(1, 1), (1, 2), (2, 3), (2, 3)]),
           graph_input(6, [(1, 2), (2, 3), (3, 4), (4, 5), (5, 6), (1, 6)])]
    for n, m in ((15, 20), (200, 300), (1000, 1500)):
        edges = [(r.randint(1, n), r.randint(1, n)) for _ in range(m)]
        hid.append(graph_input(n, edges))
    n = 50000
    hid.append(graph_input(n, [(i, i + 1) for i in range(1, n)]))
    n, m = 50000, 100000
    hid.append(graph_input(n, [(r.randint(1, n), r.randint(1, n)) for _ in range(m)]))
    return hid

add(slug="shortest-path-unweighted", title="Fewest Hops", difficulty="MEDIUM", category="GRAPHS",
    tags=["graph", "bfs", "shortest-path"],
    description="A network has `n` computers numbered `1` to `n` and `m` two-way cables. Find the smallest number of cables a message must cross to get from computer `1` to computer `n`, or report that it is impossible.",
    inputFormat="First line: `n` and `m`. Then `m` lines, each with two integers `u` and `v` describing a cable between `u` and `v`. Self-loops and repeated cables may appear.",
    outputFormat="One integer: the minimum number of cables, or `-1` if computer `n` cannot be reached.",
    constraints="- `1 ≤ n ≤ 50000`\n- `0 ≤ m ≤ 100000`\n- When `n = 1` the answer is `0`.",
    samples=["5 5\n1 2\n2 3\n3 5\n1 4\n4 5\n", "4 2\n1 2\n3 4\n"],
    sample_notes=["Route 1 → 4 → 5 uses 2 cables.", "Computers 1 and 4 are in different groups, so the answer is -1."],
    hints=["All edges cost the same, so you do not need Dijkstra.", "Breadth-first search from node 1 visits nodes in order of distance."],
    editorial="BFS explores the graph in layers: first all nodes at distance 0, then 1, and so on. The first time a node is reached is via a shortest path. Store distances in an array initialised to -1 and read the entry for node `n`. Build adjacency lists first.",
    time="O(n + m)", space="O(n + m)", related=["number-of-islands", "coin-change-min"],
    py="import sys\nfrom collections import deque\n\ndef solve(n, edges):\n    # return the fewest hops from 1 to n, or -1\n    return -1\n\nt = list(map(int, sys.stdin.read().split()))\nn, m = t[0], t[1]\nedges = [(t[2 + 2 * i], t[3 + 2 * i]) for i in range(m)]\nprint(solve(n, edges))\n",
    js="const t = require('fs').readFileSync(0, 'utf8').trim().split(/\\s+/).map(Number);\nconst n = t[0], m = t[1];\nconst edges = [];\nfor (let i = 0; i < m; i++) edges.push([t[2 + 2 * i], t[3 + 2 * i]]);\n\nfunction solve(n, edges) {\n  // return the fewest hops from 1 to n, or -1\n  return -1;\n}\n\nconsole.log(String(solve(n, edges)));\n",
    solve=solve_sp, hidden=gen_sp)

# ---------- 18 coin-change-min ----------
def solve_coin(s):
    t = list(map(int, s.split()))
    n, amount = t[0], t[1]
    coins = t[2:2 + n]
    INF = 10**9
    dp = [0] + [INF] * amount
    for a in range(1, amount + 1):
        for c in coins:
            if c <= a and dp[a - c] + 1 < dp[a]:
                dp[a] = dp[a - c] + 1
    return f"{dp[amount] if dp[amount] < INF else -1}\n"

def gen_coin():
    r = rng_for("coin-change-min")
    hid = ["1 0\n5\n", "1 3\n2\n", "3 11\n1 2 5\n", "2 7\n2 4\n", "3 6\n1 3 4\n", "4 10000\n1 5 10 25\n", "2 9999\n2 4\n", "3 100\n7 13 29\n"]
    for n, amount in ((5, 150), (30, 3000), (100, 10000)):
        coins = sorted(set(r.randint(1, 500) for _ in range(n)))
        hid.append(f"{len(coins)} {amount}\n" + " ".join(map(str, coins)) + "\n")
    return hid

add(slug="coin-change-min", title="Fewest Coins", difficulty="MEDIUM", category="DYNAMIC_PROGRAMMING",
    tags=["dynamic-programming", "unbounded-knapsack"],
    description="You have unlimited coins of several denominations. Find the smallest number of coins that add up to exactly `amount`, or report that it cannot be done.",
    inputFormat="First line: `n` (number of denominations) and `amount`. Second line: the `n` coin values.",
    outputFormat="One integer: the minimum number of coins, or `-1` if the amount cannot be formed. For `amount = 0` the answer is `0`.",
    constraints="- `1 ≤ n ≤ 100`\n- `1 ≤ coin ≤ 10^4`\n- `0 ≤ amount ≤ 10^4`",
    samples=["3 11\n1 2 5\n", "2 7\n2 4\n"],
    sample_notes=["5 + 5 + 1 uses three coins.", "Only even totals can be made from 2 and 4, so 7 is impossible."],
    hints=["Greedy (always take the biggest coin) fails for some denominations, such as `1 3 4` with amount 6.", "Let `dp[a]` be the fewest coins for amount `a`. Try each coin as the last one: `dp[a] = 1 + min(dp[a - c])`."],
    editorial="Bottom-up dynamic programming over amounts. `dp[0] = 0`, and for each `a` take the minimum over coins `c ≤ a` of `dp[a - c] + 1`. Initialise the rest to infinity and map an infinite result to -1. The classic counter-example for greedy is coins `1 3 4` and amount 6: greedy gives `4+1+1`, but `3+3` is better.",
    time="O(n · amount)", space="O(amount)", related=["longest-common-subsequence", "max-subarray-sum"],
    py="import sys\n\ndef solve(coins, amount):\n    # return the fewest coins that sum to amount, or -1\n    return -1\n\nt = list(map(int, sys.stdin.read().split()))\nn, amount = t[0], t[1]\nprint(solve(t[2:2 + n], amount))\n",
    js="const t = require('fs').readFileSync(0, 'utf8').trim().split(/\\s+/).map(Number);\nconst n = t[0], amount = t[1];\nconst coins = t.slice(2, 2 + n);\n\nfunction solve(coins, amount) {\n  // return the fewest coins that sum to amount, or -1\n  return -1;\n}\n\nconsole.log(String(solve(coins, amount)));\n",
    solve=solve_coin, hidden=gen_coin)

# ---------- 19 longest-common-subsequence ----------
def solve_lcs(s):
    lines = s.split("\n")
    a, b = lines[0], lines[1]
    prev = [0] * (len(b) + 1)
    for x in a:
        cur = [0]
        for j, y in enumerate(b, 1):
            cur.append(prev[j - 1] + 1 if x == y else max(prev[j], cur[j - 1]))
        prev = cur
    return f"{prev[-1]}\n"

def gen_lcs():
    r = rng_for("longest-common-subsequence")
    hid = ["a\na\n", "a\nb\n", "abc\nabc\n", "abc\ndef\n", "abcde\nace\n", "aaaa\naa\n", "abcbdab\nbdcaba\n", "xyz\nzyx\n"]
    for n, m, al in ((12, 15, "abc"), (60, 70, "abcd"), (200, 180, "abcdefg")):
        hid.append("".join(r.choice(al) for _ in range(n)) + "\n" + "".join(r.choice(al) for _ in range(m)) + "\n")
    hid.append("".join(r.choice("abcdefghijklmnopqrstuvwxyz") for _ in range(1000)) + "\n" + "".join(r.choice("abcdefghijklmnopqrstuvwxyz") for _ in range(1000)) + "\n")
    hid.append("a" * 1000 + "\n" + "a" * 1000 + "\n")
    return hid

add(slug="longest-common-subsequence", title="Longest Common Subsequence", difficulty="MEDIUM", category="DYNAMIC_PROGRAMMING",
    tags=["dynamic-programming", "string"],
    description="A **subsequence** of a string keeps some characters in their original order but may skip others. Given two strings, find the length of the longest string that is a subsequence of both.",
    inputFormat="Two lines, each a non-empty string of lowercase letters.",
    outputFormat="One integer: the length of the longest common subsequence.",
    constraints="- Each string has between 1 and 1000 characters.",
    samples=["abcde\nace\n", "abc\ndef\n"],
    sample_notes=["`ace` appears in order in both strings.", "No letter is shared, so the answer is 0."],
    hints=["Let `dp[i][j]` be the answer for the first `i` characters of A and the first `j` of B.", "If the last characters match, add 1 to `dp[i-1][j-1]`. Otherwise take the better of `dp[i-1][j]` and `dp[i][j-1]`."],
    editorial="A two-dimensional table over prefixes. When `A[i] == B[j]` the match extends the best answer for both shorter prefixes: `dp[i][j] = dp[i-1][j-1] + 1`; otherwise `dp[i][j] = max(dp[i-1][j], dp[i][j-1])`. Only the previous row is needed, so memory can be O(min(n, m)).",
    time="O(n·m)", space="O(n·m), or O(m) with rolling rows", related=["coin-change-min", "longest-unique-substring"],
    py="import sys\n\ndef solve(a: str, b: str) -> int:\n    # return the length of the longest common subsequence\n    return 0\n\nlines = sys.stdin.read().split('\\n')\nprint(solve(lines[0].strip(), lines[1].strip()))\n",
    js="const lines = require('fs').readFileSync(0, 'utf8').split('\\n');\nconst a = lines[0].trim(), b = lines[1].trim();\n\nfunction solve(a, b) {\n  // return the length of the longest common subsequence\n  return 0;\n}\n\nconsole.log(String(solve(a, b)));\n",
    solve=solve_lcs, hidden=gen_lcs)

# ---------- 20 trie-prefix-count ----------
def solve_trie(s):
    t = s.split()
    n, q = int(t[0]), int(t[1])
    words = t[2:2 + n]
    prefixes = t[2 + n:2 + n + q]
    counts = defaultdict(int)
    for w in words:
        for i in range(1, len(w) + 1):
            counts[w[:i]] += 1
    return "".join(f"{counts.get(p, 0)}\n" for p in prefixes)

def gen_trie():
    r = rng_for("trie-prefix-count")
    def word(lo, hi, al="abc"):
        return "".join(r.choice(al) for _ in range(r.randint(lo, hi)))
    hid = ["1 1\napple\napple\n", "1 1\napple\napples\n", "3 3\na a a\na aa b\n", "4 4\ncat car cart dog\nca car cart d\n"]
    for n, q, al, hi in ((10, 15, "ab", 5), (200, 200, "abc", 8), (2000, 2000, "abcdef", 12)):
        words = [word(1, hi, al) for _ in range(n)]
        pre = [word(1, hi, al) if r.random() < 0.5 else r.choice(words)[:r.randint(1, 3)] for _ in range(q)]
        hid.append(f"{n} {q}\n" + " ".join(words) + "\n" + " ".join(pre) + "\n")
    n = q = 50000
    words = [word(1, 20, "abcdefghij") for _ in range(n)]
    pre = [r.choice(words)[:r.randint(1, 6)] for _ in range(q)]
    hid.append(f"{n} {q}\n" + " ".join(words) + "\n" + " ".join(pre) + "\n")
    return hid

add(slug="trie-prefix-count", title="Prefix Counter", difficulty="MEDIUM", category="ADVANCED",
    tags=["trie", "string", "data-structure"],
    description="You are given a dictionary of words (repeats allowed) and a list of prefixes. For each prefix, print how many dictionary words start with it. A word starts with itself, and a repeated word is counted each time it appears.",
    inputFormat="First line: `n` and `q`. Second line: `n` words. Third line: `q` prefixes. Words contain only lowercase letters.",
    outputFormat="`q` lines. Line `k` is the number of words that start with the `k`-th prefix.",
    constraints="- `1 ≤ n, q ≤ 50000`\n- Every word and prefix has between 1 and 20 letters.",
    samples=["4 4\ncat car cart dog\nca car cart d\n", "3 3\na a a\na aa b\n"],
    sample_notes=["`ca`: cat, car, cart. `car`: car, cart. `cart`: cart. `d`: dog.", "`a` appears three times. `aa` and `b` match nothing."],
    hints=["Checking every word for every prefix is too slow in the worst case.", "Build a trie. Each node can store how many words pass through it."],
    editorial="A trie stores words as paths of characters. Keep a counter in every node that is incremented whenever an inserted word passes through it. The answer for a prefix is the counter of the node reached by walking the prefix, or 0 if the walk falls off the trie. Insertion and query both cost O(length).",
    time="O((n + q) · L) for word length L", space="O(n · L)", related=["longest-unique-substring", "subarray-sum-equals-k"],
    py="import sys\n\nclass TrieNode:\n    def __init__(self):\n        self.children = {}\n        self.count = 0\n\ndef solve(words, prefixes):\n    # return a list: for each prefix, how many words start with it\n    return [0 for _ in prefixes]\n\nt = sys.stdin.read().split()\nn, q = int(t[0]), int(t[1])\nprint('\\n'.join(map(str, solve(t[2:2 + n], t[2 + n:2 + n + q]))))\n",
    js="const t = require('fs').readFileSync(0, 'utf8').trim().split(/\\s+/);\nconst n = Number(t[0]), q = Number(t[1]);\nconst words = t.slice(2, 2 + n);\nconst prefixes = t.slice(2 + n, 2 + n + q);\n\nfunction solve(words, prefixes) {\n  // return an array: for each prefix, how many words start with it\n  return prefixes.map(() => 0);\n}\n\nconsole.log(solve(words, prefixes).join('\\n'));\n",
    solve=solve_trie, hidden=gen_trie)

# ================= contest-only problems (hidden from the public library until their contest ends) =================
# ---------- C1 sprint-even-sum ----------
def solve_even(s):
    t = list(map(int, s.split()))
    return f"{sum(x for x in t[1:1 + t[0]] if x % 2 == 0)}\n"

def gen_even():
    r = rng_for("sprint-even-sum")
    hid = ["1\n1\n", "1\n2\n", "3\n-2 -4 -3\n", "4\n1 3 5 7\n", "5\n0 0 0 0 0\n"]
    hid.append(arr_input(ints(r, 100, -1000, 1000)))
    hid.append(arr_input(ints(r, 100000, -10**9, 10**9)))
    hid.append(arr_input([10**9] * 100000))
    return hid

add(slug="sprint-even-sum", title="Even Sum", difficulty="EASY", category="FOUNDATIONS", contest_only=True,
    tags=["math", "loops"],
    description="Add up only the even numbers in a list. Zero is even, and negative even numbers count too.",
    inputFormat="First line: `n`. Second line: `n` integers.",
    outputFormat="One integer: the sum of the even values (`0` if there are none).",
    constraints="- `1 ≤ n ≤ 10^5`\n- `-10^9 ≤ a[i] ≤ 10^9`\n- The total can exceed 32 bits.",
    samples=["5\n1 2 3 4 5\n", "3\n-2 -3 7\n"],
    sample_notes=["2 + 4 = 6", "Only -2 is even."],
    hints=["A number is even when the remainder after dividing by 2 is 0.", "In some languages `-3 % 2` is `-1`, so test `== 0` rather than `== 1`."],
    editorial="Loop once, test `x % 2 == 0`, and accumulate into a 64-bit integer. Testing for zero remainder works for negatives in every language.",
    time="O(n)", space="O(1)", related=["sprint-balanced-split"],
    py="import sys\n\ndef solve(a):\n    # return the sum of the even numbers in a\n    return 0\n\nt = list(map(int, sys.stdin.read().split()))\nprint(solve(t[1:1 + t[0]]))\n",
    js="const t = require('fs').readFileSync(0, 'utf8').trim().split(/\\s+/).map(Number);\nconst a = t.slice(1, 1 + t[0]);\n\nfunction solve(a) {\n  // return the sum of the even numbers in a\n  return 0;\n}\n\nconsole.log(String(solve(a)));\n",
    solve=solve_even, hidden=gen_even)

# ---------- C2 sprint-balanced-split ----------
def solve_split(s):
    t = list(map(int, s.split()))
    a = t[1:1 + t[0]]
    total, left, cnt = sum(a), 0, 0
    for i in range(len(a) - 1):
        left += a[i]
        if left == total - left:
            cnt += 1
    return f"{cnt}\n"

def gen_split():
    r = rng_for("sprint-balanced-split")
    hid = ["2\n3 3\n", "2\n1 2\n", "3\n0 0 0\n", "4\n1 1 1 1\n", "5\n2 1 1 1 1\n", "6\n1 2 3 3 2 1\n", "3\n-1 1 0\n"]
    hid.append(arr_input([0] * 100000))
    hid.append(arr_input([1] * 100000))
    hid.append(arr_input(ints(r, 100000, -5, 5)))
    for _ in range(2):
        half = ints(r, 500, 1, 9)
        hid.append(arr_input(half + half[::-1]))
    return hid

add(slug="sprint-balanced-split", title="Balanced Split", difficulty="MEDIUM", category="ARRAYS", contest_only=True,
    tags=["array", "prefix-sum"],
    description="A list can be cut between two neighbouring elements into a non-empty left part and a non-empty right part. A cut is **balanced** when both parts have the same sum. Count the balanced cuts.",
    inputFormat="First line: `n`. Second line: `n` integers.",
    outputFormat="One integer: the number of balanced cuts.",
    constraints="- `2 ≤ n ≤ 10^5`\n- `-10^9 ≤ a[i] ≤ 10^9`",
    samples=["4\n1 1 1 1\n", "6\n1 2 3 3 2 1\n"],
    sample_notes=["Only the cut in the middle gives 2 and 2.", "The cut after the third element gives 6 and 6."],
    hints=["Compute the total sum once.", "Walk through the list keeping the sum of the left part. The right part is `total - left`."],
    editorial="With the total known, each cut position needs only the running left sum: it is balanced when `left == total - left`, i.e. `2·left == total`. One pass over the n-1 cut positions.",
    time="O(n)", space="O(1)", related=["sprint-even-sum", "sprint-grid-paths"],
    py="import sys\n\ndef solve(a):\n    # return the number of balanced cuts\n    return 0\n\nt = list(map(int, sys.stdin.read().split()))\nprint(solve(t[1:1 + t[0]]))\n",
    js="const t = require('fs').readFileSync(0, 'utf8').trim().split(/\\s+/).map(Number);\nconst a = t.slice(1, 1 + t[0]);\n\nfunction solve(a) {\n  // return the number of balanced cuts\n  return 0;\n}\n\nconsole.log(String(solve(a)));\n",
    solve=solve_split, hidden=gen_split)

# ---------- C3 sprint-grid-paths ----------
MOD = 10**9 + 7
def solve_grid(s):
    lines = s.split("\n")
    r, c = map(int, lines[0].split())
    g = lines[1:1 + r]
    dp = [[0] * c for _ in range(r)]
    if g[0][0] == "." and g[r - 1][c - 1] == ".":
        dp[0][0] = 1
        for i in range(r):
            for j in range(c):
                if g[i][j] == "#" or (i == 0 and j == 0):
                    continue
                dp[i][j] = ((dp[i - 1][j] if i else 0) + (dp[i][j - 1] if j else 0)) % MOD
    return f"{dp[r - 1][c - 1]}\n"

def gen_grid():
    r = rng_for("sprint-grid-paths")
    hid = [grid_input_dots(["."]), grid_input_dots(["#"]), grid_input_dots([".#", "#."]), grid_input_dots(["..", ".."]),
           grid_input_dots(["...", ".#.", "..."]), grid_input_dots(["#.", ".."]), grid_input_dots(["..", ".#"]), grid_input_dots(["." * 5] * 5)]
    for (h, w, p) in ((6, 7, 0.2), (20, 25, 0.15), (100, 100, 0.05)):
        g = ["".join("#" if r.random() < p else "." for _ in range(w)) for _ in range(h)]
        g[0] = "." + g[0][1:]
        g[h - 1] = g[h - 1][:-1] + "."
        hid.append(grid_input_dots(g))
    hid.append(grid_input_dots(["." * 500] * 500))
    return hid

def grid_input_dots(g):
    return f"{len(g)} {len(g[0])}\n" + "\n".join(g) + "\n"

add(slug="sprint-grid-paths", title="Grid Walks", difficulty="MEDIUM", category="DYNAMIC_PROGRAMMING", contest_only=True,
    tags=["dynamic-programming", "grid"],
    description="A grid has open cells `.` and blocked cells `#`. Starting in the top-left cell, you may move only **right** or **down** into open cells. Count the number of different paths to the bottom-right cell, modulo `1000000007`.\n\nIf the start or the finish is blocked, the answer is `0`.",
    inputFormat="First line: `R` and `C`. Then `R` lines of `C` characters, each `.` or `#`.",
    outputFormat="One integer: the number of paths modulo `1000000007`.",
    constraints="- `1 ≤ R, C ≤ 500`",
    samples=["3 3\n...\n.#.\n...\n", "2 2\n..\n..\n"],
    sample_notes=["The blocked centre leaves exactly two ways around it.", "Right-down and down-right: 2 paths."],
    hints=["The number of ways to reach a cell is the number of ways to reach the cell above plus the cell to the left.", "A blocked cell has 0 ways. Take the remainder at every step to keep numbers small."],
    editorial="Dynamic programming over cells in row-major order: `ways[i][j] = ways[i-1][j] + ways[i][j-1]` for open cells, `0` for blocked ones, with `ways[0][0] = 1` if the start is open. Reduce modulo 1e9+7 on every addition.",
    time="O(R·C)", space="O(R·C), or O(C) with one rolling row", related=["sprint-balanced-split", "coin-change-min"],
    py="import sys\n\nMOD = 1_000_000_007\n\ndef solve(grid):\n    # return the number of right/down paths modulo MOD\n    return 0\n\nlines = sys.stdin.read().split('\\n')\nr, c = map(int, lines[0].split())\nprint(solve(lines[1:1 + r]))\n",
    js="const lines = require('fs').readFileSync(0, 'utf8').split('\\n');\nconst [r, c] = lines[0].split(' ').map(Number);\nconst grid = lines.slice(1, 1 + r);\nconst MOD = 1000000007;\n\nfunction solve(grid) {\n  // return the number of right/down paths modulo MOD\n  return 0;\n}\n\nconsole.log(String(solve(grid)));\n",
    solve=solve_grid, hidden=gen_grid)
