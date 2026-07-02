import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Wallbit Dashboard",
  description: "Financial intelligence powered by TimesFM forecasting",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
