import test from "node:test";
import assert from "node:assert/strict";
import {
  metres,
  metricColumns,
  convert,
  survey,
} from "../src/lib/land-area.ts";
import { extract } from "../src/lib/read-record.ts";
import { fictional, demoEnabled } from "../src/lib/demo.ts";
import { government, recordTypes } from "../src/lib/providers.ts";
import { blank, validate } from "../src/lib/property.ts";
import { directory, match } from "../src/lib/locations.ts";
for (const [n, from, to, result] of [
  ["1", "acres", "cents", 100],
  ["1", "acres", "ft2", 43560],
  ["2.50", "acres", "cents", 250],
  ["2.50", "acres", "ft2", 108900],
  ["2.50", "acres", "m2", 10117.141056],
  ["1", "hectares", "m2", 10000],
  ["46.50", "ares", "m2", 4650],
  ["1", "grounds", "ft2", 2400],
  ["1", "yd2", "ft2", 9],
])
  test(n + " " + from + " in " + to, () =>
    assert(Math.abs(convert(n, from, to) - result) < 1e-9),
  );
test("original units and labelled columns", () => {
  assert.equal(metricColumns("0", "46.50"), 4650);
  assert(
    Math.abs(
      (metres("2.75", "acres") - metres("2.50", "acres")) /
        metres("1", "cents") -
        25,
    ) < 1e-9,
  );
  for (const value of ["", "-2", "1e3", "46.50.0", "0.12345678901"])
    assert.throws(() => metres(value, "ares"));
  for (const unit of ["", "bad", "constructor"])
    assert.throws(() => metres("1", unit));
  assert.equal(extract(["Hectares: 0; Ares: 46.50"], "Patta")[0].area, "4650");
  assert.deepEqual(extract(["0.46.50"], "Patta"), []);
});
test("combined and unknown references", () => {
  assert.equal(survey("00125/2a", "2A").combined, "00125/2A");
  assert.equal(survey("A01", "3C1").combined, "A01/3C1");
  assert.throws(() => survey("12/2", "3"));
  assert.throws(() => survey("12/2/2", ""));
  assert.throws(() => validate(blank(), 2));
  assert(validate({ ...blank(), unknown: true }, 2));
});
test("partial directory, demo and government separation", async () => {
  assert.equal(
    directory([], false).filter((x) => x.parent === "tn").length,
    38,
  );
  assert.equal(
    match(directory([], false), "tn-coimbatore-annur", "Kovilpalayam"),
    undefined,
  );
  assert.equal(
    match(directory([], false), "tn-coimbatore", "அன்னூர்").en,
    "Annur",
  );
  for (const kind of recordTypes) {
    assert(!government.available(kind));
    assert(!(await government.fetch(kind, blank())).available);
  }
  Object.assign(process.env, {
    NODE_ENV: "development",
    PROPERTY_DEMO: "1",
    OTP_PROVIDER: "development",
    DB_FILE: ".data/demo/fictional.sqlite",
  });
  assert(demoEnabled());
  assert.equal(fictional("128", "2A")[1].area, "2.75");
  assert.equal(fictional("127", "2A")[1].holderName, "R. Muthusamy");
  assert.equal(fictional("126", "2A")[0].flag, "deceased");
  assert(!fictional("129", "2A").some((s) => s.source === "EC"));
  assert.equal(fictional("130", "2A")[1].flag, "overlap");
  process.env.NODE_ENV = "production";
  assert(!demoEnabled());
});
