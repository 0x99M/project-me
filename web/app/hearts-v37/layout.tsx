import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v37.css";

// The two letters inside the giant heart.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv37-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "لعبةُ كُراتٍ من خشبٍ فاتحٍ على طاولةٍ آخرَ النهار: مجريان طويلان ينزلان من بعيد، واحدٌ على كلّ جانبٍ من لوحٍ مستدير، ثمّ ينعطفان تحته ويتقاطعان. كرةٌ زجاجيّةٌ ذهبيّةٌ تتدحرج في أحدهما وحدها، ثمّ كرةٌ ورديّةٌ في الآخر وحدها. تعبر كلٌّ منهما إلى الجانب الآخر من اللوح وتصعد في أخدودٍ هناك، فتستقرّ الذهبيّة في أعلاه وتأتي الورديّة فتلامسها. ثمّ تنحدر وراءهما كراتٌ أخرى مسرعة، ذهبيّةٌ من مجرًى وورديّةٌ من الآخر، وتصطفّ خلفهما كرةً إلى كرة، وترتفع العين حتّى تنظر إلى اللوح من فوق: الأخدود قلب، نصفه ذهبيّ ونصفه ورديّ. خرزاتٌ صغيرةٌ من زجاجٍ تسقط عليه وتكتب حرف M وحرف S، ويخبو النهار فيضيء الزجاج من داخله، ومع كلّ نبضةٍ تسري في القلب موجةٌ من نور… النقطة الرابعة والعشرون على حافّة القلب الكبير.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05040d",
  colorScheme: "dark",
};

export default function HeartsV37Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v37: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
