// DSA roadmap. A topic's lesson is the lesson with the same slug in the dsa-essentials course.
// Exercises attach through their `topic` field in exercises.mjs. Problems are listed here by slug.
export const roadmapModules = [
  { slug: 'foundations', title: 'Foundations', description: 'Loops, math and the idea of time complexity.', topics: [
    { slug: 'loops-and-math', title: 'Loops, math and complexity', summary: 'Count steps, use Euclid\'s algorithm and handle large numbers.', problems: ['sum-of-digits', 'gcd-and-lcm'] },
  ] },
  { slug: 'arrays-strings', title: 'Arrays and strings', description: 'Prefix sums, two pointers and sliding windows.', topics: [
    { slug: 'arrays-basics', title: 'Arrays and prefix sums', summary: 'Fast range sums and the best contiguous block.', problems: ['two-sum', 'max-subarray-sum'] },
    { slug: 'string-manipulation', title: 'Strings and sliding windows', summary: 'Palindromes and windows with no repeated characters.', problems: ['valid-palindrome', 'longest-unique-substring'] },
  ] },
  { slug: 'searching-sorting', title: 'Searching and sorting', description: 'Halve the search space and let sorting simplify problems.', topics: [
    { slug: 'binary-search', title: 'Binary search', summary: 'Find values in sorted data in logarithmic time.', problems: ['binary-search-index'] },
    { slug: 'sorting-and-intervals', title: 'Sorting and intervals', summary: 'Sort first, then sweep. Merge overlapping ranges.', problems: ['merge-intervals'] },
  ] },
  { slug: 'linked-lists', title: 'Linked lists', description: 'Pointer manipulation without random access.', topics: [
    { slug: 'linked-list-pointers', title: 'Linked lists and two pointers', summary: 'Reverse lists and use fast and slow pointers.', problems: ['remove-nth-from-end'] },
  ] },
  { slug: 'stacks-queues', title: 'Stacks and queues', description: 'Last-in-first-out and first-in-first-out processing.', topics: [
    { slug: 'stacks', title: 'Stacks', summary: 'Match brackets and handle nested structure.', problems: ['valid-parentheses'] },
    { slug: 'queues', title: 'Queues and deques', summary: 'Model fair processing and circular games.', problems: ['josephus-survivor'] },
  ] },
  { slug: 'hashing', title: 'Hashing', description: 'Trade memory for constant-time lookups.', topics: [
    { slug: 'hash-maps', title: 'Hash maps and sets', summary: 'Count, deduplicate and combine with prefix sums.', problems: ['two-sum', 'subarray-sum-equals-k'] },
  ] },
  { slug: 'trees', title: 'Trees', description: 'Hierarchical data, traversals and search trees.', topics: [
    { slug: 'binary-trees', title: 'Binary trees and BSTs', summary: 'Traversal orders, depth and validating a search tree.', problems: ['max-depth-binary-tree', 'validate-bst'] },
  ] },
  { slug: 'heaps', title: 'Heaps', description: 'Always know the smallest or largest item.', topics: [
    { slug: 'heaps', title: 'Heaps and priority queues', summary: 'The top-k pattern with a bounded heap.', problems: ['kth-largest-element'] },
  ] },
  { slug: 'graphs', title: 'Graphs', description: 'Networks, grids and shortest paths.', topics: [
    { slug: 'graph-traversal', title: 'Graphs, BFS and DFS', summary: 'Components, flood fill and fewest-hops search.', problems: ['number-of-islands', 'shortest-path-unweighted'] },
  ] },
  { slug: 'dynamic-programming', title: 'Dynamic programming', description: 'Remember sub-answers instead of recomputing them.', topics: [
    { slug: 'dp-basics', title: 'Dynamic programming basics', summary: 'Define states, write the recurrence, fill the table.', problems: ['coin-change-min', 'longest-common-subsequence'] },
  ] },
  { slug: 'advanced', title: 'Advanced topics', description: 'Specialised structures and bit-level tricks.', topics: [
    { slug: 'tries-and-bits', title: 'Tries and bit tricks', summary: 'Prefix trees and XOR, AND, OR, shifts.', problems: ['trie-prefix-count'] },
  ] },
];
