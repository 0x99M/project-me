import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v34.css";

// The two letters inside the giant heart.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv34-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "قبل الشروق، فوق بحرٍ من الغيم تطلّ منه تلالٌ بعيدة. يخرج من الغيم منطادٌ ذهبيٌّ وحده وعليه حرف M، ونارُه تضيئه من الداخل، ثمّ يخرج بعيدًا عنه منطادٌ ورديٌّ وحده وعليه حرف S. تجمعهما الريح جنبًا إلى جنب، وتشرق الشمس بينهما. يصعدان معًا، ومن الغيم تصعد حولهما مناطيدُ صغيرة، ذهبيّةٌ عن اليسار وورديّةٌ عن اليمين، حتّى تصير قلبًا واحدًا هما في وسطه، والشمس عند رأسه، وتتوهّج نيرانُها كلُّها مع كلّ نبضة… النقطة الحادية والعشرون على حافّة القلب الكبير.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05040d",
  colorScheme: "dark",
};

export default function HeartsV34Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v34: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
