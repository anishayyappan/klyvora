import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "klyvora — Automate Engagement. Accelerate Growth.",
  description:
    "Intelligent ecommerce customer engagement, segmentation, and email marketing automation platform.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">{children}</body>
    </html>
  );
}
