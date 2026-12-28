import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v71.css";

// The two letters inside the giant heart.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv71-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "دربٌ طويل بين أشجارٍ عارية في الثلج، يلفّه ضبابٌ أزرق، وفي وسطه جدولٌ متجمّد، وفي آخره، حيث ينبع الجدول، ينتظر ضوءٌ ورديّ. يدخل ضوءٌ ذهبيّ وحده، مباشرةً إليها، وتصحو في الثلج أزهارٌ صغيرة بجانب طريقه. ثمّ يعودان معًا في الدرب نفسه، فتميل كلّ شجرةٍ إلى التي تقابلها وتُزهر حين يمرّان، ذهبيّةٌ من جهته وورديّةٌ من جهتها، فإذا كلّ شجرتين قلب، قلبٌ وراء قلب إلى آخر الدرب حيث تطلع الشمس. يذوب الجليد وتخضرّ الضفاف وتتساقط البتلات، وتحمل البركة أمام الدرب كلّ ذلك مرّةً ثانية. وفي الآخر تستقرّ بين الأزهار قلوبٌ بيضاء صغيرة: حرف M وحرف S.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05040d",
  colorScheme: "dark",
};

export default function HeartsV71Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v71: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
