# Original CFRSI Learn problems, part A. Every statement, sample and test is written for this project.
# Reference solutions here are used ONLY by the build script to compute expected outputs.
import random
from collections import deque

def rng_for(slug):
    return random.Random("learnweave-" + slug)

def ints(r, n, lo, hi):
    return [r.randint(lo, hi) for _ in range(n)]

def arr_input(a, extra=""):
    return f"{len(a)}{extra}\n" + " ".join(map(str, a)) + "\n"

PROBLEMS = []

def add(**kw):
    PROBLEMS.append(kw)

# ---------- 1 sum-of-digits ----------
def solve_sum_of_digits(s):
    return str(sum(int(c) for c in s.strip())) + "\n"

def gen_sum_of_digits():
    r = rng_for("sum-of-digits")
    hid = ["0\n", "7\n", "1000000000\n", "99999\n", "123456789012345678\n"]
    hid.append("".join(str(r.randint(0, 9)) for _ in range(100)).lstrip("0") + "\n")
    hid.append("9" * 100 + "\n")
    return hid

add(slug="sum-of-digits", title="Sum of Digits", difficulty="EASY", category="FOUNDATIONS",
    tags=["math", "strings", "loops"],
    description="You are given a non-negative integer written in decimal. Print the sum of its digits.\n\nThe number can be too large for a 64-bit integer, so read it as text.",
    inputFormat="One line containing a non-negative integer `N` with no leading zeros (except for `0` itself).",
    outputFormat="One integer: the sum of the digits of `N`.",
    constraints="- `N` has between 1 and 100 digits.",
    samples=["12345\n", "9009\n"],
    sample_notes=["1 + 2 + 3 + 4 + 5 = 15", "9 + 0 + 0 + 9 = 18"],
    hints=["Treat the input as a string and visit each character.", "Convert each character to a number before adding."],
    editorial="Reading the number as a string avoids overflow. Loop over the characters, convert each to an integer, and add it to a running total. Each digit is touched once.",
    time="O(d) for d digits", space="O(1)", related=["gcd-and-lcm"],
    py="import sys\n\ndef solve(n: str) -> int:\n    # return the sum of the digits of n\n    return 0\n\nprint(solve(sys.stdin.readline().strip()))\n",
    js="const n = require('fs').readFileSync(0, 'utf8').trim();\n\nfunction solve(n) {\n  // return the sum of the digits of n\n  return 0;\n}\n\nconsole.log(solve(n));\n",
    solve=solve_sum_of_digits, hidden=gen_sum_of_digits)

# ---------- 2 gcd-and-lcm ----------
from math import gcd
def solve_gcd_lcm(s):
    a, b = map(int, s.split())
    g = gcd(a, b)
    return f"{g} {a // g * b}\n"

def gen_gcd_lcm():
    r = rng_for("gcd-and-lcm")
    hid = ["1 1\n", "17 13\n", "1000000000 1000000000\n", "999999937 999999929\n", "12 18\n", "1 1000000000\n"]
    for _ in range(3):
        hid.append(f"{r.randint(1, 10**9)} {r.randint(1, 10**9)}\n")
    return hid

add(slug="gcd-and-lcm", title="GCD and LCM", difficulty="EASY", category="FOUNDATIONS",
    tags=["math", "number-theory"],
    description="Given two positive integers `a` and `b`, print their greatest common divisor (GCD) and their least common multiple (LCM).",
    inputFormat="One line with two integers `a` and `b`, separated by a space.",
    outputFormat="One line with the GCD and the LCM, separated by a space.",
    constraints="- `1 ≤ a, b ≤ 10^9`\n- The LCM can exceed 32 bits. Use 64-bit integers or Python integers.",
    samples=["12 18\n", "7 5\n"],
    sample_notes=["gcd(12, 18) = 6 and lcm = 36", "7 and 5 share no factor, so gcd = 1 and lcm = 35"],
    hints=["The Euclidean algorithm repeatedly replaces (a, b) with (b, a mod b).", "lcm(a, b) = a / gcd(a, b) * b. Divide first to keep numbers small."],
    editorial="Euclid's algorithm finds the GCD in O(log min(a, b)) steps. The LCM follows from gcd * lcm = a * b. Dividing before multiplying avoids needless overflow in fixed-width languages.",
    time="O(log min(a, b))", space="O(1)", related=["sum-of-digits"],
    py="import sys\n\ndef solve(a: int, b: int):\n    # return (gcd, lcm)\n    return (0, 0)\n\na, b = map(int, sys.stdin.read().split())\ng, l = solve(a, b)\nprint(g, l)\n",
    js="const [a, b] = require('fs').readFileSync(0, 'utf8').trim().split(/\\s+/).map(BigInt);\n\nfunction solve(a, b) {\n  // return [gcd, lcm] as BigInt values\n  return [0n, 0n];\n}\n\nconst [g, l] = solve(a, b);\nconsole.log(`${g} ${l}`);\n",
    solve=solve_gcd_lcm, hidden=gen_gcd_lcm)

# ---------- 3 two-sum ----------
def solve_two_sum(s):
    t = s.split()
    n, target = int(t[0]), int(t[1])
    a = list(map(int, t[2:2 + n]))
    seen = {}
    for j, x in enumerate(a):
        if target - x in seen:
            return f"{seen[target - x]} {j}\n"
        seen[x] = j
    raise ValueError("no solution")

def count_pairs(a, target):
    return sum(1 for i in range(len(a)) for j in range(i + 1, len(a)) if a[i] + a[j] == target)

def count_pairs_fast(a, target):
    from collections import Counter
    c = Counter(a)
    total = 0
    for x, k in c.items():
        y = target - x
        if y in c:
            total += k * c[y] if x < y else (k * (k - 1) // 2 if x == y else 0)
    return total

def gen_two_sum():
    r = rng_for("two-sum")
    hid = ["2 0\n0 0\n", "3 6\n3 2 4\n", "4 -3\n-1 -2 -3 -4\n", "5 10\n5 5 1 2 3\n"]
    for n in (8, 50, 300):
        while True:
            a = ints(r, n, -1000, 1000)
            i, j = sorted(r.sample(range(n), 2))
            target = a[i] + a[j]
            if count_pairs(a, target) == 1:
                hid.append(arr_input(a, f" {target}"))
                break
    # large inputs: keep drawing until the answer is provably unique (checked in O(n) with a counter)
    for n in (5000, 20000):
        while True:
            a = ints(r, n, -10**9, 10**9)
            i, j = sorted(r.sample(range(n), 2))
            target = a[i] + a[j]
            if count_pairs_fast(a, target) == 1:
                hid.append(arr_input(a, f" {target}"))
                break
    return hid

add(slug="two-sum", title="Two Sum", difficulty="EASY", category="ARRAYS",
    tags=["array", "hash-table"],
    description="You are given a list of integers and a target value. Exactly one pair of different positions `i < j` has `a[i] + a[j] = target`. Print that pair of positions.",
    inputFormat="First line: `n` and `target`. Second line: `n` integers.",
    outputFormat="Two integers `i` and `j` (0-based, `i < j`) separated by a space.",
    constraints="- `2 ≤ n ≤ 20000`\n- `-10^9 ≤ a[i], target ≤ 10^9`\n- Exactly one valid pair exists.",
    samples=["4 9\n2 7 11 15\n", "3 6\n3 2 4\n"],
    sample_notes=["a[0] + a[1] = 2 + 7 = 9", "a[1] + a[2] = 2 + 4 = 6"],
    hints=["A pair of nested loops works but is slow for large n.", "For each value x, you want to know whether `target - x` appeared earlier. A dictionary answers that in O(1)."],
    editorial="Scan left to right while storing each value with its index in a hash map. At position j, check whether `target - a[j]` is already in the map. If so, the stored index and j form the answer. One pass, one lookup per element.",
    time="O(n)", space="O(n)", related=["subarray-sum-equals-k", "binary-search-index"],
    py="import sys\n\ndef solve(a, target):\n    # return (i, j) with i < j and a[i] + a[j] == target\n    return (0, 1)\n\ndata = sys.stdin.read().split()\nn, target = int(data[0]), int(data[1])\na = list(map(int, data[2:2 + n]))\ni, j = solve(a, target)\nprint(i, j)\n",
    js="const t = require('fs').readFileSync(0, 'utf8').trim().split(/\\s+/).map(Number);\nconst n = t[0], target = t[1];\nconst a = t.slice(2, 2 + n);\n\nfunction solve(a, target) {\n  // return [i, j] with i < j and a[i] + a[j] === target\n  return [0, 1];\n}\n\nconsole.log(solve(a, target).join(' '));\n",
    solve=solve_two_sum, hidden=gen_two_sum)

# ---------- 4 max-subarray-sum ----------
def solve_max_sub(s):
    t = list(map(int, s.split()))
    a = t[1:1 + t[0]]
    best = cur = a[0]
    for x in a[1:]:
        cur = max(x, cur + x)
        best = max(best, cur)
    return f"{best}\n"

def brute_max_sub(a):
    return max(sum(a[i:j]) for i in range(len(a)) for j in range(i + 1, len(a) + 1))

def gen_max_sub():
    r = rng_for("max-subarray-sum")
    hid = ["1\n-5\n", "3\n-3 -1 -2\n", "5\n1 2 3 4 5\n", "6\n-2 1 -3 4 -1 2\n", "4\n0 0 0 0\n"]
    for n in (10, 40):
        a = ints(r, n, -20, 20)
        assert solve_max_sub(arr_input(a)).strip() == str(brute_max_sub(a))
        hid.append(arr_input(a))
    hid.append(arr_input(ints(r, 100000, -1000, 1000)))
    hid.append(arr_input([1000000000] * 5000))
    return hid

add(slug="max-subarray-sum", title="Maximum Subarray Sum", difficulty="MEDIUM", category="ARRAYS",
    tags=["array", "dynamic-programming", "kadane"],
    description="Given a list of integers, find the largest possible sum of a non-empty contiguous block of elements.",
    inputFormat="First line: `n`. Second line: `n` integers.",
    outputFormat="One integer: the maximum sum of a contiguous, non-empty subarray.",
    constraints="- `1 ≤ n ≤ 10^5`\n- `-10^9 ≤ a[i] ≤ 10^9`\n- The answer may exceed 32 bits.",
    samples=["6\n-2 1 -3 4 -1 2\n", "3\n-3 -1 -2\n"],
    sample_notes=["The block `4 -1 2` has sum 5. No other block does better.", "All numbers are negative, so the best block is the single element `-1`."],
    hints=["Let `best_ending_here` be the best sum of a block that ends at the current element.", "At each element you either extend the previous block or start a new one."],
    editorial="Kadane's algorithm keeps `cur`, the best sum ending at the current position: `cur = max(a[i], cur + a[i])`. The answer is the maximum `cur` seen. Starting `best` with the first element (not 0) handles all-negative input.",
    time="O(n)", space="O(1)", related=["subarray-sum-equals-k", "coin-change-min"],
    py="import sys\n\ndef solve(a):\n    # return the maximum non-empty contiguous subarray sum\n    return 0\n\ndata = sys.stdin.read().split()\nn = int(data[0])\nprint(solve(list(map(int, data[1:1 + n]))))\n",
    js="const t = require('fs').readFileSync(0, 'utf8').trim().split(/\\s+/).map(Number);\nconst a = t.slice(1, 1 + t[0]);\n\nfunction solve(a) {\n  // return the maximum non-empty contiguous subarray sum\n  return 0;\n}\n\nconsole.log(String(solve(a)));\n",
    solve=solve_max_sub, hidden=gen_max_sub)

# ---------- 5 valid-palindrome ----------
def solve_pal(s):
    line = s.split("\n")[0]
    f = [c.lower() for c in line if c.isalnum()]
    return ("true" if f == f[::-1] else "false") + "\n"

def gen_pal():
    return ["a\n", "ab\n", "Was it a car or a cat I saw?\n", "No lemon, no melon\n", "race a car\n",
            "!!! ,,, ???\n", "0P\n", "Madam, I'm Adam\n", "12321\n", "1a2\n", "A man, a plan, a canal: Panama!\n", ("ab" * 40000) + "ba" * 40000 + "\n"]

add(slug="valid-palindrome", title="Valid Palindrome", difficulty="EASY", category="STRINGS",
    tags=["string", "two-pointers"],
    description="A phrase is a palindrome if, after removing every character that is not a letter or digit and ignoring letter case, it reads the same forwards and backwards.\n\nDecide whether the given line is a palindrome. A line with no letters or digits counts as a palindrome.",
    inputFormat="One line of printable ASCII text.",
    outputFormat="Print `true` or `false`.",
    constraints="- The line has between 1 and 160000 characters.",
    samples=["A man, a plan, a canal: Panama\n", "race a car\n"],
    sample_notes=["After cleaning: `amanaplanacanalpanama`, which is a palindrome.", "After cleaning: `raceacar`, which is not."],
    hints=["First build a cleaned version containing only lowercase letters and digits.", "Or use two pointers moving inward and skip characters that are not alphanumeric."],
    editorial="Clean the string, then compare it with its reverse, or walk two pointers from both ends skipping non-alphanumeric characters. Both are linear. Note that `0P` is not a palindrome because digits and letters are different characters.",
    time="O(n)", space="O(1) with two pointers", related=["longest-unique-substring", "valid-parentheses"],
    py="import sys\n\ndef solve(line: str) -> bool:\n    # return True if line is a palindrome after cleaning\n    return False\n\nline = sys.stdin.readline().rstrip('\\n')\nprint('true' if solve(line) else 'false')\n",
    js="const line = require('fs').readFileSync(0, 'utf8').split('\\n')[0];\n\nfunction solve(line) {\n  // return true if line is a palindrome after cleaning\n  return false;\n}\n\nconsole.log(solve(line) ? 'true' : 'false');\n",
    solve=solve_pal, hidden=gen_pal)

# ---------- 6 longest-unique-substring ----------
def solve_unique(s):
    t = s.strip()
    last = {}
    start = best = 0
    for i, c in enumerate(t):
        if c in last and last[c] >= start:
            start = last[c] + 1
        last[c] = i
        best = max(best, i - start + 1)
    return f"{best}\n"

def brute_unique(t):
    best = 0
    for i in range(len(t)):
        seen = set()
        for j in range(i, len(t)):
            if t[j] in seen:
                break
            seen.add(t[j])
            best = max(best, j - i + 1)
    return best

def gen_unique():
    r = rng_for("longest-unique-substring")
    hid = ["a\n", "aaaaa\n", "abcdef\n", "abba\n", "dvdf\n", "pwwkew\n", "tmmzuxt\n"]
    for n in (30, 60):
        t = "".join(r.choice("abcde") for _ in range(n))
        assert solve_unique(t) == f"{brute_unique(t)}\n"
        hid.append(t + "\n")
    hid.append("".join(r.choice("abcdefghijklmnopqrstuvwxyz0123456789") for _ in range(100000)) + "\n")
    hid.append(("abcdefghijklmnopqrstuvwxyz" * 4000) + "\n")
    return hid

add(slug="longest-unique-substring", title="Longest Substring Without Repeats", difficulty="MEDIUM", category="STRINGS",
    tags=["string", "sliding-window", "hash-table"],
    description="Given a string, find the length of the longest contiguous substring in which no character appears twice.",
    inputFormat="One line with a string of lowercase letters and digits (no spaces).",
    outputFormat="One integer: the length of the longest substring with all distinct characters.",
    constraints="- `1 ≤ length ≤ 10^5`",
    samples=["abcabcbb\n", "bbbbb\n"],
    sample_notes=["`abc` has length 3. No longer window is free of repeats.", "Every window longer than 1 repeats `b`."],
    hints=["Keep a window `[start, i]` that is always free of repeats.", "When the new character already occurs inside the window, move `start` just past its previous position."],
    editorial="Sliding window with a map from character to its latest index. When `s[i]` was last seen at or after `start`, set `start = last[s[i]] + 1`. Record `i - start + 1` after each step. Each index enters and leaves the window once.",
    time="O(n)", space="O(k) for alphabet size k", related=["valid-palindrome", "subarray-sum-equals-k"],
    py="import sys\n\ndef solve(s: str) -> int:\n    # return the length of the longest substring without repeated characters\n    return 0\n\nprint(solve(sys.stdin.readline().strip()))\n",
    js="const s = require('fs').readFileSync(0, 'utf8').trim();\n\nfunction solve(s) {\n  // return the length of the longest substring without repeated characters\n  return 0;\n}\n\nconsole.log(String(solve(s)));\n",
    solve=solve_unique, hidden=gen_unique)

# ---------- 7 binary-search-index ----------
def solve_bs(s):
    t = s.split()
    n, q = int(t[0]), int(t[1])
    a = list(map(int, t[2:2 + n]))
    qs = list(map(int, t[2 + n:2 + n + q]))
    pos = {v: i for i, v in enumerate(a)}
    return "".join(f"{pos.get(x, -1)}\n" for x in qs)

def gen_bs():
    r = rng_for("binary-search-index")
    hid = ["1 2\n5\n5 4\n", "5 5\n1 3 5 7 9\n1 9 4 0 10\n", "4 3\n-10 -5 0 5\n-10 5 3\n"]
    for n, q in ((20, 30), (1000, 500)):
        a = sorted(r.sample(range(-5000, 5000), n))
        qs = [r.choice(a) if r.random() < 0.5 else r.randint(-5000, 5000) for _ in range(q)]
        hid.append(f"{n} {q}\n" + " ".join(map(str, a)) + "\n" + " ".join(map(str, qs)) + "\n")
    n, q = 100000, 100000
    a = sorted(r.sample(range(-10**9, 10**9), n))
    qs = [r.choice(a) if r.random() < 0.5 else r.randint(-10**9, 10**9) for _ in range(q)]
    hid.append(f"{n} {q}\n" + " ".join(map(str, a)) + "\n" + " ".join(map(str, qs)) + "\n")
    return hid

add(slug="binary-search-index", title="Binary Search Queries", difficulty="EASY", category="SEARCHING_SORTING",
    tags=["binary-search", "array"],
    description="You are given a sorted list of distinct integers and several queries. For each query, print the position of the value in the list, or `-1` if it is not present.",
    inputFormat="First line: `n` and `q`. Second line: `n` distinct integers in increasing order. Third line: `q` query values.",
    outputFormat="`q` lines. Line `k` holds the 0-based position of the `k`-th query value, or `-1`.",
    constraints="- `1 ≤ n, q ≤ 10^5`\n- `-10^9 ≤ a[i], query ≤ 10^9`\n- A linear scan per query is too slow for the largest tests.",
    samples=["5 3\n1 3 5 7 9\n7 4 1\n", "1 2\n5\n5 6\n"],
    sample_notes=["7 is at position 3, 4 is absent, 1 is at position 0.", "5 is at position 0, 6 is absent."],
    hints=["Keep two indices `lo` and `hi` and look at the middle element.", "If the middle is smaller than the query, the answer can only be to its right."],
    editorial="Binary search halves the candidate range each step, so each query costs O(log n). Use `mid = lo + (hi - lo) // 2` and loop while `lo <= hi`. Most standard libraries also provide a bisect function.",
    time="O(q log n)", space="O(1) extra", related=["two-sum", "merge-intervals"],
    py="import sys\n\ndef solve(a, q):\n    # return a list with the position of each query value in a, or -1\n    return [-1 for _ in q]\n\ndata = sys.stdin.read().split()\nn, m = int(data[0]), int(data[1])\na = list(map(int, data[2:2 + n]))\nqs = list(map(int, data[2 + n:2 + n + m]))\nprint('\\n'.join(map(str, solve(a, qs))))\n",
    js="const t = require('fs').readFileSync(0, 'utf8').trim().split(/\\s+/).map(Number);\nconst n = t[0], m = t[1];\nconst a = t.slice(2, 2 + n);\nconst qs = t.slice(2 + n, 2 + n + m);\n\nfunction solve(a, qs) {\n  // return an array with the position of each query value in a, or -1\n  return qs.map(() => -1);\n}\n\nconsole.log(solve(a, qs).join('\\n'));\n",
    solve=solve_bs, hidden=gen_bs)

# ---------- 8 merge-intervals ----------
def solve_merge(s):
    t = list(map(int, s.split()))
    n = t[0]
    iv = sorted((t[1 + 2 * i], t[2 + 2 * i]) for i in range(n))
    out = []
    for l, r in iv:
        if out and l <= out[-1][1]:
            out[-1][1] = max(out[-1][1], r)
        else:
            out.append([l, r])
    return "".join(f"{l} {r}\n" for l, r in out)

def gen_merge():
    r = rng_for("merge-intervals")
    hid = ["1\n5 5\n", "2\n1 2\n3 4\n", "2\n1 2\n2 3\n", "3\n1 10\n2 3\n4 5\n", "4\n8 10\n1 3\n2 6\n15 18\n", "3\n-5 -1\n-3 4\n10 12\n"]
    for n in (15, 200):
        iv = []
        for _ in range(n):
            l = r.randint(-500, 500)
            iv.append((l, l + r.randint(0, 30)))
        hid.append(f"{n}\n" + "".join(f"{l} {rr}\n" for l, rr in iv))
    n = 50000
    iv = []
    for _ in range(n):
        l = r.randint(-10**9, 10**9 - 100)
        iv.append((l, l + r.randint(0, 100)))
    hid.append(f"{n}\n" + "".join(f"{l} {rr}\n" for l, rr in iv))
    return hid

add(slug="merge-intervals", title="Merge Intervals", difficulty="MEDIUM", category="SEARCHING_SORTING",
    tags=["sorting", "intervals", "array"],
    description="You are given closed intervals `[l, r]`. Merge every group of intervals that overlap or touch (for example `[1, 2]` and `[2, 3]` touch), and print the merged intervals in increasing order.",
    inputFormat="First line: `n`. Then `n` lines, each with two integers `l` and `r`.",
    outputFormat="One merged interval `l r` per line, sorted by `l`.",
    constraints="- `1 ≤ n ≤ 50000`\n- `-10^9 ≤ l ≤ r ≤ 10^9`",
    samples=["4\n8 10\n1 3\n2 6\n15 18\n", "2\n1 2\n2 3\n"],
    sample_notes=["`[1,3]` and `[2,6]` overlap and merge into `[1,6]`.", "The intervals touch at 2, so they merge into `[1,3]`."],
    hints=["Sort the intervals by their left end first.", "Compare each interval with the last merged one. If `l <= last_r`, extend `last_r`."],
    editorial="After sorting by start, any interval that overlaps the current merged block must begin at or before the block's end. Extend the end with `max` when it overlaps; otherwise start a new block. Sorting dominates the cost.",
    time="O(n log n)", space="O(n)", related=["binary-search-index", "max-subarray-sum"],
    py="import sys\n\ndef solve(intervals):\n    # return the merged intervals as a list of (l, r), sorted\n    return []\n\ndata = sys.stdin.read().split()\nn = int(data[0])\nintervals = [(int(data[1 + 2 * i]), int(data[2 + 2 * i])) for i in range(n)]\nfor l, r in solve(intervals):\n    print(l, r)\n",
    js="const t = require('fs').readFileSync(0, 'utf8').trim().split(/\\s+/).map(Number);\nconst n = t[0];\nconst intervals = [];\nfor (let i = 0; i < n; i++) intervals.push([t[1 + 2 * i], t[2 + 2 * i]]);\n\nfunction solve(intervals) {\n  // return the merged intervals as an array of [l, r], sorted\n  return [];\n}\n\nconsole.log(solve(intervals).map(([l, r]) => `${l} ${r}`).join('\\n'));\n",
    solve=solve_merge, hidden=gen_merge)

# ---------- 9 remove-nth-from-end ----------
def solve_remove(s):
    t = s.split()
    n, k = int(t[0]), int(t[1])
    a = t[2:2 + n]
    del a[n - k]
    return " ".join(a) + "\n"

def gen_remove():
    r = rng_for("remove-nth-from-end")
    hid = ["2 1\n1 2\n", "2 2\n1 2\n", "5 5\n1 2 3 4 5\n", "5 1\n1 2 3 4 5\n", "3 2\n7 7 7\n"]
    for n in (20, 500, 100000):
        a = ints(r, n, -10**9, 10**9)
        hid.append(f"{n} {r.randint(1, n)}\n" + " ".join(map(str, a)) + "\n")
    return hid

add(slug="remove-nth-from-end", title="Remove the N-th Node From the End", difficulty="MEDIUM", category="LINKED_LISTS",
    tags=["linked-list", "two-pointers"],
    description="A singly linked list holds the values `v1 → v2 → … → vn` in order. Remove the node that is `k`-th from the **end** (`k = 1` is the last node) and print the values of the remaining list.\n\nThe input gives the list as values. Solve it the way you would on a real linked list: with two pointers and a single pass over the list.",
    inputFormat="First line: `n` and `k`. Second line: the `n` values in list order.",
    outputFormat="The remaining values in order, separated by spaces, on one line.",
    constraints="- `2 ≤ n ≤ 10^5`\n- `1 ≤ k ≤ n`\n- `-10^9 ≤ value ≤ 10^9`",
    samples=["5 2\n1 2 3 4 5\n", "2 2\n10 20\n"],
    sample_notes=["The 2nd node from the end is `4`, leaving `1 2 3 5`.", "The 2nd from the end is the head `10`, leaving `20`."],
    hints=["Advance a `fast` pointer `k` steps ahead of a `slow` pointer.", "Move both until `fast` reaches the last node. `slow` then sits just before the node to remove (use a dummy head for the head case)."],
    editorial="Place a dummy node before the head. Move `fast` k steps, then move `fast` and `slow` together until `fast.next` is null. `slow.next` is the node to delete. This needs one pass and constant extra space, and the dummy node removes the special case for deleting the head.",
    time="O(n)", space="O(1)", related=["valid-parentheses", "josephus-survivor"],
    py="import sys\n\nclass Node:\n    def __init__(self, val):\n        self.val = val\n        self.next = None\n\ndef solve(head, k):\n    # remove the k-th node from the end and return the new head\n    return head\n\ndata = sys.stdin.read().split()\nn, k = int(data[0]), int(data[1])\nhead = tail = None\nfor v in data[2:2 + n]:\n    node = Node(v)\n    if head is None:\n        head = tail = node\n    else:\n        tail.next = node\n        tail = node\nhead = solve(head, k)\nout = []\nwhile head:\n    out.append(head.val)\n    head = head.next\nprint(' '.join(out))\n",
    js="const t = require('fs').readFileSync(0, 'utf8').trim().split(/\\s+/);\nconst n = Number(t[0]), k = Number(t[1]);\nlet head = null, tail = null;\nfor (const v of t.slice(2, 2 + n)) {\n  const node = { val: v, next: null };\n  if (!head) head = tail = node; else { tail.next = node; tail = node; }\n}\n\nfunction solve(head, k) {\n  // remove the k-th node from the end and return the new head\n  return head;\n}\n\nhead = solve(head, k);\nconst out = [];\nfor (let p = head; p; p = p.next) out.push(p.val);\nconsole.log(out.join(' '));\n",
    solve=solve_remove, hidden=gen_remove)

# ---------- 10 valid-parentheses ----------
def solve_paren(s):
    st = []
    pair = {")": "(", "]": "[", "}": "{"}
    for c in s.strip():
        if c in "([{":
            st.append(c)
        else:
            if not st or st.pop() != pair[c]:
                return "false\n"
    return ("true" if not st else "false") + "\n"

def gen_paren():
    r = rng_for("valid-parentheses")
    hid = ["(\n", ")\n", "()\n", "()[]{}\n", "(]\n", "([)]\n", "{[]}\n", "(((\n", "((()))\n", "}{\n"]
    def balanced(n):
        out, st = [], []
        pairs = {"(": ")", "[": "]", "{": "}"}
        for _ in range(n):
            if st and r.random() < 0.5:
                out.append(pairs[st.pop()])
            else:
                o = r.choice("([{")
                st.append(o)
                out.append(o)
        while st:
            out.append(pairs[st.pop()])
        return "".join(out)
    hid.append(balanced(50) + "\n")
    hid.append(balanced(100000) + "\n")
    b = balanced(1000)
    hid.append(b[:-1] + ("]" if b[-1] != "]" else ")") + "\n")
    return hid

add(slug="valid-parentheses", title="Valid Parentheses", difficulty="EASY", category="STACKS_QUEUES",
    tags=["stack", "string"],
    description="A string contains only the bracket characters `(`, `)`, `[`, `]`, `{`, `}`. It is **valid** if every opening bracket is closed by the same kind of bracket, in the correct order.\n\nPrint whether the string is valid.",
    inputFormat="One line with the bracket string.",
    outputFormat="Print `true` or `false`.",
    constraints="- `1 ≤ length ≤ 2·10^5`",
    samples=["()[]{}\n", "([)]\n"],
    sample_notes=["Every bracket is closed in order.", "The `]` arrives while `)` is expected, so the order is wrong."],
    hints=["The most recent unclosed opening bracket must be closed first.", "A stack stores opening brackets. On a closing bracket, pop and compare."],
    editorial="Push each opening bracket. For a closing bracket, the stack must be non-empty and its top must be the matching opener. After the scan the stack must be empty, otherwise some brackets were never closed.",
    time="O(n)", space="O(n)", related=["valid-palindrome", "josephus-survivor"],
    py="import sys\n\ndef solve(s: str) -> bool:\n    # return True if the brackets are valid\n    return False\n\nprint('true' if solve(sys.stdin.readline().strip()) else 'false')\n",
    js="const s = require('fs').readFileSync(0, 'utf8').trim();\n\nfunction solve(s) {\n  // return true if the brackets are valid\n  return false;\n}\n\nconsole.log(solve(s) ? 'true' : 'false');\n",
    solve=solve_paren, hidden=gen_paren)

# ---------- 11 josephus-survivor ----------
def solve_jos(s):
    n, k = map(int, s.split())
    q = deque(range(1, n + 1))
    while len(q) > 1:
        q.rotate(-(k - 1))
        q.popleft()
    return f"{q[0]}\n"

def solve_jos_formula(n, k):
    res = 0
    for i in range(2, n + 1):
        res = (res + k) % i
    return res + 1

def gen_jos():
    hid = ["1 1\n", "1 5\n", "2 1\n", "2 2\n", "7 3\n", "10 1\n", "10 10\n", "41 3\n", "100 7\n", "3000 3000\n", "2999 1\n", "3000 2\n"]
    for n, k in [(1, 3000), (2999, 2999)]:
        assert solve_jos(f"{n} {k}") == f"{solve_jos_formula(n, k)}\n"
        hid.append(f"{n} {k}\n")
    return hid

add(slug="josephus-survivor", title="Last Person Standing", difficulty="MEDIUM", category="STACKS_QUEUES",
    tags=["queue", "simulation"],
    description="`n` people stand in a circle, numbered `1` to `n` in order. Starting at person 1, count `k` people (counting person 1 as the first). The person you land on leaves the circle. Counting restarts from the next person still in the circle. This repeats until one person remains.\n\nPrint the number of the last person.",
    inputFormat="One line with `n` and `k`.",
    outputFormat="One integer: the number of the survivor.",
    constraints="- `1 ≤ n ≤ 3000`\n- `1 ≤ k ≤ 3000`",
    samples=["5 2\n", "7 3\n"],
    sample_notes=["Order of leaving: 2, 4, 1, 5. Person 3 remains.", "Order of leaving: 3, 6, 2, 7, 5, 1. Person 4 remains."],
    hints=["Put the people in a queue.", "To count to k, move the front person to the back k-1 times, then remove the next front person."],
    editorial="Simulate with a queue (a deque). Rotate `k-1` people from front to back, then pop the front. Each round costs O(k), so the total is O(n·k), which is fine within the limits. A mathematical recurrence solves it in O(n), but the simulation shows how queues model circular processes.",
    time="O(n·k)", space="O(n)", related=["valid-parentheses", "remove-nth-from-end"],
    py="import sys\nfrom collections import deque\n\ndef solve(n: int, k: int) -> int:\n    # return the number of the last remaining person\n    return 0\n\nn, k = map(int, sys.stdin.read().split())\nprint(solve(n, k))\n",
    js="const [n, k] = require('fs').readFileSync(0, 'utf8').trim().split(/\\s+/).map(Number);\n\nfunction solve(n, k) {\n  // return the number of the last remaining person\n  return 0;\n}\n\nconsole.log(String(solve(n, k)));\n",
    solve=solve_jos, hidden=gen_jos)
