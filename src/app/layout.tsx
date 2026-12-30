import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Chef's Table & Food Hub | Private Chef, Fresh Meals & Catering",
  description: "Explore signature recipes, watch cooking reels, and order fresh meals or event catering via MTN MoMo, Airtel Money, PayPal, or Cash on Delivery.",
  manifest: "/manifest.webmanifest",
  openGraph: {
    title: "Chef's Table & Food Hub",
    description: "Private Chef, Fresh Meals & Event Catering — Order directly online.",
    type: "website",
    images: [
      {
        url: "/chef-logo-512.png",
        width: 512,
        height: 512,
        alt: "Chef's Table & Food Hub",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Chef's Table & Food Hub",
    description: "Private Chef, Fresh Meals & Event Catering — Order directly online.",
    images: ["/chef-logo-512.png"],
  },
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
  themeColor: "#0f172a",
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
