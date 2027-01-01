import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v97.css";

// The two letters inside the giant heart.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv97-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "مكعّبٌ عظيم يطفو بين النجوم، كلّ وجهٍ منه عالم، لكنّ قطعه كلّها في غير مكانها، وفي داخله ضوءٌ ورديّ. يدور حوله ضوءٌ ذهبيّ، وحيثما مضى تدور طبقات المكعّب واحدةً بعد واحدة، حتّى يكتمل كلّ عالمٍ على وجهه. عندها ينفتح له فيدخل إليها. وحين يصير معها تتفرّق القطع ثمّ تجتمع حولهما من جديد، فإذا هي قلب، ذهبيّ من جهته وورديّ من جهتها، والعوالم المربّعة من حولهما تصير مستديرة. وفي الآخر تستقرّ عليه قلوبٌ بيضاء صغيرة: حرف M وحرف S.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05040d",
  colorScheme: "dark",
};

export default function HeartsV97Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v97: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
