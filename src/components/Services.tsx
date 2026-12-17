import { useState, type CSSProperties } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Search, X, ArrowRight, Info } from "lucide-react";
import { services, type Service } from "@/config/services";
import { useLanguage } from "./shared";
export function Services({ choose }: { choose: (s: Service) => void }) {
  const { ta, t } = useLanguage(),
    [query, set] = useState(""),
    reduce = useReducedMotion();
  const results = services.filter((s) =>
    [
      s.title,
      s.description,
      s.ta,
      s.detail,
      s.keywords,
      ...s.documents,
      ...s.fields,
    ]
      .join(" ")
      .toLowerCase()
      .normalize()
      .includes(query.trim().toLowerCase().normalize()),
  );
  const clear = t("Clear Search", "தேடலை அழி");
  return (
    <section id="services" className="wrap text-center">
      <div role="search" className="search">
        <Search />
        <input
          aria-label={t("Search services", "சேவைகளைத் தேடுங்கள்")}
          value={query}
          onChange={(e) => set(e.target.value)}
          placeholder={t(
            "Search for land services or grievances...",
            "நிலச் சேவையைத் தேடுங்கள்...",
          )}
        />
        {query && (
          <button aria-label={clear} onClick={() => set("")}>
            <X size={19} />
          </button>
        )}
      </div>
      <h2>{t("How can we help you?", "எப்படி உதவலாம்?")}</h2>
      <p>
        {t(
          "Choose the land-related issue you are facing. We'll guide you through the next steps.",
          "நீங்கள் எதிர்கொள்ளும் நிலப் பிரச்சினையைத் தேர்ந்தெடுங்கள். அடுத்த படிகளுக்கு நாங்கள் வழிகாட்டுகிறோம்.",
        )}
      </p>
      <div className="cards" aria-live="polite">
        {results.map((s) => (
          <motion.button
            tabIndex={0}
            key={s.id}
            style={{ "--accent": s.color } as CSSProperties}
            className="card"
            whileHover={reduce ? undefined : { y: -5 }}
            whileTap={reduce ? undefined : { scale: 0.98 }}
            transition={{ duration: 0.2 }}
            onClick={() => choose(s)}
          >
            <span className="tile">
              <s.icon size={27} />
            </span>
            <strong>{ta ? s.ta : s.title}</strong>
            <span>{ta ? s.detail : s.description}</span>
            <span className="arrow">
              <ArrowRight size={19} />
            </span>
          </motion.button>
        ))}
        {!results.length && (
          <div className="col-span-full py-8">
            <p>
              {t(
                "No services found. Try “Patta” or “Survey”.",
                "சேவை கிடைக்கவில்லை. “பட்டா” அல்லது “சர்வே” எனத் தேடுங்கள்.",
              )}
            </p>
            <button className="btn primary mt-4" onClick={() => set("")}>
              {clear}
            </button>
          </div>
        )}
      </div>
      <p className="note">
        <Info size={17} />
        {t(
          "We provide guidance. Only the relevant authority can update official land records.",
          "நாங்கள் வழிகாட்டுகிறோம். உரிய அதிகாரி மட்டுமே நிலப் பதிவுகளை மாற்ற முடியும்.",
        )}
      </p>
    </section>
  );
}
