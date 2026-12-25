"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import LeafletMap, { type MapPoint } from "@/components/leaflet-map";

type Driver = { id: string; full_name: string; employee_code: string | null; is_on_duty: boolean };
type Location = { id: number; driver_id: string; latitude: number; longitude: number; accuracy_m: number | null; recorded_at: string };
export default function FleetLiveMap({ drivers, initialLocations }: { drivers: Driver[]; initialLocations: Location[] }) {
  const [locations, setLocations] = useState(initialLocations);
  const [lastRefresh, setLastRefresh] = useState(new Date().toISOString());
  const supabase = useMemo(() => createClient(), []);
  useEffect(() => {
    let active = true;
    const refresh = async () => {
      const { data } = await supabase.from("driver_locations").select("id,driver_id,latitude,longitude,accuracy_m,recorded_at").order("recorded_at", { ascending: false }).limit(500);
      if (active && data) { setLocations(data); setLastRefresh(new Date().toISOString()); }
    };
    const timer = window.setInterval(refresh, 15000);
    return () => { active = false; window.clearInterval(timer); };
  }, [supabase]);
  const latest = new Map<string, Location>();
  for (const item of locations) if (!latest.has(item.driver_id)) latest.set(item.driver_id, item);
  const points: MapPoint[] = [];
  for (const driver of drivers) {
    const item = latest.get(driver.id);
    if (!item) continue;
    points.push({
      lat: item.latitude, lng: item.longitude, title: driver.full_name,
      description: (driver.employee_code || "Driver") + " · " + new Date(item.recorded_at).toLocaleString("en-AE"),
      color: driver.is_on_duty ? "#176b50" : "#8b9290",
    });
  }
  return <div className="fleet-map-panel">
    <div className="fleet-map-toolbar"><div><b>{points.length} driver locations</b><span>Auto-refresh every 15 seconds</span></div><small>Updated {new Date(lastRefresh).toLocaleTimeString("en-AE")}</small></div>
    <LeafletMap points={points} height={520} />
    <div className="fleet-driver-list">{drivers.map((driver) => {
      const item = latest.get(driver.id);
      const fresh = item ? Date.now() - new Date(item.recorded_at).getTime() < 5 * 60 * 1000 : false;
      return <div className="fleet-driver-row" key={driver.id}><span className={fresh ? "fleet-dot fleet-dot-live" : "fleet-dot"} /><div><b>{driver.full_name}</b><small>{driver.employee_code || "No employee code"} · {item ? (fresh ? "Location recent" : "Last location is old") : "No GPS location yet"}</small></div><strong>{driver.is_on_duty ? "ON DUTY" : "OFF DUTY"}</strong></div>;
    })}</div>
  </div>;
}
