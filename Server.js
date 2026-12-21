
"use strict";

const http = require("node:http");

const PORT = process.env.PORT || 10000;

const SOURCES = {
  "/api/gps_full.txt":
    "https://stops.lt/vilnius/gps_full.txt",
  "/api/gps.txt":
    "https://stops.lt/vilnius/gps.txt"
};

const cache = new Map();
const CACHE_TIME = 10000;

const server = http.createServer(async (req, res) => {
  const path = new URL(
    req.url,
    `http://${req.headers.host}`
  ).pathname;

  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Cache-Control", "no-store");

  if (req.method === "OPTIONS") {
    res.writeHead(204);
    return res.end();
  }

  if (path === "/health") {
    res.writeHead(200, {
      "Content-Type": "application/json"
    });
    return res.end(JSON.stringify({
      ok: true,
      service: "VT RADARAS"
    }));
  }

  if (req.method !== "GET" || !SOURCES[path]) {
    res.writeHead(404);
    return res.end("Not found");
  }

  try {
    const saved = cache.get(path);

    if (saved && Date.now() - saved.time < CACHE_TIME) {
      res.writeHead(200, {
        "Content-Type": "text/plain; charset=utf-8"
      });
      return res.end(saved.body);
    }

    const response = await fetch(SOURCES[path], {
      signal: AbortSignal.timeout(15000)
    });

    if (!response.ok) {
      throw new Error("GPS source HTTP " + response.status);
    }

    const body = await response.text();

    if (!body.trim()) {
      throw new Error("GPS source returned empty data");
    }

    cache.set(path, {
      time: Date.now(),
      body
    });

    res.writeHead(200, {
      "Content-Type": "text/plain; charset=utf-8"
    });

    res.end(body);

  } catch (error) {
    console.error(error);

    res.writeHead(502, {
      "Content-Type": "application/json; charset=utf-8"
    });

    res.end(JSON.stringify({
      error: "GPS duomenų gauti nepavyko",
      details: error.message
    }));
  }
});

server.listen(PORT, "0.0.0.0", () => {
  console.log("VT RADARAS server started on port " + PORT);
});
