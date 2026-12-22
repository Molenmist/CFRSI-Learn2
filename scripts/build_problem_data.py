#!/usr/bin/env python3
"""Builds prisma/data/problems.json.

Reference solutions in problem_defs_*.py compute every expected output, so test data is produced by code
rather than typed by hand. These solutions run only here, at build time, on the developer's machine.
They are never executed by the web application.

Usage: python3 scripts/build_problem_data.py
"""
import json, sys, os
sys.path.insert(0, os.path.dirname(__file__))
import problem_defs_a, problem_defs_b  # noqa: F401  (importing registers the problems)
from problem_defs_a import PROBLEMS

out = []
for p in PROBLEMS:
    samples = []
    tests = []
    for i, inp in enumerate(p["samples"]):
        exp = p["solve"](inp)
        samples.append({"input": inp, "output": exp, "explanation": p["sample_notes"][i]})
        tests.append({"input": inp, "expected": exp, "isPublic": True})
    seen = {t["input"] for t in tests}
    for inp in p["hidden"]():
        if inp in seen:
            continue
        seen.add(inp)
        tests.append({"input": inp, "expected": p["solve"](inp), "isPublic": False})
    out.append({
        "slug": p["slug"], "title": p["title"], "difficulty": p["difficulty"], "category": p["category"],
        "contestOnly": bool(p.get("contest_only")), "tags": p["tags"], "description": p["description"],
        "inputFormat": p["inputFormat"], "outputFormat": p["outputFormat"], "constraints": p["constraints"],
        "samples": samples, "hints": p["hints"], "editorial": p["editorial"],
        "timeComplexity": p["time"], "spaceComplexity": p["space"], "relatedSlugs": p["related"],
        "timeLimitMs": 2000, "memoryLimitMb": 256,
        "starters": {"python": p["py"], "javascript": p["js"]},
        "tests": tests,
    })

slugs = {p["slug"] for p in out}
for p in out:
    assert all(r in slugs for r in p["relatedSlugs"]), (p["slug"], "bad related slug")
    assert sum(t["isPublic"] for t in p["tests"]) >= 2, p["slug"]
    assert sum(not t["isPublic"] for t in p["tests"]) >= 5, p["slug"]

dest = os.path.join(os.path.dirname(__file__), "..", "prisma", "data", "problems.json")
with open(dest, "w") as f:
    json.dump(out, f, indent=1)
lib = [p for p in out if not p["contestOnly"]]
print(f"{len(out)} problems ({len(lib)} library, {len(out) - len(lib)} contest-only), {sum(len(p['tests']) for p in out)} tests -> {dest}")
