import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v38.css";

// The two letters inside the giant heart.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv38-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "بيتٌ صغيرٌ بسقفٍ أحمرَ في مرجٍ عند الفجر، وطريقٌ من ترابٍ يمرّ ببابه. فانوسان معلّقان أمام الباب، ذهبيٌّ وورديّ. يخرج الذهبيّ وحده على الطريق، وعلى جانبه مصابيحُ مطفأة؛ يمدّ ناره إلى كلّ واحدٍ منها فيشتعل، وفي كلّ مرّةٍ تصغر شعلته هو. تهبّ الريح، ثمّ تغيم السماء وينزل المطر، وهو يمضي منخفضًا وزجاجه مسودّ. يأتي الليل فيعود إلى البيت جمرةً صغيرة، والورديّ ما زال مشتعلًا عند الباب والنوافذ مضاءة. يتعلّق بجانبه، فيميل الورديّ حتّى يلامسه: تعود شعلته أعلى ممّا كانت في الصباح ويزول السواد عن زجاجه. ثمّ ترتفع العين: الطريق الذي مشاه قلب، والبيت في رأسه، مصابيحه ذهبيّةٌ من جانبٍ وورديّةٌ من الآخر، وأضواءٌ على العشب تكتب حرف M وحرف S… النقطة الخامسة والعشرون على حافّة القلب الكبير.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05040d",
  colorScheme: "dark",
};

export default function HeartsV38Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v38: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
