import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v90.css";

// The two letters inside the giant heart.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv90-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "قاعةٌ عظيمة مظلمة، أقواسٌ وقبّة، وفيها ينتظر ضوءٌ ورديّ. وبينه وبين ضوءٍ ذهبيّ ستائر مستديرة من نحاسٍ مخرّمة بالنجوم. يمضي إليها من خلالها، وكلّ ستارةٍ تنفتح من وسطها حين يقترب، ويسبقه نوره على الجدران نجوماً. وحين يصير معها تتفكّك الستائر نجمةً نجمة، ويجتمع كلّ ما كان بينهما حولهما: فانوسٌ، قلبٌ كبير مخرّم بالنجوم، ذهبيّ من جهته وورديّ من جهتها، يملأ نورهما منه الجدران والأرض والقبّة نجوماً. وفي الآخر تستقرّ عليه قلوبٌ بيضاء صغيرة: حرف M وحرف S.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05040d",
  colorScheme: "dark",
};

export default function HeartsV90Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v90: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
