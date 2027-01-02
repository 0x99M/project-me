import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v101.css";

// The two letters inside the giant heart.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv101-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "ليلٌ لا لون فيه: سبعة عوالم رماديّة، وبعيداً ضوءٌ ورديّ صغير. ينطلق إليها ضوءٌ ذهبيّ ووراءه طريقٌ من سبعة خيوطٍ من نور، ويترك لكلّ عالمٍ يمرّ به خيطاً فيصحو بلونه. ويصل إليها وليس معه سوى نوره. عندها تلحق به الخيوط السبعة، كلٌّ منها بعالمه، وتدور حولهما سبعة دروبٍ على شكل قلب، وحيث تلتقي الألوان كلّها قلبٌ من زجاجٍ صافٍ، ذهبيّ من جهته وورديّ من جهتها. ثمّ يأتي الصباح. وفي الآخر تستقرّ عليه قلوبٌ بيضاء صغيرة: حرف M وحرف S.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05040d",
  colorScheme: "dark",
};

export default function HeartsV101Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v101: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
