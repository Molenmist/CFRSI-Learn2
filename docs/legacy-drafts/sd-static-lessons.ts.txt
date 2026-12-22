import type { Lesson } from "../types";

export const SD_LESSONS: Record<string, Lesson> = {
  "request-lifecycle": {
    diagram: {
      type: "graph",
      nodes: [
        { id: "browser", label: "Browser", x: 70, y: 130, kind: "client" },
        { id: "dns", label: "DNS", x: 230, y: 45, kind: "edge" },
        { id: "lb", label: "Load balancer", x: 250, y: 130, kind: "edge" },
        { id: "app", label: "App server", x: 430, y: 130, kind: "service" },
        { id: "db", label: "Database", x: 570, y: 210, kind: "store" },
      ],
      edges: [["browser", "dns"], ["browser", "lb"], ["lb", "app"], ["app", "db"]],
    },
    steps: [
      { title: "You type an address", caption: "The browser only knows a name like example.com. It needs a numeric address before it can send anything.", activeNodes: ["browser"] },
      { title: "DNS lookup", caption: "The browser asks DNS to translate the name into an IP address. Results are cached, so repeat visits skip most of this.", activeNodes: ["browser", "dns"], activeEdges: [["browser", "dns"]], badge: "~20 ms" },
      { title: "Connect to the server", caption: "The browser opens a connection (plus a TLS handshake for HTTPS). Traffic first lands on a load balancer.", activeNodes: ["browser", "lb"], activeEdges: [["browser", "lb"]], badge: "~40 ms" },
      { title: "Pick a server", caption: "The load balancer forwards the request to one healthy app server so no single machine takes all the traffic.", activeNodes: ["lb", "app"], activeEdges: [["lb", "app"]] },
      { title: "Do the work", caption: "The app server runs your code and queries the database for the data the page needs.", activeNodes: ["app", "db"], activeEdges: [["app", "db"]], badge: "~15 ms" },
      { title: "Send the response", caption: "The page travels back the same way. Every extra hop adds latency, which is why later lessons add caches and CDNs.", activeNodes: ["db", "app", "lb", "browser"] },
    ],
  },
  "load-balancing": {
    diagram: {
      type: "graph",
      nodes: [
        { id: "c", label: "Clients", x: 70, y: 130, kind: "client" },
        { id: "lb", label: "Load balancer", x: 240, y: 130, kind: "edge" },
        { id: "s1", label: "Server 1", x: 460, y: 50, kind: "service" },
        { id: "s2", label: "Server 2", x: 460, y: 130, kind: "service" },
        { id: "s3", label: "Server 3", x: 460, y: 210, kind: "service" },
      ],
      edges: [["c", "lb"], ["lb", "s1"], ["lb", "s2"], ["lb", "s3"]],
    },
    steps: [
      { title: "One entry point", caption: "Clients talk to the load balancer, never to individual servers.", activeNodes: ["c", "lb"], activeEdges: [["c", "lb"]] },
      { title: "Round robin: request 1", caption: "The simplest policy hands requests to servers in turn. Request 1 goes to server 1.", activeNodes: ["lb", "s1"], activeEdges: [["lb", "s1"]] },
      { title: "Request 2", caption: "Request 2 goes to server 2.", activeNodes: ["lb", "s2"], activeEdges: [["lb", "s2"]] },
      { title: "Request 3", caption: "Request 3 goes to server 3, then the cycle starts again.", activeNodes: ["lb", "s3"], activeEdges: [["lb", "s3"]] },
      { title: "A server stops answering", caption: "The balancer sends periodic health checks. Server 2 misses several, so it is marked unhealthy.", activeNodes: ["lb", "s2"], activeEdges: [["lb", "s2"]], badge: "check failed" },
      { title: "Route around it", caption: "New requests now go only to servers 1 and 3. Users keep getting answers while server 2 is repaired.", activeNodes: ["lb", "s1", "s3"], activeEdges: [["lb", "s1"], ["lb", "s3"]] },
    ],
  },
  caching: {
    diagram: {
      type: "graph",
      nodes: [
        { id: "c", label: "Client", x: 70, y: 130, kind: "client" },
        { id: "app", label: "App server", x: 250, y: 130, kind: "service" },
        { id: "cache", label: "Cache", x: 440, y: 60, kind: "edge" },
        { id: "db", label: "Database", x: 440, y: 200, kind: "store" },
      ],
      edges: [["c", "app"], ["app", "cache"], ["app", "db"]],
    },
    steps: [
      { title: "First request", caption: "A client asks for a product page the system has not served recently.", activeNodes: ["c", "app"], activeEdges: [["c", "app"]] },
      { title: "Cache miss", caption: "The app checks the cache first. Nothing is stored for this key yet.", activeNodes: ["app", "cache"], activeEdges: [["app", "cache"]], badge: "miss" },
      { title: "Read the database", caption: "The app falls back to the slower, authoritative source.", activeNodes: ["app", "db"], activeEdges: [["app", "db"]], badge: "~20 ms" },
      { title: "Fill the cache", caption: "The result is stored with a time-to-live so it can expire.", activeNodes: ["app", "cache"], activeEdges: [["app", "cache"]] },
      { title: "Second request: hit", caption: "The next request is answered from the cache and never touches the database.", activeNodes: ["c", "app", "cache"], activeEdges: [["c", "app"], ["app", "cache"]], badge: "~1 ms" },
      { title: "The trade-off", caption: "If the product price changes, cached copies are stale until they expire or are invalidated. Decide how stale is acceptable.", activeNodes: ["cache", "db"] },
    ],
  },
};
