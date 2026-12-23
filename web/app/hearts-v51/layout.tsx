import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v51.css";

// The two letters inside the giant heart.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv51-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "ورقةٌ بيضاء عليها خطّان بقلم التلوين، ذهبيٌّ وورديّ، يلتفّ كلٌّ منهما دائرةً صغيرةً إلى جانب الآخر: البيت. ثمّ يخرج الخطّ الذهبيّ إلى الحياة: هادئًا في أوّله، قوسًا طويلًا سهلًا، ثمّ يضطرب ويلتفّ ويقطع نفسه، وكلّما ابتعد ازداد فوضى، حتّى يصير عقدةً متشابكةً تملأ الصفحة. ثمّ يعود إلى الورديّ ويسكن إلى جانبه. فيمتدّ الخطّ الورديّ من دائرته ويلمس طرفه، ومن تلك اللمسة صعودًا تنحلّ الفوضى: يجد كلّ جزءٍ من خطّه مكانه، ويرسم خطّها إلى جانبه مثله، فإذا الفوضى قلبٌ حافّته دانتيلا وداخله أزهار، ذهبيٌّ في نصفه وورديٌّ في نصفها، وفيه حرف M وحرف S… النقطة الثامنة والثلاثون على حافّة القلب الكبير.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05040d",
  colorScheme: "dark",
};

export default function HeartsV51Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v51: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
