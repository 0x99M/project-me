import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v74.css";

// The two letters inside the giant heart.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv74-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "ليلةُ ثلجٍ وريحٍ في جبالٍ عالية، وخلف القمم بحيرةٌ متجمّدة لا يراها أحد، وعلى جليدها ينتظر ضوءٌ ورديّ. يصعد ضوءٌ ذهبيّ عبر العاصفة إلى الممرّ بين القمم، ثم ينزل إليها مباشرةً، ويذوب الثلج وتصحو الأزهار إلى جانب طريقه. وحين يصير معها ينفتح الجليد حلقةً بعد حلقة، ويتراجع الثلج إلى أعالي السفوح، وتُزهر المروج، ذهبيّةً من جهته وورديّةً من جهتها، وتنزل الجداول بين الأشجار، وتبلغ الشمس القمم قمّةً بعد قمّة: فإذا البحيرة التي كانت الجبال تخفيها قلب. وفي الآخر تستقرّ على الماء قلوبٌ بيضاء صغيرة: حرف M وحرف S.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05040d",
  colorScheme: "dark",
};

export default function HeartsV74Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v74: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
