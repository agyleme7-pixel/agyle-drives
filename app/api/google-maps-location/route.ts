import { NextRequest, NextResponse } from "next/server";

function coordinatesFromUrl(value: string) {
  const patterns = [
    /@(-?\d{1,3}\.\d+),(-?\d{1,3}\.\d+)/,
    /[?&](?:q|query|destination|center)=(-?\d{1,3}\.\d+),\s*(-?\d{1,3}\.\d+)/i,
    /!3d(-?\d{1,3}\.\d+)!4d(-?\d{1,3}\.\d+)/,
  ];
  for (const pattern of patterns) {
    const match = value.match(pattern);
    if (match) {
      const lat = Number(match[1]), lng = Number(match[2]);
      if (Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) return { lat, lng };
    }
  }
  return null;
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json() as { url?: string };
    const raw = String(body.url ?? "").trim();
    if (!raw || raw.length > 2048) return NextResponse.json({ error: "Paste a valid Google Maps link." }, { status: 400 });
    const parsed = new URL(raw);
    const host = parsed.hostname.toLowerCase();
    if (!(host === "maps.app.goo.gl" || host === "goo.gl" || host === "google.com" || host.endsWith(".google.com") || host === "maps.google.com")) {
      return NextResponse.json({ error: "Please paste a Google Maps link." }, { status: 400 });
    }
    let resolved = raw;
    let coords = coordinatesFromUrl(resolved);
    if (!coords && (host === "maps.app.goo.gl" || host === "goo.gl")) {
      const response = await fetch(raw, { redirect: "follow", signal: AbortSignal.timeout(8000), headers: { "User-Agent": "Mozilla/5.0 AGYLE-DRIVES location resolver" } });
      resolved = response.url || raw;
      coords = coordinatesFromUrl(resolved);
    }
    if (!coords) {
      // Some share links use place IDs or place names without coordinates.
      // Google Maps' canonical URL is retained as a fallback search source.
      const query = new URL(resolved).searchParams.get("q") || new URL(resolved).searchParams.get("query") || new URL(resolved).searchParams.get("destination");
      if (query) {
        const geo = await fetch("https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=" + encodeURIComponent(query + ", United Arab Emirates"), {
          headers: { "User-Agent": "AGYLE-DRIVES/1.0 (customer map lookup)" }, signal: AbortSignal.timeout(8000), cache: "no-store",
        });
        if (geo.ok) {
          const items = await geo.json() as Array<{lat:string;lon:string;display_name:string}>;
          if (items[0]) return NextResponse.json({ latitude: Number(items[0].lat), longitude: Number(items[0].lon), label: items[0].display_name, resolvedUrl: resolved });
        }
      }
    }
    if (!coords) return NextResponse.json({ error: "Coordinates were not found in this link. Try a full Google Maps URL or choose the shop from OpenStreetMap search." }, { status: 422 });
    return NextResponse.json({ latitude: coords.lat, longitude: coords.lng, label: "Google Maps location", resolvedUrl: resolved });
  } catch {
    return NextResponse.json({ error: "Could not read this Google Maps link. Check the link and try again." }, { status: 400 });
  }
}
