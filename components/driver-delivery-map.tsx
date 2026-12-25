"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import LeafletMap, { type MapPoint } from "@/components/leaflet-map";

type DeliveryStop = {
  id: string;
  delivery_number: string;
  customer_name: string | null;
  invoice_number: string | null;
  customer_phone: string | null;
  delivery_address: string;
  area: string | null;
  city: string;
  latitude: number | null;
  longitude: number | null;
  status: string;
};

function distanceKm(aLat: number, aLng: number, bLat: number, bLng: number) {
  const radians = (value: number) => value * Math.PI / 180;
  const dLat = radians(bLat - aLat);
  const dLng = radians(bLng - aLng);
  const value = Math.sin(dLat / 2) ** 2 +
    Math.cos(radians(aLat)) * Math.cos(radians(bLat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value));
}

export default function DriverDeliveryMap({ deliveries, driverId, isOnDuty }: { deliveries: DeliveryStop[]; driverId: string; isOnDuty: boolean }) {
  const [currentPosition, setCurrentPosition] = useState<{ lat: number; lng: number; accuracy: number } | null>(null);
  const [gpsMessage, setGpsMessage] = useState("Finding your current location…");
  const [retry, setRetry] = useState(0);
  const lastSent = useRef(0);
  const supabase = useMemo(() => createClient(), []);

  useEffect(() => {
    if (!navigator.geolocation) {
      setGpsMessage("This device/browser does not support GPS location.");
      return;
    }
    const watchId = navigator.geolocation.watchPosition(async (result) => {
      const lat = result.coords.latitude;
      const lng = result.coords.longitude;
      const accuracy = result.coords.accuracy;
      setCurrentPosition({ lat, lng, accuracy });
      setGpsMessage("Your current location · accuracy about " + Math.round(accuracy) + " m");
      if (!isOnDuty || Date.now() - lastSent.current < 15000) return;
      lastSent.current = Date.now();
      const { error } = await supabase.from("driver_locations").insert({
        driver_id: driverId,
        delivery_id: deliveries[0]?.id ?? null,
        latitude: lat,
        longitude: lng,
        accuracy_m: accuracy,
        recorded_at: new Date(result.timestamp).toISOString(),
      });
      if (error) setGpsMessage("Map location available. Admin GPS update could not be saved.");
    }, (error) => {
      setGpsMessage(error.code === 1
        ? "Location permission is blocked. Allow location access in your browser settings."
        : "Could not get GPS location. Check your device location setting and retry.");
    }, { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 });
    return () => navigator.geolocation.clearWatch(watchId);
  }, [driverId, deliveries, isOnDuty, retry, supabase]);

  const destinationPoints: MapPoint[] = deliveries.flatMap((item, index) => {
    if (item.latitude === null || item.longitude === null) return [];
    return [{
      lat: item.latitude,
      lng: item.longitude,
      label: String(index + 1),
      title: "STOP " + (index + 1) + " · " + (item.customer_name || "Customer"),
      description: "Invoice: " + (item.invoice_number || "—") + " · Phone: " + (item.customer_phone || "—") + " · " + item.delivery_address + " · " + [item.area, item.city].filter(Boolean).join(", "),
      actionUrl: "https://www.google.com/maps/dir/?api=1&destination=" + item.latitude + "," + item.longitude + "&travelmode=driving&dir_action=navigate",
    }];
  });

  const nearest = currentPosition
    ? deliveries.flatMap((item, index) => item.latitude === null || item.longitude === null ? [] : [{
        item,
        stop: index + 1,
        distance: distanceKm(currentPosition.lat, currentPosition.lng, item.latitude, item.longitude),
      }]).sort((a, b) => a.distance - b.distance)[0]
    : null;

  const points: MapPoint[] = [
    ...destinationPoints,
    ...(currentPosition ? [{
      lat: currentPosition.lat,
      lng: currentPosition.lng,
      title: "Your current location",
      description: gpsMessage,
      color: "#2563eb",
      currentLocation: true,
    }] : []),
  ];

  return <section className="driver-delivery-map-section" id="delivery-map">
    <div className="driver-delivery-heading">
      <div><h2>Delivery Map</h2><p>Your live position and assigned shop destinations.</p></div>
      <span>{destinationPoints.length} STOPS</span>
    </div>
    <div className="driver-map-location-status">
      <span className={currentPosition ? "driver-location-dot is-live" : "driver-location-dot"} />
      <span>{gpsMessage}</span>
      {!currentPosition && <button type="button" onClick={() => setRetry((value) => value + 1)}>Retry GPS</button>}
    </div>
    {nearest ? <div className="driver-nearest-destination">
      <small>NEAREST DESTINATION</small>
      <strong>STOP {nearest.stop} · {nearest.item.customer_name || "Customer"}</strong>
      <span>{nearest.distance < 1 ? Math.round(nearest.distance * 1000) + " m away" : nearest.distance.toFixed(1) + " km away"} · Invoice {nearest.item.invoice_number || "—"}</span>
      <a href={"https://www.google.com/maps/dir/?api=1&destination=" + nearest.item.latitude + "," + nearest.item.longitude + "&travelmode=driving&dir_action=navigate"} target="_blank" rel="noreferrer">Navigate to nearest ↗</a>
    </div> : null}
    {points.length > 0
      ? <><LeafletMap points={points} height={360} />{destinationPoints.length === 0 && <div className="empty-state"><strong>Shop map pins are not available yet</strong><p>Your current location is shown. Ask Admin to add exact shop locations to display delivery stops.</p></div>}</>
      : <div className="empty-state"><strong>Waiting for your GPS location</strong><p>Allow location access to show your position on the map. Shop pins will appear when customer locations are saved.</p></div>}
    <div className="delivery-map-legend"><span><b>Blue YOU marker</b> Your current location</span><span><b>1, 2, 3…</b> Delivery stops</span></div>
  </section>;
}
