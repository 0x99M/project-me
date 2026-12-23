import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v49.css";

// The two letters inside the giant heart.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv49-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "قرصُ عسلٍ في ضوءٍ دافئ، كلُّ خليّةٍ فيه شمعٌ فارغٌ عميق. تطير نحلةٌ ذهبيّةٌ فوق القرص وتجول وحدها. ثمّ تأتي نحلةٌ ورديّةٌ من الجانب الآخر وتجول وحدها. تلتفت كلٌّ منهما إلى الأخرى، فتحطّان في الوسط وتطويان أجنحتهما وترقصان على القرص، كلٌّ منهما تتمايل في جانبها. ثمّ تتّسع رقصتهما ويأتي نحلٌ آخر خلفهما، ذهبيٌّ في جانبٍ وورديٌّ في جانب، وحيثما مرّوا امتلأت الخلايا: عسلٌ كهرمانيٌّ في نصفٍ وعسلٌ ورديٌّ في نصف، يتداخلان عند ملتقاهما، فإذا الخلايا الممتلئة قلب. يعود النحل إلى بيته وتبقى الاثنتان في وسط القلب، ويُمَدّ شمعٌ شاحبٌ فوق الخلايا: حرف M في النصف الذهبيّ وحرف S في النصف الورديّ… النقطة السادسة والثلاثون على حافّة القلب الكبير.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05040d",
  colorScheme: "dark",
};

export default function HeartsV49Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v49: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
