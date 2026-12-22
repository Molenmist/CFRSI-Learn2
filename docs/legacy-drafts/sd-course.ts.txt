import type { Course, LessonMeta } from "../types";

const l = (slug: string, title: string, summary: string): LessonMeta => ({ slug, title, summary });

export const SD_COURSE: Course = {
  id: "archatlas",
  title: "ArchAtlas: system design",
  tagline: "Nine modules of animated, step-by-step lessons, from one request to full designs. Free for everyone.",
  basePath: "/dsa/system-design",
  modules: [
    { slug: "foundations", title: "Foundations", lessons: [
      l("request-lifecycle", "What happens when you open a page", "Trace one request from the browser to the database and back."),
      l("latency-throughput", "Latency vs throughput", "Why a fast request and a busy system are different problems."),
      l("back-of-envelope", "Back-of-the-envelope estimates", "Estimate traffic, storage and bandwidth from a few assumptions."),
    ]},
    { slug: "scaling", title: "Scaling", lessons: [
      l("vertical-horizontal", "Bigger machine or more machines", "Compare scaling up with scaling out."),
      l("load-balancing", "Load balancers and health checks", "Spread traffic and route around failed servers."),
      l("stateless-services", "Stateless services", "Keep sessions outside app servers so any server can answer."),
      l("caching", "Caching and invalidation", "Skip repeated work, and decide when cached data is too old."),
      l("cdn", "Content delivery networks", "Serve content from a location near the user."),
    ]},
    { slug: "data", title: "Data systems", lessons: [
      l("sql-vs-nosql", "SQL or NoSQL", "Pick a data model from access patterns."),
      l("indexes", "Database indexes", "Make lookups fast and understand the write cost."),
      l("storage-engines", "How databases write to disk", "B-trees versus log-structured storage."),
      l("replication", "Replication and failover", "Copies for reads and recovery, and the lag that comes with them."),
      l("sharding", "Sharding and hot keys", "Split data across machines and avoid overloaded shards."),
      l("consistent-hashing", "Consistent hashing", "Add or remove nodes while moving as few keys as possible."),
      l("unique-ids", "Generating unique IDs", "Counters, UUIDs and time-based IDs compared."),
      l("cap", "CAP and network partitions", "What you give up when the network splits."),
      l("consensus", "Consensus and leader election", "How nodes agree on one value despite failures."),
      l("transactions", "Transactions and isolation", "What concurrent updates can break and how to prevent it."),
      l("object-storage", "Files and object storage", "Store media outside the database and deliver it efficiently."),
    ]},
    { slug: "communication", title: "Service communication", lessons: [
      l("api-styles", "REST, RPC and GraphQL", "Compare API styles by payload, round trips and versioning."),
      l("queues", "Queues and background workers", "Move slow jobs off the request path and handle retries."),
      l("pub-sub", "Publish/subscribe events", "Let services react to events without direct calls."),
      l("realtime", "Polling, SSE and WebSockets", "Choose a transport for live updates."),
    ]},
    { slug: "reliability", title: "Reliability", lessons: [
      l("redundancy", "Redundancy and recovery targets", "Failure domains, RTO and RPO."),
      l("rate-limiting", "Rate limiting and load shedding", "Protect a service from too much traffic."),
      l("retries-breakers", "Timeouts, retries and circuit breakers", "Fail fast and recover without making outages worse."),
      l("observability", "Metrics, logs and traces", "Detect, locate and confirm the fix for an incident."),
    ]},
    { slug: "architecture", title: "Architecture", lessons: [
      l("monolith-microservices", "Monolith or microservices", "Trade-offs in deployment, data ownership and operations."),
      l("service-discovery", "Service discovery and gateways", "How services find each other as instances come and go."),
      l("sagas", "Sagas for multi-service workflows", "Coordinate steps and undo them with compensating actions."),
      l("batch-vs-stream", "Batch and stream processing", "Scheduled jobs versus continuous pipelines."),
    ]},
    { slug: "security", title: "Application security", lessons: [
      l("authentication", "Passwords, sessions and passkeys", "Verify identity and keep users signed in safely."),
      l("authorization", "Access control", "Roles, ownership and least privilege."),
      l("encryption", "Encryption in transit and at rest", "Protect traffic, stored data and the keys."),
    ]},
    { slug: "delivery", title: "Testing and delivery", lessons: [
      l("testing", "Testing strategies", "What unit, integration, contract, end-to-end and load tests each catch."),
      l("cicd", "CI/CD and safe rollouts", "Automated checks, staged releases and rollback."),
    ]},
    { slug: "case-studies", title: "Design case studies", lessons: [
      l("hld-lld", "High-level and low-level design", "From the big picture to one service's internals."),
      l("design-url-shortener", "Design a URL shortener", "Code generation, redirects, caching and abuse control."),
      l("design-news-feed", "Design a news feed", "Build on read, build on write, or both."),
      l("design-chat", "Design a chat system", "Persistence, offline delivery, deduplication and ordering."),
    ]},
  ],
};
