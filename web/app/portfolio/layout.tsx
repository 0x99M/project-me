import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./portfolio.css";

// Self-hosted (both OFL, latin subset) rather than next/font/google: Turbopack
// fails Railway's build on Google's CSS, and local files keep the build off the network.
const raleway = localFont({
  src: "./fonts/Raleway-latin-var.woff2",
  weight: "300 600",
  variable: "--font-pf-body",
  display: "swap",
});

const mono = localFont({
  src: "./fonts/JetBrainsMono-latin-500.woff2",
  weight: "500",
  variable: "--font-pf-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "0x99M · Small apps, built solo",
  description:
    "Solo developer. Shadowkit, Dotpane, Clipmer and ShadowWidget: small apps designed, built and run by one person.",
};

export const viewport: Viewport = {
  themeColor: "#0e0a1b",
};

export default function PortfolioLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <div className={`pf-root ${raleway.variable} ${mono.variable}`}>{children}</div>;
}
