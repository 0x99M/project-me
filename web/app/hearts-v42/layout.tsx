import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v42.css";

// The two letters inside the giant heart.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv42-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "ليلةٌ قطبيّةٌ فوق بحيرةٍ متجمّدة: نجومٌ وجبالٌ يكسوها الثلج وأشجار تنّوبٍ على الشاطئ البعيد، وكلّ ذلك منعكسٌ في الجليد الداكن. شريطٌ ذهبيٌّ من الضوء يستيقظ في جانبٍ من السماء ويتموّج هناك وحده. وشريطٌ ورديٌّ يستيقظ وحده في الجانب الآخر. ثمّ يميل كلٌّ منهما نحو الآخر عبر الليل حتّى يتلامس طرفاهما، فيلمع موضع اللقاء وتسري موجةٌ من النور فيهما معًا: قوسٌ واحدٌ من طرف السماء إلى طرفها. ثمّ ينحني القوس: ينخفض وسطه ويرتفع طرفاه ويلتقيان، فإذا الشريطان قلبٌ واحد، نصفه ذهبيٌّ ونصفه ورديّ. وتهبط نجومٌ من أعلى السماء إلى داخل القلب فتكتب حرف M وحرف S، ويأخذ الثلج والجليد من لونيهما، ويظهر القلب كلّه مرّةً أخرى في البحيرة… النقطة التاسعة والعشرون على حافّة القلب الكبير.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05040d",
  colorScheme: "dark",
};

export default function HeartsV42Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v42: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
