import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v93.css";

// The two letters inside the giant heart.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv93-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "في الليل، فوق ماءٍ ساكن، سبع حلقاتٍ عظيمة من الزجاج الملوّن، متباعدة، لا يعرف أحدٌ ما هي. وخلف آخرها ينتظر ضوءٌ ورديّ. يمضي إليها ضوءٌ ذهبيّ من خلالها كلّها، واحدةً بعد واحدة، وكلّ حلقةٍ يعبرها تضيء وتدور. وحين يصير معها تنزلق الحلقات بعضها في بعض: كانت نافذةً واحدة طوال الوقت، ذهبه من جهة ووردها من جهة، ولكلّ عالمٍ كان يطفو حولها مكانٌ فيها. ثمّ تنحني النافذة فتصير قلباً، ويدخل الصباح من خلاله. وفي الآخر تستقرّ عليه قلوبٌ بيضاء صغيرة: حرف M وحرف S.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05040d",
  colorScheme: "dark",
};

export default function HeartsV93Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v93: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
