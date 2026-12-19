import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v33.css";

// The two letters inside the giant heart.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv33-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "ليلٌ فوق ماءٍ ساكن، وعلى الشاطئ البعيد قناديلُ قليلة. يصعد سهمٌ ذهبيٌّ وحده فينفتح ثمّ ينطفئ، ويصعد سهمٌ ورديٌّ وحده فينفتح ثمّ ينطفئ. ثمّ يصعدان معًا يلتفّ أحدهما حول الآخر، وينفتحان قلبًا واحدًا: نصفُه ذهبيٌّ ونصفُه ورديّ، وشرارُه لا يسقط. تمتلئ السماء بالألعاب الناريّة، وحين تهدأ يبقى القلبُ مكانه فوق الماء الذي يعكسه… النقطة العشرون على حافّة القلب الكبير.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05040d",
  colorScheme: "dark",
};

export default function HeartsV33Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v33: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
