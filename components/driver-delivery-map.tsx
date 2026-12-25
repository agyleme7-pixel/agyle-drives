"use client";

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

export default function DriverDeliveryMap({ deliveries }: { deliveries: DeliveryStop[] }) {
  const points: MapPoint[] = deliveries.flatMap((item, index) => {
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

  return <section className="driver-delivery-map-section" id="delivery-map">
    <div className="driver-delivery-heading">
      <div><h2>Delivery Map</h2><p>Tap a numbered shop pin to view its customer and invoice details.</p></div>
      <span>{deliveries.length} STOPS</span>
    </div>
    {points.length > 0
      ? <LeafletMap points={points} height={360} />
      : <div className="empty-state"><strong>Shop map pins are not available yet</strong><p>Ask Admin to add the exact shop location in Customers. You can still open the address from each delivery below.</p></div>}
    <div className="delivery-map-legend"><span><b>1, 2, 3…</b> Delivery stop numbers</span><span>Tap a pin for customer and invoice details</span></div>
  </section>;
}
