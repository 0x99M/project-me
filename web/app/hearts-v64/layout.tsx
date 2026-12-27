import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v64.css";

// The two letters inside the giant heart.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv64-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "ضفّةٌ من رملٍ نديّ عند مرجٍ قبل الفجر، رماديّة. عليها كلّها فراشاتٌ مضمومة الأجنحة، باهتةٌ كأوراقٍ يابسة. في وسطها فراشةٌ ورديّة مفتوحة الجناحين تنتظر. من طرف المرج تأتي فراشةٌ ذهبيّة طائرةً، مباشرةً إليها، والفراشات التي تمرّ فوقها تفرج أجنحتها قليلًا. وحين تحطّ بجانبها يخرج من عندهما في الضفّة كلّها: تتفتّح الأجنحة، ذهبيّةً من جهةٍ وورديّةً من الأخرى، وتشرق الشمس ويزهر المرج، وبعضها يعلو ويرفرف. ثمّ يبتعد المشهد: الأجنحة المفتوحة قلبٌ في المرج الأخضر. وفي الآخر يبيضّ بعضها: حرف M وحرف S.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05040d",
  colorScheme: "dark",
};

export default function HeartsV64Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v64: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
