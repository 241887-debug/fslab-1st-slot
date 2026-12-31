const test = require("node:test"),
  assert = require("node:assert/strict");
const fs = require("node:fs");
process.env.DB_FILE = "/tmp/umbra-test-" + process.pid + ".sqlite";
const {
  sky,
  chord,
  search,
  infer,
  evaluate,
  probability,
} = require("../dist/sky");
const { opening, decide } = require("../dist/night");
const live = { phase: "Live", version: 2, sites: ["Dadu", "Gul"], reports: [] };
const rep = (x) => ({
  key: "k",
  version: 2,
  action: "report",
  station: "Gul",
  kind: "MISS",
  revision: 1,
  ...x,
});

test("tangent is a miss", () =>
  assert.equal(chord({ x: 0, y: 4 }, { centre: 0, radius: 4 }, 8), null));
test("same zone counts only the best forecast", () => {
  const pair = evaluate(sky, ["Chitral", "Dadu", "Gul"]).pairs.find(
    (p) => p.sites.length > 1,
  );
  const q = pair.sites.map((id) =>
    probability(sky.stations.find((s) => s.id === id)),
  );
  assert.ok(Math.abs(pair.zones.C - Math.max(...q)) < 1e-12);
});
test("optimum matches bitmask enumeration", () => {
  let max = 0;
  for (let m = 1; m < 4096; m++) {
    const ids = sky.stations.filter((_, i) => (m >> i) & 1);
    if (
      ids.length > sky.limit ||
      ids.reduce((a, s) => a + s.cost, 0) > sky.budget
    )
      continue;
    max = Math.max(
      max,
      evaluate(
        sky,
        ids.map((s) => s.id),
      ).score,
    );
  }
  assert.ok(Math.abs(search(sky).score - max) < 1e-9);
});
test("clock offset is subtracted", () => {
  const s = sky.stations.find((s) => s.id === "Gul"),
    h = sky.hypotheses[3];
  const c = chord(s, h, sky.speed);
  const row = infer(sky, [
    {
      station: "Gul",
      kind: "HIT",
      start: c.start + s.clock,
      end: c.end + s.clock,
    },
  ]).find((x) => x.id === h.id);
  assert.ok(Math.abs(row.factors[0].likelihood - 0.98) < 1e-12);
});
test("extreme evidence stays finite", () => {
  const r = infer(
    sky,
    sky.stations.map((s) => ({
      station: s.id,
      kind: "HIT",
      start: 59000,
      end: 60000,
    })),
  );
  assert.ok(Math.abs(r.reduce((a, h) => a + h.p, 0) - 1) < 1e-6);
});
test("cloud keeps the prior", () =>
  assert.ok(
    Math.abs(infer(sky, [{ station: "Gul", kind: "CLOUD" }])[0].p - 0.22) <
      1e-12,
  ));
test("revision cannot skip", () =>
  assert.throws(() => decide(live, rep({ revision: 2 }), "observer")));
test("zero length hit rejected", () =>
  assert.throws(() =>
    decide(live, rep({ kind: "HIT", start: 1, end: 1 }), "observer"),
  ));
test("miss cannot carry contacts", () =>
  assert.throws(() => decide(live, rep({ start: 1 }), "observer")));
test("foreign field rejected", () =>
  assert.throws(() =>
    decide(
      opening(),
      { key: "k", version: 0, action: "plan", sites: ["Gul"], station: "Gul" },
      "director",
    ),
  ));
test("seal waits for every site", () => {
  const next = decide(live, rep({}), "observer");
  assert.throws(() =>
    decide(next, { key: "s", version: 3, action: "seal" }, "director"),
  );
});
test("analyst cannot write", () =>
  assert.throws(() =>
    decide(
      opening(),
      { key: "k", version: 0, action: "plan", sites: ["Gul"] },
      "analyst",
    ),
  ));
test("retries, key reuse, history and stale writes", async () => {
  const { init, db, Ledger } = require("../dist/store");
  await init();
  const l = new Ledger();
  const plan = { key: "p", version: 0, action: "plan", sites: ["Gul", "Dadu"] };
  const first = await l.apply("t", plan, "director");
  await l.apply("t", { key: "l", version: 1, action: "lock" }, "director");
  assert.deepEqual(
    await l.apply("t", { ...plan, sites: ["Dadu", "Gul"] }, "director"),
    first,
  );
  await assert.rejects(l.apply("t", { ...plan, sites: ["Gul"] }, "director"));
  await assert.rejects(
    l.apply("t", { key: "z", version: 0, action: "lock" }, "director"),
  );
  assert.equal((await l.read("t", 1)).phase, "Draft");
  assert.equal((await l.read("t")).version, 2);
  await db.destroy();
  fs.rmSync(process.env.DB_FILE, { force: true });
});
