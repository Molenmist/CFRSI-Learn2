import { SimRecorder, node, type ParamSpec, type SimState, type SimTrace } from "./core";

export interface IndexParams { rows: number; query: "point" | "range"; indexed: number; matches: number; fanout: number }
export interface IndexResult { examined: number; height: number; strategy: "table scan" | "index seek"; speedup: number; scanExamined: number; indexExamined: number; writeCost: number }

export const INDEX_SPEC: ParamSpec[] = [
  { key: "rows", label: "Rows in the table", kind: "int", min: 100, max: 100_000_000, default: 1_000_000 },
  { key: "query", label: "Query", kind: "select", default: "point", options: [{ value: "point", label: "Point lookup (WHERE id = ?)" }, { value: "range", label: "Range (WHERE id BETWEEN ? AND ?)" }] },
  { key: "matches", label: "Rows the query returns (range only)", kind: "int", min: 1, max: 100_000, default: 50 },
  { key: "indexed", label: "Index on the column (1 = yes)", kind: "int", min: 0, max: 1, default: 1 },
  { key: "fanout", label: "B-tree fan-out (keys per page)", kind: "int", min: 10, max: 1000, default: 100 },
];

/** Levels of a B-tree that holds `rows` keys with `fanout` keys per page. */
export function btreeHeight(rows: number, fanout: number): number {
  let h = 1, cap = fanout;
  while (cap < rows) { cap *= fanout; h++; }
  return h;
}
const fmt = (n: number) => n.toLocaleString("en-US");

/** Counts how many rows or pages a query must touch with and without an index. This is the quantity an index changes, not wall-clock time. */
export function runDbIndex(p: IndexParams): SimTrace<IndexResult> {
  const rec = new SimRecorder(), matches = p.query === "point" ? 1 : Math.min(p.matches, p.rows);
  const height = btreeHeight(p.rows, p.fanout);
  const scanExamined = p.rows, indexExamined = height + matches;
  const using = p.indexed === 1;
  const examined = using ? indexExamined : scanExamined;
  const view = (note: string, load: number, hot = false): SimState => ({
    nodes: [node("q", "Query", 0, 0, { sub: p.query === "point" ? "id = ?" : `${matches} rows` }), node("e", using ? "B-tree index" : "Table scan", 1, 0, { value: note, load, status: hot ? "hot" : "ok", sub: using ? `height ${height}` : `${fmt(p.rows)} rows` }), node("t", "Table", 2, 0, { value: `${fmt(p.rows)} rows` })],
    links: [{ from: "q", to: "e", active: true }, { from: "e", to: "t", active: true }],
    readouts: [{ label: "rows / pages touched", value: fmt(using ? Math.round(load * indexExamined) : Math.round(load * scanExamined)) }, { label: "strategy", value: using ? "index seek" : "table scan" }],
  });
  rec.frame("start", `${fmt(p.rows)} rows. Query: ${p.query === "point" ? "find one row by key" : `fetch ${fmt(matches)} consecutive rows`}. ${using ? "The column is indexed." : "There is no index, so the database must read the table."}`, { rows: p.rows }, view("0", 0));
  if (!using) {
    for (const f of [0.25, 0.5, 0.75, 1]) rec.frame("scan", `Scanning: ${fmt(Math.round(p.rows * f))} of ${fmt(p.rows)} rows checked${f === 1 ? "" : " so far"}. Every row is read because the database cannot know where the match is.`, { examined: Math.round(p.rows * f) }, view(fmt(Math.round(p.rows * f)), f, f === 1));
  } else {
    for (let level = 1; level <= height; level++) rec.frame("descend", `Level ${level} of ${height}: pick the one child page whose key range contains the target (about ${p.fanout} keys to choose from).`, { level, height }, view(`level ${level}`, level / indexExamined));
    rec.frame("leaf", matches === 1 ? "Reached the leaf: found the row's location." : `Reached the first leaf; read ${fmt(matches)} adjacent entries in order (leaves are linked and sorted).`, { matches }, view(fmt(indexExamined), 1));
  }
  const speedup = Math.round((scanExamined / indexExamined) * 10) / 10;
  rec.frame("done", using ? `Index seek touched ${fmt(indexExamined)} (${height} page${height > 1 ? "s" : ""} + ${fmt(matches)} row${matches > 1 ? "s" : ""}) instead of ${fmt(scanExamined)}: about ${fmt(speedup)}× less work. The price: every INSERT, UPDATE or DELETE must also update the index (about ${height} page writes), and the index takes disk space.` : `Table scan touched all ${fmt(scanExamined)} rows. An index here would touch about ${fmt(indexExamined)}.`, { examined }, view(fmt(examined), 1, !using));
  return { algorithm: "db-index", frames: rec.frames, result: { examined, height, strategy: using ? "index seek" : "table scan", speedup, scanExamined, indexExamined, writeCost: using ? height : 0 } };
}
