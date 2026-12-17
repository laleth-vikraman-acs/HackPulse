import { districts, tamilDistricts } from "./validation.ts";
export type Place = {
  id: string;
  en: string;
  ta: string;
  parent: string;
  aliases: string[];
  revenueCode?: string;
  lgd?: string;
  source: string;
};
const districtSource = "https://lokbhavan.tn.gov.in/districts-of-tamil-nadu/";
const coimbatore = "https://coimbatore.nic.in/revenue-administration/";
export function directory(extra: Place[], demo: boolean) {
  const rows: Place[] = districts.slice(0, -1).map((en, i) => ({
    id: "tn-" + en.toLowerCase(),
    en,
    ta: tamilDistricts[i],
    parent: "tn",
    aliases: [],
    source: districtSource,
  }));
  function add(parent: string, en: string, ta: string, source = coimbatore) {
    const id = parent + "-" + en.toLowerCase().replaceAll(" ", "-");
    rows.push({ parent, id, en, ta, aliases: [], source });
    return id;
  }
  const taluks = [
    "Annur",
    "Mettupalayam",
    "Madukkarai",
    "Coimbatore North",
    "Coimbatore South",
    "Perur",
    "Sulur",
    "Pollachi",
    "Kinathukadavu",
    "Valparai",
    "Anaimalai",
  ].map((v, i) =>
    add(
      "tn-coimbatore",
      v,
      [
        "அன்னூர்",
        "மேட்டுப்பாளையம்",
        "மதுக்கரை",
        "கோயம்புத்தூர் வடக்கு",
        "கோயம்புத்தூர் தெற்கு",
        "பேரூர்",
        "சூலூர்",
        "பொள்ளாச்சி",
        "கிணத்துக்கடவு",
        "வால்பாறை",
        "ஆனைமலை",
      ][i],
    ),
  );
  const villages = [
    [
      "Annur",
      "Kariyampalayam",
      "Vadavalli",
      "Kuppepalayam",
      "Kunnathur",
      "Keeranatham",
      "Idikarai",
      "Vellamadai",
    ],
    ["Nellithurai", "Odanthurai", "Sirumugai", "Irumburai"],
    ["Pichanur", "Ettimadai", "Seerapalayam"],
  ];
  const names = [
    [
      "அன்னூர்",
      "காரியாம்பாளையம்",
      "வடவள்ளி",
      "குப்பேபாளையம்",
      "குன்னத்தூர்",
      "கீரணத்தம்",
      "இடிகரை",
      "வெள்ளமடை",
    ],
    ["நெல்லித்துறை", "ஓடந்துறை", "சிறுமுகை", "இரும்பறை"],
    ["பிச்சனூர்", "எட்டிமடை", "சீரபாளையம்"],
  ];
  villages.forEach((list, i) =>
    list.forEach((v, j) => add(taluks[i], v, names[i][j])),
  );
  if (demo) add(taluks[0], "Kovilpalayam", "கோவில்பாளையம்", "fictional");
  return [...rows, ...extra];
}
export function match(rows: Place[], parent: string, value: string) {
  return rows.find(
    (p) =>
      p.parent === parent &&
      [p.en, p.ta, ...p.aliases].some(
        (v) => v.toLowerCase() === value.trim().toLowerCase(),
      ),
  );
}
