import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v98.css";

// The two letters inside the giant heart.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv98-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "عالمٌ مستدير أرضه آلاف الأعمدة السداسيّة، تعلو وتهبط كأنّها تتنفّس، وفي وسطه ضوءٌ ورديّ خلف أعلى الأعمدة. يمضي إليها ضوءٌ ذهبيّ، والأرض ترتفع تحته لتحمله: فوق البحر، ثمّ التلال، ثمّ بلدةٍ تضيء نوافذها. وحين يصل تنخفض الأعمدة العالية وتفتح له الطريق. وحين يصير معها تتفتّح الأرض حولهما زهرة، ثمّ تنهض كلّها قلباً من حجارةٍ مصقولة، ذهبيّاً من جهته وورديّاً من جهتها، فوق بحيرةٍ بين التلال. وفي الآخر تستقرّ عليه قلوبٌ بيضاء صغيرة: حرف M وحرف S.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05040d",
  colorScheme: "dark",
};

export default function HeartsV98Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v98: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
