import "./globals.css";
import type { ReactNode } from "react";

export const metadata = { title: "Stock Alert" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="th">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">{children}</body>
    </html>
  );
}