import type { Metadata, Viewport } from "next";
import { Aref_Ruqaa } from "next/font/google";
import "./hearts-v10.css";

// The two words at the end: "to be continued".
const mark = Aref_Ruqaa({
  subsets: ["arabic"],
  weight: "400",
  variable: "--font-hv10-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "الجدول: قاربٌ من ورق يحمل ضوءًا صغيرًا إلى النهر… يتبع.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#03040a",
  colorScheme: "dark",
};

export default function HeartsV10Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v10: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
