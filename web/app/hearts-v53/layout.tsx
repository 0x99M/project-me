import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v53.css";

// The two letters inside the giant heart.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv53-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "لوحةُ دارةٍ إلكترونيّةٍ خضراء داكنة تُرى من فوق، مساراتها النحاسيّة نائمة. تدخل نبضةُ ضوءٍ ذهبيّةٌ على مسارٍ وحدها، تنعطف مع زواياه، وتقف عند مصباحٍ صغيرٍ فيضيء. ثمّ نبضةٌ ورديّةٌ وحدها من الجانب الآخر. ثمّ تمضيان وتلتقيان تحت الوسط، وتصعدان معًا، الذهبيّة من جانبٍ والورديّة من جانب، وكلّ مصباحٍ صغيرٍ تمرّان به يضيء: المسار قلب. ثمّ تنزلان إلى وسطه فيضيء مصباحان مستديران جنبًا إلى جنب. وأخيرًا تضيء فيه نقاطٌ صغيرة: حرف M وحرف S… النقطة الأربعون على حافّة القلب الكبير.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05040d",
  colorScheme: "dark",
};

export default function HeartsV53Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v53: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
