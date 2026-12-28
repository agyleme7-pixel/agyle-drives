"use client";

import { useState } from "react";
import { updateMyDeliveryStatusFast } from "@/app/driver/actions";

type Props = {
  deliveryId: string; deliveryNumber: string; invoiceNumber: string | null;
  customerName: string | null; customerPhone: string | null; deliveryAddress: string;
  area: string | null; city: string; scheduledDate: string | null;
  scheduledFrom: string | null; scheduledTo: string | null; deliveryNotes: string | null;
  latitude: number | null; longitude: number | null; googleMapsUrl: string | null;
  initialStatus: string; stopNumber: number;
};
const labels: Record<string,string> = {
  pending:"Pending", assigned:"Assigned", picked_up:"Picked up",
  in_transit:"Out for delivery", delivered:"Delivered", failed:"Failed",
};

export default function DriverDeliveryCard(props: Props) {
  const [status,setStatus] = useState(props.initialStatus);
  const [nextStatus,setNextStatus] = useState(
    props.initialStatus === "assigned" || props.initialStatus === "pending" ? "picked_up" :
    props.initialStatus === "picked_up" ? "in_transit" : "delivered"
  );
  const [notes,setNotes] = useState("");
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState("");

  const save = async (target:string) => {
    if (busy) return;
    if (target === "failed" && !notes.trim()) { setMessage("Please enter a reason for failed delivery."); return; }
    setBusy(true); setMessage("");
    const result = await updateMyDeliveryStatusFast(props.deliveryId,target,notes);
    setBusy(false);
    if (!result.success) { setMessage(result.error); return; }
    setStatus(target); setNotes("");
    setNextStatus(target === "picked_up" ? "in_transit" : "delivered");
    setMessage("Status updated.");
  };

  const destination = props.latitude !== null && props.longitude !== null
    ? props.latitude + "," + props.longitude
    : [props.deliveryAddress,props.area,props.city,"UAE"].filter(Boolean).join(", ");
  const mapsUrl = props.googleMapsUrl ||
    "https://www.google.com/maps/dir/?api=1&destination=" + encodeURIComponent(destination) + "&travelmode=driving&dir_action=navigate";

  return <>
    <div className="driver-delivery-card-head">
      <div><strong>STOP {props.stopNumber} · {props.deliveryNumber}</strong><small>Invoice: {props.invoiceNumber || "—"}</small></div>
      <span className={"dashboard-status status-" + status}>{labels[status] || status}</span>
    </div>
    <div className="driver-customer"><b>{props.customerName || "Customer"}</b><span>{props.customerPhone || "No contact number"}</span></div>
    <div className="driver-address">{props.deliveryAddress}<small>{[props.area,props.city].filter(Boolean).join(", ")}</small></div>
    <a className="map-navigation-link start-drive-link" href={mapsUrl} target="_blank" rel="noreferrer">Start Drive · Open in Google Maps ↗</a>
    <div className="driver-schedule">{props.scheduledDate ? new Date(props.scheduledDate + "T00:00:00").toLocaleDateString("en-AE") : "Date not scheduled"}{props.scheduledFrom ? " · " + props.scheduledFrom.slice(0,5) : ""}{props.scheduledTo ? "–" + props.scheduledTo.slice(0,5) : ""}</div>
    {props.deliveryNotes && <div className="driver-instructions"><b>Instructions</b><p>{props.deliveryNotes}</p></div>}
    {(status === "picked_up" || status === "in_transit") &&
      <div className="driver-complete-form"><button type="button" disabled={busy} onClick={() => save("delivered")}>{busy ? "Saving…" : "Complete Delivery ✓"}</button></div>}
    {status !== "delivered" && status !== "failed" && <div className="driver-status-form">
      <select aria-label={"New status for " + props.deliveryNumber} value={nextStatus} onChange={event => setNextStatus(event.target.value)} disabled={busy}>
        {(status === "assigned" || status === "pending"
          ? [["picked_up","Picked up"],["in_transit","Out for delivery"],["failed","Failed"]]
          : status === "picked_up"
            ? [["in_transit","Out for delivery"],["delivered","Delivered"],["failed","Failed"]]
            : [["delivered","Delivered"],["failed","Failed"]]
        ).map(([value,label]) => <option key={value} value={value}>{label}</option>)}
      </select>
      <input value={notes} onChange={event => setNotes(event.target.value)} maxLength={500} placeholder="Note / failed reason (required for Failed)" aria-label="Delivery status note" disabled={busy} />
      <button type="button" disabled={busy} onClick={() => save(nextStatus)}>{busy ? "Saving…" : "Update"}</button>
    </div>}
    {message && <small role="status" aria-live="polite">{message}</small>}
  </>;
}
