// DSRclone merged-Space front door (reverse proxy).
// One public port (HF Spaces exposes exactly one) -> four internal services:
//   /api/scan,/scan,/vapt,/poc,/poc/pdf -> Free Scan engine 127.0.0.1:8001
//                       (merged SiteGuard engine, services/free-scan;
//                       MUST precede /api/* or /api/scan hits the Nest API)
//   /api/*          -> API    127.0.0.1:4000  (path PRESERVED: the API itself
//                                             serves under the api/v1 prefix)
//   /ai/health      -> AI     127.0.0.1:8000  (ONLY this path: the console's
//                                             wake-ping. /ai and /ai/copilot
//                                             are web PAGES — see ROUTES.)
//   /worker-health  -> worker 127.0.0.1:10001 (its health-shim root page; the web
//                                             Shell's wake-ping points here)
//   everything else -> web    127.0.0.1:3000  (Next.js console)
// Stdlib only, streaming, no dependencies. Headers are forwarded untouched —
// in particular X-Forwarded-For is NOT appended to: the API's per-IP rate
// limits key on the LAST XFF entry (the address the platform edge observed),
// and appending 127.0.0.1 here would silently break that.
import http from "node:http";

const PORT = Number(process.env.PORT || 7860);

const FREESCAN_PATHS = new Set(["/api/scan", "/scan", "/vapt", "/poc", "/poc/pdf"]);
const ROUTES = [
  { test: (p) => FREESCAN_PATHS.has(p), target: 8001, map: (p) => p },
  { test: (p) => p === "/worker-health", target: 10001, map: () => "/" },
  { test: (p) => p === "/api" || p.startsWith("/api/"), target: 4000, map: (p) => p },
  // ONLY the AI service's health path goes to the AI service. The web
  // app owns the /ai and /ai/copilot PAGES (the console's AI section);
  // an earlier blanket /ai/* rule hijacked those pages and served the
  // AI backend's raw JSON instead (found in the 2026-10-21 site sweep).
  // The browser's only direct AI-service call is the Shell wake-ping
  // `${NEXT_PUBLIC_AI_URL}/health`; everything else AI goes through
  // the Nest API under /api/v1/ai/*.
  { test: (p) => p === "/ai/health", target: 8000, map: () => "/health" },
];

function backendFor(pathname) {
  for (const r of ROUTES) if (r.test(pathname)) return r;
  return { target: 3000, map: (p) => p };
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, "http://front-door");
  const route = backendFor(url.pathname);
  const upstreamPath = route.map(url.pathname) + url.search;

  const upstream = http.request(
    {
      host: "127.0.0.1",
      port: route.target,
      path: upstreamPath,
      method: req.method,
      headers: req.headers,
    },
    (up) => {
      res.writeHead(up.statusCode || 502, up.headers);
      up.pipe(res);
    },
  );
  upstream.on("error", () => {
    if (!res.headersSent) {
      res.writeHead(502, { "content-type": "application/json" });
    }
    res.end(JSON.stringify({ error: "upstream_unavailable", service_port: route.target }));
  });
  req.pipe(upstream);
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`dsrclone front door on :${PORT} (freescan:8001 api:4000 ai:8000 web:3000 worker-health:10001)`);
});
