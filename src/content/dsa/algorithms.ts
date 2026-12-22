import type { CodeListing } from "@/engine/visualization/types";
import { SORTS, type SortName, type SortTrace } from "@/engine/execution/sorting";
import { binarySearch, linearSearch, BINARY_LISTING, LINEAR_LISTING, type SearchTrace } from "@/engine/execution/searching";
import { runLinkedList, runSlots, type ListTrace, type SlotsTrace, OPS_HELP, LIST_OPS_HELP } from "@/engine/execution/linear";
import { CIRCULAR_LISTING, LINKED_LIST_LISTING, QUEUE_LISTING, STACK_LISTING } from "@/engine/execution/linear.listings";
import { runHeap, runTree, HEAP_OPS_HELP, TREE_OPS_HELP, type HeapTrace, type TreeTrace } from "@/engine/execution/tree";
import { AVL_LISTING, BST_LISTING, HEAP_TREE_LISTING } from "@/engine/execution/tree.listings";
import { parseGraph, runBellmanFord, runBfs, runDfs, runDijkstra, runKruskal, runTopo, type BellmanTrace, type BfsTrace, type DfsTrace, type DijkstraTrace, type KruskalTrace, type TopoTrace } from "@/engine/execution/graph";
import { BELLMAN_LISTING, BFS_LISTING, DFS_LISTING, DIJKSTRA_LISTING, KRUSKAL_LISTING, TOPO_LISTING } from "@/engine/execution/graph.listings";
import { ARRAY_LISTING, ARRAY_OPS_HELP, GREEDY_LISTING, SLIDING_LISTING, STRING_LISTING, STRING_OPS_HELP, TWO_POINTERS_LISTING, runArrayOps, runGreedyCoins, runSlidingWindow, runStringOp, runTwoPointers, type ArrayTrace } from "@/engine/execution/arrays";
import { BUBBLE_LISTING, SELECTION_LISTING, INSERTION_LISTING, MERGE_LISTING, QUICK_LISTING, HEAP_LISTING } from "@/engine/execution/sorting.listings";

export type AlgoRun =
  | { kind: "sort"; trace: SortTrace }
  | { kind: "search"; trace: SearchTrace }
  | { kind: "slots"; trace: SlotsTrace }
  | { kind: "list"; trace: ListTrace }
  | { kind: "tree"; trace: TreeTrace }
  | { kind: "heap"; trace: HeapTrace }
  | { kind: "array"; trace: ArrayTrace<unknown> }
  | { kind: "graph"; trace: BfsTrace | DfsTrace | DijkstraTrace | BellmanTrace | TopoTrace | KruskalTrace };

/** Everything a lesson's lab can be asked to run. Each lesson uses the fields its kind needs. */
export interface LabInput { numbers: number[]; target: number; ops: string; capacity: number; graph: string; start: string; /** a word, for the string lesson */ text?: string }
export interface TestCase { input: number[]; text?: string; target?: number; ops?: string; capacity?: number; graph?: string; start?: string; /** hand-written expected summary for structure lessons */ expect?: string }

export interface Complexity { best: string; average: string; worst: string; space: string; note: string }
export interface AlgorithmLesson {
  slug: string;
  title: string;
  summary: string;
  group: string;
  kind: "sort" | "search" | "slots" | "list" | "tree" | "heap" | "graph" | "array";
  /** Only for kind "array": which input boxes the lab shows. `numbers: false` hides the list; `target`, `text` and `ops` are the box labels. */
  inputs?: { numbers?: string | false; target?: string; text?: string; ops?: boolean };
  defaultText?: string;
  run: (i: LabInput) => AlgoRun;
  listing: CodeListing;
  defaultInput: number[];
  defaultTarget: number;
  defaultOps: string;
  defaultCapacity: number;
  opsHelp: string;
  /** graph lessons */
  defaultGraph?: string;
  defaultStart?: string;
  needsStart?: boolean;
  graphHelp?: string;
  needsSorted: boolean;
  concept: string;
  useCases: string[];
  steps: string[];
  complexity: Complexity;
  /** Existing problem slugs in the practice library (see prisma/data/roadmap.mjs). */
  practice: { slug: string; title: string }[];
  testCases: TestCase[];
}

const SORT_CASES = [{ input: [] }, { input: [7] }, { input: [3, 3, 3] }, { input: [5, 2, 9, 1, 5, 6] }, { input: [-4, 0, -9, 12, 3] }, { input: [9, 8, 7, 6, 5] }];
const SEARCH_CASES = [{ input: [], target: 1 }, { input: [4], target: 4 }, { input: [1, 3, 5, 7, 9], target: 7 }, { input: [1, 3, 5, 7, 9], target: 4 }, { input: [-8, -3, 0, 2], target: -3 }];
const sortRun = (n: SortName) => (i: LabInput): AlgoRun => ({ kind: "sort", trace: SORTS[n](i.numbers) });
const NONE = { defaultOps: "", defaultCapacity: 0, opsHelp: "" };
const sortLesson = (o: Pick<AlgorithmLesson, "slug" | "title" | "summary" | "listing" | "concept" | "useCases" | "steps" | "complexity"> & { name: SortName; practice?: AlgorithmLesson["practice"] }): AlgorithmLesson => ({
  group: "Sorting", kind: "sort", ...NONE, run: sortRun(o.name), defaultInput: [6, 3, 8, 2, 9, 4], defaultTarget: 0, needsSorted: false, practice: o.practice ?? [], testCases: SORT_CASES,
  slug: o.slug, title: o.title, summary: o.summary, listing: o.listing, concept: o.concept, useCases: o.useCases, steps: o.steps, complexity: o.complexity,
});

export const ALGORITHM_LESSONS: AlgorithmLesson[] = [
  {
    slug: "linear-search", title: "Linear search", summary: "Check every element until you find a match.", group: "Searching", kind: "search",
    ...NONE, run: (i) => ({ kind: "search", trace: linearSearch(i.numbers, i.target) }), listing: LINEAR_LISTING, defaultInput: [7, 3, 9, 4, 1, 8], defaultTarget: 4, needsSorted: false,
    concept: "Linear search walks through a list from the first element to the last and stops as soon as it finds the target. It needs no ordering, so it works on any list.",
    useCases: ["Looking for a name in a short, unsorted list.", "Scanning log lines for the first error.", "Finding an item in a collection that rarely gets searched, where sorting it first would cost more than it saves."],
    steps: ["Start at index 0.", "Compare the current element with the target.", "If they are equal, return the index.", "Otherwise move to the next element.", "If you run out of elements, return -1."],
    complexity: { best: "O(1)", average: "O(n)", worst: "O(n)", space: "O(1)", note: "Best case: the target is first. Worst case: it is last or missing, so every element is checked." },
    practice: [{ slug: "two-sum", title: "Two sum" }], testCases: SEARCH_CASES,
  },
  {
    slug: "binary-search", title: "Binary search", summary: "Halve a sorted range each step.", group: "Searching", kind: "search",
    ...NONE, run: (i) => ({ kind: "search", trace: binarySearch(i.numbers, i.target) }), listing: BINARY_LISTING, defaultInput: [2, 5, 8, 12, 16, 23, 38, 56, 72, 91], defaultTarget: 23, needsSorted: true,
    concept: "Binary search looks at the middle element of a sorted range. If the target is smaller it keeps the left half, if larger the right half. Each comparison throws away half of what is left.",
    useCases: ["Dictionary and phone-book lookups.", "Finding a version in a sorted release history (git bisect works the same way).", "Searching sorted database indexes."],
    steps: ["Set low to the first index and high to the last.", "While low ≤ high, compute mid.", "If arr[mid] equals the target, return mid.", "If arr[mid] is smaller, set low = mid + 1; otherwise set high = mid − 1.", "If the range becomes empty, return -1."],
    complexity: { best: "O(1)", average: "O(log n)", worst: "O(log n)", space: "O(1)", note: "A million sorted items need at most about 20 comparisons. The array must already be sorted." },
    practice: [{ slug: "binary-search-index", title: "Binary search index" }], testCases: SEARCH_CASES,
  },
  sortLesson({ slug: "bubble-sort", title: "Bubble sort", summary: "Swap neighbours until nothing is out of order.", name: "bubble", listing: BUBBLE_LISTING,
    concept: "Bubble sort repeatedly compares neighbouring elements and swaps them if they are in the wrong order. After each pass the largest remaining value has bubbled to the end.",
    useCases: ["Teaching how sorting and swapping work.", "Checking whether a very small list is already sorted (the early exit makes this O(n)).", "Rarely used in production: faster algorithms exist."],
    steps: ["Compare each pair of neighbours from left to right.", "Swap the pair if the left one is larger.", "After a pass, the largest unsorted value is in its final place.", "Repeat on the shorter unsorted part.", "Stop early if a pass makes no swaps."],
    complexity: { best: "O(n)", average: "O(n²)", worst: "O(n²)", space: "O(1)", note: "Best case needs the early exit on already sorted input. Stable: equal values keep their order." } }),
  sortLesson({ slug: "selection-sort", title: "Selection sort", summary: "Pick the smallest remaining value and put it next.", name: "selection", listing: SELECTION_LISTING,
    concept: "Selection sort grows a sorted section at the front. Each round it scans the unsorted rest for the smallest value and swaps it into place.",
    useCases: ["When writes are expensive: it does at most n − 1 swaps.", "Small lists where simplicity matters."],
    steps: ["Assume the first unsorted element is the minimum.", "Scan the rest, updating the minimum when a smaller value appears.", "Swap the minimum into the first unsorted position.", "Move the boundary one place right and repeat."],
    complexity: { best: "O(n²)", average: "O(n²)", worst: "O(n²)", space: "O(1)", note: "It always scans the whole unsorted part, so already sorted input is no faster. Not stable." } }),
  sortLesson({ slug: "insertion-sort", title: "Insertion sort", summary: "Insert each value into the sorted part on its left.", name: "insertion", listing: INSERTION_LISTING,
    concept: "Insertion sort works like sorting playing cards in your hand: take the next card and slide it left past every larger card until it fits.",
    useCases: ["Small or nearly sorted data (it is very fast there).", "As the finishing step inside hybrid sorts such as Timsort.", "Sorting a stream as items arrive."],
    steps: ["Treat the first element as a sorted prefix.", "Lift the next element out as the key.", "Shift larger prefix elements one place right.", "Drop the key into the gap.", "Repeat until the whole array is the prefix."],
    complexity: { best: "O(n)", average: "O(n²)", worst: "O(n²)", space: "O(1)", note: "Best case is already sorted input. Stable." } }),
  sortLesson({ slug: "merge-sort", title: "Merge sort", summary: "Split, sort the halves, merge them.", name: "merge", listing: MERGE_LISTING,
    concept: "Merge sort splits the array in half until each piece has one element, then merges pairs of sorted pieces back together by repeatedly taking the smaller front element.",
    useCases: ["Sorting linked lists and very large files that do not fit in memory.", "When you need a stable sort with guaranteed O(n log n) time.", "Divide-and-conquer teaching example."],
    steps: ["If the range has at most one element, it is sorted.", "Split the range at the middle.", "Sort the left half, then the right half.", "Copy both halves.", "Merge: repeatedly take the smaller of the two front values.", "Copy whatever remains."],
    complexity: { best: "O(n log n)", average: "O(n log n)", worst: "O(n log n)", space: "O(n)", note: "The extra copies need O(n) space. Stable." },
    practice: [{ slug: "merge-intervals", title: "Merge intervals" }] }),
  sortLesson({ slug: "quick-sort", title: "Quick sort", summary: "Partition around a pivot, then recurse.", name: "quick", listing: QUICK_LISTING,
    concept: "Quick sort picks a pivot, moves smaller values to its left and larger ones to its right, then sorts each side the same way. The pivot ends up in its final position after every partition.",
    useCases: ["General-purpose in-memory sorting (the idea behind many library sorts).", "When average speed and low extra memory matter more than a worst-case guarantee."],
    steps: ["Choose the last element as pivot.", "Scan left to right, moving values ≤ pivot into the left part.", "Swap the pivot into the gap between the parts.", "Recursively sort the left part and the right part."],
    complexity: { best: "O(n log n)", average: "O(n log n)", worst: "O(n²)", space: "O(log n)", note: "Worst case happens with this pivot rule on already sorted input. Space is the recursion depth. Not stable." } }),
  sortLesson({ slug: "heap-sort", title: "Heap sort", summary: "Build a max-heap, then pull the largest out repeatedly.", name: "heap", listing: HEAP_LISTING,
    concept: "Heap sort first rearranges the array into a max-heap, where every parent is at least as large as its children. It then swaps the root (the maximum) to the end and repairs the heap, shrinking it by one each time.",
    useCases: ["When you need O(n log n) worst case with O(1) extra space.", "Understanding priority queues, which use the same heap."],
    steps: ["Build a max-heap by sifting down from the last parent to the root.", "Swap the root with the last heap element.", "Shrink the heap by one; the swapped-out value is final.", "Sift the new root down to restore the heap.", "Repeat until the heap is empty."],
    complexity: { best: "O(n log n)", average: "O(n log n)", worst: "O(n log n)", space: "O(1)", note: "Not stable. Poor cache behaviour makes it slower than quick sort in practice." } }),
];

const slotLesson = (o: { slug: string; title: string; summary: string; kind: "stack" | "queue" | "circular"; listing: AlgorithmLesson["listing"]; defaultOps: string; concept: string; useCases: string[]; steps: string[]; complexity: Complexity; testCases: TestCase[]; practice?: AlgorithmLesson["practice"] }): AlgorithmLesson => ({
  group: "Linear structures", defaultInput: [], defaultTarget: 0, needsSorted: false, defaultCapacity: 5, opsHelp: OPS_HELP[o.kind], practice: o.practice ?? [],
  ...o, kind: "slots", run: (i) => ({ kind: "slots", trace: runSlots(o.kind, i.ops, i.capacity) }),
} as AlgorithmLesson);

const STRUCTURES: AlgorithmLesson[] = [
  slotLesson({ slug: "stack", title: "Stack", summary: "Last in, first out.", kind: "stack", listing: STACK_LISTING, defaultOps: "push 4, push 7, push 2, pop, peek, pop, pop, pop",
    concept: "A stack only lets you touch its top. You push a value onto the top and pop the most recent one off, so the last value in is the first value out, like a pile of plates.",
    useCases: ["The call stack that tracks function calls (and why runaway recursion overflows).", "Undo history in editors.", "Checking balanced brackets and evaluating expressions.", "Depth-first search."],
    steps: ["Keep the items in an array and track the top.", "push: if the stack is full report overflow, otherwise place the value on top.", "pop: if it is empty report underflow, otherwise remove and return the top.", "peek: read the top without removing it."],
    complexity: { best: "O(1)", average: "O(1)", worst: "O(1)", space: "O(n)", note: "push, pop and peek never look at anything but the top. Space is the n items stored." },
    testCases: [{ input: [], ops: "push 1, push 2, pop", capacity: 3, expect: "ok ok 2" }, { input: [], ops: "pop", capacity: 2, expect: "underflow" }, { input: [], ops: "push 1, push 2, push 3", capacity: 2, expect: "ok ok overflow" }, { input: [], ops: "push 5, peek, peek", capacity: 3, expect: "ok 5 5" }, { input: [], ops: "", capacity: 3, expect: "" }],
    practice: [{ slug: "valid-parentheses", title: "Valid parentheses" }] }),
  slotLesson({ slug: "queue", title: "Queue", summary: "First in, first out, with a fixed array.", kind: "queue", listing: QUEUE_LISTING, defaultOps: "enqueue 1, enqueue 2, enqueue 3, enqueue 4, enqueue 5, dequeue, dequeue, enqueue 6",
    concept: "A queue serves values in the order they arrived. New values join at the rear and leave from the front. In this array version the front and rear only move forward, so slots freed at the front are never reused. Watch the last enqueue.",
    useCases: ["Print queues and task schedulers.", "Breadth-first search.", "Buffering requests between a fast producer and a slower consumer."],
    steps: ["Keep front (next to leave) and rear (last to arrive).", "enqueue: if rear is at the last slot report overflow, otherwise move rear forward and store the value.", "dequeue: if front has passed rear report underflow, otherwise return the value at front and move front forward.", "Notice that overflow can happen while slots at the front are empty. The circular queue solves this."],
    complexity: { best: "O(1)", average: "O(1)", worst: "O(1)", space: "O(n)", note: "Every operation touches only the front or the rear." },
    practice: [{ slug: "josephus-survivor", title: "Josephus survivor" }],
    testCases: [{ input: [], ops: "enqueue 1, enqueue 2, dequeue, dequeue, dequeue", capacity: 3, expect: "ok ok 1 2 underflow" }, { input: [], ops: "enqueue 1, enqueue 2, enqueue 3, dequeue, enqueue 4", capacity: 3, expect: "ok ok ok 1 overflow" }, { input: [], ops: "dequeue", capacity: 2, expect: "underflow" }, { input: [], ops: "enqueue 8, peek", capacity: 2, expect: "ok 8" }] }),
  slotLesson({ slug: "circular-queue", title: "Circular queue", summary: "A queue whose indexes wrap around.", kind: "circular", listing: CIRCULAR_LISTING, defaultOps: "enqueue 1, enqueue 2, enqueue 3, enqueue 4, enqueue 5, dequeue, dequeue, enqueue 6, enqueue 7, enqueue 8",
    concept: "A circular queue treats the array as a ring. When an index reaches the end it wraps to 0 using modulo, so slots freed by dequeue are reused. It is full only when it really holds capacity values.",
    useCases: ["Fixed-size buffers for audio, video and keyboard input.", "Network packet buffers.", "Round-robin scheduling."],
    steps: ["Keep front and size.", "The rear slot is (front + size) mod capacity.", "enqueue: if size equals capacity report overflow, otherwise store at the rear slot and grow size.", "dequeue: if size is 0 report underflow, otherwise return the value at front, move front forward modulo capacity and shrink size."],
    complexity: { best: "O(1)", average: "O(1)", worst: "O(1)", space: "O(n)", note: "Same cost as a plain queue, but with no wasted slots." },
    testCases: [{ input: [], ops: "enqueue 1, enqueue 2, enqueue 3, dequeue, enqueue 4", capacity: 3, expect: "ok ok ok 1 ok" }, { input: [], ops: "enqueue 1, enqueue 2, enqueue 3", capacity: 2, expect: "ok ok overflow" }, { input: [], ops: "dequeue, peek", capacity: 2, expect: "underflow underflow" }, { input: [], ops: "enqueue 1, dequeue, enqueue 2, dequeue", capacity: 1, expect: "ok 1 ok 2" }] }),
  {
    slug: "linked-list", title: "Singly linked list", summary: "Nodes joined by next pointers.", group: "Linear structures", kind: "list",
    run: (i) => ({ kind: "list", trace: runLinkedList(i.numbers, i.ops) }), listing: LINKED_LIST_LISTING, defaultInput: [3, 5, 8], defaultTarget: 0,
    defaultOps: "insertHead 1, insertTail 9, insertAt 2 4, search 8, delete 5, reverse", defaultCapacity: 0, opsHelp: LIST_OPS_HELP, needsSorted: false,
    concept: "A singly linked list stores each value in a node that points to the next node. Only the head is known directly, so reaching a node means following next pointers from the head. In return, inserting or deleting needs only a few pointer changes and no shifting.",
    useCases: ["Building stacks and queues with no fixed capacity.", "Undo chains and playlists.", "Hash-table buckets that chain colliding keys.", "Memory allocators' free lists."],
    steps: ["insertHead: create a node, point its next at the old head, move head to it.", "insertTail: walk to the last node and point its next at the new node.", "insertAt: walk to the node before the position, link the new node to prev.next, then link prev to it. The order matters.", "delete: walk with prev and cur, then set prev.next to cur.next (or move head).", "reverse: walk once, flipping each next pointer with prev, cur and next."],
    complexity: { best: "O(1)", average: "O(n)", worst: "O(n)", space: "O(1)", note: "insertHead is O(1). insertTail, insertAt, delete, search and reverse walk the list. Extra space is O(1) beyond the nodes themselves." },
    practice: [{ slug: "remove-nth-from-end", title: "Remove nth node from end" }],
    testCases: [{ input: [1, 2, 3], ops: "insertHead 0", expect: "[0, 1, 2, 3]" }, { input: [1, 2, 3], ops: "reverse", expect: "[3, 2, 1]" }, { input: [1, 2, 3], ops: "delete 2", expect: "[1, 3]" }, { input: [1, 2, 3], ops: "insertAt 9 5", expect: "[1, 2, 3]" }, { input: [], ops: "reverse", expect: "[]" }, { input: [], ops: "insertTail 4", expect: "[4]" }, { input: [2, 2, 2], ops: "delete 2", expect: "[2, 2]" }],
  },
];

const TRAVERSE_BASE = "insert 8, insert 4, insert 12, insert 2, insert 6, insert 10, insert 14";
const treeCase = (ops: string, expect: string, input: number[] = []): TestCase => ({ input, ops, expect });
const TREES: AlgorithmLesson[] = [
  {
    slug: "binary-search-tree", title: "Binary search tree", summary: "Smaller values go left, larger go right.", group: "Trees", kind: "tree", ...NONE, opsHelp: TREE_OPS_HELP.bst,
    run: (i) => ({ kind: "tree", trace: runTree("bst", i.ops) }), listing: BST_LISTING, defaultInput: [], defaultTarget: 0, needsSorted: false,
    defaultOps: "insert 8, insert 4, insert 12, insert 2, insert 6, insert 10, insert 14, search 6, delete 4, delete 8, inorder",
    concept: "A binary tree gives every node at most two children. In a binary search tree every value in a node's left subtree is smaller than the node and every value in its right subtree is larger. That ordering lets search, insert and delete discard a whole subtree with each comparison.",
    useCases: ["Ordered sets and maps (many language libraries use balanced variants).", "Database indexes that need range queries.", "Autocomplete and spell-check ordering."],
    steps: ["insert: walk down comparing, and attach the new node where the walk falls off the tree.", "search: the same walk; stop on a match or when you reach an empty spot.", "delete a leaf: just remove it.", "delete a node with one child: replace it with that child.", "delete a node with two children: copy in the smallest value of its right subtree (the in-order successor), then delete that value from the right subtree."],
    complexity: { best: "O(log n)", average: "O(log n)", worst: "O(n)", space: "O(n)", note: "The tree's height decides the cost. Inserting sorted values makes a chain of height n, the O(n) worst case. The AVL tree prevents that." },
    practice: [{ slug: "validate-bst", title: "Validate BST" }, { slug: "max-depth-binary-tree", title: "Max depth of a binary tree" }],
    testCases: [treeCase("insert 5, insert 3, insert 8", "[3, 5, 8]"), treeCase("insert 5, insert 5", "[5]"), treeCase("insert 5, insert 3, insert 8, delete 5", "[3, 8]"), treeCase("delete 1", "[]"), treeCase("insert 2, insert 1, insert 3, preorder", "[2, 1, 3]"), treeCase("insert -4, insert 0, insert -9", "[-9, -4, 0]")],
  },
  {
    slug: "tree-traversal", title: "Tree traversal", summary: "Visit every node: in-order, pre-order, post-order, level-order.", group: "Trees", kind: "tree", ...NONE, opsHelp: TREE_OPS_HELP.bst,
    run: (i) => ({ kind: "tree", trace: runTree("bst", i.ops) }), listing: BST_LISTING, defaultInput: [], defaultTarget: 0, needsSorted: false,
    defaultOps: `${TRAVERSE_BASE}, inorder, preorder, postorder, bfs`,
    concept: "A traversal visits each node exactly once. Depth-first traversals (in-order, pre-order, post-order) differ only in when a node is visited relative to its two subtrees. Breadth-first (level-order) uses a queue to visit the tree one level at a time.",
    useCases: ["In-order on a search tree gives the values in sorted order.", "Pre-order copies or serializes a tree (parents before children).", "Post-order deletes a tree or evaluates an expression tree (children before parents).", "Level-order finds the shortest path in an unweighted tree and prints levels."],
    steps: ["In-order: left subtree, node, right subtree.", "Pre-order: node, left subtree, right subtree.", "Post-order: left subtree, right subtree, node.", "Level-order: put the root in a queue; repeatedly dequeue a node, visit it and enqueue its children."],
    complexity: { best: "O(n)", average: "O(n)", worst: "O(n)", space: "O(h)", note: "Every node is visited once. The depth-first versions use O(h) stack space for tree height h; level-order uses O(w) queue space for the widest level." },
    practice: [{ slug: "max-depth-binary-tree", title: "Max depth of a binary tree" }],
    testCases: [treeCase(`${TRAVERSE_BASE}, inorder`, "[2, 4, 6, 8, 10, 12, 14]"), treeCase(`${TRAVERSE_BASE}, preorder`, "[8, 4, 2, 6, 12, 10, 14]"), treeCase(`${TRAVERSE_BASE}, postorder`, "[2, 6, 4, 10, 14, 12, 8]"), treeCase(`${TRAVERSE_BASE}, bfs`, "[8, 4, 12, 2, 6, 10, 14]"), treeCase("inorder", "[]"), treeCase("insert 1, postorder", "[1]")],
  },
  {
    slug: "avl-tree", title: "AVL tree", summary: "A search tree that rotates to stay balanced.", group: "Trees", kind: "tree", ...NONE, opsHelp: TREE_OPS_HELP.avl,
    run: (i) => ({ kind: "tree", trace: runTree("avl", i.ops) }), listing: AVL_LISTING, defaultInput: [], defaultTarget: 0, needsSorted: false,
    defaultOps: "insert 1, insert 2, insert 3, insert 4, insert 5, insert 6, insert 7, preorder",
    concept: "An AVL tree is a binary search tree that keeps every node's balance factor (left height minus right height) between −1 and +1. After each insert it walks back up, and if a node becomes unbalanced it fixes it with one or two rotations. Try inserting 1 to 7 in order: a plain BST becomes a chain, the AVL tree stays perfectly balanced.",
    useCases: ["Lookup-heavy ordered maps where worst-case speed matters.", "In-memory indexes.", "Understanding red-black trees and other self-balancing trees."],
    steps: ["Insert like a BST.", "On the way back up, recompute each node's height and balance factor.", "Left-left (balance > 1, new value in the left child's left subtree): rotate right.", "Right-right: rotate left.", "Left-right: rotate the left child left, then rotate the node right.", "Right-left: rotate the right child right, then rotate the node left."],
    complexity: { best: "O(log n)", average: "O(log n)", worst: "O(log n)", space: "O(n)", note: "The height is always O(log n), so search and insert stay logarithmic. This lesson covers insert, search and traversal; AVL delete is not included." },
    practice: [{ slug: "validate-bst", title: "Validate BST" }],
    testCases: [treeCase("insert 1, insert 2, insert 3, preorder", "[2, 1, 3]"), treeCase("insert 3, insert 1, insert 2, preorder", "[2, 1, 3]"), treeCase("insert 1, insert 3, insert 2, preorder", "[2, 1, 3]"), treeCase("insert 1, insert 2, insert 3, insert 4, insert 5, insert 6, insert 7, preorder", "[4, 2, 1, 3, 6, 5, 7]"), treeCase("insert 5, insert 5, preorder", "[5]"), treeCase("bfs", "[]")],
  },
  {
    slug: "heap", title: "Max-heap", summary: "A tree stored in an array where parents beat children.", group: "Trees", kind: "heap", ...NONE, opsHelp: HEAP_OPS_HELP,
    run: (i) => ({ kind: "heap", trace: runHeap(i.numbers, i.ops) }), listing: HEAP_TREE_LISTING, defaultInput: [4, 10, 3, 5, 1], defaultTarget: 0,
    defaultOps: "insert 12, extract, extract, insert 7", needsSorted: false,
    concept: "A max-heap is a complete binary tree in which every parent is at least as large as its children, so the maximum is always at the root. It is stored in a plain array: the children of index i are at 2i + 1 and 2i + 2. Insert adds at the end and sifts up; extract takes the root, moves the last value to the root and sifts down.",
    useCases: ["Priority queues (task schedulers, Dijkstra's algorithm).", "Finding the top k items in a stream.", "Heap sort."],
    steps: ["insert: append at the end, then swap upward while the parent is smaller.", "extract: save the root, move the last value to the root.", "Sift down: swap with the larger child until both children are smaller.", "peek: the maximum is always at index 0."],
    complexity: { best: "O(1)", average: "O(log n)", worst: "O(log n)", space: "O(n)", note: "Reading the maximum is O(1). Insert and extract move along one root-to-leaf path, which has O(log n) nodes." },
    practice: [{ slug: "kth-largest-element", title: "Kth largest element" }],
    testCases: [{ input: [], ops: "insert 5, insert 9, insert 1", expect: "[9, 5, 1]" }, { input: [], ops: "insert 5, insert 9, extract", expect: "[5]" }, { input: [], ops: "extract", expect: "[]" }, { input: [3, 1, 2], ops: "", expect: "[3, 1, 2]" }, { input: [1, 2, 3], ops: "", expect: "[3, 1, 2]" }, { input: [-5, -1], ops: "insert 0", expect: "[0, -5, -1]" }],
  },
];

const G_UND = "A-B, A-C, B-D, C-D, D-E, C-F";
const gcase = (graph: string, start: string, expect: string): TestCase => ({ input: [], graph, start, expect });
const graphLesson = (o: Omit<AlgorithmLesson, "group" | "kind" | "defaultInput" | "defaultTarget" | "defaultOps" | "defaultCapacity" | "opsHelp" | "needsSorted">): AlgorithmLesson => ({ group: "Graphs", kind: "graph", defaultInput: [], defaultTarget: 0, ...NONE, needsSorted: false, ...o });

const GRAPHS: AlgorithmLesson[] = [
  graphLesson({ slug: "breadth-first-search", title: "Breadth-first search", summary: "Explore level by level with a queue.", listing: BFS_LISTING, defaultGraph: G_UND, defaultStart: "A", needsStart: true, graphHelp: "A-B, A-C, B-D (undirected, one edge per pair)",
    run: (i) => ({ kind: "graph", trace: runBfs(parseGraph(i.graph, { directed: false, weights: "none" }), i.start.trim()) }),
    concept: "Breadth-first search visits every node one step from the start, then every node two steps away, and so on. A queue keeps the order: nodes discovered first are explored first. Because of that, the distance it records is the fewest edges from the start to each node.",
    useCases: ["Shortest path in an unweighted graph (fewest hops, fewest moves in a puzzle).", "Finding everything within k connections (friends of friends).", "Crawling a website level by level."],
    steps: ["Give the start distance 0 and enqueue it.", "Dequeue a node u.", "For each neighbour v (alphabetical order here) that has no distance yet: set its distance to dist[u] + 1, remember u as its predecessor and enqueue it.", "Repeat until the queue is empty."],
    complexity: { best: "O(V + E)", average: "O(V + E)", worst: "O(V + E)", space: "O(V)", note: "Every node is enqueued once and every edge is looked at a constant number of times. V is the number of nodes and E the number of edges." },
    practice: [{ slug: "shortest-path-unweighted", title: "Shortest path (unweighted)" }, { slug: "number-of-islands", title: "Number of islands" }],
    testCases: [gcase("A-B, A-C, B-D, C-D, D-E", "A", "A B C D E"), gcase("A-B, X-Y", "A", "A B"), gcase("A", "A", "A"), gcase("A-C, A-B", "A", "A B C"), gcase("A-B, B-C, C-D", "C", "C B D A")] }),
  graphLesson({ slug: "depth-first-search", title: "Depth-first search", summary: "Go as deep as possible, then backtrack.", listing: DFS_LISTING, defaultGraph: G_UND, defaultStart: "A", needsStart: true, graphHelp: "A-B, A-C, B-D (undirected, one edge per pair)",
    run: (i) => ({ kind: "graph", trace: runDfs(parseGraph(i.graph, { directed: false, weights: "none" }), i.start.trim()) }),
    concept: "Depth-first search follows one path as far as it can, and only when it hits a dead end does it back up and try the next branch. The call stack remembers the way back, so recursion is a natural fit.",
    useCases: ["Detecting cycles and finding connected components.", "Solving mazes and puzzles by trying a path and backtracking.", "Topological ordering and many tree algorithms."],
    steps: ["Visit the start and mark it.", "For each neighbour (alphabetical order here) that is unvisited, remember where you came from and recurse into it.", "When a node has no unvisited neighbours left, return to the caller (backtrack).", "The recursion ends when the start node returns."],
    complexity: { best: "O(V + E)", average: "O(V + E)", worst: "O(V + E)", space: "O(V)", note: "Each node is visited once and each edge examined once or twice. Space is the recursion depth, up to V on a long path." },
    practice: [{ slug: "number-of-islands", title: "Number of islands" }],
    testCases: [gcase("A-B, A-C, B-D, C-D, D-E", "A", "A B D C E"), gcase("A-B, X-Y", "A", "A B"), gcase("A", "A", "A"), gcase("A-B, B-C, C-D", "A", "A B C D"), gcase("A-C, A-B, B-C", "A", "A B C")] }),
  graphLesson({ slug: "dijkstra", title: "Dijkstra's algorithm", summary: "Shortest paths with non-negative weights.", listing: DIJKSTRA_LISTING,
    defaultGraph: "A-B 7, A-C 9, A-F 14, B-C 10, B-D 15, C-D 11, C-F 2, D-E 6, E-F 9", defaultStart: "A", needsStart: true, graphHelp: "A-B 7, B-C 2 (undirected, weights ≥ 0)",
    run: (i) => ({ kind: "graph", trace: runDijkstra(parseGraph(i.graph, { directed: false, weights: "nonneg" }), i.start.trim()) }),
    concept: "Dijkstra's algorithm finds the cheapest path from one start node to every other node when no edge has a negative weight. It repeatedly settles the unsettled node that is currently closest, and then checks whether going through that node gives a cheaper route to its neighbours (relaxation).",
    useCases: ["GPS and map routing.", "Network routing protocols such as OSPF.", "Cheapest-cost problems in games and logistics."],
    steps: ["Set every distance to ∞ except the start at 0.", "Pick the unsettled node with the smallest distance: that distance is final.", "For each neighbour, if distance[u] + weight is smaller than its current distance, update the distance and remember u as the predecessor.", "Repeat until every reachable node is settled.", "Follow predecessors backwards to read off an actual path."],
    complexity: { best: "O(V²)", average: "O(V²)", worst: "O(V²)", space: "O(V)", note: "This version scans for the minimum, costing O(V²). With a binary heap (see the Max-heap lesson, using a min-heap) it becomes O((V + E) log V). It breaks with negative weights." },
    practice: [], testCases: [gcase("A-B 7, A-C 9, A-F 14, B-C 10, B-D 15, C-D 11, C-F 2, D-E 6, E-F 9", "A", "A=0 B=7 C=9 D=20 E=20 F=11"), gcase("A-B 4, A-C 2, C-B 1, B-D 5, C-D 8, X-Y 1", "A", "A=0 B=3 C=2 D=8 X=∞ Y=∞"), gcase("A-B 0, B-C 0", "A", "A=0 B=0 C=0"), gcase("A", "A", "A=0"), gcase("A-B 5", "B", "A=5 B=0")] }),
  graphLesson({ slug: "bellman-ford", title: "Bellman-Ford", summary: "Shortest paths even with negative edges.", listing: BELLMAN_LISTING,
    defaultGraph: "A>B 4, A>C 5, B>C -3, C>D 2", defaultStart: "A", needsStart: true, graphHelp: "A>B 4, B>C -3 (directed, any weights)",
    run: (i) => ({ kind: "graph", trace: runBellmanFord(parseGraph(i.graph, { directed: true, weights: "any" }), i.start.trim()) }),
    concept: "Bellman-Ford relaxes every edge, over and over. A shortest path has at most V − 1 edges, so V − 1 rounds are enough to settle every distance. If an edge can still be improved after that, the graph has a negative cycle and shortest paths do not exist. Try changing the default so the cycle A→B→C→A has a negative total.",
    useCases: ["Graphs with negative weights, such as currency exchange or cost-and-rebate networks.", "Detecting arbitrage (a negative cycle in log-rates).", "Distance-vector routing (RIP)."],
    steps: ["Set every distance to ∞ except the start at 0.", "Repeat V − 1 times: for every edge (u, v, w), if dist[u] + w < dist[v], update dist[v] and pred[v].", "Stop early if a whole round changes nothing.", "Check every edge once more. If any can still improve, report a negative cycle."],
    complexity: { best: "O(E)", average: "O(V · E)", worst: "O(V · E)", space: "O(V)", note: "With the early stop, a graph that settles in one round costs O(E). In the worst case there are V − 1 rounds over E edges." },
    practice: [], testCases: [gcase("A>B 4, A>C 5, B>C -3, C>D 2", "A", "A=0 B=4 C=1 D=3"), gcase("A>B 1, B>C -3, C>A 1", "A", "negative cycle"), gcase("A>B 1, B>C 1", "A", "A=0 B=1 C=2"), gcase("A>B 3", "B", "A=∞ B=0"), gcase("A", "A", "A=0")] }),
  graphLesson({ slug: "topological-sort", title: "Topological sort", summary: "Order tasks so prerequisites come first.", listing: TOPO_LISTING,
    defaultGraph: "A>C, B>C, C>D, B>E, D>F, E>F", defaultStart: "", needsStart: false, graphHelp: "A>C, B>C (directed, no weights)",
    run: (i) => ({ kind: "graph", trace: runTopo(parseGraph(i.graph, { directed: true, weights: "none" })) }),
    concept: "A topological order lists the nodes of a directed graph so that every edge points forward: if A must happen before B, A comes first. It exists exactly when the graph has no cycle. Kahn's algorithm builds it by repeatedly taking a node that nothing is waiting on (in-degree 0).",
    useCases: ["Build systems and package managers (compile dependencies first).", "Course prerequisites and task scheduling.", "Spreadsheet formula evaluation order."],
    steps: ["Count the in-degree of every node.", "Put all nodes with in-degree 0 in a queue.", "Dequeue a node, append it to the order, and subtract 1 from the in-degree of each node it points to.", "Enqueue any node whose in-degree reaches 0.", "If fewer nodes were ordered than exist, there is a cycle and no valid order."],
    complexity: { best: "O(V + E)", average: "O(V + E)", worst: "O(V + E)", space: "O(V)", note: "Every node is queued once and every edge removed once." },
    practice: [], testCases: [gcase("A>C, B>C, C>D, B>E, D>F, E>F", "", "A B C E D F"), gcase("A>B, B>A", "", "cycle"), gcase("A>B, B>C", "", "A B C"), gcase("A>B, Z", "", "A Z B"), gcase("A", "", "A")] }),
  graphLesson({ slug: "minimum-spanning-tree", title: "Minimum spanning tree (Kruskal)", summary: "Connect everything as cheaply as possible.", listing: KRUSKAL_LISTING,
    defaultGraph: "A-B 1, B-C 2, A-C 3, C-D 4, B-D 5, D-E 7, C-E 6", defaultStart: "", needsStart: false, graphHelp: "A-B 4, B-C 2 (undirected, every edge needs a weight)",
    run: (i) => ({ kind: "graph", trace: runKruskal(parseGraph(i.graph, { directed: false, weights: "required" })) }),
    concept: "A spanning tree connects every node using exactly V − 1 edges and no cycles. A minimum spanning tree does so with the smallest total weight. Kruskal's algorithm is greedy: go through the edges from cheapest to most expensive and keep each one unless it would close a cycle. A union-find structure answers 'are these two already connected?' quickly.",
    useCases: ["Laying cable, pipes or roads to connect sites at minimum cost.", "Network design and clustering.", "Approximation algorithms for harder problems."],
    steps: ["Start with every node in its own component.", "Sort the edges by weight.", "For each edge, find the component roots of its two ends.", "If the roots differ, accept the edge and merge the components; otherwise reject it, because it would form a cycle.", "Stop when all edges have been considered. A connected graph ends with V − 1 accepted edges."],
    complexity: { best: "O(E log E)", average: "O(E log E)", worst: "O(E log E)", space: "O(V)", note: "Sorting the edges dominates. Union-find operations are nearly constant time." },
    practice: [], testCases: [gcase("A-B 1, B-C 2, A-C 3, C-D 4, B-D 5, D-E 7, C-E 6", "", "total 13"), gcase("A-B 1, B-C 2, A-C 3", "", "total 3"), gcase("A-B 2, B-C 2, A-C 2", "", "total 4"), gcase("A-B 1, C-D 2", "", "total 3 (2 components)"), gcase("A-B 5", "", "total 5")] }),
];

const arrayCase = (input: number[], ops: string, expect: string): TestCase => ({ input, ops, expect });
const ARRAYS: AlgorithmLesson[] = [
  {
    slug: "array-operations", title: "Array operations", summary: "Insert, delete, update, swap and search in a fixed-order list.", group: "Arrays & strings", kind: "array",
    inputs: { numbers: "Starting array (up to 16 numbers)", ops: true },
    run: (i) => ({ kind: "array", trace: runArrayOps(i.numbers, i.ops) }), listing: ARRAY_LISTING, defaultInput: [4, 8, 15, 16, 23], defaultTarget: 0,
    defaultOps: "insert 2 99, delete 0, update 1 7, swap 0 3, search 23", defaultCapacity: 0, opsHelp: ARRAY_OPS_HELP, needsSorted: false,
    concept: "An array keeps its values in consecutive memory slots, so the value at any index can be read or overwritten in one step. The price is paid at the edges: inserting or deleting in the middle forces every later value to shift one slot to make room or close the gap.",
    useCases: ["Storing a fixed collection that is read far more often than it changes (pixels, scores, lookup tables).", "The storage behind stacks, queues, heaps and hash tables.", "Any code that needs the n-th item immediately, such as picking a random element."],
    steps: ["Read or update by index: go straight to the slot (one step).", "Insert at index i: grow by one slot, shift every value from the end back to i one place right, then write the new value.", "Delete at index i: shift every value after i one place left, then drop the unused last slot.", "Swap: exchange two slots (three assignments with a temporary).", "Search: with no ordering you must compare slot by slot from the front."],
    complexity: { best: "O(1)", average: "O(n)", worst: "O(n)", space: "O(1)", note: "Reading and updating an index are O(1). Insert and delete cost the number of values that have to shift (up to n, at the front). Search is O(n) on unordered data. Extra space is O(1) beyond the array itself." },
    practice: [{ slug: "two-sum", title: "Two sum" }, { slug: "max-subarray-sum", title: "Max subarray sum" }],
    testCases: [arrayCase([1, 2, 3], "insert 1 9", "[1, 9, 2, 3]"), arrayCase([1, 2, 3], "delete 0", "[2, 3]"), arrayCase([1, 2, 3], "swap 0 2", "[3, 2, 1]"), arrayCase([1, 2, 3], "update 1 7", "[1, 7, 3]"), arrayCase([], "insert 0 5", "[5]"), arrayCase([1, 2, 3], "delete 9", "[1, 2, 3]"), arrayCase([1, 2, 3], "search 2", "[1, 2, 3]"), arrayCase([5, 6], "insert 2 7, delete 0", "[6, 7]")],
  },
  {
    slug: "strings", title: "Strings", summary: "Reverse a word and test for a palindrome with two pointers.", group: "Arrays & strings", kind: "array",
    inputs: { numbers: false, text: "Word (1–14 characters, no spaces)", ops: true }, defaultText: "stack",
    run: (i) => ({ kind: "array", trace: runStringOp(i.text ?? "", i.ops) }), listing: STRING_LISTING, defaultInput: [], defaultTarget: 0,
    defaultOps: "reverse", defaultCapacity: 0, opsHelp: STRING_OPS_HELP, needsSorted: false,
    concept: "A string is an array of characters, so everything about arrays applies: indexing is O(1) and changing the length is expensive. Many string problems are solved with two pointers that start at the two ends and walk toward each other, which is how both reversing and the palindrome test work here. Comparison is case-sensitive: 'A' and 'a' are different characters.",
    useCases: ["Validating input such as palindromic codes or symmetric identifiers.", "Reversing text in place without allocating a second buffer.", "The starting point for parsing, searching and text-processing problems."],
    steps: ["Put one pointer l on the first character and one pointer r on the last.", "Reverse: swap the two characters, then move l right and r left.", "Palindrome: compare the two characters; if they differ, stop and answer no.", "Stop when the pointers meet or cross: everything has been handled.", "A palindrome that survives every comparison answers yes."],
    complexity: { best: "O(1)", average: "O(n)", worst: "O(n)", space: "O(1)", note: "Reversing always does about n/2 swaps. The palindrome test can stop at the first mismatch (best case O(1)) but must check n/2 pairs when it is a palindrome. Both work in place, so extra space is O(1) once the characters are in a mutable array." },
    practice: [{ slug: "valid-palindrome", title: "Valid palindrome" }, { slug: "string-manipulation", title: "String manipulation" }],
    testCases: [{ input: [], text: "hello", ops: "reverse", expect: "olleh" }, { input: [], text: "a", ops: "reverse", expect: "a" }, { input: [], text: "racecar", ops: "palindrome", expect: "yes" }, { input: [], text: "abca", ops: "palindrome", expect: "no" }, { input: [], text: "noon", ops: "palindrome", expect: "yes" }, { input: [], text: "Aa", ops: "palindrome", expect: "no" }],
  },
];

const TECHNIQUES: AlgorithmLesson[] = [
  {
    slug: "two-pointers", title: "Two pointers", summary: "Find a pair with a target sum in a sorted array in one pass.", group: "Techniques", kind: "array",
    inputs: { numbers: "Sorted array (up to 16 numbers)", target: "Target sum" },
    run: (i) => ({ kind: "array", trace: runTwoPointers(i.numbers, i.target) }), listing: TWO_POINTERS_LISTING, defaultInput: [1, 3, 4, 6, 8, 11, 15], defaultTarget: 14,
    defaultOps: "", defaultCapacity: 0, opsHelp: "", needsSorted: true,
    concept: "On a sorted array, put one pointer at each end and look at their sum. If it is too small the only way to grow it is to move the left pointer to a larger value; if it is too big, move the right pointer to a smaller one. Each step rules out a whole value forever, so one pass replaces checking every pair.",
    useCases: ["Finding two values with a given sum, difference or closest sum.", "Removing duplicates or merging two sorted lists in place.", "Palindrome checks and partitioning problems."],
    steps: ["Sort the array (this lesson requires it).", "Place l at the first index and r at the last.", "Add arr[l] + arr[r] and compare with the target.", "Equal: return the pair. Too small: move l right. Too big: move r left.", "Stop when l meets r: no pair exists."],
    complexity: { best: "O(1)", average: "O(n)", worst: "O(n)", space: "O(1)", note: "The pointers only move inward, so there are at most n − 1 steps. The best case finds the pair on the first comparison. Checking every pair instead would be O(n²). Sorting first costs O(n log n) if the data is not already sorted." },
    practice: [{ slug: "two-sum", title: "Two sum" }, { slug: "valid-palindrome", title: "Valid palindrome" }],
    testCases: [{ input: [1, 2, 3, 4, 6], target: 6, expect: "indexes 1 and 3" }, { input: [2, 7, 11, 15], target: 9, expect: "indexes 0 and 1" }, { input: [1, 2, 3], target: 100, expect: "none" }, { input: [], target: 5, expect: "none" }, { input: [5], target: 5, expect: "none" }, { input: [-3, -1, 0, 2, 4], target: 1, expect: "indexes 0 and 4" }, { input: [2, 2, 2], target: 4, expect: "indexes 0 and 2" }],
  },
  {
    slug: "sliding-window", title: "Sliding window", summary: "Best sum of k neighbours, updating instead of recounting.", group: "Techniques", kind: "array",
    inputs: { numbers: "Array (up to 16 numbers)", target: "Window size k" },
    run: (i) => ({ kind: "array", trace: runSlidingWindow(i.numbers, i.target) }), listing: SLIDING_LISTING, defaultInput: [2, 1, 5, 1, 3, 2, 7, 1], defaultTarget: 3,
    defaultOps: "", defaultCapacity: 0, opsHelp: "", needsSorted: false,
    concept: "A sliding window is a block of k neighbouring elements that moves one step at a time. When the window slides, only two things change: one value enters on the right and one leaves on the left. Adjusting the running total by those two values costs O(1), where adding up all k values again would cost O(k).",
    useCases: ["Moving averages and rolling statistics over a data stream.", "Longest or shortest substring that satisfies a condition.", "Rate limiting over the last N seconds."],
    steps: ["Add up the first k values to get the first window's sum.", "Slide one step: add the new value on the right, subtract the one that left on the left.", "Compare the new sum with the best so far and remember the better window.", "Repeat until the window reaches the end of the array."],
    complexity: { best: "O(n)", average: "O(n)", worst: "O(n)", space: "O(1)", note: "One pass of n − k slides, each a constant amount of work. Recomputing every window from scratch would cost O(n · k). The window size k must be between 1 and n." },
    practice: [{ slug: "max-subarray-sum", title: "Max subarray sum" }, { slug: "longest-unique-substring", title: "Longest unique substring" }],
    testCases: [{ input: [2, 1, 5, 1, 3, 2], target: 3, expect: "best 9 at 2" }, { input: [1, 2, 3], target: 3, expect: "best 6 at 0" }, { input: [-1, -2, -3, -4], target: 2, expect: "best -3 at 0" }, { input: [4, 4, 4, 4], target: 2, expect: "best 8 at 0" }, { input: [5], target: 1, expect: "best 5 at 0" }, { input: [1, 9, 1, 9], target: 2, expect: "best 10 at 0" }],
  },
  {
    slug: "greedy-coins", title: "Greedy algorithms", summary: "Always take the biggest coin that fits, and see when that fails.", group: "Techniques", kind: "array",
    inputs: { numbers: "Coin values (up to 8 whole numbers)", target: "Amount to make (0–500)" },
    run: (i) => ({ kind: "array", trace: runGreedyCoins(i.numbers, i.target) }), listing: GREEDY_LISTING, defaultInput: [4, 3, 1], defaultTarget: 6,
    defaultOps: "", defaultCapacity: 0, opsHelp: "", needsSorted: false,
    concept: "A greedy algorithm makes the choice that looks best right now and never looks back. For coin change that means: repeatedly take the largest coin that still fits. It is fast and works for everyday coin sets, but it is not always optimal. With coins 4, 3 and 1 and an amount of 6, greedy takes 4 + 1 + 1 (three coins) while 3 + 3 needs only two. The lab compares greedy with the true optimum found by dynamic programming.",
    useCases: ["Giving change with standard currency denominations.", "Scheduling the most non-overlapping meetings (earliest finish first).", "Huffman coding and minimum spanning trees (Kruskal's algorithm is greedy)."],
    steps: ["Sort the coins from largest to smallest.", "For each coin, take it as many times as it still fits in the remaining amount.", "If something is left over that no coin fits, greedy fails.", "Otherwise report the coins used and compare with the true minimum."],
    complexity: { best: "O(n)", average: "O(n log n)", worst: "O(n log n)", space: "O(n)", note: "Sorting the n coin values dominates, plus one pass over them (and the number of picks, which is at most the amount for a coin of 1). It is fast but only correct when the problem has the greedy-choice property. The dynamic-programming check used for comparison costs O(amount · n)." },
    practice: [{ slug: "coin-change-min", title: "Coin change (minimum coins)" }],
    testCases: [{ input: [25, 10, 5, 1], target: 41, expect: "25 + 10 + 5 + 1 (greedy 4, optimal 4)" }, { input: [4, 3, 1], target: 6, expect: "4 + 1 + 1 (greedy 3, optimal 2)" }, { input: [5, 2], target: 3, expect: "cannot make it" }, { input: [1], target: 0, expect: "none (greedy 0, optimal 0)" }, { input: [10, 7, 1], target: 14, expect: "10 + 1 + 1 + 1 + 1 (greedy 5, optimal 2)" }, { input: [3, 3, 2], target: 8, expect: "3 + 3 + 2 (greedy 3, optimal 3)" }],
  },
];

ALGORITHM_LESSONS.unshift(...ARRAYS, ...STRUCTURES, ...TREES, ...GRAPHS);
ALGORITHM_LESSONS.push(...TECHNIQUES);

export const getAlgorithmLesson = (slug: string) => ALGORITHM_LESSONS.find((l) => l.slug === slug);
export const ALGORITHM_GROUPS = ["Arrays & strings", "Linear structures", "Trees", "Graphs", "Searching", "Sorting", "Techniques"].map((g) => ({ group: g, lessons: ALGORITHM_LESSONS.filter((l) => l.group === g) }));
