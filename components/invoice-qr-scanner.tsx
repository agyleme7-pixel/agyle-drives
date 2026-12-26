"use client";

import { useEffect, useRef, useState } from "react";

type DetectedCode = { rawValue?: string };
type Detector = { detect: (source: HTMLVideoElement) => Promise<DetectedCode[]> };
type BarcodeDetectorConstructor = new (options?: { formats?: string[] }) => Detector;

export function parseInvoiceQr(raw: string) {
  const text = raw.trim();
  let invoice = "", customer = "", amount = "", date = "";
  try {
    const parsed = JSON.parse(text) as Record<string, unknown>;
    invoice = String(parsed.invoice_number ?? parsed.invoice ?? parsed.invoiceNo ?? parsed.invoice_no ?? "");
    customer = String(parsed.customer_name ?? parsed.customer ?? parsed.name ?? "");
    amount = String(parsed.total_amount ?? parsed.total ?? parsed.amount ?? "");
    date = String(parsed.invoice_date ?? parsed.date ?? "");
  } catch {
    const url = (() => { try { return new URL(text); } catch { return null; } })();
    if (url) {
      invoice = url.searchParams.get("invoice") || url.searchParams.get("invoice_number") || "";
      customer = url.searchParams.get("customer") || url.searchParams.get("customer_name") || "";
      amount = url.searchParams.get("amount") || url.searchParams.get("total") || "";
      date = url.searchParams.get("date") || "";
    }
    if (!invoice) {
      // Agyle invoice QR payload may be line-separated OR space-separated:
      // ACC-SINV-2026-05637 2026-12-25 Trendyol 17.0
      const invoiceMatch = text.match(/ACC-SINV-[A-Z0-9-]+|(?:INV|SINV)[-/][A-Z0-9/-]+/i);
      const dateMatch = text.match(/\b\d{4}-\d{2}-\d{2}\b|\b\d{2}[-/]\d{2}[-/]\d{4}\b/);
      const amountMatch = text.match(/(?:AED\s*)?\d+(?:,\d{3})*(?:\.\d{1,2})?\s*$/i);
      if (invoiceMatch) invoice = invoiceMatch[0];
      if (dateMatch) date = dateMatch[0];
      if (dateMatch && amountMatch) {
        const dateEnd = dateMatch.index! + dateMatch[0].length;
        const amountStart = amountMatch.index!;
        customer = text.slice(dateEnd, amountStart).replace(/[|;,\r\n]+/g, " ").trim();
      } else {
        const lines = text.split(/[\r\n|;,]+/).map((part) => part.trim()).filter(Boolean);
        if (invoice) {
          const index = lines.findIndex((line) => line.includes(invoice));
          if (!date) date = lines.find((line) => /^\d{4}-\d{2}-\d{2}$/.test(line)) || "";
          if (!customer && index >= 0) customer = lines[index + 2] || "";
          if (!amount && index >= 0) amount = lines[index + 3] || "";
        }
      }
      if (amountMatch && !amount) amount = amountMatch[0];
    }
  }
  amount = amount.replace(/[^\d.]/g, "");
  return { invoice, customer, amount, date, raw: text };
}

export default function InvoiceQrScanner() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [scanning, setScanning] = useState(false);
  const [message, setMessage] = useState("");
  const [details, setDetails] = useState("");
  const stopped = useRef(false);

  const stop = () => {
    stopped.current = true;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setScanning(false);
  };

  const start = async () => {
    setMessage("");
    setDetails("");
    if (!("BarcodeDetector" in window)) {
      setMessage("QR camera scanning is not supported in this browser. Use the latest Chrome on Android.");
      return;
    }
    try {
      const detector = new (window as unknown as { BarcodeDetector: BarcodeDetectorConstructor }).BarcodeDetector({ formats: ["qr_code"] });
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
      streamRef.current = stream;
      stopped.current = false;
      setScanning(true);
      if (!videoRef.current) return;
      videoRef.current.srcObject = stream;
      await videoRef.current.play();
      const scan = async () => {
        if (stopped.current || !videoRef.current) return;
        try {
          const codes = await detector.detect(videoRef.current);
          const raw = codes[0]?.rawValue;
          if (raw) {
            const result = parseInvoiceQr(raw);
            const invoiceInput = document.getElementById("invoice_number") as HTMLInputElement | null;
            const customerInput = document.getElementById("customer_name") as HTMLInputElement | null;
            const amountInput = document.getElementById("invoice_total_amount") as HTMLInputElement | null;
            if (invoiceInput && result.invoice) {
              invoiceInput.value = result.invoice;
              invoiceInput.dispatchEvent(new Event("input", { bubbles: true }));
            }
            if (customerInput && result.customer) {
              customerInput.value = result.customer;
              customerInput.dispatchEvent(new Event("input", { bubbles: true }));
            }
            if (amountInput && result.amount) {
              amountInput.value = result.amount;
              amountInput.dispatchEvent(new Event("input", { bubbles: true }));
            }
            const found = [result.invoice && "Invoice: " + result.invoice, result.customer && "Customer: " + result.customer, result.amount && "QR amount: AED " + result.amount].filter(Boolean);
            setDetails(found.join(" · "));
            setMessage(result.invoice ? "QR scanned. Review the populated fields before saving." : "QR detected, but invoice number could not be identified. Check the QR format.");
            stop();
            return;
          }
        } catch { /* Continue scanning until a QR is detected. */ }
        window.setTimeout(scan, 250);
      };
      void scan();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not open the camera. Allow camera access and try again.");
      stop();
    }
  };

  useEffect(() => () => {
    stopped.current = true;
    streamRef.current?.getTracks().forEach((track) => track.stop());
  }, []);

  return <section className="invoice-qr-scanner">
    <div className="invoice-qr-head"><div><strong>Scan invoice QR</strong><small>Use your phone camera to fill invoice details automatically.</small></div>
      {!scanning ? <button type="button" onClick={start}>Open QR scanner</button> : <button type="button" onClick={stop}>Stop camera</button>}
    </div>
    {scanning && <video ref={videoRef} className="invoice-qr-video" playsInline muted />}
    {details && <p className="invoice-qr-result">{details}</p>}
    {message && <p className="invoice-qr-message" role="status">{message}</p>}
    <small className="invoice-qr-hint">Works offline when the app is loaded and camera permission is allowed. QR data is read on this device.</small>
  </section>;
}
