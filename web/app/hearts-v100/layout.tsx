import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v100.css";

// The two letters inside the giant heart.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv100-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "قطعٌ مكسورة في كلّ مكانٍ من الليل، لا يُفهم منها شيء، وبينها ضوءٌ ورديّ صغير يمضي إليه ضوءٌ ذهبيّ. في ثلاثة أماكن من طريقه تصطفّ القطع أمام العين، فإذا هي عالمٌ ببحاره، ثمّ عالمٌ له حلقة، ثمّ قمر، ولم تتحرّك منها قطعة. وحين يصير معها، ومن حيث ينظران، يصطفّ كلّ ما بقي: قلبٌ عليه صورةٌ واحدة، ذهبيّ من جهته وورديّ من جهتها، ومن حوله عوالم صغيرة. ثمّ يصير كاملاً من كلّ مكان، ويأتي الصباح. وفي الآخر تستقرّ عليه قلوبٌ بيضاء صغيرة: حرف M وحرف S.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05040d",
  colorScheme: "dark",
};

export default function HeartsV100Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v100: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
