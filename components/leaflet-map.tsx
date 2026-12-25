"use client";

import { useEffect, useRef, useState } from "react";

export type MapPoint = { lat: number; lng: number; title: string; description?: string; color?: string; label?: string; actionUrl?: string; currentLocation?: boolean };
type MapInstance = { setView: (center: [number, number], zoom: number) => MapInstance; fitBounds: (bounds: unknown, options?: unknown) => MapInstance; on: (event: "click", callback: (event: { latlng: { lat: number; lng: number } }) => void) => MapInstance; remove: () => void };
type Layer = { addTo: (map: MapInstance) => Layer; bindPopup: (content: string) => Layer };
type LeafletApi = {
  map: (element: HTMLElement, options?: unknown) => MapInstance;
  tileLayer: (url: string, options?: unknown) => Layer;
  circleMarker: (point: [number, number], options?: unknown) => Layer;
  marker: (point: [number, number], options?: unknown) => Layer;
  divIcon: (options?: unknown) => unknown;
  polyline: (points: [number, number][], options?: unknown) => Layer;
  latLngBounds: (points: [number, number][]) => unknown;
};
declare global { interface Window { L?: LeafletApi } }

function safe(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

let leafletPromise: Promise<LeafletApi> | null = null;
function loadLeaflet(): Promise<LeafletApi> {
  if (typeof window !== "undefined" && window.L) return Promise.resolve(window.L);
  if (leafletPromise) return leafletPromise;
  leafletPromise = new Promise((resolve, reject) => {
    if (!document.querySelector('link[data-leaflet="1"]')) {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
      link.dataset.leaflet = "1";
      document.head.appendChild(link);
    }
    const existing = document.querySelector<HTMLScriptElement>('script[data-leaflet="1"]');
    if (existing) {
      existing.addEventListener("load", () => window.L && resolve(window.L), { once: true });
      existing.addEventListener("error", () => reject(new Error("Map library could not load")), { once: true });
      if (window.L) resolve(window.L);
      return;
    }
    const script = document.createElement("script");
    script.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
    script.async = true;
    script.dataset.leaflet = "1";
    script.onload = () => window.L ? resolve(window.L) : reject(new Error("Map library unavailable"));
    script.onerror = () => reject(new Error("Map library could not load"));
    document.body.appendChild(script);
  });
  return leafletPromise;
}

export default function LeafletMap({ points, height = 360, onMapClick }: { points: MapPoint[]; height?: number; onMapClick?: (latitude: number, longitude: number) => void }) {
  const elementRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapInstance | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let cancelled = false;
    const layers: Layer[] = [];
    loadLeaflet().then((L) => {
      if (cancelled || !elementRef.current) return;
      const map = L.map(elementRef.current, { scrollWheelZoom: true }).setView([25.2048, 55.2708], 10);
      mapRef.current = map;
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }).addTo(map);
      if (onMapClick) map.on("click", (event) => onMapClick(event.latlng.lat, event.latlng.lng));
      const valid = points.filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng));
      for (const point of valid) {
        const popup = '<div class="delivery-map-popup"><strong>' + safe(point.title) + '</strong>' + (point.description ? '<div class="delivery-map-popup-details">' + safe(point.description).replaceAll("&lt;br/&gt;", "<br/>") + '</div>' : "") + (point.actionUrl ? '<a class="delivery-map-popup-action" href="' + safe(point.actionUrl) + '" target="_blank" rel="noopener noreferrer">Start Drive · Open Google Maps ↗</a>' : "") + '</div>';
        if (point.currentLocation) {
          const icon = L.divIcon({ className: "driver-current-icon-wrap", html: '<span class="driver-current-icon"><i></i>YOU</span>', iconSize: [48, 48], iconAnchor: [24, 24] });
          layers.push(L.marker([point.lat, point.lng], { icon, zIndexOffset: 1000 }).addTo(map).bindPopup(popup));
        } else if (point.label) {
          const icon = L.divIcon({ className: "delivery-stop-icon-wrap", html: '<span class="delivery-stop-icon">' + safe(point.label) + '</span>', iconSize: [34, 34], iconAnchor: [17, 17] });
          layers.push(L.marker([point.lat, point.lng], { icon }).addTo(map).bindPopup(popup));
        } else {
          layers.push(L.circleMarker([point.lat, point.lng], {
            radius: 9, color: point.color || "#176b50", fillColor: point.color || "#176b50",
            fillOpacity: 0.9, weight: 2,
          }).addTo(map).bindPopup(popup));
        }
      }
      if (valid.length > 1) {
        map.fitBounds(L.latLngBounds(valid.map((p) => [p.lat, p.lng] as [number, number])), { padding: [28, 28] });
      } else if (valid.length === 1) {
        map.setView([valid[0].lat, valid[0].lng], 14);
      }
      setError("");
    }).catch((e: unknown) => setError(e instanceof Error ? e.message : "Map unavailable"));
    return () => {
      cancelled = true;
      layers.length = 0;
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, [points, onMapClick]);
  return <div className="leaflet-map-wrap">
    <div ref={elementRef} className="leaflet-map" style={{ height }} />
    {error && <div className="map-load-error">{error}. Check your internet connection.</div>}
    <div className="map-attribution-note">Map data © OpenStreetMap contributors</div>
  </div>;
}
