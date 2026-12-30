import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v88.css";

// The two letters inside the giant heart.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv88-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "قرصٌ عظيم داكن معلّق بين النجوم، عليه رملٌ ناعم ساكن، وبعيداً عليه ينتظر ضوءٌ ورديّ. يمضي إليها ضوءٌ ذهبيّ قفزةً بعد قفزة، وحيثما لمس القرص رنّ، فيثب الرمل ثمّ يستقرّ على شكل تلك النغمة: لكلّ لمسةٍ نغمة، ولكلّ نغمةٍ شكل. وحين يصير معها يرنّان معاً، نغمتين في وقتٍ واحد، فيستقرّ الرمل حولهما شيئاً فشيئاً على الشكل الذي لا تملكه نغمةٌ وحدها: قلبٌ عظيم، ذهبيّ من جهته وورديّ من جهتها. وفي الآخر تستقرّ عليه قلوبٌ بيضاء صغيرة: حرف M وحرف S.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05040d",
  colorScheme: "dark",
};

export default function HeartsV88Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v88: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
