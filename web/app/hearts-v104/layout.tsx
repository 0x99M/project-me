import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v104.css";

// The two letters inside the giant heart.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv104-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "وادٍ واحد فيه كلّ ساعات اليوم وكلّ فصول السنة معاً، جنباً إلى جنب، كلّ ساعةٍ في شريحةٍ منه. ينطلق ضوءٌ ذهبيّ عند فجر الربيع يبحث عنها، ويعبر كلّ الساعات: ظهيرة الصيف، ومساء الخريف وأوراقه، وليل الشتاء الطويل. وفي أعمق ساعةٍ من الليل ضوءٌ ورديّ صغير. وحين يصير معها تنفتح الساعات حولهما كالمروحة، يومٌ كامل وسنةٌ كاملة في عجلةٍ واحدة، وتقف الشموس والأقمار حولهما قلباً. وداخل القلب ساعةٌ واحدة هي ساعتهما. وفي الآخر تستقرّ في سمائه قلوبٌ بيضاء صغيرة: حرف M وحرف S.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05040d",
  colorScheme: "dark",
};

export default function HeartsV104Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v104: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
