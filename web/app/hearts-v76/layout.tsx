import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v76.css";

// The two letters inside the giant heart.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv76-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "أرضٌ واسعة جافّة في الليل، غابت عنها أنهارها كلّها، ومجاريها الفارغة تمتدّ من الجبال البعيدة إلى وادٍ عظيمٍ خالٍ، وعلى قاعه ينتظر ضوءٌ ورديّ. ينزل ضوءٌ ذهبيّ في مجرى جافّ إليها مباشرةً، فوق الحافّة ثم إلى القاع. وحين يصير معها يجري منهما النور في شقوق الأرض، ويصعد الجروف، ويمضي في كلّ مجرى نحو الجبال، فتعود الأنهار من كلّ جانب، وتخضرّ الأرض إلى جانبها، وتنصبّ في الوادي من حوله. ويمتلئ الوادي وتُزهر الأشجار، ذهبيّةً من جهته وورديّةً من جهتها، وتدور الطيور البيضاء في الرذاذ: فإذا المكان الذي تجري إليه الأنهار كلّها قلب. وفي الآخر تستقرّ على الماء قلوبٌ بيضاء صغيرة: حرف M وحرف S.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05040d",
  colorScheme: "dark",
};

export default function HeartsV76Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v76: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
