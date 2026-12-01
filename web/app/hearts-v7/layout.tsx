import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v7.css";

// The initials on the two halves and the signature at the end.
const script = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv7-script",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "جناحٌ واحدٌ لا يطير… ومعًا إلى القمر.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0b0609",
  colorScheme: "dark",
};

export default function HeartsV7Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={script.variable}>
      {/* Scoped to /hearts-v7: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
