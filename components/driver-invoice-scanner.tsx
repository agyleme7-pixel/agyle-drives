"use client";

import { useEffect, useRef, useState } from "react";
import { parseInvoiceQr } from "@/components/invoice-qr-scanner";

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
type Detector = { detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue?: string }>> };
type DetectorConstructor = new (options?: { formats?: string[] }) => Detector;

export default function DriverInvoiceScanner({ deliveries }: { deliveries: AssignedDelivery[] }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const stopped = useRef(false);
  const [scanning, setScanning] = useState(false);
  const [message, setMessage] = useState("");
  const [scanned, setScanned] = useState<ReturnType<typeof parseInvoiceQr> | null>(null);

  const stop = () => {
    stopped.current = true;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setScanning(false);
  };

  const start = async () => {
    setMessage("");
    setScanned(null);
    if (!("BarcodeDetector" in window)) {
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
            setMessage(result.invoice ? "Invoice QR read. Checking your assigned deliveries…" : "QR detected, but invoice number was not found.");
            stop();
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
    ? deliveries.find((delivery) => (delivery.invoice_number || "").trim().toLowerCase() === scanned.invoice.trim().toLowerCase())
    : undefined;
  const destination = matched
    ? matched.latitude !== null && matched.longitude !== null
      ? matched.latitude + "," + matched.longitude
      : [matched.delivery_address, matched.area, matched.city, "United Arab Emirates"].filter(Boolean).join(", ")
    : "";
  const mapsUrl = matched
    ? "https://www.google.com/maps/dir/?api=1&destination=" + encodeURIComponent(destination) + "&travelmode=driving&dir_action=navigate"
    : "";

  return <section className="driver-invoice-scanner">
    <div className="driver-invoice-scanner-head">
      <div><strong>Invoice QR Scanner</strong><small>Scan an invoice to find the matching delivery assigned to you.</small></div>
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
          <small>MATCHING ASSIGNED DELIVERY</small>
          <strong>{matched.customer_name || "Customer"}</strong>
          <span>{matched.delivery_number} · Invoice {matched.invoice_number}</span>
          <span>{matched.customer_phone || "No phone number"}</span>
          <span>{matched.delivery_address}{[matched.area, matched.city].filter(Boolean).length ? " · " + [matched.area, matched.city].filter(Boolean).join(", ") : ""}</span>
          <span className={"dashboard-status status-" + matched.status}>{matched.status.replace("_", " ")}</span>
          <a className="map-navigation-link start-drive-link" href={mapsUrl} target="_blank" rel="noreferrer">Find customer location · Start Drive ↗</a>
        </div>
        {scanned.customer && matched.customer_name && scanned.customer.trim().toLowerCase() !== matched.customer_name.trim().toLowerCase() && <p className="invoice-qr-message">Please verify: QR customer name differs from the assigned delivery record.</p>}
      </> : <p className="invoice-qr-message">No active delivery assigned to your account matches this invoice number. Contact Admin if this is the correct invoice.</p>}
    </div>}
    <small className="invoice-qr-hint">Scans QR data on this device. Previously loaded assigned deliveries can be searched offline. Google Maps navigation needs internet.</small>
  </section>;
}
