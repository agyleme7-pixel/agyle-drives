"use client";

import { useCallback, useState } from "react";
import LeafletMap, { type MapPoint } from "@/components/leaflet-map";

export default function CustomerLocationPicker() {
  const [location, setLocation] = useState<{ lat: number; lng: number } | null>(null);
  const handleMapClick = useCallback((latitude: number, longitude: number) => {
    setLocation({ lat: Number(latitude.toFixed(6)), lng: Number(longitude.toFixed(6)) });
  }, []);
  const points: MapPoint[] = location ? [{
    lat: location.lat, lng: location.lng, title: "Shop delivery pin",
    description: "This location will be shared with assigned drivers.", color: "#176b50",
  }] : [];
  return <div className="customer-location-picker">
    <p className="form-note">Click the exact shop entrance or delivery point on the map. The pin will be saved to the customer profile.</p>
    <LeafletMap points={points} height={260} onMapClick={handleMapClick} />
    <input type="hidden" name="latitude" value={location?.lat ?? ""} />
    <input type="hidden" name="longitude" value={location?.lng ?? ""} />
    <div className="customer-pin-status">{location ? "Shop pin selected · " + location.lat + ", " + location.lng : "No map pin selected yet. Address lookup will be used as a fallback."}</div>
    {location && <button type="button" className="logout-button" onClick={() => setLocation(null)}>Clear map pin</button>}
  </div>;
}
