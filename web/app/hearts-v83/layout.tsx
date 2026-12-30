import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v83.css";

// The two letters inside the giant heart.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv83-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "ظلامٌ بلا أرض، تتدلّى فيه من علوٍّ لا يُرى خيوطٌ من البلّور: آلافُ القطرات الصافية وأقمارٌ ونجومٌ من زجاج، ولا نور في أيٍّ منها. في الوسط ينتظر ضوءٌ ورديّ. يأتي ضوءٌ ذهبيّ بين الخيوط المتدلّية، فتتحرّك حين يمرّ وتلمع لحظة، إليها مباشرةً. وحين يصير معها ينزلق كلّ خيطٍ إلى مكانه، واحداً بجانب الآخر، فتصير كلّها ثريّا عظيمةً على هيئة قلب، يجري فيها النور من قطرةٍ إلى قطرة، ذهبيّةً من جهته وورديّةً من جهتها، وتضيء الأقمار والنجوم. وتظلّ تتمايل وتتلألأ. وفي الآخر تستقرّ أمامها قلوبٌ بيضاء صغيرة: حرف M وحرف S.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05040d",
  colorScheme: "dark",
};

export default function HeartsV83Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v83: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
