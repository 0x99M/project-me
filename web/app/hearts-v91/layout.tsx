import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v91.css";

// The two letters inside the giant heart.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv91-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "العالم كلّه ورقةٌ واحدة، زرقاء كالليل، مطويّةٌ جبالاً. يمضي ضوءٌ ذهبيّ فوقها إلى ضوءٍ ورديّ، فتنبسط الجبال حيث يمرّ، وتتفتّح أوراقٌ صغيرة في الهواء نجوماً. وحين يصير معها ترتفع الورقة كلّها وتنطوي حولهما، لا تُقصّ في أيّ موضع، بل تُطوى فقط، فيلتقي طرفاها البعيدان جنباً إلى جنب بعد أن كان العالم كلّه بينهما. ويظهر وجهها الآخر الذي لم يره أحد: قلبٌ كبير، ذهبيّ من جهته وورديّ من جهتها. وفي الآخر تستقرّ عليه قلوبٌ بيضاء صغيرة: حرف M وحرف S.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05040d",
  colorScheme: "dark",
};

export default function HeartsV91Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v91: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
