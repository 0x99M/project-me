import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v102.css";

// The two letters inside the giant heart.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv102-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "ظلمةٌ عظيمة في وسط الليل، وهي وراءها. لا يمرّ الضوء من خلالها بل من حولها، فلا يُرى منها إلّا حلقةٌ رقيقة من نورٍ ورديّ. يمضي إليها ضوءٌ ذهبيّ فوق الغبار المضيء، ويدور حول حافّة الظلمة إلى ما وراءها، وهناك يصير نوره ونورها حلقةً واحدة، نصفها ذهبيّ ونصفها ورديّ. ثمّ تصير الحلقة قلباً، وتنفتح الظلمة فإذا هي باب، وفيه صباحٌ وجبالٌ وماء. وفي الآخر تستقرّ عليه قلوبٌ بيضاء صغيرة: حرف M وحرف S.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05040d",
  colorScheme: "dark",
};

export default function HeartsV102Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v102: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
