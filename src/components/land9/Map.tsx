"use client";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "@geoman-io/leaflet-geoman-free";
import "@geoman-io/leaflet-geoman-free/dist/leaflet-geoman.css";
import { useEffect, useRef, useState } from "react";
import type { Ring, Point, Result } from "@/lib/types9";
import { useLanguage } from "../shared";
const ll = ([x, y]: Point): L.LatLngTuple => [y, x];
export const colors = [
  "#2266bb",
  "#009777",
  "#ee8b29",
  "#9563cc",
  "#dc537e",
  "#0d94b6",
];
export default function Map9({
  shape,
  change,
  result,
  locate,
  others = [],
  adjust,
  overlay,
}: {
  shape: Ring | null;
  change?: (v: Ring | null) => void;
  result?: Result;
  locate?: (p: Point, a: number) => void;
  others?: Ring[];
  adjust?: (i: number, x: Point) => void;
  overlay?: { url: string; alpha: number; offset: number[] };
}) {
  const { t } = useLanguage(),
    root = useRef<HTMLDivElement>(null),
    map = useRef<L.Map | null>(null),
    layer = useRef<L.Polygon | null>(null),
    [msg, status] = useState(""),
    [loaded, ready] = useState(false),
    [gps, set] = useState<{ point: Point; accuracy: number }>();
  useEffect(() => {
    if (!root.current) return;
    const m = L.map(root.current, { preferCanvas: false }).setView(
      [11.1, 78.4],
      7,
    );
    map.current = m;
    const base = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxNativeZoom: 19,
      maxZoom: 23,
      attribution:
        '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(m);
    base.once("tileerror", () =>
      status("Map tile unavailable · check connection"),
    );
    const layers: Record<string, L.Layer> = { OpenStreetMap: base },
      extras: Record<string, L.Layer> = {};
    const sat = process.env.NEXT_PUBLIC_SATELLITE_TILES,
      wms = process.env.NEXT_PUBLIC_WMS_URL;
    if (sat && process.env.NEXT_PUBLIC_SATELLITE_CREDIT)
      layers.Satellite = L.tileLayer(sat, {
        attribution: process.env.NEXT_PUBLIC_SATELLITE_CREDIT,
        maxZoom: 22,
      });
    if (wms && process.env.NEXT_PUBLIC_WMS_LAYER)
      extras.WMS = L.tileLayer.wms(wms, {
        layers: process.env.NEXT_PUBLIC_WMS_LAYER,
        format: "image/png",
        transparent: true,
        attribution: process.env.NEXT_PUBLIC_WMS_CREDIT || "WMS",
      });
    L.control.layers(layers, extras).addTo(m);
    L.control.scale({ imperial: false }).addTo(m);
    const obs = new ResizeObserver(() => m.invalidateSize());
    obs.observe(root.current);
    m.on("click", (e) =>
      status(e.latlng.lat.toFixed(6) + ", " + e.latlng.lng.toFixed(6)),
    );
    return () => {
      obs.disconnect();
      m.remove();
      map.current = null;
    };
  }, []);
  useEffect(() => {
    const m = map.current!;
    const draw = (e: { layer: L.Layer }) => {
      const line = e.layer as L.Polyline;
      if (line instanceof L.Polygon)
        change?.(line.toGeoJSON(9).geometry.coordinates[0] as Ring);
      else {
        const pts = line.getLatLngs() as L.LatLng[];
        const d = pts.slice(1).reduce((s, p, i) => s + p.distanceTo(pts[i]), 0);
        status(d.toFixed(2) + " m");
        line
          .bindTooltip(d.toFixed(2) + " m", { permanent: true })
          .openTooltip();
        line.on("click", () => line.remove());
        return;
      }
      line.remove();
    };
    m.on("pm:create", draw);
    return () => {
      m.off("pm:create", draw);
    };
  }, [change]);
  useEffect(() => {
    const m = map.current!,
      group = L.layerGroup().addTo(m);
    layer.current = null;
    if (shape) {
      const poly = L.polygon(shape.map(ll), {
        color: "#154ba0",
        fillOpacity: 0.09,
        weight: 3,
      }).addTo(group);
      layer.current = poly;
      poly.on("pm:update", () =>
        change?.(poly.toGeoJSON(9).geometry.coordinates[0] as Ring),
      );
      if (!loaded) {
        m.fitBounds(poly.getBounds(), { padding: [28, 28], maxZoom: 20 });
        requestAnimationFrame(() => ready(true));
      }
      L.circleMarker(poly.getBounds().getCenter(), {
        radius: 4,
        color: "#133462",
      }).addTo(group);
      if (overlay) {
        const bounds = poly.getBounds(),
          c = bounds.getCenter(),
          [x, y, z] = overlay.offset,
          w = bounds.getEast() - bounds.getWest(),
          h = bounds.getNorth() - bounds.getSouth();
        const shifted = L.latLngBounds(
          [c.lat + h * (y - z / 2), c.lng + w * (x - z / 2)],
          [c.lat + h * (y + z / 2), c.lng + w * (x + z / 2)],
        );
        L.imageOverlay(overlay.url, shifted, {
          opacity: overlay.alpha,
        }).addTo(group);
      }
    }
    if (!shape && !loaded && others.length) {
      m.fitBounds(L.latLngBounds(others[0].map(ll)), {
        padding: [24, 24],
        maxZoom: 20,
      });
      requestAnimationFrame(() => ready(true));
    }
    others.forEach((r) =>
      L.polygon(r.map(ll), { color: "#854bb1", dashArray: "5 5" }).addTo(group),
    );
    result?.pieces.forEach((p, i) => {
      if (!p.shape) return;
      const el = document.createElement("span");
      el.textContent = p.name + " · " + p.area.toFixed(1) + " m²";
      L.polygon(p.shape.map(ll), {
        color: colors[i % 6],
        fillOpacity: 0.42,
        weight: 2,
      })
        .bindTooltip(el, { permanent: true, direction: "center" })
        .addTo(group);
      if (adjust && result.pieces[i + 1]?.shape) {
        const next = result.pieces[i + 1].shape!,
          common = p.shape.filter((a) =>
            next.some((b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-8),
          );
        if (common.length > 1) {
          const marker = L.marker(L.latLngBounds(common.map(ll)).getCenter(), {
            draggable: true,
            icon: L.divIcon({ className: "grip9", iconSize: [20, 20] }),
          }).addTo(group);
          marker.on("dragend", () => {
            const x = marker.getLatLng();
            adjust(i, [x.lng, x.lat]);
          });
        }
      }
    });
    if (gps)
      L.circleMarker(ll(gps.point), { color: "#d44722", radius: 7 }).addTo(
        group,
      );
    return () => {
      group.remove();
    };
  }, [shape, result, change, adjust, loaded, gps, others, overlay]);
  function position() {
    if (!navigator.geolocation) return status("GPS unavailable");
    navigator.geolocation.getCurrentPosition(
      ({ coords: c }) => {
        const point: Point = [c.longitude, c.latitude];
        set({ point, accuracy: c.accuracy });
        map.current?.setView(ll(point), 18);
        locate?.(point, c.accuracy);
        status(
          point.slice().reverse().join(", ") +
            " ± " +
            c.accuracy.toFixed(1) +
            " m",
        );
      },
      () =>
        status(
          t(
            "GPS declined or unavailable. Use manual coordinates.",
            "இருப்பிட அனுமதி இல்லை. கைமுறையில் உள்ளிடவும்.",
          ),
        ),
      { enableHighAccuracy: true, timeout: 14000 },
    );
  }
  return (
    <div>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const q = String(new FormData(e.currentTarget).get("q")).trim();
          try {
            let a = q.split(",").map(Number);
            if (a.length !== 2) {
              if (!q) throw Error();
              const r = await fetch(
                "https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=in&limit=1&q=" +
                  encodeURIComponent(q),
                { signal: AbortSignal.timeout(9000) },
              );
              const [p] = await r.json();
              a = [Number(p.lat), Number(p.lon)];
            }
            if (!(Math.abs(a[0]) <= 90 && Math.abs(a[1]) <= 180)) throw Error();
            map.current?.setView([a[0], a[1]], 17);
            status(a.join(", "));
          } catch {
            status(t("Location unavailable", "இடம் கிடைக்கவில்லை"));
          }
        }}
      >
        <input
          name="q"
          placeholder={t(
            "Lat, lon or public place (OSM)",
            "அட்சம், தீர்க்கம் அல்லது ஊர்",
          )}
        />
        <button type="submit">{t("Locate", "தேடு")}</button>
      </form>
      <div className="bar9">
        <button onClick={position}>{t("Use GPS", "GPS பயன்படுத்து")}</button>
        <button
          onClick={() =>
            root.current?.parentElement
              ?.requestFullscreen()
              ?.catch(() => status("Fullscreen unavailable"))
          }
        >
          ⛶
        </button>
        <button onClick={() => map.current?.pm.enableDraw("Line")}>
          {t("Distance", "தூரம்")}
        </button>
        {change && (
          <>
            <button
              onClick={() =>
                map.current?.pm.enableDraw("Polygon", {
                  allowSelfIntersection: false,
                })
              }
            >
              {t("Draw", "வரை")}
            </button>
            <button
              onClick={() => {
                const l = layer.current;
                if (!l) return;
                if (l.pm.enabled()) {
                  l.pm.disable();
                  change(l.toGeoJSON(9).geometry.coordinates[0] as Ring);
                } else l.pm.enable({ allowSelfIntersection: false });
              }}
            >
              {t("Edit / finish", "திருத்து / முடி")}
            </button>
            <button
              onClick={() => {
                map.current?.pm.disableDraw();
                change(null);
              }}
            >
              {t("Clear draft", "அழி")}
            </button>
          </>
        )}
      </div>
      <div className="map9">
        <div ref={root} />
        <b
          style={{
            position: "absolute",
            bottom: 32,
            left: 12,
            zIndex: 500,
            background: "white",
            padding: 5,
          }}
        >
          ↑ N
        </b>
      </div>
      <output>{msg}</output>
    </div>
  );
}
