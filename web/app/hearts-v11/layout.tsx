import type { Metadata, Viewport } from "next";
import { Aref_Ruqaa } from "next/font/google";
import "./hearts-v11.css";

// The two words at the end: "to be continued".
const mark = Aref_Ruqaa({
  subsets: ["arabic"],
  weight: "400",
  variable: "--font-hv11-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "البحر: قاربان من ورق يلتقيان بعد العاصفة… يتبع.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#03040a",
  colorScheme: "dark",
};

export default function HeartsV11Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v11: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
