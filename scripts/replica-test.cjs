// Starts two API copies, runs 1000 operations (100 decisions) with 20 clients, optionally stopping one.
const { spawn } = require("node:child_process");
const fs = require("node:fs");
const B = process.env.BASE_URL || "http://127.0.0.1:8080";
const start = (name, port) => spawn("node", ["dist/main.js"], { env: { ...process.env, INSTANCE: name, PORT: port }, stdio: "ignore" });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function run(label, interrupt) {
  const login = await fetch(B + "/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: "director", password: process.env.DIRECTOR_PASSWORD }) });
  const headers = { "content-type": "application/json", authorization: "Bearer " + (await login.json()).token };
  for (let i = 0; i < 100; i++) await (await fetch(B + "/api/night/warm", { headers })).text();
  let next = 0, lost = 0, restored = 0;
  const times = [], nodes = {}, errors = [], accepted = [];
  const began = Date.now();
  async function client() {
    while (next < 1000) {
      const i = next++;
      if (interrupt && i === 300) { west.kill(); lost = Date.now(); }
      if (interrupt && i === 700) { west = start("west", 3002); restored = Date.now(); }
      const write = i % 10 === 0, name = label + "-" + (write ? i : "warm"), t = performance.now();
      try {
        const r = await fetch(B + "/api/night/" + name, { headers, signal: AbortSignal.timeout(5000), ...(write ? { method: "POST", body: JSON.stringify({ key: "k" + i, version: 0, action: "plan", sites: ["Gul"] }) } : {}) });
        await r.text();
        if (!r.ok) throw Error(String(r.status));
        times.push(performance.now() - t);
        const n = r.headers.get("x-node");
        nodes[n] = (nodes[n] || 0) + 1;
        if (write) accepted.push(name);
      } catch (e) { errors.push({ i, write, error: e.message }); }
    }
  }
  await Promise.all(Array.from({ length: 20 }, client));
  const seconds = (Date.now() - began) / 1000;
  times.sort((a, b) => a - b);
  const at = (p) => times[Math.ceil(p * times.length) - 1];
  await wait(6000);
  const after = {};
  for (let i = 0; i < 20; i++) { const n = (await fetch(B + "/health")).headers.get("x-node"); after[n] = (after[n] || 0) + 1; }
  return { label, operations: 1000, concurrency: 20, seconds, throughput: 1000 / seconds, p50ms: at(0.5), p95ms: at(0.95), errors, nodes, acceptedDecisions: accepted.length, redundancyLostSeconds: (restored - lost) / 1000, healthAfter: after };
}
let east = start("east", 3001), west = start("west", 3002);
(async () => {
  await wait(4000);
  const out = [await run("healthy", false), await run("interrupted", true)];
  fs.writeFileSync("evidence/load-results.json", JSON.stringify(out, null, 2));
  console.log(out.map((o) => ({ ...o, errors: o.errors.length })));
  east.kill(); west.kill();
})();
