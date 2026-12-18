import assert from "node:assert/strict";
import test from "node:test";
import { project9, propose, imported, overlap9 } from "../src/lib/geo9.ts";
import { validateFamily } from "../src/lib/kin9.ts";
import { factors } from "../src/lib/land-area.ts";
const shape = [
  [78, 11],
  [78.001, 11],
  [78.001, 11.0005],
  [78.0005, 11.0005],
  [78.0005, 11.001],
  [78, 11.001],
  [78, 11],
];
const names = ["a", "b", "c", "d", "e"],
  people = names.map((id) => ({ id, value: "20" })),
  p = {
    mode: "Equal",
    people,
    area: 2.5 * factors.acres,
    reserve: 0,
    road: -1,
    angle: 0,
  };
test("multiple parents and ancestry", () => {
  const rows = [
    { id: "a" },
    { id: "b", parents: ["a"] },
    { id: "c" },
    { id: "d", parents: ["b", "c"] },
  ];
  validateFamily(rows);
  assert.throws(() =>
    validateFamily([{ id: "a", parents: ["d"] }, ...rows.slice(1)]),
  );
});
test("2.5 acre equal and custom", () => {
  for (const mode of ["Equal", "Percent", "Fraction", "Area"]) {
    const r = propose(
      null,
      {
        ...p,
        mode,
        people: people.map((x) => ({
          ...x,
          value:
            mode === "Fraction"
              ? "1/5"
              : mode === "Area"
                ? String(50 * factors.cents)
                : "20",
        })),
      },
      names,
    );
    assert(r.pieces.every((x) => Math.abs(x.area / factors.cents - 50) < 1e-7));
  }
  assert.throws(() =>
    propose(
      null,
      {
        ...p,
        mode: "Percent",
        people: people.map((x) => ({ ...x, value: "21" })),
      },
      names,
    ),
  );
});
test("GeoJSON, perimeter, concave geometry and reserve", () => {
  assert.deepEqual(imported({ type: "Polygon", coordinates: [shape] }), shape);
  const { total, perimeter } = project9(shape);
  assert(total > 9000 && total < 9200 && perimeter > 435 && perimeter < 450);
  for (const mode of ["Equal", "Percent"]) {
    const r = propose(shape, { ...p, reserve: 200, mode }, names);
    assert.equal(r.pieces.length, 6);
    assert(
      Math.abs(
        r.pieces.reduce((a, x) => a + project9(x.shape).total, 0) - total,
      ) < 0.1,
    );
    assert(!overlap9(r.pieces[0].shape, r.pieces.at(-1).shape));
  }
});
test("crossings and holes rejected", () => {
  assert.throws(() =>
    project9([shape[0], shape[2], shape[1], shape[5], shape[0]]),
  );
  assert.throws(() =>
    imported({ type: "Polygon", coordinates: [shape, shape] }),
  );
  assert(overlap9(shape, shape));
});
