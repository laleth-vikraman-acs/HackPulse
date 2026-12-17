import Analyze from "../Analyze";
import { useState, useRef, useEffect } from "react";
import Image from "next/image";
import { Maximize, RotateCw, ZoomIn, ZoomOut, X, FileText } from "lucide-react";
import { type Doc, labels, tr } from "@/lib/requests";
import { useLand } from "../land/lang";
import { api } from "./Common";
export function Modal({
  close,
  children,
}: {
  close: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  const { t } = useLand();
  return (
    <dialog ref={ref} className="sheet modal4" onCancel={close}>
      <div className="row">
        <button className="btn outlineBtn" onClick={close}>
          <X size={18} />
          {t("Close", "மூடு")}
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function Info({ d }: { d: Doc }) {
  const { t, ta } = useLand(),
    q = d.quality;
  return (
    <div className="info4">
      <strong>
        <FileText size={16} /> {d.name}
      </strong>
      <small>
        {Math.ceil(d.size / 1024)} KB ·{" "}
        {new Date(d.created).toLocaleString(ta ? "ta-IN" : "en-IN")} ·{" "}
        {q.width
          ? q.width + " × " + q.height
          : q.pages + t(" pages", " பக்கங்கள்")}
      </small>
      <span className={q.grade === "good" ? "green4" : "amber4"}>
        {q.grade === "good"
          ? t("Good quality", "நல்ல தரம்")
          : q.grade === "fair"
            ? t("May need a clearer copy", "தெளிவான நகல் தேவைப்படலாம்")
            : q.grade === "low"
              ? t("Low quality", "குறைந்த தரம்")
              : t("Unable to assess", "மதிப்பிட முடியவில்லை")}
      </span>
      {(q.grade === "fair" || q.grade === "low") && (
        <small>
          {t(
            "Check for blur or poor lighting. You can continue or provide a clearer copy.",
            "மங்கலாக உள்ளதா எனப் பாருங்கள். தொடரலாம் அல்லது தெளிவான நகலைச் சேர்க்கலாம்.",
          )}
        </small>
      )}
      {q.width ? (
        <small>
          {t(
            "Brightness · Contrast · Edge detail",
            "ஒளி · மாறுபாடு · விளிம்புத் தெளிவு",
          )}{" "}
          {q.brightness} · {q.contrast} · {q.edges}
        </small>
      ) : (
        q.text !== undefined && (
          <small>
            {t("Embedded characters", "உரை எழுத்துகள்")} {q.text}
          </small>
        )
      )}
    </div>
  );
}
export function Viewer({
  id,
  d,
  kind,
  close,
  children,
}: {
  id: string;
  d: Doc;
  kind: string;
  close: () => void;
  children?: React.ReactNode;
}) {
  const { t, ta } = useLand(),
    [zoom, z] = useState(100),
    [page, p] = useState(1),
    [turn, r] = useState(0),
    [err, error] = useState(false),
    [full, expand] = useState(false);
  const url = api + "?id=" + id + "&doc=" + d.id,
    src = url + "&page=",
    pages = d.quality.pages;
  return (
    <Modal close={close}>
      <div className={full ? "full4 stack" : "stack"}>
        <div className="row">
          <h3>{tr(labels[kind] || kind, ta)}</h3>
          <a href={url} download>
            {t("Download original", "அசலைப் பதிவிறக்கு")}
          </a>
          {full && (
            <button onClick={() => expand(false)}>
              {t("Exit fullscreen", "முழுத்திரையிலிருந்து வெளியேறு")}
            </button>
          )}
        </div>
        <Info d={d} />
        <Analyze scope={id} doc={d.id} />
        <div className="row tools4">
          <button disabled={page <= 1} onClick={() => p(page - 1)}>
            ‹ {t("Previous", "முந்தைய")}
          </button>
          <b>
            {page} / {pages}
          </b>
          <button disabled={page >= pages} onClick={() => p(page + 1)}>
            {t("Next", "அடுத்து")} ›
          </button>
          <button
            aria-label={t("Zoom out", "சிறிதாக்கு")}
            onClick={() => z(Math.max(25, zoom - 25))}
          >
            <ZoomOut />
          </button>
          <button
            onClick={() => {
              z(100);
              r(0);
            }}
          >
            {t("Fit width", "அகலத்திற்குப் பொருத்து")} · {zoom}%
          </button>
          <button
            aria-label={t("Zoom in", "பெரிதாக்கு")}
            onClick={() => z(Math.min(350, zoom + 25))}
          >
            <ZoomIn />
          </button>
          <button
            aria-label={t("Rotate", "சுழற்று")}
            onClick={() => r(turn + 90)}
          >
            <RotateCw />
          </button>
          <button
            aria-label={t("Fullscreen", "முழுத்திரை")}
            onClick={() => expand(!full)}
          >
            <Maximize />
          </button>
        </div>
        {err && (
          <p role="alert">
            {t(
              "Preview unavailable. Retry or download the original.",
              "முன்னோட்டம் கிடைக்கவில்லை. அசலைப் பதிவிறக்கவும்.",
            )}
          </p>
        )}
        <div className="paper4">
          <Image
            unoptimized
            priority
            src={src + page}
            alt={d.name}
            width={1000}
            height={1200}
            style={{
              width: zoom + "%",
              height: "auto",
              maxWidth: "none",
              transform: "rotate(" + turn + "deg)",
            }}
            onLoad={() => error(false)}
            onError={() => error(true)}
          />
        </div>
        <div className="thumbs4">
          {Array.from({ length: pages }, (_, i) => i + 1)
            .filter((n) => Math.abs(page - n) <= 2)
            .map((n) => (
              <button key={n} aria-current={n === page} onClick={() => p(n)}>
                <Image
                  unoptimized
                  width={54}
                  height={64}
                  src={src + n}
                  alt={String(n)}
                />
                {n}
              </button>
            ))}
        </div>
        {children}
      </div>
    </Modal>
  );
}
