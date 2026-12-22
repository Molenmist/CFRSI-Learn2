# Judge service protocol

The web application never runs user code. It sends one job per test to a separate judge service and
reads back raw facts about the run. The judge service lives in `judge/` and implements this contract; the web app side is `src/lib/judge/client.ts`.
Neither has been run against real Docker yet (see the README).

## Request

`POST {JUDGE_URL}/execute` with header `Authorization: Bearer {JUDGE_TOKEN}` (when a token is set) and a JSON body:

| Field | Type | Meaning |
|---|---|---|
| `language` | `"javascript"`, `"python"` or `"sql"` | Runner profile to use. Unsupported values are rejected with 400. |
| `source` | string | The program. At most 64 KB (the web app enforces this before sending). |
| `stdin` | string | Test input. For SQL it is the **setup script** (schema and data) and `source` is the query. |
| `timeLimitMs` | integer | Wall-clock limit for this run. |
| `memoryLimitMb` | integer | Memory limit for this run. |
| `files` | array, optional | Up to 8 `{ name, content }` entries for multi-file projects. Names are flat (no slashes, no leading dot). |
| `entry` | string, optional | Required with `files`: the file to run. |

Limits are clamped to the judge's ceilings (default 10 s and 512 MB). Source and files may total 64 KB; stdin may be 4 MB (the largest seeded test input is about 2 MB). A body over 8 MB is refused with 413.

## Response (HTTP 200)

| Field | Type | Meaning |
|---|---|---|
| `exitCode` | integer or null | Process exit code. `null` when killed or never started. |
| `stdout` | string | Captured standard output, truncated by the judge to a sane maximum. |
| `stderr` | string | Captured standard error, truncated. |
| `timedOut` | boolean | The wall-clock limit was hit. |
| `memoryExceeded` | boolean | The memory limit was hit. |
| `compileError` | boolean | The program failed to compile or parse before running. |
| `internalError` | boolean | The judge itself failed. Never set for faults in the user's program. |
| `runtimeMs` | number | Measured run time. |
| `memoryKb` | number | Peak memory. |

Other statuses: `401` wrong or missing bearer token, `400` invalid request, `413` body too large, `503` queue full (the web app retries up to three times). `GET /health` returns `{ ok, docker, running, queued }` and needs no token. Any other non-200 response, network error or malformed body is treated by the web app as `internalError`.

## SQL output format

The runner executes `setup.sql` then the query on a fresh in-memory SQLite database. For the last statement that returns rows it prints one line of column names joined by `|`, then one line per row with values joined by `|` and `NULL` for nulls. `ATTACH`, `DETACH`, `PRAGMA` and native extension loading are denied. A syntax error is reported as `compileError`.

## Who decides the verdict

The judge reports facts only. `src/lib/judge/verdict.ts` compares output with the expected output and applies
this precedence per test: internal error, compilation error, time limit, memory limit, runtime error
(non-zero exit), wrong answer, accepted. Output comparison ignores trailing whitespace on each line and
trailing blank lines. Tests run in order and stop at the first failure.

## Hidden tests

Hidden inputs and expected outputs are read only on the server and sent to the judge. The web app never includes
them, or any stdout or stderr produced for them, in a response. Phase 3 must also keep hidden data out of its own logs.

## Isolation profile

Every job runs in its own container, created with exactly the options in `buildCreateArgs` (`judge/src/docker.mjs`):
`--network none`, `--read-only`, a RAM-backed `--tmpfs /tmp` (noexec, nosuid, 16 MB), `--memory` and `--memory-swap`
(equal, so no swap), `--cpus 1`, `--pids-limit 64`, `--cap-drop ALL`, `--security-opt no-new-privileges`,
`--user 65534:65534`, `--ulimit fsize/nofile/core`, and no volumes. The job travels on the container's stdin, never
on a command line. The container is always removed afterwards, which destroys `/tmp`.
