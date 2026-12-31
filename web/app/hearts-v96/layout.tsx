import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v96.css";

// The two letters inside the giant heart.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv96-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "في الليل تطفو عوالم هي كرات صوف، وبعيداً يلمع ضوءٌ ورديّ صغير. ينطلق ضوءٌ ذهبيّ ومعه الخيط، وغرزةً بعد غرزة يحيك العالم الذي يمرّ به: حقولٌ ونهر، وبيوتٌ وتلال، وخلفها السماء بقمرها ونجومها. ومن كلّ كرةٍ خيطٌ يمضي إلى البساط الواحد. وحين يصير معها لا تنقصه غرزة. عندها يجتمع البساط بكلّ ما فيه ويلتفّ على نفسه، فيصير قلباً واحداً دافئاً، صوفه ذهبيّ من جهته وورديّ من جهتها. ويأتي الصباح. وفي الآخر تستقرّ عليه قلوبٌ بيضاء صغيرة: حرف M وحرف S.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05040d",
  colorScheme: "dark",
};

export default function HeartsV96Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v96: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
