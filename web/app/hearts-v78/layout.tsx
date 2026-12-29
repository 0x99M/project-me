import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v78.css";

// The two letters inside the giant heart.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv78-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "عالمٌ عظيم والشمس خلفه، وحوله غيمةٌ من جليدٍ متكسّر، مظلمةٌ هائمة. فوق جانبه الليليّ ينتظر ضوءٌ ورديّ. يشقّ ضوءٌ ذهبيّ طريقه بين الجليد إليها مباشرةً. وحين يصير معها تطلع الشمس من خلف العالم، وتترك كلّ قطعةٍ من الجليد تيهها وتأخذ مكانها بين الأخريات، ومن تحت الضوءين يمتدّ خاتمٌ من الجهتين حتى ينغلق في الأعلى. خاتمٌ على هيئة قلب يدور حول العالم على مهل، ذهبيٌّ من جهته وورديٌّ من جهتها، وحوله أقمارٌ ومذنّبات. وفي الآخر تستقرّ أمامه قلوبٌ بيضاء صغيرة: حرف M وحرف S.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05040d",
  colorScheme: "dark",
};

export default function HeartsV78Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v78: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
