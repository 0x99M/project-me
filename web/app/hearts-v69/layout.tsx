import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v69.css";

// The two letters inside the giant heart.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv69-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "حديقةُ قصرٍ نائمة تحت القمر: قناةٌ طويلة من ماءٍ ساكن بين البلاط والأسيجة وأشجار السرو، وفي آخرها، وسط بركةٍ مستديرة، حوضٌ من رخام ينتظر فيه ضوءٌ ورديّ. من أوّل القناة يأتي ضوءٌ ذهبيّ فوق الماء، مباشرةً إليها، وتنهض أقواسٌ رفيعة من الماء على جانبَي طريقه. وحين يصير عندها تستيقظ النافورة الكبيرة: يطلع من الحوض خيطُ ماءٍ بجانب خيط، ذهبيّةٌ من جهته وورديّةٌ من جهتها، وتُضيء نوافذ القصر وتتفتّح الورود. ويصعد جدولان على الحافّة، جدوله وجدولها، فيلتقيان في الأعلى وينزلان معًا، فإذا ماء النافورة قلبٌ ينعكس في البركة والقناة. وفي الآخر تستقرّ في الماء قلوبٌ بيضاء صغيرة من ضوء: حرف M وحرف S.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05040d",
  colorScheme: "dark",
};

export default function HeartsV69Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v69: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
