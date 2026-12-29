import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "DevPilot AI — Autonomous Coding Agent & Real-Time IDE",
  description:
    "Plan tasks, inspect diffs, edit files, and run untrusted code in an isolated execution sandbox.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#07131f] text-[#e1ecf5] antialiased selection:bg-[#22c3e6]/25 selection:text-[#e1ecf5]">
        {children}
      </body>
    </html>
  );
}
