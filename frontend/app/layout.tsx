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
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap"
        />
      </head>
      <body className="min-h-screen bg-[#07131f] text-[#e1ecf5] antialiased selection:bg-[#22c3e6]/25 selection:text-[#e1ecf5]">
        {children}
      </body>
    </html>
  );
}
