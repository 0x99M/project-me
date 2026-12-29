import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v80.css";

// The two letters inside the giant heart.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv80-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "عالياً فوق بحرٍ من الغيوم في الليل يقف نولٌ عظيم ليس عليه إلا خيوطه العارية، وحوله بكراتٌ بلا لون. في وسط الخيوط ينتظر ضوءٌ ورديّ. يأتي ضوءٌ ذهبيّ بين البكرات وخلفه خيط، داخلاً وخارجاً بين الخيوط العارية، إليها مباشرةً. وحين يصير معها تبدأ بينهما سجّادةٌ تكبر عقدةً عقدة، حديقةٌ مليئة بالزهور، ذهبيّةٌ من جهته وورديّةٌ من جهتها، وتأخذ البكرات ألوانها. وحين يكتمل إطارها يتركها النول، ويأتي الصباح، فتطير: سجّادةٌ على هيئة قلب فوق الغيوم. وفي الآخر تستقرّ أمامها قلوبٌ بيضاء صغيرة: حرف M وحرف S.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05040d",
  colorScheme: "dark",
};

export default function HeartsV80Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v80: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
