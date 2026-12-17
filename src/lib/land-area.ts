export const factors = {
  acres: 4046.8564224,
  cents: 40.468564224,
  hectares: 10000,
  ares: 100,
  m2: 1,
  ft2: 0.09290304,
  yd2: 0.83612736,
  grounds: 222.967296,
};
export type Unit = keyof typeof factors;
export const units = Object.keys(factors) as Unit[];
export function metres(value: string, unit: string) {
  if (
    !/^\d{1,10}(?:\.\d{1,10})?$/.test(value.trim()) ||
    !Object.hasOwn(factors, unit)
  )
    throw Error("area");
  return Number(value) * factors[unit as Unit];
}
export const convert = (value: string, from: string, to: Unit) =>
  metres(value, from) / metres("1", to);
export const metricColumns = (hectares: string, ares: string) =>
  metres(hectares, "hectares") + metres(ares, "ares");
export function survey(raw: string, part: string) {
  const [number = "", suffix, ...extra] = raw
    .trim()
    .split("/")
    .map((x) => x.trim().toUpperCase());
  const subdivision = part.trim().toUpperCase();
  if (
    extra.length ||
    suffix === "" ||
    (suffix && subdivision && suffix !== subdivision) ||
    !/^([A-Z0-9]+(?:[. -][A-Z0-9]+)*)?$/.test(number) ||
    number.length > 32 ||
    !/^(?:[A-Z0-9]+(?:-[A-Z0-9]+)*)?$/.test(suffix || subdivision) ||
    (suffix || subdivision).length > 16 ||
    (!number && (suffix || subdivision))
  )
    throw Error("survey");
  return {
    number,
    sub: suffix || subdivision,
    combined: [number, suffix || subdivision].filter(Boolean).join("/"),
  };
}
