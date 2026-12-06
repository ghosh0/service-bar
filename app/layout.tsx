import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import "./brief.css";

export const metadata: Metadata = {
  title: "ServiceBar | Morning Brief",
  description: "Daily service reliability, usage, and spend.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      {/* Browser extensions can add attributes to body before React hydrates. */}
      <body className="min-h-screen antialiased" suppressHydrationWarning>{children}</body>
    </html>
  );
}
