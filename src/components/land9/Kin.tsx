"use client";
import { ReactFlow, Background, Controls, MarkerType } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { graphlib, layout } from "@dagrejs/dagre";
import { useMemo, useState } from "react";
import type { Person } from "@/lib/kin9";
import { useLanguage } from "../shared";
export default function Kin({
  rows,
  edit,
  remove,
}: {
  rows: Person[];
  edit?: (p: Person) => void;
  remove?: (p: Person) => void;
}) {
  const { t } = useLanguage(),
    [id, pick] = useState(""),
    [q, search] = useState(""),
    [list, toggle] = useState(false),
    [closed, hide] = useState<string[]>([]);
  const p = rows.find((r) => r.id === id),
    matches = rows.filter((r) =>
      r.name.toLowerCase().includes(q.toLowerCase()),
    );
  const graph = useMemo(() => {
    const g = new graphlib.Graph()
      .setGraph({ rankdir: "TB", nodesep: 30, ranksep: 68 })
      .setDefaultEdgeLabel(() => ({}));
    const blocked = new Set<string>();
    for (let pass = 0; pass < rows.length; pass++) {
      const before = blocked.size;
      for (const r of rows)
        if (r.parents?.some((v) => closed.includes(v) || blocked.has(v)))
          blocked.add(r.id);
      if (before === blocked.size) break;
    }
    const visible = rows.filter((r) => !blocked.has(r.id));
    visible.forEach((r) => g.setNode(r.id, { width: 212, height: 108 }));
    const edges = visible.flatMap((r) =>
      [...(r.parents || []), ...(r.partners || [])]
        .filter((v) => g.hasNode(v))
        .map((v) => {
          const spouse = r.partners?.includes(v),
            focused = [v, r.id].includes(id);
          if (!spouse) g.setEdge(v, r.id);
          return {
            source: v,
            target: r.id,
            id: v + ":" + r.id,
            markerEnd: spouse ? undefined : { type: MarkerType.ArrowClosed },
            style: {
              stroke: focused ? "#e38d19" : spouse ? "#b64c87" : "#5084ba",
              strokeWidth: focused ? 4 : 2,
              strokeDasharray: spouse ? "6 4" : undefined,
            },
          };
        }),
    );
    layout(g);
    return {
      edges,
      nodes: visible.map((r, i) => {
        const { x, y } = g.node(r.id);
        return {
          id: r.id,
          position: { x: x - 106, y: y - 54 },
          style: {
            width: 212,
            padding: 0,
            border: "none",
            background: "transparent",
          },
          data: {
            label: (
              <div
                className="person9"
                data-hit={
                  r.id === id ||
                  (!!q && r.name.toLowerCase().includes(q.toLowerCase()))
                }
              >
                <b>{r.name.slice(0, 1)}</b>
                <strong>{r.name}</strong>
                <span>
                  {r.relation} · {r.living}
                </span>
                <small>
                  {closed.includes(r.id) ? "＋ " : r.objection ? "⚑ " : ""}
                  {r.evidence || r.participation || "#" + (i + 1)}
                </small>
              </div>
            ),
          },
        };
      }),
    };
  }, [rows, id, q, closed]);
  if (!rows.length) return null;
  return (
    <section className="desk9">
      <div className="bar9">
        <input
          aria-label="Family search"
          placeholder={t("Search family", "உறவினரைத் தேடு")}
          value={q}
          onChange={(e) => search(e.target.value)}
        />
        <button onClick={() => toggle(!list)}>
          {list ? t("Tree", "மரம்") : t("List", "பட்டியல்")}
        </button>
        <small>
          {t(
            "Solid · parent   /   Dashed · spouse",
            "கோடு · பெற்றோர் / இடைக்கோடு · துணை",
          )}
        </small>
      </div>
      {(list || q) && (
        <div className="bar9">
          {matches.map((r) => (
            <button key={r.id} onClick={() => pick(r.id)}>
              {r.name} · {r.relation}
            </button>
          ))}
        </div>
      )}
      <div className="kin9">
        {!list && (
          <ReactFlow
            key={closed.join() + rows.length}
            {...graph}
            fitView
            minZoom={0.08}
            nodesConnectable={false}
            nodesDraggable={false}
            onNodeClick={(_, node) => pick(node.id)}
          >
            <Controls showInteractive={false} />
            <Background />
          </ReactFlow>
        )}
        {p && (
          <aside>
            <button onClick={() => pick("")}>×</button>
            <h3>{p.name}</h3>
            {[
              p.relation,
              p.living,
              p.participation,
              p.evidence,
              p.objection,
              p.notes,
              p.review,
              p.doc,
              p.pid,
            ]
              .filter(Boolean)
              .map((v, i) => (
                <p key={i}>{v}</p>
              ))}
            <div className="bar9">
              <button
                onClick={() =>
                  hide(
                    closed.includes(id)
                      ? closed.filter((v) => v !== id)
                      : [...closed, id],
                  )
                }
              >
                {closed.includes(id)
                  ? t("Expand", "விரி")
                  : t("Collapse", "சுருக்கு")}
              </button>
              {edit && (
                <button onClick={() => edit(p)}>{t("Edit", "திருத்து")}</button>
              )}
              {remove && !/^[a-f0-9-]{36}-[0-9]+$/.test(id) && (
                <button onClick={() => remove(p)}>{t("Remove", "நீக்கு")}</button>
              )}
            </div>
          </aside>
        )}
      </div>
    </section>
  );
}
