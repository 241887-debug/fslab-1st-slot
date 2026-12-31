const {
  sky,
  chord,
  search,
  evaluate,
  probability,
  infer,
} = require("../dist/sky");
const { compare, review } = require("../dist/compare");
const top = (r) =>
  r
    .slice(0, 3)
    .map((h) => h.id + " " + h.p.toFixed(6))
    .join(", ");
const j = require("../evidence/meridian-final.json"),
  e = require("../evidence/meridian-version4.json");
for (const [n, s] of [
  ["After Dadu (version 4)", e],
  ["Sealed (version 9)", j],
]) {
  const r = review(s);
  console.log(n + ": " + top(r.ranking) + "; verdict " + r.verdict);
}
for (const r of j.reports) {
  const s = sky.stations.find((s) => s.id === r.station);
  console.log(
    r.station,
    r.kind,
    "v" + r.revision,
    r.kind === "HIT"
      ? "local " +
          r.start +
          ".." +
          r.end +
          " network " +
          (r.start - s.clock) +
          ".." +
          (r.end - s.clock)
      : "",
  );
}
const best = search(sky),
  manual = evaluate(sky, ["Bannu", "Dadu", "Gul", "Jhelum", "Kaghan"]);
console.log(
  "Best: " +
    best.sites +
    " cost " +
    best.cost +
    " score " +
    best.score.toFixed(9) +
    " feasible plans " +
    best.examined,
);
console.log("Meridian selection score " + manual.score.toFixed(9));
const c = compare([], 0);
console.log(
  "Decreasing-forecast policy: " +
    c.greedy.sites +
    " cost " +
    c.greedy.cost +
    " score " +
    c.greedy.score.toFixed(9),
);
const x = compare([], 1).optimum;
console.log(
  "Budget 15: " +
    x.sites +
    " cost " +
    x.cost +
    " score " +
    x.score.toFixed(9) +
    " gain " +
    (x.score - best.score).toFixed(9),
);
const out = search(sky, [best.sites[0]]);
console.log(
  "Without " +
    best.sites[0] +
    ": " +
    out.sites +
    " score " +
    out.score.toFixed(9),
);
console.log(
  "Sites above 70%: " +
    (sky.stations
      .filter((s) => probability(s) > 0.7)
      .map((s) => s.id + " " + probability(s).toFixed(3))
      .join(", ") || "none"),
);
console.log(
  "All CLOUD: " +
    top(
      infer(
        sky,
        j.reports.map((r) => ({ ...r, kind: "CLOUD" })),
      ),
    ),
);
const { model, read } = require("../dist/sky");
const fit = read("nights").filter((r) => r.night <= 75);
const q = fit.reduce((a, r) => a + r.usable, 0) / fit.length;
model.w = [Math.log(q / (1 - q)), 0, 0, 0];
const k = search(sky);
console.log(
  "Constant forecast " +
    q.toFixed(4) +
    " selects " +
    k.sites +
    " cost " +
    k.cost,
);
