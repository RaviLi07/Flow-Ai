import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ProcureFlow AI",
  description:
    "ProcureFlow AI - Multi-Agent Enterprise Procurement & Inventory Management Platform",
  openGraph: {
    title: "ProcureFlow AI",
    description:
      "ProcureFlow AI - Multi-Agent Enterprise Procurement & Inventory Management Platform",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900 font-sans">
        {children}
      </body>
    </html>
  );
}
