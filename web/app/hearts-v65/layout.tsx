import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v65.css";

// The two letters inside the giant heart.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv65-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "تلّةٌ من مدرّجات الأرزّ قبل الفجر، جافّةٌ رماديّة، لا ماء فيها، وحولها حزامٌ من الغيم في منتصفها. في قمّتها نورٌ ورديّ ينتظر عند النبع الجافّ. من سفح التلّة يصعد نورٌ ذهبيّ، مباشرةً إليها، مدرّجًا بعد مدرّج، يعبر الغيم، وتضيء القناديل الصغيرة على جانبَي طريقه. وحين يجتمعان يجود النبع بالماء: يملأ المدرّج الأعلى ثمّ ينحدر من مدرّجٍ إلى الذي تحته، وكلّ مدرّجٍ مرآةٌ للسماء والشمس تشرق، ذهبيّةٌ من جهةٍ وورديّةٌ من الأخرى، وتخضرّ الحوافّ وينبت الأرزّ صفوفًا ويصحو النخيل والغابة وتأتي الطيور البيضاء. ثمّ يبتعد المشهد: المدرّجات من فوق قلبٌ داخل قلب. وفي الآخر تتفتّح على الماء زهرات لوتس بيضاء: حرف M وحرف S.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05040d",
  colorScheme: "dark",
};

export default function HeartsV65Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v65: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
