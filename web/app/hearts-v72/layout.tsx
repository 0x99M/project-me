import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v72.css";

// The two letters inside the giant heart.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv72-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "بحرٌ من الغيم قبل الفجر، وفوقه نصفا جزيرةٍ معلّقان في السماء، متباعدان، رماديّان عاريان، وعلى النصف الأبعد ينتظر ضوءٌ ورديّ. يخرج ضوءٌ ذهبيّ من نصفه، مباشرةً إليها، من صخرةٍ طافية إلى صخرة، وكلّ صخرةٍ تخضرّ وتُزهر خلفه. وحين يصير معها تلحق به أرضه عبر الغيم ويلتحم النصفان، فيجري الضوء في الشقّ بينهما، وينبع الماء حيث التقيا ويهبط من درجةٍ إلى درجة حتى الغيم، وتُزهر الأشجار من حولهما، ذهبيّةٌ من جهته وورديّةٌ من جهتها، وتطلع الشمس من ورائهما: فإذا الأرض التي صنعها النصفان قلبٌ في السماء. وفي الآخر تستقرّ عليه قلوبٌ بيضاء صغيرة: حرف M وحرف S.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05040d",
  colorScheme: "dark",
};

export default function HeartsV72Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v72: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
