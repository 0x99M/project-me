import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Great_Vibes } from "next/font/google";
import "./hearts-v8.css";

// The letters on the heart and the signature at the end.
const script = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv8-script",
  display: "swap",
});

// The count of hearts: thin figures.
const num = Cormorant_Garamond({
  subsets: ["latin"],
  weight: "300",
  variable: "--font-hv8-num",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "كلُّ القلوب… في بيتٍ واحد.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0b0609",
  colorScheme: "dark",
};

export default function HeartsV8Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={`${script.variable} ${num.variable}`}>
      {/* Scoped to /hearts-v8: one fixed, non-scrolling dark screen with no overscroll flash. */}
      <style
        dangerouslySetInnerHTML={{
          __html:
            "html,body{height:100%;overflow:hidden;overscroll-behavior:none;background:#0b0609}",
        }}
      />
      {children}
    </div>
  );
}
