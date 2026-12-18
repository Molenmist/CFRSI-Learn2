import type { Course, LessonMeta } from "../types";

const l = (slug: string, title: string, summary: string): LessonMeta => ({ slug, title, summary });

export const DSA_COURSE: Course = {
  id: "algoorbit",
  title: "AlgoOrbit: data structures and algorithms",
  tagline: "Short step-by-step lessons. Move through each diagram one step at a time, free for everyone.",
  basePath: "/dsa",
  modules: [
    { slug: "foundations", title: "Foundations", lessons: [
      l("big-o", "Big-O: how work grows", "Measure an algorithm by how its work grows with the input."),
      l("memory-model", "How data sits in memory", "Variables, addresses and why layout affects speed."),
    ]},
    { slug: "arrays-strings", title: "Arrays and strings", lessons: [
      l("arrays", "Arrays", "Index access, appending and the cost of inserting at the front."),
      l("two-pointers", "Two pointers", "Scan from both ends instead of nesting loops."),
      l("sliding-window", "Sliding window", "Reuse work as a fixed or growing window moves."),
      l("prefix-sums", "Prefix sums", "Answer range-sum questions in constant time."),
      l("string-basics", "Strings", "Immutability, comparison and building strings efficiently."),
    ]},
    { slug: "search-sort", title: "Searching and sorting", lessons: [
      l("linear-search", "Linear search", "Check every element until you find a match."),
      l("binary-search", "Binary search", "Halve a sorted range each step."),
      l("bubble-sort", "Bubble sort", "Swap neighbours until nothing is out of order."),
      l("merge-sort", "Merge sort", "Split, sort the halves, merge them."),
      l("quick-sort", "Quick sort", "Partition around a pivot, then recurse."),
    ]},
    { slug: "linked-lists", title: "Linked lists", lessons: [
      l("singly-linked-list", "Singly linked list", "Nodes that point to the next node."),
      l("doubly-linked-list", "Doubly linked list", "Walk in both directions."),
      l("fast-slow-pointers", "Fast and slow pointers", "Find the middle or detect a cycle."),
      l("reverse-linked-list", "Reversing a list", "Flip the pointers in place."),
    ]},
    { slug: "stacks-queues", title: "Stacks and queues", lessons: [
      l("stack", "Stack", "Last in, first out."),
      l("queue", "Queue", "First in, first out."),
      l("monotonic-stack", "Monotonic stack", "Find the next greater element."),
      l("deque", "Deque", "Add and remove at both ends."),
    ]},
    { slug: "hashing", title: "Hashing", lessons: [
      l("hash-table", "Hash tables", "Turn a key into an index."),
      l("collisions", "Collisions", "Chaining versus open addressing."),
      l("frequency-count", "Counting with a map", "Count items and spot duplicates."),
    ]},
    { slug: "trees", title: "Trees", lessons: [
      l("binary-tree", "Binary trees", "Nodes with up to two children."),
      l("tree-traversals", "Tree traversals", "In-order, pre-order, post-order and level-order."),
      l("bst", "Binary search tree", "Keep smaller values left, larger right."),
      l("heap", "Heaps", "A tree that keeps the smallest or largest on top."),
    ]},
    { slug: "graphs", title: "Graphs", lessons: [
      l("graph-representations", "Representing graphs", "Adjacency lists versus matrices."),
      l("bfs", "Breadth-first search", "Explore level by level."),
      l("dfs", "Depth-first search", "Go deep, then backtrack."),
      l("topological-sort", "Topological sort", "Order tasks by their dependencies."),
      l("shortest-path", "Shortest paths", "Dijkstra on weighted graphs."),
    ]},
    { slug: "recursion", title: "Recursion and backtracking", lessons: [
      l("recursion", "Recursion", "A function that solves a smaller version of itself."),
      l("backtracking", "Backtracking", "Try a choice, undo it, try the next."),
    ]},
    { slug: "dp", title: "Dynamic programming", lessons: [
      l("memoization", "Memoization", "Cache results of repeated subproblems."),
      l("tabulation", "Tabulation", "Build the answer bottom-up."),
      l("knapsack", "Knapsack", "Choose items under a capacity limit."),
    ]},
    { slug: "advanced", title: "Advanced structures", lessons: [
      l("trie", "Trie", "Store words by shared prefixes."),
      l("union-find", "Union-find", "Track which items belong to the same group."),
      l("segment-tree", "Segment tree", "Range queries with updates."),
    ]},
  ],
};
