"use client";
import { useEffect, useState } from "react";
import { api } from "./client";
import Desk from "./Desk";
import { useLanguage } from "../shared";
export default function Assignments() {
  const [apps, set] = useState<{ id: string; ref: string }[]>([]),
    { t } = useLanguage();
  useEffect(() => {
    const c = new AbortController();
    fetch(api + "?assignments", { signal: c.signal })
      .then((r) => (r.ok ? r.json() : []))
      .then(set)
      .catch(() => {});
    return () => c.abort();
  }, []);
  return apps.length ? (
    <details className="desk9">
      <summary>
        {t("Assigned field visits", "ஒதுக்கப்பட்ட கள ஆய்வுகள்")} · {apps.length}
      </summary>
      <Desk apps={apps} start="Inspection" />
    </details>
  ) : null;
}
