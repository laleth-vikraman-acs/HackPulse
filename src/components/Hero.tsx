import { brand } from "@/config/brand";
import Image from "next/image";
import {
  ArrowDown,
  CirclePlay,
  LandPlot,
  Landmark,
  UserRound,
  CircleHelp,
} from "lucide-react";
import Link from "next/link";
import { Switcher, useLanguage } from "./shared";
export function Hero({ open }: { open: () => void }) {
  const { t } = useLanguage();
  return (
    <section className="hero">
      <div className="wrap">
        <Image
          className="art"
          src="/family.png"
          width={1536}
          height={1024}
          sizes="(max-width: 760px) 100vw, 700px"
          preload
          alt={t(
            "A Tamil family reviewing a land document beside their paddy fields",
            "வயலருகில் நில ஆவணத்தைப் பார்க்கும் தமிழ்க் குடும்பம்",
          )}
        />
        <div className="copy">
          <div className="eyebrow">
            <LandPlot size={18} />
            {t("TAMIL NADU LAND ASSISTANCE", "தமிழ்நாடு நில உதவி")}
          </div>
          <h1>
            {t("Your Land.", "உங்கள் நிலம்.")}
            <br />
            {t("Your Rights.", "உங்கள் உரிமை.")}
            <br />
            <span>{t("Our Guidance.", "எங்கள் வழிகாட்டுதல்.")}</span>
          </h1>
          <p>
            {t(
              "From understanding old land documents to resolving inheritance and boundary disputes, " +
                brand +
                " brings your land records, family and essential services together in one place.",
              "பழைய நில ஆவணங்களைப் புரிந்துகொள்வது முதல் வாரிசு மற்றும் எல்லைத் தகராறுகளுக்குத் தீர்வு காண்பது வரை, " +
                brand +
                " உங்கள் நிலப் பதிவுகள், குடும்பம் மற்றும் அத்தியாவசியச் சேவைகளை ஒரே இடத்தில் இணைக்கிறது.",
            )}
          </p>
          <div className="actions">
            <Link className="btn gold" href="/#services">
              {t("Explore Citizen Services", "குடிமக்கள் சேவைகள்")}
              <ArrowDown size={19} />
            </Link>
            <button onClick={open}>
              <CirclePlay size={20} />
              {t("How it works", "செயல்படும் முறை")}
            </button>
          </div>
          <small lang="ta">உங்கள் நிலம். உங்கள் உரிமை. எங்கள் வழிகாட்டுதல்.</small>
        </div>
      </div>
    </section>
  );
}
export function PortalBar({ open }: { open: () => void }) {
  const { t } = useLanguage();
  return (
    <div className="bar">
      <div className="wrap">
        <Link href="/department/login" className="btn outlineBtn">
          <Landmark size={19} />
          {t("Department Login", "துறை உள்நுழைவு")}
        </Link>
        <div className="help">
          <CircleHelp size={18} />
          {t("Need assistance?", "உதவி வேண்டுமா?")}{" "}
          <button onClick={open}>{t("View Help", "உதவி")}</button>
        </div>
        <Switcher />
        <Link href="/citizen/login" className="btn primary">
          <UserRound size={19} />
          {t("Citizen Login", "குடிமக்கள் உள்நுழைவு")}
        </Link>
      </div>
    </div>
  );
}
