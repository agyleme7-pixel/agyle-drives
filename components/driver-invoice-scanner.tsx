"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { parseInvoiceQr } from "@/components/invoice-qr-scanner";
import { canCreateDeliveryFromInvoice, createDeliveryFromScannedInvoice, completeMyDeliveryFromScannedInvoice } from "@/app/driver/actions";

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
  google_maps_url?: string | null;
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
  const [canAccept, setCanAccept] = useState(false);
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
    setCanAccept(false);
    setMessage(notice);
  };

  const start = async () => {
    setMessage("");
    setScanned(null);
    setCanAccept(false);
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
            if (!result.customer || !result.amount) {
              setMessage("QR must contain invoice number, customer name and total amount. Please contact Admin.");
              return;
            }
            const lookup = await canCreateDeliveryFromInvoice(result.invoice);
            if (lookup.success && lookup.canCreate) {
              setCanAccept(true);
              setMessage("Invoice is not assigned. You can accept this delivery or ignore it.");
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
  const activeDelivery = matched;
  const destination = activeDelivery
    ? activeDelivery.latitude !== null && activeDelivery.longitude !== null
      ? activeDelivery.latitude + "," + activeDelivery.longitude
      : [activeDelivery.delivery_address, activeDelivery.area, activeDelivery.city, "United Arab Emirates"].filter(Boolean).join(", ")
    : "";
  const mapsUrl = activeDelivery
    ? activeDelivery.google_maps_url || ("https://www.google.com/maps/dir/?api=1&destination=" + encodeURIComponent(destination) + "&travelmode=driving&dir_action=navigate")
    : "";

  const completeScannedDelivery = async (delivery: AssignedDelivery) => {
    if (busy || !window.confirm("Confirm that this delivery has been completed?")) return;
    setBusy(true);
    setMessage("Completing delivery…");
    const result = await completeMyDeliveryFromScannedInvoice(delivery.id);
    setBusy(false);
    if (!result.success) {
      setMessage(result.error);
      return;
    }
    setScanned(null);
    setCanAccept(false);
    setMessage("Delivery completed successfully. Admin panel has been updated.");
    router.refresh();
  };

  const acceptDelivery = async () => {
    if (!scanned?.invoice || !scanned.customer || !scanned.amount || !canAccept || busy) return;
    setBusy(true);
    setMessage("Creating delivery and assigning it to you…");
    const result = await createDeliveryFromScannedInvoice({
      invoiceNumber: scanned.invoice,
      customerName: scanned.customer,
      totalAmount: scanned.amount,
    });
    setBusy(false);
    if (!result.success) {
      setMessage(result.error);
      setCanAccept(false);
      return;
    }
    setMessage("Delivery created and assigned to you. Admin can now complete the remaining details.");
    setCanAccept(false);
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
          {["pending", "assigned", "picked_up", "in_transit"].includes(matched.status) && (
            <button
              type="button"
              className="driver-scan-complete-button"
              onClick={() => completeScannedDelivery(matched)}
              disabled={busy}
            >
              {busy ? "Please wait…" : "Complete this delivery ✓"}
            </button>
          )}
        </div>
      </> : canAccept ? <>
        <div className="driver-scanned-match">
          <small>NEW DELIVERY · NOT YET IN ADMIN LIST</small>
          <strong>{scanned.customer}</strong>
          <span>Invoice {scanned.invoice}</span>
          <span>Total amount: AED {scanned.amount}</span>
          <span>Address and contact details will be completed by Admin.</span>
        </div>
        <div className="driver-claim-actions">
          <button type="button" onClick={acceptDelivery} disabled={busy}>{busy ? "Please wait…" : "I'll deliver this item"}</button>
          <button type="button" onClick={() => resetScan("Invoice ignored. No delivery was created.")} disabled={busy}>Ignore</button>
        </div>
      </> : null}
    </div>}
    <small className="invoice-qr-hint">Scan an invoice QR containing invoice number, customer name and total amount. Admin can add the remaining delivery details after you accept.</small>
  </section>;
}
