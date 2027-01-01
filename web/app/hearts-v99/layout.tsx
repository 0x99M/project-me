import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v99.css";

// The two letters inside the giant heart.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv99-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "ضوءٌ ورديّ صغير تلفّه ثلاثة عوالم، واحدٌ داخل الآخر: بحارٌ وأراضٍ، ثمّ عالمٌ من رياحٍ ملوّنة، ثمّ ليلٌ بنجومه. وكلّ عالمٍ من أشرطةٍ متلاصقة. يدور حولها ضوءٌ ذهبيّ، وحيثما مضى تنفكّ الأشرطة بكلّ ما عليها وتطفو كأذرع مجرّة. وحين ينفكّ آخرها لا يبقى سواها، فيصير معها. عندها تعود الأشرطة وتلتفّ حولهما قلباً، ذهبيّاً من جهته وورديّاً من جهتها، وبين الأشرطة نور. وتنفتح العوالم الصغيرة من حولهما، وفي كلّ واحدٍ منها ضوء. وفي الآخر تستقرّ عليه قلوبٌ بيضاء صغيرة: حرف M وحرف S.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05040d",
  colorScheme: "dark",
};

export default function HeartsV99Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v99: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
