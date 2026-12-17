import { z } from "zod";
export const districts =
  "Ariyalur|Chengalpattu|Chennai|Coimbatore|Cuddalore|Dharmapuri|Dindigul|Erode|Kallakurichi|Kancheepuram|Kanniyakumari|Karur|Krishnagiri|Madurai|Mayiladuthurai|Nagapattinam|Namakkal|Nilgiris|Perambalur|Pudukkottai|Ramanathapuram|Ranipet|Salem|Sivaganga|Tenkasi|Thanjavur|Theni|Thoothukudi|Tiruchirappalli|Tirunelveli|Tirupathur|Tiruppur|Tiruvallur|Tiruvannamalai|Tiruvarur|Vellore|Viluppuram|Virudhunagar|Outside Tamil Nadu".split(
    "|",
  );
export const tamilDistricts =
  "அரியலூர்|செங்கல்பட்டு|சென்னை|கோயம்புத்தூர்|கடலூர்|தருமபுரி|திண்டுக்கல்|ஈரோடு|கள்ளக்குறிச்சி|காஞ்சிபுரம்|கன்னியாகுமரி|கரூர்|கிருஷ்ணகிரி|மதுரை|மயிலாடுதுறை|நாகப்பட்டினம்|நாமக்கல்|நீலகிரி|பெரம்பலூர்|புதுக்கோட்டை|இராமநாதபுரம்|இராணிப்பேட்டை|சேலம்|சிவகங்கை|தென்காசி|தஞ்சாவூர்|தேனி|தூத்துக்குடி|திருச்சிராப்பள்ளி|திருநெல்வேலி|திருப்பத்தூர்|திருப்பூர்|திருவள்ளூர்|திருவண்ணாமலை|திருவாரூர்|வேலூர்|விழுப்புரம்|விருதுநகர்|தமிழ்நாட்டிற்கு வெளியே".split(
    "|",
  );
export const mobile = z
  .string()
  .max(36)
  .transform((v) =>
    v.replace(/[\s().-]/g, "").replace(/^(?:\+?91|0)(?=\d{10}$)/, ""),
  )
  .pipe(z.string().regex(/^[6-9]\d{9}$/))
  .transform((n) => "+91" + n);
export const details = z.object({
  name: z
    .string()
    .trim()
    .min(1)
    .max(100)
    .regex(/^[\p{L}\p{M} .’'-]+$/u)
    .regex(/\p{L}/u),
  email: z.union([z.email().max(254), z.literal("")]),
  language: z.enum(["ta", "en"]),
  district: z
    .string()
    .transform((s) => districts[tamilDistricts.indexOf(s)] ?? s)
    .refine((v) => !v || districts.includes(v)),
  consent: z.literal(true),
});
const base = { mobile, service: z.string().max(80).nullable().optional() };
export const requestSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("register"), ...base, profile: details }),
  z.object({ action: z.literal("login"), ...base }),
  z.object({
    action: z.literal("department"),
    login: z.string().trim().min(1).max(254).toLowerCase(),
    password: z.string().min(1).max(128),
  }),
  z.object({
    action: z.literal("verify"),
    id: z.string().length(64),
    purpose: z.enum(["login", "register"]),
    code: z.string().regex(/^\d{6}$/),
  }),
  z.object({ action: z.literal("resend"), id: z.string().length(64) }),
  z.object({ action: z.literal("logout") }),
]);
export type Input = z.infer<typeof requestSchema>;
export type Account = {
  role: "citizen" | "department";
  name: string;
  reference: string;
  position: string | null;
  language: string | null;
  district: string | null;
};
export type Pending = {
  id: string;
  masked: string;
  expires: number;
  resend: number;
  inbox?: string;
};
