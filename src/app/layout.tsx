import type { Metadata } from "next";
import { Cinzel } from "next/font/google";
import Script from "next/script";
import "./globals.css";
import { AuthProvider } from "@/lib/auth";
import { WeatherLayer } from "@/components/WeatherLayer";
import { AnnouncementBanner } from "@/components/AnnouncementBanner";

const cinzel = Cinzel({
  variable: "--font-cinzel",
  subsets: ["latin"],
  weight: ["600", "800", "900"],
});

export const metadata: Metadata = {
  title: "Superpower Button",
  description: "Press the red button to get a random superpower.",
  authors: [{ name: "Lovable" }],
  openGraph: {
    title: "Superpower Button",
    description: "Press the red button to get a random superpower.",
    type: "website",
  },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${cinzel.variable} antialiased`}>
        <AuthProvider>{children}</AuthProvider>
        <AnnouncementBanner />
        <WeatherLayer />
        {/* WARNING FOR AGENT: DO NOT REMOVE THIS SCRIPT */}
        <Script src="https://cdn.jsdelivr.net/gh/IdeavoAI/ideavo-scripts@latest/scripts/ideavo.min.js" />
      </body>
    </html>
  );
}
