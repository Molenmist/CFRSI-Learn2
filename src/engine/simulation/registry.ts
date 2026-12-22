import { readParams, type ParamSpec, type SimState, type SimTrace } from "./core";
import { LB_SPEC, runLoadBalancer, type LbParams } from "./balancer";
import { CACHE_SPEC, runCache, type CacheParams } from "./cache";
import { RL_SPEC, runRateLimiter, type RlParams } from "./ratelimit";
import { SHARD_SPEC, runSharding, type ShardParams } from "./sharding";
import { REPL_SPEC, runReplication, type ReplParams } from "./replication";
import { QUEUE_SPEC, runQueue, type QueueParams } from "./queue";
import { SCALE_SPEC, runScaling, type ScaleParams } from "./scaling";
import { INDEX_SPEC, runDbIndex, type IndexParams } from "./dbindex";
import { CS_SPEC, runClientServer, type CsParams } from "./clientserver";

export type SimKey = "client-server" | "load-balancer" | "cache" | "db-index" | "replication" | "sharding" | "queue" | "rate-limiter" | "scaling";
export interface SimDef { key: SimKey; title: string; spec: ParamSpec[]; run: (raw: Record<string, string | number | undefined>) => SimTrace<unknown> }
const make = <P,>(key: SimKey, title: string, spec: ParamSpec[], fn: (p: P) => SimTrace<unknown>): SimDef => ({ key, title, spec, run: (raw) => fn(readParams(spec, raw) as unknown as P) });

export const SIMULATIONS: Record<SimKey, SimDef> = {
  "client-server": make<CsParams>("client-server", "Client-server requests", CS_SPEC, runClientServer),
  "load-balancer": make<LbParams>("load-balancer", "Load balancing", LB_SPEC, runLoadBalancer),
  "cache": make<CacheParams>("cache", "Cache hits and misses", CACHE_SPEC, runCache),
  "db-index": make<IndexParams>("db-index", "Database queries and indexes", INDEX_SPEC, runDbIndex),
  "replication": make<ReplParams>("replication", "Database replication", REPL_SPEC, runReplication),
  "sharding": make<ShardParams>("sharding", "Database sharding", SHARD_SPEC, runSharding),
  "queue": make<QueueParams>("queue", "Message queues", QUEUE_SPEC, runQueue),
  "rate-limiter": make<RlParams>("rate-limiter", "Rate limiting", RL_SPEC, runRateLimiter),
  "scaling": make<ScaleParams>("scaling", "Horizontal scaling", SCALE_SPEC, runScaling),
};
export type { SimState };
