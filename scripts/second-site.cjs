const { evaluate } = require("../dist/sky");
const st = (id, y, zone, cost, cloud) => ({
  id,
  x: 0,
  y,
  zone,
  cost,
  clock: 0,
  cloud,
  humidity: 45,
  wind: 5,
});
const far = ["U1", "U2", "U3", "U4"].map((id) => st(id, 50, "F", 10, 50));
const disks = [
  ["A", 0],
  ["B", 4],
  ["C", 10],
].map(([id, centre]) => ({
  id,
  centre,
  radius: id === "C" ? 3 : 5,
  weight: 1,
}));
for (const zone of ["Z", "Y"]) {
  const world = {
    speed: 8,
    budget: 4,
    limit: 2,
    hypotheses: disks,
    stations: [
      st("First", 10, "Z", 2, 0),
      st("Second", -3, zone, 2, 30),
      ...far,
    ],
  };
  console.log("Second site in zone " + zone);
  for (const ids of [["First"], ["Second"], ["First", "Second"]])
    console.log(
      "  " + ids.join("+") + " score " + evaluate(world, ids).score.toFixed(6),
    );
}
