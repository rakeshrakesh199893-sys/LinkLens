import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "LinkLens | URL checker",
  description: "Preview public links and look for warning signs before you click.",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
