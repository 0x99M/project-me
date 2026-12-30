import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v85.css";

// The two letters inside the giant heart.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv85-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "بين النجوم والكواكب تقف بوّابةٌ مستديرة، وفيها عالمٌ آخر، وفي ذلك العالم بوّابةٌ أخرى. كلّها نائمة، رماديّةٌ ساكنة، وفي آخرها ينتظر ضوءٌ ورديّ. يدخل ضوءٌ ذهبيّ من البوّابة الأولى ويمضي من عالمٍ إلى عالم، سماءٍ من غيوم وبحرٍ فيه أسماك وحديقة، إليها مباشرةً. وحين يصير معها يستيقظ العالم الأخير، ويعودان معاً، فيستيقظ كلّ عالمٍ يمرّان به وتصير كلّ بوّابةٍ قلباً. ثمّ تُرى العوالم كلّها معاً، واحداً داخل الآخر، قلباً في قلب، والنجوم من حولها. وفي الآخر تستقرّ أمامها قلوبٌ بيضاء صغيرة: حرف M وحرف S.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05040d",
  colorScheme: "dark",
};

export default function HeartsV85Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v85: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
