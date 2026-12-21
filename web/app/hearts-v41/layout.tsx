import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v41.css";

// The two letters inside the giant heart.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv41-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "تلّةٌ خضراء عند الفجر. شتلةٌ ذهبيّةٌ تطلع من العشب وحدها وتكبر، وعلى رأسها وريقاتٌ ذهبيّة. وشتلةٌ ورديّةٌ تطلع وحدها غير بعيدٍ عنها، وعلى رأسها زهراتٌ ورديّة. ثمّ تميل كلٌّ منهما نحو الأخرى حتّى يتلامس رأساهما، فتلتفّان إحداهما حول الأخرى صاعدتين كالحبل المجدول، وفوق الالتفاف تمدّ كلٌّ منهما أغصانها إلى جهتها. تتفتّح الأوراق على الأغصان: ورقٌ ذهبيٌّ على هذه وزهرٌ ورديٌّ على تلك، فإذا التاجان معًا قلبٌ واحد، نصفه ذهبيٌّ ونصفه ورديّ. ويتفتّح في القلب زهرٌ أبيض على هيئة حرف M وحرف S، وتنتشر أزهارٌ صغيرةٌ في العشب عند قدمَي الشجرتين، وينتهي النهار ذهبيًّا والشمس منخفضةٌ خلف التاج… النقطة الثامنة والعشرون على حافّة القلب الكبير.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05040d",
  colorScheme: "dark",
};

export default function HeartsV41Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v41: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
