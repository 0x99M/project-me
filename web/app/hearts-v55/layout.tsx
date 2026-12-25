import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v55.css";

// The two letters inside the giant heart.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv55-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "مرجٌ في الليل يُرى من فوق: عشبٌ داكنٌ وبضعُ زهراتٍ شاحبةٍ مغلقةٍ للّيل. تطير يراعةٌ ضوؤها ذهبيٌّ من جانبٍ وحدها، تومض على إيقاعها، ثمّ تستقرّ. ثمّ يراعةٌ ضوؤها ورديٌّ وحدها من الجانب الآخر، على إيقاعٍ آخر. ثمّ تومض الذهبيّة فتجيبها الورديّة، مرّةً بعد مرّة، وتطيران إحداهما إلى الأخرى وتلتقيان في الوسط، فتومضان معًا. ثمّ يستيقظ العشب: أضواءٌ صغيرةٌ في كلّ مكان، ذهبيّةٌ من جانبٍ وورديّةٌ من جانب، كلٌّ على إيقاعه، ترتفع وتجتمع حولهما: قلبٌ من اليراعات. ثمّ تتّفق واحدةً بعد واحدة حتّى يومض القلب كلّه معًا ويبقى مضيئًا. وأخيرًا تضيء فيه أضواءٌ صغيرةٌ ساكنة: حرف M وحرف S… النقطة الثانية والأربعون على حافّة القلب الكبير.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05040d",
  colorScheme: "dark",
};

export default function HeartsV55Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v55: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
