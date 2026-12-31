const test = require("node:test"),
  assert = require("node:assert/strict");
const { sky, search, infer } = require("../dist/sky");
const w = require("../data/model.json").w;
const q = (s) =>
  1 /
  (1 +
    Math.exp(
      -(
        w[0] +
        (w[1] * s.cloud) / 100 +
        (w[2] * s.humidity) / 100 +
        (w[3] * s.wind) / 20
      ),
    ));
const sees = (s, h) => Math.abs(s.y - h.centre) < h.radius;
function oracle(world) {
  const total = world.hypotheses.reduce((a, h) => a + h.weight, 0);
  let max = 0;
  for (let m = 1; m < 2 ** world.stations.length; m++) {
    const sel = world.stations.filter((_, i) => (m >> i) & 1);
    if (
      sel.length > world.limit ||
      sel.reduce((a, s) => a + s.cost, 0) > world.budget
    )
      continue;
    let score = 0;
    world.hypotheses.forEach((a, i) =>
      world.hypotheses.slice(i + 1).forEach((b) => {
        let miss = 1;
        for (const z of new Set(sel.map((s) => s.zone)))
          miss *=
            1 -
            Math.max(
              0,
              ...sel
                .filter((s) => s.zone === z && sees(s, a) !== sees(s, b))
                .map(q),
            );
        score += ((1 - miss) * a.weight * b.weight) / total ** 2;
      }),
    );
    max = Math.max(max, score);
  }
  return max;
}
let seed = 2026;
const rnd = (n) => (seed = (seed * 48271) % 2147483647) % n;
for (let n = 1; n <= 3; n++)
  test("seeded catalogue " + n + " matches independent optimum", () => {
    const world = {
      ...sky,
      budget: 6 + rnd(9),
      limit: 1 + rnd(5),
      stations: sky.stations.map((s) => ({
        ...s,
        y: rnd(31) - 15,
        cost: 1 + rnd(5),
      })),
    };
    assert.ok(Math.abs(search(world).score - oracle(world)) < 1e-9);
  });
test("MISS against a contact at zero ms", () => {
  const world = {
    ...sky,
    stations: [{ ...sky.stations[0], id: "S", x: 4, y: 0 }],
    hypotheses: [{ id: "A", centre: 0, radius: 4, weight: 1 }],
  };
  assert.equal(
    infer(world, [{ station: "S", kind: "MISS" }])[0].factors[0].likelihood,
    0.02,
  );
});
test("identical disks share support, ordered by identifier", () => {
  const h = { centre: 0, radius: 5, weight: 1 };
  const r = infer(
    {
      ...sky,
      hypotheses: [
        { ...h, id: "B" },
        { ...h, id: "A" },
      ],
    },
    [{ station: "Gul", kind: "MISS" }],
  );
  assert.deepEqual(
    r.map((x) => [x.id, x.p]),
    [
      ["A", 0.5],
      ["B", 0.5],
    ],
  );
});
test("equal scores prefer lower cost", () => {
  const world = {
    ...sky,
    limit: 1,
    stations: [
      { ...sky.stations[6], id: "A", cost: 3 },
      { ...sky.stations[6], id: "B", cost: 2 },
    ],
  };
  assert.deepEqual(search(world).sites, ["B"]);
});
