import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v57.css";

// The two letters inside the giant heart.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv57-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "رملٌ عارٍ في ضوء النهار يُرى من فوق، عليه نوى تمرٍ كثير. يمرّ ضوءٌ فوقها من واحدةٍ إلى أخرى ثمّ يستقرّ على واحدة: المختارة. وبعيدًا تنبع في الرمل عينُ ماءٍ صافٍ وتبقى في مكانها. ثمّ تنطلق النواة المختارة فوق الرمل والضوء معها، وتمضي إلى العين مباشرةً. وعندها تصير نخلةً قائمة، ظلّها على الماء. ثمّ يجري الماء: ينزل ويدور بذراعين يلتقيان في الأعلى، فطريقه قلب. ثمّ يخضرّ داخله وتتفتّح الأزهار، ذهبيّةٌ من جانبٍ وورديّةٌ من جانب، وتنزل حمامتان بيضاوان وتستقرّان عند العين، واحدةٌ من كلّ جانب. وأخيرًا تتفتّح أزهارٌ بيضاء صغيرة: حرف M وحرف S… النقطة الرابعة والأربعون على حافّة القلب الكبير.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05040d",
  colorScheme: "dark",
};

export default function HeartsV57Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v57: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
