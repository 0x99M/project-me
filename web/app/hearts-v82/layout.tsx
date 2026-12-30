import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v82.css";

// The two letters inside the giant heart.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv82-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "آلةٌ عظيمةٌ من النحاس تحاكي السماء معلّقةٌ بين النجوم: حلقاتٌ داخل حلقات وعجلاتٌ مسنّنة وكواكبُ تركب الحلقات. لقد توقّفت، فنحاسها مظلم وكواكبها رماديّة. وفي وسطها، حيث ينبغي أن تكون شمسها، ينتظر ضوءٌ ورديّ. يأتي ضوءٌ ذهبيّ من بعيد، يمرّ بالكواكب الساكنة ويدور بين الحلقات إليها مباشرةً. وحين يصير معها تعود للآلة شمسها: تدور العجلات، وتنثني كلّ حلقةٍ مستديرةٍ لتصير قلباً، وتأخذ الكواكب ألوانها وتدور. ولا تتوقّف أبداً، ذهبيّةٌ من جهته وورديّةٌ من جهتها، ويمتلئ الظلام خلفها بالنور. وفي الآخر تستقرّ أمامها قلوبٌ بيضاء صغيرة: حرف M وحرف S.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05040d",
  colorScheme: "dark",
};

export default function HeartsV82Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v82: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
