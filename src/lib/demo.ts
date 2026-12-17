import { blankTx, type Source } from "./property.ts";
export function demoEnabled() {
  return (
    process.env.NODE_ENV === "development" &&
    process.env.PROPERTY_DEMO === "1" &&
    process.env.OTP_PROVIDER === "development" &&
    process.env.DB_FILE?.replaceAll("\\", "/").endsWith("/fictional.sqlite") ===
      true
  );
}
export function fictional(number: string, sub: string): Source[] {
  const holderName = "R. Muthu",
    area = "2.50",
    unit = "acres",
    reference = number + "/" + sub;
  const patta = {
    source: "Patta",
    holderName,
    area,
    unit,
    reference,
    flag: number === "126" ? "deceased" : "",
  };
  const deeds: Source[] = ["127", "128"].includes(number)
    ? [
        {
          source: "deed",
          holderName: number === "127" ? "R. Muthusamy" : holderName,
          area: number === "128" ? "2.75" : area,
          unit,
          reference,
        },
      ]
    : [];
  const transactions = (
    number === "130"
      ? ["sale", "sale"]
      : ["sale", "settlement", "partition", "release"]
  ).map((type, i) => ({
    ...blankTx(),
    docNo: "DEMO-" + number + "-" + (i + 1),
    type,
    year: ["1998", "2008", "2017", "2023"][i],
    reference,
    claimant: number === "130" ? ["A. Sample", "B. Sample"][i] : "R. Muthu",
    extent: area,
    unit,
    page: String(i + 1),
  }));
  return [
    patta,
    ...deeds,
    ...(number === "129"
      ? []
      : [
          {
            source: "EC",
            transactions,
            flag: number === "130" ? "overlap" : "",
          },
        ]),
  ];
}
