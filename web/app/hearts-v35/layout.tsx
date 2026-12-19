import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v35.css";

// The two letters inside the giant heart.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv35-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "سكّةُ حديدٍ صغيرةٌ في مرجٍ آخرَ النهار. يجري قطارٌ ذهبيٌّ وحده على خطٍّ مزدوج وينفث دخانه، ثمّ قطارٌ ورديٌّ وحده، خلفه على السكّة الأخرى. يلحق به الورديّ، ومنذ يتحاذيان يسيران جنبًا إلى جنب ويصعد دخانهما قلوبًا صغيرة. يميل النهار إلى الغسق، فتضيء المصابيح على طول الخطّ واحدًا بعد واحد، ذهبيّةً على جانبٍ وورديّةً على الآخر، وترتفع العين: الخطّ الذي كانا يسيران عليه منذ البداية قلب. أضواءٌ على العشب تكتب فيه حرف M وحرف S، ويمضيان حوله معًا… النقطة الثانية والعشرون على حافّة القلب الكبير.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05040d",
  colorScheme: "dark",
};

export default function HeartsV35Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v35: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
