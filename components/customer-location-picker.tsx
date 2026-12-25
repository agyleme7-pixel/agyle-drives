"use client";

import { useCallback, useState, type FormEvent } from "react";
import LeafletMap, { type MapPoint } from "@/components/leaflet-map";

type PlaceResult = {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
  type?: string;
};

export default function CustomerLocationPicker() {
  const [location, setLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<PlaceResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [selectedPlace, setSelectedPlace] = useState("");
  const [googleLink, setGoogleLink] = useState("");
  const [resolvingLink, setResolvingLink] = useState(false);

  const handleMapClick = useCallback((latitude: number, longitude: number) => {
    setLocation({ lat: Number(latitude.toFixed(6)), lng: Number(longitude.toFixed(6)) });
    setSelectedPlace("Manual map pin");
    setResults([]);
  }, []);

  async function searchPlaces(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const term = query.trim();
    if (term.length < 3) {
      setSearchError("Enter at least 3 characters to search.");
      return;
    }
    setSearching(true);
    setSearchError("");
    setResults([]);
    try {
      const params = new URLSearchParams({
        format: "jsonv2",
        addressdetails: "1",
        limit: "6",
        q: [term, "United Arab Emirates"].join(", "),
      });
      const response = await fetch("https://nominatim.openstreetmap.org/search?" + params.toString(), {
        headers: { Accept: "application/json" },
        cache: "no-store",
      });
      if (!response.ok) throw new Error("Location search is temporarily unavailable. Please try again.");
      const data = await response.json() as PlaceResult[];
      setResults(data);
      if (data.length === 0) setSearchError("No matching places found. Try another shop name or select the location on the map.");
    } catch (error) {
      setSearchError(error instanceof Error ? error.message : "Could not search locations.");
    } finally {
      setSearching(false);
    }
  }

  async function resolveGoogleLink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setResolvingLink(true);
    setSearchError("");
    try {
      const response = await fetch("/api/google-maps-location", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url: googleLink.trim() }) });
      const data = await response.json() as { latitude?: number; longitude?: number; label?: string; error?: string };
      if (!response.ok || typeof data.latitude !== "number" || typeof data.longitude !== "number") throw new Error(data.error || "Could not find coordinates in this Google Maps link.");
      setLocation({ lat: Number(data.latitude.toFixed(6)), lng: Number(data.longitude.toFixed(6)) });
      setSelectedPlace(data.label || "Google Maps location");
      setResults([]);
      setSearchError("");
    } catch (error) {
      setSearchError(error instanceof Error ? error.message : "Could not read Google Maps link.");
    } finally { setResolvingLink(false); }
  }

  function choosePlace(place: PlaceResult) {
    const lat = Number(place.lat);
    const lng = Number(place.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      setSearchError("This result does not contain valid map coordinates.");
      return;
    }
    setLocation({ lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) });
    setSelectedPlace(place.display_name);
    setQuery(place.display_name);
    setResults([]);
    setSearchError("");
  }

  const points: MapPoint[] = location ? [{
    lat: location.lat,
    lng: location.lng,
    title: "Shop delivery pin",
    description: selectedPlace || "This location will be shared with assigned drivers.",
    color: "#176b50",
  }] : [];

  return <div className="customer-location-picker">
    <p className="form-note">Search for a shop or business name. Select the correct result to save its map location.</p>
    <form onSubmit={searchPlaces} className="customer-place-search">
      <input
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search shop name or address"
        aria-label="Search shop name or address"
      />
      <button type="submit" disabled={searching}>{searching ? "Searching…" : "Search places"}</button>
    </form>
    <div className="customer-map-divider">OR PASTE GOOGLE MAPS LINK</div>
    <form onSubmit={resolveGoogleLink} className="customer-place-search">
      <input type="url" value={googleLink} onChange={(event) => setGoogleLink(event.target.value)} placeholder="https://maps.app.goo.gl/..." aria-label="Google Maps share link" required />
      <button type="submit" disabled={resolvingLink}>{resolvingLink ? "Getting location…" : "Use link"}</button>
    </form>
    {searchError && <div className="auth-error" role="status">{searchError}</div>}
    {results.length > 0 && <div className="customer-place-results" role="listbox" aria-label="Location search results">
      {results.map((place) => (
        <button
          type="button"
          className="customer-place-result"
          key={place.place_id}
          onClick={() => choosePlace(place)}
        >
          <strong>{place.display_name.split(",")[0]}</strong>
          <span>{place.display_name}</span>
        </button>
      ))}
    </div>}
    {selectedPlace && <div className="customer-pin-status">Selected: {selectedPlace}</div>}
    <p className="form-note">You can also click the exact shop entrance on the map to adjust the pin.</p>
    <LeafletMap points={points} height={260} onMapClick={handleMapClick} />
    <input type="hidden" name="latitude" value={location?.lat ?? ""} />
    <input type="hidden" name="longitude" value={location?.lng ?? ""} />
    <div className="customer-pin-status">{location ? "Shop pin saved · " + location.lat + ", " + location.lng : "No map pin selected yet. Address lookup will be used as a fallback."}</div>
    {location && <button type="button" className="logout-button" onClick={() => { setLocation(null); setSelectedPlace(""); }}>Clear map pin</button>}
    <small className="map-attribution-note">Search data © OpenStreetMap contributors.</small>
  </div>;
}
