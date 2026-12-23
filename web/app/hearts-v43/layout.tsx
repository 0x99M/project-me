import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v43.css";

// The two letters inside the giant heart.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv43-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "طاولةٌ خشبيّةٌ في ضوء النهار وعليها حوضٌ من الماء نُثرت على سطحه بقعٌ باهتةٌ من الألوان، وخلفه وعاءان صغيران من الطلاء، ذهبيٌّ وورديّ، في كلٍّ منهما فرشاة. تأتي الفرشاة الذهبيّة فوق الماء وتُسقط قطرةً فتنتشر دائرةً وحدها. وتفعل الفرشاة الورديّة مثلها وحدها على مسافة. ثمّ تتناوبان، قطرةً بعد قطرة، فتسري الحلقات على الماء وتكبر الدائرتان وتتزاحمان حتّى تتلامسا وتلتحما: دائرةٌ واحدة، نصفها ذهبيٌّ ونصفها ورديّ. ثمّ تنقلب الفرشاتان وتضعان طرفَي عصويهما جنبًا إلى جنبٍ في أعلى الدائرة وتسحبان معًا عبر وسطها إلى أسفل، فإذا الدائرة قلب. وتسقط قطراتٌ دقيقةٌ باهتةٌ فتكتب حرف M وحرف S… النقطة الثلاثون على حافّة القلب الكبير.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05040d",
  colorScheme: "dark",
};

export default function HeartsV43Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v43: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
