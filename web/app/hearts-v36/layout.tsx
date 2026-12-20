import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v36.css";

// The two letters inside the giant heart.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv36-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "ساحةٌ مرصوفةٌ في الليل تحت المطر، حولها مصابيحُ الشارع، وحجارتها المبتلّة تعكس الضوء. لا أحد هناك: مظلّةٌ ذهبيّةٌ تعبرها وحدها، طافيةً فوق الحجارة قليلًا، ثمّ مظلّةٌ ورديّةٌ وحدها من جهةٍ أخرى. تلتقيان في الوسط وتميل كلٌّ منهما إلى الأخرى حتّى تتلامسا، ثمّ تدوران إحداهما حول الأخرى على مهل، رقصةً تحت المطر. تأتي من العتمة مظلّاتٌ أخرى، ذهبيّةٌ وورديّة، واحدةً بعد واحدة، وتجتمع حولهما، وترتفع العين حتّى تنظر إلى الساحة من فوق: المظلّات قلب، نصفه ذهبيّ ونصفه ورديّ. قطراتٌ من ضوءٍ على الحجارة تكتب حرف M وحرف S، ومع كلّ نبضةٍ تسري على الساحة المبتلّة حلقةٌ من نور… النقطة الثالثة والعشرون على حافّة القلب الكبير.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05040d",
  colorScheme: "dark",
};

export default function HeartsV36Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v36: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
