"use client";
import { useState, useEffect } from "react";
import {
  ArrowUpRight,
  Pause,
  Play,
  RotateCcw,
  Printer,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { Brand } from "./shared";
import { scenes, clockText, range, setup } from "@/lib/video-guide";

export default function VideoGuide({
  data,
}: {
  data: null | { aid: string; doc: string; password: string; ref: string };
}) {
  const [time, setTime] = useState(0),
    [playing, play] = useState(false),
    [visible, reveal] = useState(false);
  useEffect(() => {
    if (!playing) return;
    const start = Date.now();
    const id = setInterval(() => {
      const t = time + Math.floor((Date.now() - start) / 1000);
      setTime(Math.min(180, t));
      if (t >= 180) play(false);
    }, 200);
    return () => clearInterval(id);
    // Start from the selected time only when playback begins.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing]);
  function seek(t: number) {
    play(false);
    setTime(t);
  }
  const i = scenes.filter((s) => s.at <= time).length - 1,
    s = scenes[i];
  function link(path: string, label: string) {
    return (
      data && (
        <a
          href={path.replace("{aid}", data.aid).replace("{doc}", data.doc)}
          target="_blank"
          rel="noreferrer"
        >
          {label} <ArrowUpRight size={15} />
        </a>
      )
    );
  }
  return (
    <main className="vid">
      <header>
        <Brand />
        <button onClick={() => window.print()}>
          <Printer size={17} /> Print guide
        </button>
      </header>
      <section className="vidhero">
        <div>
          <small>
            03:00 &nbsp; / &nbsp; 12 scenes &nbsp; / &nbsp; Fictional case
          </small>
          <h1>The missing 25 cents</h1>
          <p>
            Follow Kavitha’s inheritance request from the first property search
            to the officer’s bilingual report.
          </p>
        </div>
        <div className="vidcase">
          <b>Orchard · Survey 125/2A</b>
          <p>Patta &nbsp; 2.50 acres &nbsp; / &nbsp; Deed &nbsp; 2.75 acres</p>
          <small>{data?.ref || "Local rehearsal"}</small>
        </div>
      </section>
      {data ? (
        <details
          className="vidaccess"
          onToggle={(e) => {
            if (!e.currentTarget.open) reveal(false);
          }}
        >
          <summary>Demo access · Citizen and department sign-ins</summary>
          <div className="vidroles">
            <div>
              <b>Regular window · Kavitha Devi</b>
              <p>
                Use 9000000001 and enter the code from the on-screen development
                inbox off camera.
              </p>
              {link("/citizen/login", "Citizen login")}
              {link("/citizen/dashboard", "Dashboard")}
              {link("/citizen/properties", "Properties")}
              {link("/citizen/documents", "Vault")}
              {link("/citizen/assistant", "Nizha AI")}
              {link("/citizen/notifications", "Notifications")}
            </div>
            <div>
              <b>Incognito window · TEST-OFFICE</b>
              <p>
                Open this guide in Incognito first. Use the temporary officer
                password off camera.
              </p>
              <input
                id="demo-password"
                aria-label="Temporary officer password"
                type={visible ? "text" : "password"}
                readOnly
                onFocus={(e) => e.currentTarget.select()}
                value={data.password}
              />
              <button onClick={() => reveal(!visible)}>
                {visible ? "Hide" : "Reveal"}
              </button>
              <br />
              {link("/department/login", "Officer login")}
              {link("/department/dashboard", "Dashboard")}
              {link("/department/applications", "Queue")}
              {link("/department/risk", "Risk centre")}
            </div>
          </div>
        </details>
      ) : (
        <section className="vidaccess">
          <a href="http://127.0.0.1:3180/demo">
            Open the prepared demo and sign-ins ↗
          </a>
          <p>
            Start the isolated site with <code>npm.cmd run demo:video</code> if
            offline. Use fictional records only.
          </p>
        </section>
      )}
      <details className="vidsetup">
        <summary>Before recording · Six steps</summary>
        <ol>
          {setup.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ol>
      </details>
      <div className="vidgrid">
        <section className="vidlist">
          <small>Shot list</small>
          {scenes.map((item, j) => (
            <button
              key={item.at}
              aria-current={i === j ? "step" : undefined}
              onClick={() => seek(item.at)}
            >
              <time>{clockText(item.at)}</time>
              {item.title}
            </button>
          ))}
        </section>
        <section className="vidfocus">
          <div className="vidcontrols">
            <button
              aria-label={playing ? "Pause" : "Play"}
              onClick={() => {
                if (time === 180) setTime(0);
                play(!playing);
              }}
            >
              {playing ? <Pause /> : <Play />}
            </button>
            <time>{clockText(time)} / 03:00</time>
            <button aria-label="Reset" onClick={() => seek(0)}>
              <RotateCcw size={18} />
            </button>
            <input
              aria-label="Rehearsal time"
              type="range"
              min={0}
              max={180}
              value={time}
              onChange={(e) => seek(+e.target.value)}
            />
          </div>
          <p>Practice timer only. Record your screen separately.</p>
          <small>
            {s.role} · {range(i)}
          </small>
          <h2>{s.title}</h2>
          <b>On screen</b>
          <p>{s.shot}</p>
          <b>Narration</b>
          <blockquote>“{s.say}”</blockquote>
          <footer>
            <button
              aria-label="Previous"
              disabled={!i}
              onClick={() => seek(scenes[i - 1].at)}
            >
              <ChevronLeft />
            </button>
            {link(s.path, "Open scene")}
            {i < 11 ? (
              <button onClick={() => seek(scenes[i + 1].at)}>
                Next <ChevronRight />
              </button>
            ) : (
              <button onClick={() => seek(0)}>Restart</button>
            )}
          </footer>
        </section>
      </div>
      <section className="vidprint">
        <ol>
          {setup.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ol>
        {scenes.map((item, j) => (
          <article key={j}>
            <h2>
              {range(j)} · {item.role} · {item.title}
            </h2>
            <p>{item.shot}</p>
            <blockquote>“{item.say}”</blockquote>
          </article>
        ))}
      </section>
    </main>
  );
}
