import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v75.css";

// The two letters inside the giant heart.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv75-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "ليلٌ عميق بين النجوم، وفي آخره عالمٌ صغير رماديّ ميّت، بلا هواءٍ ولا ماء، وعليه ينتظر ضوءٌ ورديّ. يعبر ضوءٌ ذهبيّ السماء المعتمة إليها مباشرةً، بين كواكب مطفأة وحجارةٍ تائهة. وحين يصير معها يصحو العالم: ينتشر العشب من حولهما، وتُزهر الأشجار، ذهبيّةً من جهته وورديّةً من جهتها، وتمتلئ البحار، ويزرقّ الهواء: فإذا أرض هذا العالم قلب. ثم يخرج منهما ضوءان، ذهبيّ وورديّ، ينزلان إلى نقطةٍ واحدة ويصعدان من الجانبين، فيحيا كلّ كوكبٍ يمرّان به، وحيث يلتقيان تشتعل شمسٌ منطفئة: فإذا السماء كلّها قلب، وعالمهما الصغير في وسطه. وفي الآخر تستقرّ فيه قلوبٌ بيضاء صغيرة: حرف M وحرف S.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05040d",
  colorScheme: "dark",
};

export default function HeartsV75Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v75: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
