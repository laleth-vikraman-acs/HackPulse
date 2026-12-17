"use client";
import { createContext, useContext, useState, useEffect } from "react";
import { brand, tagline, tamilTagline } from "@/config/brand";
import Link from "next/link";
import Image from "next/image";
import { Globe2, ChevronDown } from "lucide-react";
const Context = createContext({ ta: false, change: (_value: boolean) => {} });
export function Language({ children }: { children: React.ReactNode }) {
  const [ta, set] = useState(false);
  useEffect(() => {
    try {
      if (localStorage.getItem("language") === "ta")
        queueMicrotask(() => set(true));
    } catch {}
  }, []);
  useEffect(() => {
    document.documentElement.lang = ta ? "ta" : "en";
  }, [ta]);
  function change(value: boolean) {
    set(value);
    try {
      localStorage.setItem("language", value ? "ta" : "en");
    } catch {}
  }
  return <Context.Provider value={{ ta, change }}>{children}</Context.Provider>;
}
export function useLanguage() {
  const ctx = useContext(Context);
  return { ...ctx, t: (en: string, ta: string) => (ctx.ta ? ta : en) };
}
export function Switcher() {
  const { t, ta, change } = useLanguage();
  return (
    <label className="switch">
      <Globe2 size={18} />
      <select
        aria-label={t("Language", "மொழி")}
        value={ta ? "ta" : "en"}
        onChange={(e) => change(e.target.value === "ta")}
      >
        <option value="en">English</option>
        <option value="ta">தமிழ்</option>
      </select>
      <ChevronDown size={16} />
    </label>
  );
}
export function Brand() {
  const { t } = useLanguage();
  return (
    <Link href="/" className="brand flex items-center gap-2">
      <Image src="/logo.svg" width={54} height={54} alt="" />
      <span>
        {brand}
        <small>{t(tagline, tamilTagline)}</small>
      </span>
    </Link>
  );
}
export function Header({ portal = false }) {
  const { t } = useLanguage();
  return (
    <header id="top">
      <div className="wrap flex items-center justify-between">
        <Brand />
        {portal ? (
          <Switcher />
        ) : (
          <div className="descriptor">
            {t(
              "Land Records & Citizen Assistance",
              "நிலப் பதிவுகள் மற்றும் குடிமக்கள் உதவி",
            )}
            <svg
              aria-hidden="true"
              viewBox="0 0 160 60"
              width="150"
              fill="none"
              stroke="#5277b6"
              strokeLinejoin="round"
            >
              <path d="M0 53Q55 31 157 54M7 57Q60 36 143 57M33 58Q79 42 119 59M80 44V33h4V23h3V13h3V8h16v5h3v10h3v10h4v13M78 34h40M82 24h32M85 14h26M92 8V4m6 4V3m6 5V4M94 44v-7h8v8M92 17h12m-14 11h16M45 44V33l13-10 14 10v11M40 33h35M55 44v-7h6v7M26 47Q34 32 26 16q-14-2-18 8 6-7 18-8-13-13-21-2 10-6 21 2-1-14-12-13 12-1 12 13 11-17 23-6-13-5-23 6 15-3 17 10-7-10-17-10M131 48q-3-18 6-25-11-8-17 2 8-6 17-2-7-15-14-11 10-3 14 11 9-16 19-7-9-4-19 7 13-5 18 8-9-10-18-8" />
            </svg>
          </div>
        )}
      </div>
    </header>
  );
}
