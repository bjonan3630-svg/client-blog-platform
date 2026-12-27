import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Chef's Table & Food Hub",
  description: "Watch cooking reels, browse recipes, and order fresh meals or event catering.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Chef's Hub",
  },
  icons: {
    icon: "/chef-logo-192.png",
    apple: "/chef-logo-512.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#090d16",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased bg-[#faf8f5] text-slate-900">
        {children}
      </body>
    </html>
  );
}
