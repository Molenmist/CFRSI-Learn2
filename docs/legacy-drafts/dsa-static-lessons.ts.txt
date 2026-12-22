import type { Lesson } from "../types";

export const DSA_LESSONS: Record<string, Lesson> = {
  "big-o": {
    diagram: { type: "bars", values: [4, 9, 2, 7, 5, 11, 3, 8] },
    steps: [
      { title: "An array of 8 numbers", caption: "We want to find the number 11. How many elements must we look at?", activeBars: [] },
      { title: "Constant time", caption: "Reading index 5 directly takes one step, however long the array is.", activeBars: [5], badge: "O(1)" },
      { title: "Linear time", caption: "With no order to rely on, we check elements one by one. Here that is 6 checks.", activeBars: [0, 1, 2, 3, 4, 5], badge: "O(n)" },
      { title: "Why it matters", caption: "Double the array and the scan does double the work; the direct read still takes one step. Big-O describes that growth, not exact seconds.", activeBars: [0, 1, 2, 3, 4, 5, 6, 7], badge: "growth rate" },
    ],
  },
  arrays: {
    diagram: { type: "cells", values: [10, 20, 30, 40, 50] },
    steps: [
      { title: "Elements sit side by side", caption: "An array stores items in consecutive memory slots, each with an index starting at 0.", activeCells: [] },
      { title: "Read by index", caption: "The computer jumps straight to slot 2. The array's length does not matter.", activeCells: [2], pointers: { 2: "arr[2]" }, badge: "O(1)" },
      { title: "Append at the end", caption: "Adding after the last element is usually one step, as long as there is spare room.", values: [10, 20, 30, 40, 50, 60], activeCells: [5], badge: "O(1)*" },
      { title: "Insert at the front", caption: "Every existing element must shift one slot right to make room, so the work grows with the array.", values: [5, 10, 20, 30, 40, 50], activeCells: [1, 2, 3, 4, 5], pointers: { 0: "new" }, badge: "O(n)" },
    ],
  },
  "binary-search": {
    diagram: { type: "cells", values: [2, 5, 8, 12, 16, 23, 38, 56, 72, 91] },
    steps: [
      { title: "Sorted input", caption: "We search for 23. Because the array is sorted, one comparison can rule out half of it.", pointers: { 0: "lo", 9: "hi" } },
      { title: "Check the middle", caption: "mid = 4 holds 16. 16 is less than 23, so 23 can only be to the right.", activeCells: [4], pointers: { 0: "lo", 4: "mid", 9: "hi" } },
      { title: "Discard the left half", caption: "Move lo to index 5. Five elements are gone in one step. New middle is index 7 holding 56.", dimCells: [0, 1, 2, 3, 4], activeCells: [7], pointers: { 5: "lo", 7: "mid", 9: "hi" } },
      { title: "Discard the right half", caption: "56 is greater than 23, so move hi to index 6. The middle is now index 5.", dimCells: [0, 1, 2, 3, 4, 7, 8, 9], activeCells: [5], pointers: { 5: "lo/mid", 6: "hi" } },
      { title: "Found", caption: "Index 5 holds 23. Three comparisons for ten elements; each extra doubling of the array adds only one more.", dimCells: [0, 1, 2, 3, 4, 6, 7, 8, 9], activeCells: [5], pointers: { 5: "found" }, badge: "O(log n)" },
    ],
  },
  stack: {
    diagram: { type: "cells", values: ["", "", "", "", ""] },
    steps: [
      { title: "An empty stack", caption: "A stack only lets you touch the top. Last in, first out.", values: ["", "", "", "", ""] },
      { title: "Push 4", caption: "push adds an item on top.", values: [4, "", "", "", ""], activeCells: [0], pointers: { 0: "top" }, badge: "O(1)" },
      { title: "Push 9", caption: "The new item sits above 4.", values: [4, 9, "", "", ""], activeCells: [1], pointers: { 1: "top" }, badge: "O(1)" },
      { title: "Push 2", caption: "Three items now; 2 is the top.", values: [4, 9, 2, "", ""], activeCells: [2], pointers: { 2: "top" }, badge: "O(1)" },
      { title: "Pop", caption: "pop removes and returns the top item, 2. The next pop would return 9.", values: [4, 9, "", "", ""], activeCells: [1], pointers: { 1: "top" }, badge: "O(1)" },
    ],
  },
};
