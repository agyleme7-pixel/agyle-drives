"use client";

import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
type Props = { driverId: string; deliveryId: string | null; initialOnDuty: boolean };
export default function DriverMapTracker({ driverId, deliveryId, destination, initialOnDuty }: Props) {
  const [tracking, setTracking] = useState(initialOnDuty);
  const [gpsActive, setGpsActive] = useState(false);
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
      setMessage("GPS is being shared securely with your admin · accuracy about " + Math.round(accuracy) + " m");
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
  return <section className="driver-map-panel">
    <div className="driver-map-head"><div><h2>Duty & admin GPS sharing</h2><p>Your live location is visible only to the AGYLE admin team.</p></div><span className={tracking ? "gps-pill gps-on" : "gps-pill"}>{tracking ? "DUTY ON" : "OFF DUTY"}</span></div>
    <div className="driver-map-actions">
      {!gpsActive ? <button type="button" onClick={startTracking} disabled={busy}>{busy ? "Starting…" : tracking ? "Start GPS sharing" : "Start duty & share GPS"}</button> : <button type="button" className="stop-gps-button" onClick={stopTracking}>End duty & stop GPS</button>}
      <span>{message}</span>
    </div>
    <div className="map-empty">Your location is not displayed on this driver screen. Admins can view your latest GPS position in Live Tracking. Keep this page open while on duty; browser GPS may stop when the page is closed or suspended.</div>
  </section>;
}
