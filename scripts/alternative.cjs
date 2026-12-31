const { read } = require("../dist/sky");
const rows = read("nights");
const part = (a, b) => rows.filter((r) => r.night >= a && r.night <= b);
const mean = (a) => a.reduce((s, r) => s + r.usable, 0) / a.length;
const band = (c) => Math.min(4, Math.floor(c / 20));
const fit = part(1, 75);
const table = [0, 1, 2, 3, 4].map((b) => {
  const a = fit.filter((r) => band(r.cloud) === b);
  return a.length ? mean(a) : mean(fit);
});
const brier = (a) =>
  a.reduce((s, r) => s + (table[band(r.cloud)] - r.usable) ** 2, 0) / a.length;
console.log(
  JSON.stringify(
    {
      model: "cloud-band table",
      table,
      devBrier: brier(part(76, 90)),
      testBrier: brier(part(91, 120)),
      testCount: part(91, 120).length,
    },
    null,
    2,
  ),
);
