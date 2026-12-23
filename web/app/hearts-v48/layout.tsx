import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v48.css";

// The two letters inside the giant heart.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv48-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "طاولةٌ من خشبٍ تحت مصباحٍ دافئ، وعليها قطعُ أحجيةٍ مبعثرة، وجوهها إلى الأعلى وكلٌّ منها مُدارةٌ إلى جهة. ترتفع قطعةٌ ذهبيّةٌ وتجول فوق الطاولة وحدها ثمّ توضع. ثمّ ترتفع قطعةٌ ورديّةٌ وتجول وحدها وتوضع غير بعيد. ترتفع الاثنتان من جديد، وتستديران إلى الجهة نفسها، وتتجاوران وتنزلان معًا، نتوءُ هذه في فراغ تلك: لقد تطابقتا. ثمّ تأتي القطع الأخرى، واحدةً بعد أخرى، الأقرب أوّلًا، وكلٌّ منها تدور وهي آتيةٌ وتأخذ مكانها، فإذا الأحجية قلب، ذهبيٌّ في نصفٍ وورديٌّ في نصف. ويظهر في صورتها طلاءٌ شاحب: حرف M في النصف الذهبيّ وحرف S في النصف الورديّ… النقطة الخامسة والثلاثون على حافّة القلب الكبير.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05040d",
  colorScheme: "dark",
};

export default function HeartsV48Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v48: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
