import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v84.css";

// The two letters inside the giant heart.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv84-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "مكانٌ عالٍ في الليل بلا ريح، تقف فيه مئاتُ المراوح الورقيّة على عيدانٍ طويلة، كبيرةً وصغيرة، شاحبةً رماديّة، ولا تدور منها واحدة. في الوسط ينتظر ضوءٌ ورديّ. يأتي ضوءٌ ذهبيّ بينها، وحيث يمضي تمضي الريح معه: تدور قليلاً ثمّ تسكن من خلفه، ويذهب إليها مباشرةً. وحين يصير معها تكون الريح قد أتت لتبقى: تأخذ المراوح ألوانها وتجتمع حول الاثنين باقةً على هيئة قلب، مربوطةً بشريط، وتدور كلّها، ذهبيّةً من جهته وورديّةً من جهتها، ويطلع صباحٌ أزرق بغيومٍ بيضاء. ولا تتوقّف أبداً. وفي الآخر تستقرّ أمامها قلوبٌ بيضاء صغيرة: حرف M وحرف S.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05040d",
  colorScheme: "dark",
};

export default function HeartsV84Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v84: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
