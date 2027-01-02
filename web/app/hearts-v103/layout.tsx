import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v103.css";

// The two letters inside the giant heart.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv103-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "عالمٌ نائم تحت الثلج، وفي أعمق مكانٍ فيه ضوءٌ ورديّ صغير. ينزل إليها ضوءٌ ذهبيّ عبر كلّ ما صُنع منه العالم: الثلج والجذور، وصخرٌ قديم فيه أصداف، وكهوفٌ فيها ماءٌ ساكن، وغرفٌ من بلّور، وصخرٌ فيه ذهب، ثمّ النار الهادئة. وفي الوسط تماماً يجدها، ومن هناك يصحو العالم كلّه: يلمع البلّور ويضيء الماء وتزهر الأشجار. وحين يُرى كاملاً فإذا العالم قلب، وهما في قلبه. وفي الآخر تستقرّ عليه قلوبٌ بيضاء صغيرة: حرف M وحرف S.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05040d",
  colorScheme: "dark",
};

export default function HeartsV103Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v103: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
