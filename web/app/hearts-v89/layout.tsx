import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v89.css";

// The two letters inside the giant heart.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv89-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "يمتلئ الظلام بحلقاتٍ عظيمة رقيقة، كلّ حلقةٍ منها تمرّ في كلّ حلقةٍ أخرى، ولا تمسّ واحدةٌ منها الأخرى. وفي العمق، حيث تلتفّ كلّها، ينتظر ضوءٌ ورديّ. يدخل إليها ضوءٌ ذهبيّ من بعيد، حلقةً بعد حلقة، حتّى يصل. وحين يصير معها يدور كلّ شيءٍ في البعد الرابع، ينقلب باطنه ظاهراً من حولهما ثمّ يعود، فتأخذ أقرب الحلقات إليهما هيئة قلب، ذهبيّ من جهته وورديّ من جهتها، وتمضي فيه بلا نهاية. ولا يمكن أن تُنزع منها واحدةٌ عن الباقي. وفي الآخر تستقرّ فيه قلوبٌ بيضاء صغيرة: حرف M وحرف S.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05040d",
  colorScheme: "dark",
};

export default function HeartsV89Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v89: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
