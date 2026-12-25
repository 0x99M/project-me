import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v56.css";

// The two letters inside the giant heart.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv56-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "حوضُ حديقةٍ في ضوء النهار يُرى من فوق: ترابٌ داكنٌ فُرش عليه القشّ. تطلع نبتةُ فراولةٍ من جانبٍ وحدها: تنبسط أوراقها وتتفتّح زهرةٌ واحدةٌ بيضاء قلبُها ذهبيّ. ثمّ نبتةٌ من الجانب الآخر وحدها، زهرتها ورديّة. ثمّ تمدّ كلٌّ منهما سيقانها الزاحفة نحو الأخرى، إلى الأسفل وإلى الأعلى. تلتقي السفليّتان أوّلًا، وتدور العلويّتان وتلتقيان في الأعلى: الطريق الذي نمتا فيه قلب. ثمّ تخرج الأوراق على طوله، ثمّ الأزهار، ذهبيّةُ القلب من جانبٍ وورديّةٌ من جانب؛ وحيث تسقط الأزهار تكبر الثمار، خضراء ثمّ شاحبة ثمّ حمراء. وأخيرًا تصير زهرتا النبتتين أكبرَ ثمرتين، وتتفتّح في القلب أزهارٌ بيضاء صغيرة: حرف M وحرف S… النقطة الثالثة والأربعون على حافّة القلب الكبير.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05040d",
  colorScheme: "dark",
};

export default function HeartsV56Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v56: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
