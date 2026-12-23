import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v47.css";

// The two letters inside the giant heart.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv47-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "بركةٌ صافيةٌ في ضوء النهار تُرى من فوق: حجارةٌ مستديرةٌ في قاعها، وشِباكٌ من الضوء تتحرّك فوقها، وأوراق زنبق الماء مبسوطةٌ على سطحها وعلى كثيرٍ منها برعمٌ مغلق. تأتي سمكة كوي ذهبيّةٌ وتسبح في منحنياتها الهادئة وحدها، وظلّها تحتها على الحجارة. ثمّ تأتي سمكة كوي ورديّةٌ في الجانب الآخر وتسبح وحدها. تلتفت كلٌّ منهما إلى الأخرى فتلتقيان وتدوران، رأسًا إلى ذيل. ثمّ تفترقان في الأعلى وتسبحان معًا على جانبَي البركة نزولًا، وخلف كلٍّ منهما تتفتّح البراعم: زنابقُ صفراءُ خلف الذهبيّة وزنابقُ ورديّةٌ خلف الورديّة، فإذا الزنابق قلب. وتلتقيان من جديدٍ عند طرفه وتمضيان تدوران في داخله، وتنساق بتلاتٌ شاحبةٌ على الماء فتكتب حرف M وحرف S… النقطة الرابعة والثلاثون على حافّة القلب الكبير.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05040d",
  colorScheme: "dark",
};

export default function HeartsV47Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v47: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
