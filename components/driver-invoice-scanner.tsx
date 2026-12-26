"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { parseInvoiceQr } from "@/components/invoice-qr-scanner";
import { claimScannedDelivery, findUnassignedDeliveryByInvoice } from "@/app/driver/actions";

type AssignedDelivery = {
  id: string;
  delivery_number: string;
  invoice_number: string | null;
  customer_name: string | null;
  customer_phone: string | null;
  delivery_address: string;
  area: string | null;
  city: string;
  latitude: number | null;
  longitude: number | null;
  status: string;
};
type ClaimableDelivery = {
  delivery_id: string;
  delivery_number: string;
  invoice_number: string;
  customer_name: string | null;
  customer_phone: string | null;
  delivery_address: string;
  area: string | null;
  city: string;
  latitude: number | null;
  longitude: number | null;
  status: string;
};
type Detector = { detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue?: string }>> };
type DetectorConstructor = new (options?: { formats?: string[] }) => Detector;

export default function DriverInvoiceScanner({ deliveries }: { deliveries: AssignedDelivery[] }) {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const stopped = useRef(false);
  const [scanning, setScanning] = useState(false);
  const [message, setMessage] = useState("");
  const [scanned, setScanned] = useState<ReturnType<typeof parseInvoiceQr> | null>(null);
  const [unassigned, setUnassigned] = useState<ClaimableDelivery | null>(null);
  const [busy, setBusy] = useState(false);

  const stop = () => {
    stopped.current = true;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setScanning(false);
  };

  const resetScan = (notice = "") => {
    stop();
    setScanned(null);
    setUnassigned(null);
    setMessage(notice);
  };

  const start = async () => {
    setMessage("");
    setScanned(null);
    setUnassigned(null);
    if (!( "BarcodeDetector" in window)) {
      setMessage("QR scanning is not supported by this browser. Please use an updated Chrome browser.");
      return;
    }
    try {
      const DetectorAPI = (window as unknown as { BarcodeDetector: DetectorConstructor }).BarcodeDetector;
      const detector = new DetectorAPI({ formats: ["qr_code"] });
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
      streamRef.current = stream;
      stopped.current = false;
      setScanning(true);
      await new Promise<void>((resolve) => window.requestAnimationFrame(() => resolve()));
      if (!videoRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        setScanning(false);
        setMessage("Camera preview could not be opened. Please try again.");
        return;
      }
      videoRef.current.srcObject = stream;
      await videoRef.current.play();

      const scan = async () => {
        if (stopped.current || !videoRef.current) return;
        try {
          const codes = await detector.detect(videoRef.current);
          if (codes[0]?.rawValue) {
            const result = parseInvoiceQr(codes[0].rawValue);
            setScanned(result);
            stop();
            if (!result.invoice) {
              setMessage("QR detected, but invoice number was not found.");
              return;
            }
            const alreadyAssigned = deliveries.find(
              (delivery) => (delivery.invoice_number || "").trim().toLowerCase() === result.invoice!.trim().toLowerCase()
            );
            if (alreadyAssigned) {
              setMessage("This invoice is already in your delivery list.");
              return;
            }
            setMessage("Checking whether this invoice is available to deliver…");
            const lookup = await findUnassignedDeliveryByInvoice(result.invoice);
            if (lookup.success) {
              setUnassigned(lookup.delivery);
              setMessage("Unassigned invoice found. Accept it or ignore it.");
            } else {
              setMessage(lookup.error);
            }
            return;
          }
        } catch { /* Continue camera scan */ }
        window.setTimeout(scan, 250);
      };
      void scan();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not open camera. Allow camera permission and retry.");
      stop();
    }
  };

  useEffect(() => () => {
    stopped.current = true;
    streamRef.current?.getTracks().forEach((track) => track.stop());
  }, []);

  const matched = scanned?.invoice
    ? deliveries.find((delivery) => (delivery.invoice_number || "").trim().toLowerCase() === scanned.invoice!.trim().toLowerCase())
    : undefined;
  const activeDelivery = matched || unassigned;
  const destination = activeDelivery
    ? activeDelivery.latitude !== null && activeDelivery.longitude !== null
      ? activeDelivery.latitude + "," + activeDelivery.longitude
      : [activeDelivery.delivery_address, activeDelivery.area, activeDelivery.city, "United Arab Emirates"].filter(Boolean).join(", ")
    : "";
  const mapsUrl = activeDelivery
    ? "https://www.google.com/maps/dir/?api=1&destination=" + encodeURIComponent(destination) + "&travelmode=driving&dir_action=navigate"
    : "";

  const acceptDelivery = async () => {
    if (!unassigned || busy) return;
    setBusy(true);
    setMessage("Adding this delivery to your list…");
    const result = await claimScannedDelivery(unassigned.delivery_id);
    setBusy(false);
    if (!result.success) {
      setMessage(result.error);
      setUnassigned(null);
      return;
    }
    setMessage("Delivery added to your list successfully.");
    setUnassigned(null);
    router.refresh();
  };

  return <section className="driver-invoice-scanner">
    <div className="driver-invoice-scanner-head">
      <div><strong>Invoice QR Scanner</strong><small>Scan an invoice to find your assigned deliveries or accept an unassigned delivery.</small></div>
      <button type="button" onClick={scanning ? stop : start}>{scanning ? "Stop scan" : "Scan invoice"}</button>
    </div>
    {scanning && <div className="driver-camera-overlay" role="dialog" aria-modal="true" aria-label="Invoice QR camera scanner">
      <div className="driver-camera-topbar">
        <div><strong>Scan invoice QR</strong><small>Point the camera at the invoice QR code</small></div>
        <button type="button" onClick={stop} aria-label="Close camera">✕ Close</button>
      </div>
      <div className="driver-camera-viewfinder">
        <video ref={videoRef} className="driver-camera-video" playsInline muted autoPlay />
        <div className="driver-camera-frame" aria-hidden="true"><span /></div>
      </div>
      <p className="driver-camera-instruction">Keep the QR code inside the frame. Scanning happens automatically.</p>
    </div>}
    {message && <p className="invoice-qr-message" role="status">{message}</p>}
    {scanned && <div className="driver-scanned-invoice">
      <div><small>SCANNED INVOICE</small><strong>{scanned.invoice || "Invoice number not detected"}</strong></div>
      {scanned.customer && <p>QR customer: <b>{scanned.customer}</b></p>}
      {scanned.amount && <p>QR amount: <b>AED {scanned.amount}</b></p>}
      {matched ? <>
        <div className="driver-scanned-match">
          <small>ALREADY ASSIGNED TO YOU</small>
          <strong>{matched.customer_name || "Customer"}</strong>
          <span>{matched.delivery_number} · Invoice {matched.invoice_number}</span>
          <span>{matched.customer_phone || "No phone number"}</span>
          <span>{matched.delivery_address}{[matched.area, matched.city].filter(Boolean).length ? " · " + [matched.area, matched.city].filter(Boolean).join(", ") : ""}</span>
          <span className={"dashboard-status status-" + matched.status}>{matched.status.replace("_", " ")}</span>
          <a className="map-navigation-link start-drive-link" href={mapsUrl} target="_blank" rel="noreferrer">Find customer location · Start Drive ↗</a>
        </div>
      </> : unassigned ? <>
        <div className="driver-scanned-match">
          <small>UNASSIGNED DELIVERY AVAILABLE</small>
          <strong>{unassigned.customer_name || "Customer"}</strong>
          <span>{unassigned.delivery_number} · Invoice {unassigned.invoice_number}</span>
          <span>{unassigned.customer_phone || "No phone number"}</span>
          <span>{unassigned.delivery_address}{[unassigned.area, unassigned.city].filter(Boolean).length ? " · " + [unassigned.area, unassigned.city].filter(Boolean).join(", ") : ""}</span>
          <a className="map-navigation-link start-drive-link" href={mapsUrl} target="_blank" rel="noreferrer">View customer location · Google Maps ↗</a>
        </div>
        <div className="driver-claim-actions">
          <button type="button" onClick={acceptDelivery} disabled={busy}>{busy ? "Please wait…" : "I'll deliver this item"}</button>
          <button type="button" onClick={() => resetScan("Invoice ignored. You can scan another invoice.")} disabled={busy}>Ignore</button>
        </div>
      </> : null}
    </div>}
    <small className="invoice-qr-hint">Only unassigned, pending invoices can be accepted. Once accepted, the delivery is assigned to your driver account and appears in My Deliveries.</small>
  </section>;
}
