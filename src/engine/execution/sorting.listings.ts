import { makeListing } from "./listing";

export const BUBBLE_LISTING = makeListing({
  pseudocode: `
procedure BubbleSort(A)
  n ← length(A)                      // @init
  for i ← 0 to n − 2 do              // @outer
    swapped ← false
    for j ← 0 to n − i − 2 do
      if A[j] > A[j+1] then          // @compare
        swap A[j] and A[j+1]         // @swap
        swapped ← true
    if not swapped then stop         // @pass-end,early-exit
  return A                           // @done`,
  javascript: `
function bubbleSort(arr) {
  const n = arr.length; // @init
  for (let i = 0; i < n - 1; i++) { // @outer
    let swapped = false;
    for (let j = 0; j < n - i - 1; j++) {
      if (arr[j] > arr[j + 1]) { // @compare
        [arr[j], arr[j + 1]] = [arr[j + 1], arr[j]]; // @swap
        swapped = true;
      }
    }
    if (!swapped) break; // @pass-end,early-exit
  }
  return arr; // @done
}`,
  python: `
def bubble_sort(arr):
    n = len(arr)  # @init
    for i in range(n - 1):  # @outer
        swapped = False
        for j in range(n - i - 1):
            if arr[j] > arr[j + 1]:  # @compare
                arr[j], arr[j + 1] = arr[j + 1], arr[j]  # @swap
                swapped = True
        if not swapped:  # @pass-end,early-exit
            break
    return arr  # @done`,
});

export const SELECTION_LISTING = makeListing({
  pseudocode: `
procedure SelectionSort(A)
  n ← length(A)                      // @init
  for i ← 0 to n − 2 do              // @outer
    min ← i                          // @set-min
    for j ← i + 1 to n − 1 do
      if A[j] < A[min] then          // @compare
        min ← j                      // @new-min
    swap A[i] and A[min]             // @swap
  return A                           // @done`,
  javascript: `
function selectionSort(arr) {
  const n = arr.length; // @init
  for (let i = 0; i < n - 1; i++) { // @outer
    let min = i; // @set-min
    for (let j = i + 1; j < n; j++) {
      if (arr[j] < arr[min]) { // @compare
        min = j; // @new-min
      }
    }
    [arr[i], arr[min]] = [arr[min], arr[i]]; // @swap
  }
  return arr; // @done
}`,
  python: `
def selection_sort(arr):
    n = len(arr)  # @init
    for i in range(n - 1):  # @outer
        min_i = i  # @set-min
        for j in range(i + 1, n):
            if arr[j] < arr[min_i]:  # @compare
                min_i = j  # @new-min
        arr[i], arr[min_i] = arr[min_i], arr[i]  # @swap
    return arr  # @done`,
});

export const INSERTION_LISTING = makeListing({
  pseudocode: `
procedure InsertionSort(A)           // @init
  for i ← 1 to length(A) − 1 do      // @outer
    key ← A[i]                       // @pick-key
    j ← i − 1
    while j ≥ 0 and A[j] > key do    // @compare
      A[j+1] ← A[j]                  // @shift
      j ← j − 1
    A[j+1] ← key                     // @insert
  return A                           // @done`,
  javascript: `
function insertionSort(arr) { // @init
  for (let i = 1; i < arr.length; i++) { // @outer
    const key = arr[i]; // @pick-key
    let j = i - 1;
    while (j >= 0 && arr[j] > key) { // @compare
      arr[j + 1] = arr[j]; // @shift
      j--;
    }
    arr[j + 1] = key; // @insert
  }
  return arr; // @done
}`,
  python: `
def insertion_sort(arr):  # @init
    for i in range(1, len(arr)):  # @outer
        key = arr[i]  # @pick-key
        j = i - 1
        while j >= 0 and arr[j] > key:  # @compare
            arr[j + 1] = arr[j]  # @shift
            j -= 1
        arr[j + 1] = key  # @insert
    return arr  # @done`,
});

export const MERGE_LISTING = makeListing({
  pseudocode: `
procedure MergeSort(A, lo, hi)       // @init
  if lo ≥ hi then return             // @base
  mid ← ⌊(lo + hi) / 2⌋              // @split
  MergeSort(A, lo, mid)              // @recurse-left
  MergeSort(A, mid + 1, hi)          // @recurse-right
  L ← copy of A[lo..mid]
  R ← copy of A[mid+1..hi]
  i ← 0, j ← 0, k ← lo
  while i < |L| and j < |R| do
    if L[i] ≤ R[j] then              // @compare
      A[k] ← L[i]; i ← i + 1; k ← k + 1   // @take-left
    else
      A[k] ← R[j]; j ← j + 1; k ← k + 1   // @take-right
  copy the leftovers of L and R into A    // @copy-rest
  return A                           // @merged,done`,
  javascript: `
function mergeSort(arr, lo = 0, hi = arr.length - 1) { // @init
  if (lo >= hi) return arr; // @base
  const mid = Math.floor((lo + hi) / 2); // @split
  mergeSort(arr, lo, mid); // @recurse-left
  mergeSort(arr, mid + 1, hi); // @recurse-right
  const left = arr.slice(lo, mid + 1);
  const right = arr.slice(mid + 1, hi + 1);
  let i = 0, j = 0, k = lo;
  while (i < left.length && j < right.length) {
    if (left[i] <= right[j]) { // @compare
      arr[k++] = left[i++]; // @take-left
    } else {
      arr[k++] = right[j++]; // @take-right
    }
  }
  while (i < left.length) arr[k++] = left[i++]; // @copy-rest
  while (j < right.length) arr[k++] = right[j++];
  return arr; // @merged,done
}`,
  python: `
def merge_sort(arr, lo=0, hi=None):  # @init
    if hi is None:
        hi = len(arr) - 1
    if lo >= hi:  # @base
        return arr
    mid = (lo + hi) // 2  # @split
    merge_sort(arr, lo, mid)  # @recurse-left
    merge_sort(arr, mid + 1, hi)  # @recurse-right
    left, right = arr[lo:mid + 1], arr[mid + 1:hi + 1]
    i = j = 0
    k = lo
    while i < len(left) and j < len(right):
        if left[i] <= right[j]:  # @compare
            arr[k] = left[i]  # @take-left
            i += 1
        else:
            arr[k] = right[j]  # @take-right
            j += 1
        k += 1
    while i < len(left):  # @copy-rest
        arr[k] = left[i]; i += 1; k += 1
    while j < len(right):
        arr[k] = right[j]; j += 1; k += 1
    return arr  # @merged,done`,
});

export const QUICK_LISTING = makeListing({
  pseudocode: `
procedure QuickSort(A, lo, hi)       // @init
  if lo ≥ hi then return             // @base
  pivot ← A[hi]                      // @pivot
  i ← lo − 1
  for j ← lo to hi − 1 do
    if A[j] ≤ pivot then             // @compare
      i ← i + 1
      swap A[i] and A[j]             // @swap
  swap A[i+1] and A[hi]              // @place-pivot
  QuickSort(A, lo, i)                // @recurse-left
  QuickSort(A, i + 2, hi)            // @recurse-right
  return A                           // @done`,
  javascript: `
function quickSort(arr, lo = 0, hi = arr.length - 1) { // @init
  if (lo >= hi) return arr; // @base
  const pivot = arr[hi]; // @pivot
  let i = lo - 1;
  for (let j = lo; j < hi; j++) {
    if (arr[j] <= pivot) { // @compare
      i++;
      [arr[i], arr[j]] = [arr[j], arr[i]]; // @swap
    }
  }
  [arr[i + 1], arr[hi]] = [arr[hi], arr[i + 1]]; // @place-pivot
  quickSort(arr, lo, i); // @recurse-left
  quickSort(arr, i + 2, hi); // @recurse-right
  return arr; // @done
}`,
  python: `
def quick_sort(arr, lo=0, hi=None):  # @init
    if hi is None:
        hi = len(arr) - 1
    if lo >= hi:  # @base
        return arr
    pivot = arr[hi]  # @pivot
    i = lo - 1
    for j in range(lo, hi):
        if arr[j] <= pivot:  # @compare
            i += 1
            arr[i], arr[j] = arr[j], arr[i]  # @swap
    arr[i + 1], arr[hi] = arr[hi], arr[i + 1]  # @place-pivot
    quick_sort(arr, lo, i)  # @recurse-left
    quick_sort(arr, i + 2, hi)  # @recurse-right
    return arr  # @done`,
});

export const HEAP_LISTING = makeListing({
  pseudocode: `
procedure HeapSort(A)
  n ← length(A)                      // @init
  for i ← ⌊n/2⌋ − 1 down to 0 do     // @build-heap
    SiftDown(A, n, i)
  for end ← n − 1 down to 1 do       // @extract
    swap A[0] and A[end]             // @swap-root
    SiftDown(A, end, 0)
  return A                           // @done

procedure SiftDown(A, n, i)
  loop
    largest ← i                      // @sift
    if left child > A[largest] then largest ← left     // @compare-left
    if right child > A[largest] then largest ← right   // @compare-right
    if largest = i then return       // @sift-done
    swap A[i] and A[largest]         // @sift-swap
    i ← largest`,
  javascript: `
function heapSort(arr) {
  const n = arr.length; // @init
  for (let i = Math.floor(n / 2) - 1; i >= 0; i--) siftDown(arr, n, i); // @build-heap
  for (let end = n - 1; end > 0; end--) { // @extract
    [arr[0], arr[end]] = [arr[end], arr[0]]; // @swap-root
    siftDown(arr, end, 0);
  }
  return arr; // @done
}

function siftDown(arr, n, i) {
  while (true) {
    let largest = i; // @sift
    const l = 2 * i + 1, r = 2 * i + 2;
    if (l < n && arr[l] > arr[largest]) largest = l; // @compare-left
    if (r < n && arr[r] > arr[largest]) largest = r; // @compare-right
    if (largest === i) return; // @sift-done
    [arr[i], arr[largest]] = [arr[largest], arr[i]]; // @sift-swap
    i = largest;
  }
}`,
  python: `
def heap_sort(arr):
    n = len(arr)  # @init
    for i in range(n // 2 - 1, -1, -1):  # @build-heap
        sift_down(arr, n, i)
    for end in range(n - 1, 0, -1):  # @extract
        arr[0], arr[end] = arr[end], arr[0]  # @swap-root
        sift_down(arr, end, 0)
    return arr  # @done


def sift_down(arr, n, i):
    while True:
        largest = i  # @sift
        l, r = 2 * i + 1, 2 * i + 2
        if l < n and arr[l] > arr[largest]:  # @compare-left
            largest = l
        if r < n and arr[r] > arr[largest]:  # @compare-right
            largest = r
        if largest == i:  # @sift-done
            return
        arr[i], arr[largest] = arr[largest], arr[i]  # @sift-swap
        i = largest`,
});
