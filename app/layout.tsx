import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AGYLE DRIVES | Delivery & Fleet Management",
  description: "Internal delivery and fleet management platform for Agyle Middle East General Trading LLC.",
  manifest: "/manifest.webmanifest",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
