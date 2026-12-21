import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v40.css";

// The two letters inside the giant heart.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv40-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "غرفةٌ من حجرٍ في الليل، وفي أعلى جدارها فتحةٌ مستديرةٌ لا زجاج فيها، يدخل منها ضوء القمر عمودًا إلى الأرض، وعلى الأرض قطعُ زجاجٍ ملوّنٍ متناثرة. قطعةٌ ذهبيّةٌ على هيئة نصف قلبٍ تدخل وحدها في الضوء فتضيء وترمي لونها على الأرض. وقطعةٌ ورديّةٌ وحدها تفعل مثلها من الجانب الآخر. تصعدان في الضوء معًا، تدور كلٌّ منهما حول الأخرى، وتستقرّان متجاورتين في وسط الفتحة: قلبٌ صغير. ثمّ تصعد القطع الأخرى من الأرض خلفهما، الذهبيّة من جانبٍ والورديّة من الآخر، وتنغلق النافذة حولهما قطعةً قطعة. ثمّ تشرق الشمس من خلفها: يتوهّج الزجاج، ويتلوّن عمود الضوء، ويظهر في النافذة قلبٌ نصفه ذهبيٌّ ونصفه ورديّ، فيه حرف M وحرف S، وعلى الأرض القلب نفسه مرسومًا بالضوء… النقطة السابعة والعشرون على حافّة القلب الكبير.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05040d",
  colorScheme: "dark",
};

export default function HeartsV40Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v40: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
