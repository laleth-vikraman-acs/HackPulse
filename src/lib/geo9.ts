import proj4 from "proj4";
import clip from "polygon-clipping";
import { polygon, lineString } from "@turf/helpers";
import { kinks } from "@turf/kinks";
import { length } from "@turf/length";
import { booleanValid } from "@turf/boolean-valid";
import {
  ring,
  type Point,
  type Ring,
  type Plan,
  type Result,
  type Piece,
} from "./types9.ts";
const area = (r: Ring) =>
  Math.abs(
    r.slice(1).reduce((s, [x, y], i) => s + x * r[i][1] - y * r[i][0], 0),
  ) / 2;
const perimeter = (r: Ring) => length(lineString(r), { units: "meters" });
export function project9(raw: Ring) {
  const shape = ring.parse(raw),
    [x, y] = shape[0];
  if (
    shape.some(
      ([a, b]) =>
        Math.abs(a - x) > 0.25 || Math.abs(b - y) > 0.25 || Math.abs(b) > 85,
    ) ||
    new Set(shape.slice(1).map((p) => p.join())).size !== shape.length - 1 ||
    shape.at(-1)?.join() !== shape[0].join()
  )
    throw Error("Invalid or oversized parcel");
  const poly = polygon([shape]);
  if (!booleanValid(poly) || kinks(poly).features.length)
    throw Error("Self-intersection");
  const crs = proj4(
    "EPSG:4326",
    "+proj=laea +lat_0=" +
      y +
      " +lon_0=" +
      x +
      " +datum=WGS84 +units=m +no_defs",
  );
  const local = shape.map((p) => crs.forward(p) as Point);
  const total = area(local);
  if (!Number.isFinite(total) || total < 0.1) throw Error("Invalid area");
  return { total, perimeter: perimeter(shape), local, crs };
}
export function imported(raw: unknown): Ring {
  if (!raw || typeof raw !== "object") throw Error();
  const f = raw as {
    type: string;
    geometry: unknown;
    features: unknown[];
    coordinates: Ring[];
  };
  if (f.type === "FeatureCollection" && f.features.length === 1)
    return imported(f.features[0]);
  if (f.type === "Feature") return imported(f.geometry);
  if (f.type !== "Polygon" || f.coordinates.length !== 1)
    throw Error("Single polygon only. Holes are unsupported.");
  const r = ring.parse(f.coordinates[0]);
  project9(r);
  return r;
}
export function overlap9(a: Ring, b: Ring) {
  return clip.intersection([a], [b]).length > 0;
}
// Local Lambert azimuthal equal-area projection. Contiguous slabs share a cut, so interiors are disjoint.
// Reject disconnected pieces and holes. Each area must match within max(0.001 m², one part per million).
export function propose(raw: Ring | null, p: Plan, names: string[]): Result {
  const space = raw ? project9(raw) : null,
    total = space?.total ?? p.area,
    available = total - p.reserve;
  if (
    p.reserve < 0 ||
    p.people.length > 24 ||
    p.road < -1 ||
    (raw && p.road >= raw.length - 1) ||
    available <= 0 ||
    !p.people.length ||
    names.length !== p.people.length ||
    new Set(p.people.map((x) => x.id)).size !== names.length
  )
    throw Error("Check participants and common area");
  const pieces: Piece[] = p.people.map(({ value }, i) => {
    const [n, d, ...extra] = value.split("/").map(Number);
    if (
      p.mode === "Fraction" &&
      (!(d > 0) || extra.length || !Number.isFinite(d))
    )
      throw Error("Use a/b");
    const a =
      p.mode === "Equal"
        ? available / names.length
        : p.mode === "Area"
          ? Number(value)
          : p.mode === "Fraction"
            ? (n / d) * available
            : (Number(value) * available) / 100;
    if (!(a > 0) || !Number.isFinite(a)) throw Error("Enter positive shares");
    return { area: a, name: names[i] };
  });
  const rest = available - pieces.reduce((s, r) => s + r.area, 0);
  if (rest < -1e-6) throw Error("Allocation exceeds available area");
  const result: Result = {
    total,
    pieces,
    notes: [],
    reserve: p.reserve,
    remainder: Math.max(0, rest),
    angle: p.angle,
  };
  if (!space || !raw) {
    result.notes.push("Numerical only · no boundary");
    return result;
  }
  const rad = (p.angle * Math.PI) / 180,
    c = Math.cos(rad),
    s = Math.sin(rad);
  const shape = space.local.map(([x, y]): Point => [
    x * c + y * s,
    y * c - x * s,
  ]);
  const xs = shape.map((v) => v[0]),
    min = Math.min(...xs) - 1,
    max = Math.max(...xs) + 1;
  const slice = (a: number, b: number) =>
    clip.intersection(
      [shape],
      [
        [
          [a, -100000],
          [b, -100000],
          [b, 100000],
          [a, 100000],
          [a, -100000],
        ],
      ],
    );
  const goals = [
    ...pieces,
    ...(p.reserve ? [{ name: "Common", area: p.reserve }] : []),
    ...(rest > 1e-6 ? [{ name: "Unallocated", area: rest }] : []),
  ];
  let left = min,
    sum = 0;
  const out: Piece[] = [];
  try {
    for (const [i, item] of goals.entries()) {
      sum += item.area;
      let low = left,
        high = max;
      if (i !== goals.length - 1)
        for (let j = 0; j < 42; j++) {
          const mid = (low + high) / 2;
          if (slice(min, mid).reduce((n, r) => n + area(r[0]), 0) < sum)
            low = mid;
          else high = mid;
        }
      const cut = slice(left, high);
      if (
        cut.length !== 1 ||
        cut[0].length !== 1 ||
        Math.abs(area(cut[0][0]) - item.area) >
          Math.max(0.001, item.area * 1e-6)
      )
        throw Error();
      const r = cut[0][0].map(
        ([x, y]) => space.crs.inverse([x * c - y * s, y * c + x * s]) as Point,
      );
      const per = perimeter(r);
      let access;
      if (p.road >= 0 && p.road < shape.length - 1) {
        const u = shape[p.road][0],
          v = shape[p.road + 1][0];
        access =
          Math.abs(u - v) < 1e-7
            ? u >= left && u <= high
            : Math.min(Math.max(u, v), high) - Math.max(Math.min(u, v), left) >
              1e-6;
        if (!access)
          result.notes.push(item.name + " · no selected road frontage");
      }
      if ((4 * Math.PI * item.area) / (per * per) < 0.15)
        result.notes.push(item.name + " · narrow or irregular");
      out.push({ ...item, shape: r, perimeter: per, access });
      left = high;
    }
    if (Math.abs(sum - total) > Math.max(0.001, total * 1e-6)) throw Error();
    result.pieces = out;
    if (p.road < 0) result.notes.push("Road access unknown");
  } catch {
    result.notes = [
      "Numerical only · disconnected or unreliable split. Try another angle.",
    ];
  }
  return result;
}
