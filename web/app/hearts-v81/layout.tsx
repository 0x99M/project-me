import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v81.css";

// The two letters inside the giant heart.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv81-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "مكانٌ عظيمٌ مظلم تسبح فيه قطعُ لعبةٍ مفكّكة: قضبانٌ وكراتٌ من زجاجٍ صافٍ بلا لون. في الوسط ينتظر ضوءٌ ورديّ. يأتي ضوءٌ ذهبيّ متدحرجاً على منحدرٍ طويل، ثم يدور حول برجٍ مرّةً بعد مرّة، ويخرج على آخر القضبان إليها مباشرةً. وحين يصير معها تذهب كلّ قطعةٍ إلى مكانها، قلبٌ داخل قلب، وتأخذ الكرات ألوانها وتنزل على القضبان وتجري، ويأتي الصباح. ولا تتوقّف أبداً: كراتٌ كثيرةٌ تدور وتدور في قلب، ذهبيّةٌ من جهته وورديّةٌ من جهتها. وفي الآخر تستقرّ أمامها قلوبٌ بيضاء صغيرة: حرف M وحرف S.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05040d",
  colorScheme: "dark",
};

export default function HeartsV81Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v81: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
