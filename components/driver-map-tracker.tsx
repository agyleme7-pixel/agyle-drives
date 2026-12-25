"use client";

import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import LeafletMap, { type MapPoint } from "@/components/leaflet-map";

type Props = { driverId: string; deliveryId: string | null; destination: { lat: number; lng: number; title: string } | null; initialOnDuty: boolean };
export default function DriverMapTracker({ driverId, deliveryId, destination, initialOnDuty }: Props) {
  const [tracking, setTracking] = useState(initialOnDuty);
  const [gpsActive, setGpsActive] = useState(false);
  const [position, setPosition] = useState<{ lat: number; lng: number; accuracy: number } | null>(null);
  const [message, setMessage] = useState(initialOnDuty ? "Duty is on. Start GPS sharing to send your location." : "Location sharing is off.");
  const [busy, setBusy] = useState(false);
  const watchId = useRef<number | null>(null);
  const lastSent = useRef(0);
  const supabase = createClient();

  const stopWatch = () => {
    if (watchId.current !== null && typeof navigator !== "undefined" && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchId.current);
      watchId.current = null;
    }
  };

  const stopTracking = async () => {
    stopWatch();
    const { error } = await supabase.rpc("driver_set_on_duty", { p_on_duty: false });
    if (error) { setMessage(error.message); return; }
    setTracking(false);
    setGpsActive(false);
    setMessage("GPS sharing stopped. You are off duty.");
  };

  const startTracking = async () => {
    if (!navigator.geolocation) { setMessage("This device/browser does not support GPS."); return; }
    setBusy(true);
    const { error } = await supabase.rpc("driver_set_on_duty", { p_on_duty: true });
    if (error) { setMessage(error.message); setBusy(false); return; }
    setTracking(true);
    setGpsActive(true);
    setMessage("Waiting for GPS permission...");
    watchId.current = navigator.geolocation.watchPosition(async (result) => {
      const lat = result.coords.latitude;
      const lng = result.coords.longitude;
      const accuracy = result.coords.accuracy;
      setPosition({ lat, lng, accuracy });
      setMessage("GPS active · accuracy about " + Math.round(accuracy) + " m");
      if (Date.now() - lastSent.current < 15000) return;
      lastSent.current = Date.now();
      const { error: saveError } = await supabase.from("driver_locations").insert({
        driver_id: driverId, delivery_id: deliveryId, latitude: lat, longitude: lng, accuracy_m: accuracy,
        recorded_at: new Date(result.timestamp).toISOString(),
      });
      if (saveError) setMessage("GPS received, but location could not be saved: " + saveError.message);
    }, async (error) => {
      setMessage(error.code === 1 ? "Location permission denied. Allow location access in browser settings." : "Could not get GPS location: " + error.message);
      stopWatch();
      await supabase.rpc("driver_set_on_duty", { p_on_duty: false });
      setTracking(false);
      setGpsActive(false);
    }, { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 });
    setBusy(false);
  };

  useEffect(() => () => stopWatch(), []);
  const points: MapPoint[] = [
    ...(destination ? [{ lat: destination.lat, lng: destination.lng, title: "Delivery destination", description: destination.title, color: "#d97706" }] : []),
    ...(position ? [{ lat: position.lat, lng: position.lng, title: "Your current location", description: "GPS accuracy " + Math.round(position.accuracy) + " m", color: "#176b50" }] : []),
  ];
  return <section className="driver-map-panel">
    <div className="driver-map-head"><div><h2>Live route map</h2><p>Share your GPS while you are on delivery duty.</p></div><span className={tracking ? "gps-pill gps-on" : "gps-pill"}>{tracking ? "DUTY ON" : "OFF DUTY"}</span></div>
    {destination && <a className="map-navigation-link" href={"https://www.google.com/maps/dir/?api=1&destination=" + destination.lat + "," + destination.lng} target="_blank" rel="noreferrer">Navigate to delivery ↗</a>}
    <div className="driver-map-actions">
      {!gpsActive ? <button type="button" onClick={startTracking} disabled={busy}>{busy ? "Starting…" : tracking ? "Start GPS sharing" : "Start duty & share GPS"}</button> : <button type="button" className="stop-gps-button" onClick={stopTracking}>End duty & stop GPS</button>}
      <span>{message}</span>
    </div>
    {points.length ? <LeafletMap points={points} height={260} /> : <div className="map-empty">Start duty and allow location access to show your position on the map.</div>}
    <p className="map-privacy">GPS is shared only after you start duty. Keep this page open while delivering; browser GPS may stop when the page is closed or suspended.</p>
  </section>;
}
