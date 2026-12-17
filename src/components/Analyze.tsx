"use client";
import { Sparkles, MessagesSquare } from "lucide-react";
import { useLanguage } from "./shared";
export default function Analyze({
  scope,
  doc,
  chat = false,
}: {
  scope: string;
  doc: string;
  chat?: boolean;
}) {
  const { t } = useLanguage();
  return (
    <a
      className={chat ? "nizha5" : "analyze5"}
      target="_blank"
      rel="noopener"
      href={
        "/intelligence?scope=" + scope + "&doc=" + doc + (chat ? "&chat=1" : "")
      }
    >
      {chat ? <MessagesSquare size={20} /> : <Sparkles size={17} />}
      {chat
        ? t("Nizha AI", "நிழா AI")
        : t("Analyze document", "ஆவணத்தை ஆய்வு செய்க")}
    </a>
  );
}
