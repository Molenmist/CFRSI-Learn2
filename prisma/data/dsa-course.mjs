// Original DSA lesson content. Modules mirror the roadmap modules; each lesson backs one roadmap topic.
export const dsaCourse = {
  slug: 'dsa-essentials',
  title: 'Data Structures & Algorithms Essentials',
  description: 'A guided path through the core data structures and algorithms, with a lesson, an exercise and practice problems for every topic.',
  category: 'Computer science',
  level: 'Intermediate',
  modules: [
    { position: 1, title: 'Foundations', lessons: [
      { slug: 'loops-and-math', title: 'Loops, math and complexity', content: `# Loops, math and complexity

Almost every algorithm is a loop plus a decision. Before you write one, ask how the work grows as the input grows. That growth rate is the **time complexity**.

\`\`\`python
def sum_to(n):
    total = 0
    for i in range(1, n + 1):   # runs n times -> O(n)
        total += i
    return total
\`\`\`

Common growth rates, from cheapest to most expensive: \`O(1)\`, \`O(log n)\`, \`O(n)\`, \`O(n log n)\`, \`O(n²)\`.

**Euclid's algorithm** shows how a smart loop beats brute force. To find \`gcd(a, b)\`, keep replacing \`(a, b)\` with \`(b, a % b)\` until \`b\` is 0. It needs only about \`log\` steps instead of trying every divisor.

**Tip:** very large numbers (such as 100-digit inputs) do not fit in 64-bit integers. Read them as text, or use a language with big integers.` },
    ] },
    { position: 2, title: 'Arrays and strings', lessons: [
      { slug: 'arrays-basics', title: 'Arrays and prefix sums', content: `# Arrays and prefix sums

An array stores values in consecutive positions, so reading \`a[i]\` is \`O(1)\`. Inserting in the middle is \`O(n)\` because later items shift.

A **prefix sum** array answers "what is the sum of a range?" quickly:

\`\`\`python
prefix = [0]
for x in a:
    prefix.append(prefix[-1] + x)
# sum of a[i:j] == prefix[j] - prefix[i]
\`\`\`

Building it costs \`O(n)\` once. Each range query is then \`O(1)\`.

**Kadane's idea** is a close cousin: while scanning, keep the best sum that *ends here*. At each element you either extend the running block or start over.

When a problem says "contiguous", think prefix sums or a sliding window.` },
      { slug: 'string-manipulation', title: 'Strings and sliding windows', content: `# Strings and sliding windows

Strings behave like arrays of characters. In most languages they are **immutable**, so building one character at a time in a loop can be slow; collect pieces in a list and join once.

**Two pointers** work from both ends or from one end at different speeds. Checking a palindrome compares \`s[left]\` with \`s[right]\` while moving inward.

A **sliding window** keeps a range \`[start, i]\` that always satisfies a rule, for example "no repeated characters":

\`\`\`python
last = {}
start = best = 0
for i, c in enumerate(s):
    if c in last and last[c] >= start:
        start = last[c] + 1
    last[c] = i
    best = max(best, i - start + 1)
\`\`\`

Every index enters and leaves the window at most once, so the loop is \`O(n)\`.` },
    ] },
    { position: 3, title: 'Searching and sorting', lessons: [
      { slug: 'binary-search', title: 'Binary search', content: `# Binary search

If a list is sorted, you can find a value by repeatedly cutting the search range in half.

\`\`\`python
def search(a, x):
    lo, hi = 0, len(a) - 1
    while lo <= hi:
        mid = lo + (hi - lo) // 2
        if a[mid] == x:
            return mid
        if a[mid] < x:
            lo = mid + 1
        else:
            hi = mid - 1
    return -1
\`\`\`

Each step halves the range, so the cost is \`O(log n)\`. A million items need about 20 steps.

**Common bugs:** using \`lo < hi\` when \`lo <= hi\` is needed, forgetting the \`+ 1\` or \`- 1\` (which causes an endless loop), and running it on unsorted data.

The same idea works on any question of the form "what is the smallest value for which this check passes?".` },
      { slug: 'sorting-and-intervals', title: 'Sorting and intervals', content: `# Sorting and intervals

Comparison sorts such as merge sort and quicksort run in \`O(n log n)\`. In practice you call the built-in sort and focus on **what to sort by**.

Sorting often turns a hard problem into an easy one. For **intervals**, sort by start; then any overlap must be with the interval just before:

\`\`\`python
intervals.sort()
merged = [list(intervals[0])]
for l, r in intervals[1:]:
    if l <= merged[-1][1]:
        merged[-1][1] = max(merged[-1][1], r)
    else:
        merged.append([l, r])
\`\`\`

Remember that Python sorts tuples element by element, so ties on the first value are broken by the second.

A sort is **stable** if equal items keep their original order. Python's \`sorted\` is stable, which lets you sort by several keys in passes.` },
    ] },
    { position: 4, title: 'Linked lists', lessons: [
      { slug: 'linked-list-pointers', title: 'Linked lists and two pointers', content: `# Linked lists and two pointers

A linked list stores each value in a node that points to the next node. You can insert or delete after a known node in \`O(1)\`, but reaching the k-th node costs \`O(k)\`.

\`\`\`python
class Node:
    def __init__(self, val):
        self.val = val
        self.next = None
\`\`\`

**Reverse a list** by flipping each \`next\` pointer while walking forward:

\`\`\`python
prev = None
while head:
    head.next, prev, head = prev, head, head.next
\`\`\`

**Fast and slow pointers** solve many problems in one pass. Move \`fast\` two steps for each one step of \`slow\`: when \`fast\` ends, \`slow\` is in the middle.

A **dummy head** node placed before the real head removes special cases when the first node may be deleted.` },
    ] },
    { position: 5, title: 'Stacks and queues', lessons: [
      { slug: 'stacks', title: 'Stacks', content: `# Stacks

A stack is **last in, first out** (LIFO). Only the top can be pushed or popped, both in \`O(1)\`.

Use a stack whenever the most recent unfinished thing must be handled first. The classic example is matching brackets:

\`\`\`python
pairs = {')': '(', ']': '[', '}': '{'}
stack = []
for c in s:
    if c in '([{':
        stack.append(c)
    elif not stack or stack.pop() != pairs[c]:
        return False
return not stack
\`\`\`

Function calls use a stack too: that is why very deep recursion can overflow it. When recursion would go deeper than a few thousand levels, switch to an explicit stack.

In Python a plain \`list\` is a fine stack: \`append\` pushes and \`pop\` removes the top.` },
      { slug: 'queues', title: 'Queues and deques', content: `# Queues and deques

A queue is **first in, first out** (FIFO), like a line at a shop. You add at the back and remove from the front.

In Python use \`collections.deque\`; a list is slow at removing from the front.

\`\`\`python
from collections import deque
q = deque([1, 2, 3])
q.append(4)        # join the back
first = q.popleft()  # leave from the front
\`\`\`

Queues model fair processing, breadth-first search, and circular games. To simulate "every k-th person leaves a circle", rotate \`k - 1\` people from the front to the back, then remove the next one.

A **deque** (double-ended queue) allows adding and removing at both ends in \`O(1)\`, which also gives a stack for free.` },
    ] },
    { position: 6, title: 'Hashing', lessons: [
      { slug: 'hash-maps', title: 'Hash maps and sets', content: `# Hash maps and sets

A hash map stores key-value pairs and finds a key in about \`O(1)\` on average by turning the key into a position (its *hash*). A set is a hash map with keys only.

\`\`\`python
counts = {}
for w in words:
    counts[w] = counts.get(w, 0) + 1
\`\`\`

Hashing trades memory for speed. **Two Sum** becomes a single pass: store each value, and for the current value ask whether \`target - x\` was seen.

**Prefix sums plus a map** count subarrays with a given sum: at each position add \`count[prefix - k]\` to the answer, then record the current prefix.

Keys must be hashable and unchanging: strings, numbers and tuples work; Python lists do not.

Average cost is \`O(1)\`, but a very bad set of keys can make operations slower.` },
    ] },
    { position: 7, title: 'Trees', lessons: [
      { slug: 'binary-trees', title: 'Binary trees and BSTs', content: `# Binary trees and BSTs

A binary tree node has up to two children. Three depth-first orders differ only in *when* the node is visited:

\`\`\`python
def inorder(n):
    if n is None:
        return []
    return inorder(n.left) + [n.val] + inorder(n.right)
\`\`\`

Pre-order visits the node first, in-order between its children, post-order last. **Breadth-first** (level order) uses a queue and visits one level at a time, which also gives the tree's depth.

A **binary search tree** keeps smaller values on the left and larger values on the right of *every* node. Its in-order traversal is sorted, so one way to validate a BST is to check that in-order values strictly increase.

Balanced trees have height about \`log n\`; a degenerate tree that looks like a chain has height \`n\` and may overflow the call stack when you recurse.` },
    ] },
    { position: 8, title: 'Heaps', lessons: [
      { slug: 'heaps', title: 'Heaps and priority queues', content: `# Heaps and priority queues

A **min-heap** always gives you the smallest item quickly. Push and pop cost \`O(log n)\`; looking at the smallest costs \`O(1)\`.

\`\`\`python
import heapq
h = []
for x in [5, 1, 4]:
    heapq.heappush(h, x)
print(heapq.heappop(h))   # 1
\`\`\`

Python only has a min-heap. For a max-heap, push negated values.

**Top-k pattern:** to find the k-th largest, keep a min-heap of the k largest values seen so far. When it grows past k, pop the smallest. The smallest left in the heap is the answer, and you only ever store k items: \`O(n log k)\` time.

Heaps power priority queues, scheduling, Dijkstra's shortest-path algorithm, and merging many sorted lists.` },
    ] },
    { position: 9, title: 'Graphs', lessons: [
      { slug: 'graph-traversal', title: 'Graphs, BFS and DFS', content: `# Graphs, BFS and DFS

A graph is a set of vertices connected by edges. Store it as an **adjacency list**: for each vertex, a list of its neighbours.

**Breadth-first search (BFS)** explores in layers with a queue. In an unweighted graph the first time you reach a vertex is along a shortest path:

\`\`\`python
dist = {start: 0}
q = deque([start])
while q:
    u = q.popleft()
    for v in adj[u]:
        if v not in dist:
            dist[v] = dist[u] + 1
            q.append(v)
\`\`\`

**Depth-first search (DFS)** goes as deep as possible first, using recursion or a stack.

A grid is a graph too: each cell is a vertex with up to four neighbours. Counting islands means counting connected components: start a fill from every unvisited land cell.

Always keep a *visited* set, or cycles will make the search run forever.` },
    ] },
    { position: 10, title: 'Dynamic programming', lessons: [
      { slug: 'dp-basics', title: 'Dynamic programming basics', content: `# Dynamic programming basics

Dynamic programming (DP) solves a problem by combining answers to smaller versions of itself, and **remembers** each answer so it is computed once.

Two ingredients: the problem breaks into **overlapping subproblems**, and the best answer is built from best sub-answers.

\`\`\`python
dp = [0, 1]
for i in range(2, n + 1):
    dp.append(dp[i - 1] + dp[i - 2])   # Fibonacci
\`\`\`

A recipe: (1) say what \`dp[i]\` means, (2) write the formula linking it to smaller states, (3) set the base cases, (4) decide the order to fill the table.

For *fewest coins*, \`dp[a] = 1 + min(dp[a - c])\` over every coin \`c\`. Greedy can fail here, which is a good hint that DP is needed.

For two strings, a 2-D table \`dp[i][j]\` over prefixes gives the longest common subsequence.` },
    ] },
    { position: 11, title: 'Advanced topics', lessons: [
      { slug: 'tries-and-bits', title: 'Tries and bit tricks', content: `# Tries and bit tricks

A **trie** (prefix tree) stores words as paths: each node has children keyed by the next letter. Walking a prefix tells you instantly whether any word starts with it. Keeping a counter in each node answers "how many words start with this prefix?".

\`\`\`python
node = root
for ch in word:
    node = node.children.setdefault(ch, TrieNode())
    node.count += 1
\`\`\`

**Bit manipulation** works on the binary form of integers:

- \`x & y\` keeps bits set in both; \`x | y\` keeps bits set in either; \`x ^ y\` keeps bits that differ.
- \`x & 1\` is the lowest bit, so it tells odd from even.
- \`x ^ x = 0\` and \`x ^ 0 = x\`, so XOR-ing a list where every value appears twice except one leaves the odd one out.

Shifts multiply or divide by powers of two: \`1 << k\` is \`2^k\`.` },
    ] },
  ],
};
