import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v77.css";

// The two letters inside the giant heart.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv77-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "ظلامٌ خالٍ، ومجرّتان بعيدتان إحداهما عن الأخرى، في وسط كلٍّ منهما قلبٌ من نور. تنطلق الذهبيّة وحدها، وتمرّ بعوالم عارية تأخذ من ضوئها، ماضيةً إلى الورديّة مباشرةً. وحين تصير معها تدوران مرّةً إحداهما حول الأخرى، وتمتدّ أذرعهما جسرًا من النجوم، ثم تُطلَق النجوم كلّها، فتجد كلّ نجمةٍ مكانها بين الأخريات. وتخرج منهما حلقةٌ من نور، فتتلوّن العوالم، وتضيء المجرّات البعيدة، وتعبر المذنّبات. وما صارتا إليه معًا مجرّةٌ واحدة: قلبٌ يدور على مهل، ذهبيٌّ من جهته وورديٌّ من جهتها. وفي الآخر تستقرّ أمامه قلوبٌ بيضاء صغيرة: حرف M وحرف S.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05040d",
  colorScheme: "dark",
};

export default function HeartsV77Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v77: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
