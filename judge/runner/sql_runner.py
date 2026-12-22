"""Executes a SQL script against a fresh in-memory SQLite database.

Files in the working directory: setup.sql (schema and data) and query.sql (the learner's SQL).
Output format (documented in docs/JUDGE_PROTOCOL.md): for the LAST statement that returns rows, one line of
column names joined by "|", then one line per row with values joined by "|" and NULL written as NULL.
Exit codes: 0 ok, 1 runtime error, 3 SQL syntax error.
"""
import sqlite3
import sys

SQLITE_ATTACH, SQLITE_DETACH, SQLITE_PRAGMA, SQLITE_FUNCTION = 24, 25, 19, 31


def authorizer(action, arg1, arg2, db_name, source):
    # No access to other files, no PRAGMA changes, no loading of native code.
    if action in (SQLITE_ATTACH, SQLITE_DETACH, SQLITE_PRAGMA):
        return sqlite3.SQLITE_DENY
    if action == SQLITE_FUNCTION and arg2 and arg2.lower() in ("load_extension", "readfile", "writefile", "edit"):
        return sqlite3.SQLITE_DENY
    return sqlite3.SQLITE_OK


def statements(script):
    """Splits a script into single statements. complete_statement understands quotes, comments and triggers,
    so a semicolon inside a string or a CREATE TRIGGER body does not end the statement early."""
    buf = ""
    for ch in script:
        buf += ch
        if ch == ";" and sqlite3.complete_statement(buf):
            if buf.strip(" \n\r\t;"):
                yield buf.strip()
            buf = ""
    tail = buf.strip()
    if tail.strip(";").strip():
        yield tail


def fmt(v):
    return "NULL" if v is None else str(v)


def main():
    setup = open("setup.sql", encoding="utf-8").read()
    query = open("query.sql", encoding="utf-8").read()
    conn = sqlite3.connect(":memory:")
    conn.execute("PRAGMA max_page_count = 20000")  # bounds the in-memory database size
    conn.set_authorizer(authorizer)
    last = None
    try:
        for stmt in list(statements(setup)) + list(statements(query)):
            cur = conn.execute(stmt)
            if cur.description is not None:
                last = ([d[0] for d in cur.description], cur.fetchall())
    except sqlite3.OperationalError as e:
        msg = str(e)
        sys.stderr.write(msg + "\n")
        sys.exit(3 if ("syntax error" in msg or "incomplete input" in msg) else 1)
    except sqlite3.Error as e:
        sys.stderr.write(str(e) + "\n")
        sys.exit(1)
    if last is not None:
        cols, rows = last
        print("|".join(cols))
        for row in rows:
            print("|".join(fmt(v) for v in row))


main()
