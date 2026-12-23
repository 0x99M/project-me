import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v50.css";

// The two letters inside the giant heart.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv50-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "نافذةٌ في المساء يكسوها البخار، وخلفها أضواء مدينةٍ دوائرُ ناعمة، ذهبيّةٌ في جانبٍ وورديّةٌ في جانب. تنزل على الزجاج قطرةٌ تحمل الضوء الذهبيّ وحدها، تقف وتمضي، وأثرها الصافي يعود فيغشاه البخار خلفها. ثمّ تنزل قطرةٌ تحمل الضوء الورديّ وحدها في الجانب الآخر. ثمّ تكبر قطرتان في أعلى الزجاج، ذهبيّةٌ وورديّة، وتُفلت كلٌّ منهما حبّةً صغيرة، فتجري الحبّتان إلى الداخل نزولًا وتلتقيان: حبّةٌ واحدةٌ من الضوءين. ثمّ تنطلق القطرتان الكبيرتان نزولًا، إلى الخارج ثمّ استدارةً ثمّ إلى الداخل، وتلتقيان في الأسفل: قطرةٌ واحدة، ذهبيّةٌ في نصفٍ وورديّةٌ في نصف. والخطوط الصافية التي تركتاها في البخار قلب، تلمع أضواء المدينة من خلاله، وينجلي البخار في كلّ نصفٍ كأنّ إصبعًا كتب: حرف M وحرف S… النقطة السابعة والثلاثون على حافّة القلب الكبير.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05040d",
  colorScheme: "dark",
};

export default function HeartsV50Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v50: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
