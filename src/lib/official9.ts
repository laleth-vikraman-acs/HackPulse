import type { Place } from "./requests";
import { imported } from "./geo9";
export async function official(p?: Place) {
  if (!p?.survey || !process.env.LAND_GEOJSON_URL) throw Error();
  const url = new URL(process.env.LAND_GEOJSON_URL);
  if (url.protocol !== "https:") throw Error();
  const query = {
    district: p.district,
    taluk: p.taluk,
    village: p.village,
    survey: p.survey.split("/")[0],
    ...(p.survey.includes("/")
      ? { subdivision: p.survey.slice(p.survey.indexOf("/") + 1) }
      : {}),
  };
  if (Object.values(query).some((v) => !v)) throw Error();
  for (const [k, v] of Object.entries(query)) url.searchParams.set(k, v);
  if (process.env.LAND_WFS_TYPE)
    for (const [k, v] of Object.entries({
      service: "WFS",
      request: "GetFeature",
      version: "2.0.0",
      typeNames: process.env.LAND_WFS_TYPE,
      outputFormat: "application/json",
      srsName: "urn:ogc:def:crs:OGC::CRS84",
      count: "100",
    }))
      url.searchParams.set(k, v);
  const r = await fetch(url, {
    headers: process.env.LAND_GEO_TOKEN
      ? { Authorization: "Bearer " + process.env.LAND_GEO_TOKEN }
      : {},
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(10000),
  });
  if (!r.ok || !r.body) throw Error();
  const reader = r.body.getReader(),
    chunks: Buffer[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > 2000000) {
      await reader.cancel();
      throw Error();
    }
    chunks.push(Buffer.from(value));
  }
  const raw = JSON.parse(Buffer.concat(chunks).toString());
  const found = (
    raw.type === "FeatureCollection" ? raw.features : [raw]
  ).filter((f: { properties: Record<string, string> }) =>
    Object.entries(query).every(
      ([k, v]) =>
        String(f.properties?.[k]).trim().toLowerCase() ===
        v.trim().toLowerCase(),
    ),
  );
  if (found.length !== 1) throw Error();
  return imported(found[0]);
}
