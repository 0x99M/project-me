import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v86.css";

// The two letters inside the giant heart.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv86-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "بعيداً بين النجوم تقف قاعةٌ عظيمة من المرايا، حلقةً خلف حلقة، مظلمةً كلّها، وفي آخرها ينتظر ضوءٌ ورديّ. يمضي ضوءٌ ذهبيّ كما يمضي النور، مستقيماً من مرآةٍ إلى مرآة، وكلّ مرآةٍ تلمع حين يمسّها وترسله أقرب إليها، حتّى يصل. وحين يصير معها تستدير المرايا كلّها، وتتناقل النور في مئات الخيوط المستقيمة، فترسم معاً قلباً، ذهبيّاً من جهته وورديّاً من جهتها، وخلفه القلب نفسه مرّةً بعد مرّة بلا نهاية، وفي كلّ مرآةٍ قلبٌ صغير. وفي الآخر تستقرّ فيه قلوبٌ بيضاء صغيرة: حرف M وحرف S.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05040d",
  colorScheme: "dark",
};

export default function HeartsV86Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v86: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
