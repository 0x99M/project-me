import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v46.css";

// The two letters inside the giant heart.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv46-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "طاولةٌ من حجرٍ داكنٍ في إطارٍ خشبيٍّ تحت مصباحٍ دافئ، وفوقها قمعان نحاسيّان معلّقان بخيطين طويلين، في أحدهما رملٌ ذهبيٌّ وفي الآخر رملٌ ورديّ. يتأرجح القمع الذهبيّ فوق الحجر ويبدأ رمله بالانسياب: حلقةً فوق حلقة، كلٌّ منها مائلةٌ قليلًا عن سابقتها، فيرسم زهرةً من الرمل الذهبيّ، وحده. ثمّ يرسم القمع الورديّ زهرته في جانبه، وحده. يتوقّف الرمل، ويتأرجح القمعان أحدهما نحو الآخر حتّى يتلامسا فوق الطاولة، ثمّ يمضيان معًا جنبًا إلى جنب: نزولًا على الجانبين وصعودًا في الوسط، ثلاث مرّات، كلّ مرّةٍ أصغر قليلًا. فإذا ما رسماه قلبٌ من الرمل، نصفه ذهبيٌّ ونصفه ورديّ، وفي كلّ نصفٍ زهرة. وتسقط حبّاتٌ شاحبةٌ في قلب الزهرتين فتكتب حرف M وحرف S… النقطة الثالثة والثلاثون على حافّة القلب الكبير.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05040d",
  colorScheme: "dark",
};

export default function HeartsV46Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v46: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
