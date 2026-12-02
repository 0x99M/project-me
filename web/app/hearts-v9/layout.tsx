import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v9.css";

// The two letters inlaid in gold on the pool's floor.
const script = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv9-script",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "عينُ ماءٍ… تردُّ القلبَ ذهبًا.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#03040a",
  colorScheme: "dark",
};

export default function HeartsV9Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={script.variable}>
      {/* Scoped to /hearts-v9: one fixed, non-scrolling dark screen with no overscroll flash. */}
      <style
        dangerouslySetInnerHTML={{
          __html:
            "html,body{height:100%;overflow:hidden;overscroll-behavior:none;background:#03040a}",
        }}
      />
      {children}
    </div>
  );
}
