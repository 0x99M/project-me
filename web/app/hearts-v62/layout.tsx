import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v62.css";

// The two letters inside the giant heart.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv62-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "بحرٌ بلا حياة، رماديّ كلّه: طميٌ ومرجانٌ باهت وأعشابٌ مطروحة وأسماكٌ معلّقة لا تتحرّك، ولا ضوء ينزل إليه. فيه نورٌ ذهبيّ وحيد، يمضي مباشرةً إلى نورٍ ورديّ ينتظر. ينزل النور الورديّ ويلمس قاع البحر لمسةً واحدة، ومن اللمسة تخرج موجةٌ في البحر كلّه: يصفو الماء وينزل ضوء السطح يلعب على الرمل، ويأخذ المرجان ألوانه، ذهبيًّا من جهة وورديًّا من الأخرى، وينمو فرعًا من فرع، وتقوم الأعشاب وشقائق البحر وتتمايل، وتصعد قناديل البحر وتنبض، وتسبح الأسماك أسرابًا، ويسبح الحوت، وتصعد الفقاعات. ثمّ يبتعد المنظر: للبحر شاطئٌ من ذهب وشكله قلب؛ البحر كان قلبه. وأخيرًا تضيء فوقه أنوارٌ صغيرة ترسم حرفَي M و S.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05040d",
  colorScheme: "dark",
};

export default function HeartsV62Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v62: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
