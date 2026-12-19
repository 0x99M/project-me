import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v32.css";

// The two letters inside the giant heart.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv32-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "صفيحةٌ داكنة تنتثر عليها بُرادةُ الحديد، وعليها مغناطيسان متباعدان، كلٌّ منهما نصفُ قلب: نصفٌ ذهبيٌّ ونصفٌ ورديّ. ينزلق كلٌّ وحده، فتلتفت إليه البُرادةُ القريبة وتقف على حافّته. يقتربان، وفي آخر الطريق لا ينزلقان بل ينجذبان، فيلتحمان قلبًا واحدًا، وتنتظم البُرادةُ كلُّها حولهما خطًّا بعد خطّ، وكلُّ خطٍّ قلب… النقطة التاسعة عشرة على حافّة القلب الكبير.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05040d",
  colorScheme: "dark",
};

export default function HeartsV32Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v32: one fixed, non-scrolling dark screen with no overscroll flash. */}
      <style
        dangerouslySetInnerHTML={{
          __html:
            "html,body{height:100%;overflow:hidden;overscroll-behavior:none;background:#05040d}",
        }}
      />
      {children}
    </div>
  );
}
