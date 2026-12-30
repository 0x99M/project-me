import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v87.css";

// The two letters inside the giant heart.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv87-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "في الظلام مئات القطع المكسورة معلّقة، بعضها قريب وبعضها بعيد جدّاً، ولا شيء فيها يلائم شيئاً. يمضي ضوءٌ ذهبيّ بينها من أبعدها إلى أقربها، مباشرةً إلى ضوءٍ ورديّ ينتظر في وسطها. وحين يصير معها تدور العين ببطء، ولا تتحرّك قطعةٌ واحدة، لكنّ هناك مكاناً واحداً تنتمي منه كلّها بعضها إلى بعض، فإذا بلغته العين انضمّت قلباً عظيماً كالجوهرة، ذهبيّاً من جهته وورديّاً من جهتها، ونوره يخرج إلى كلّ ناحية. لم يكن شيءٌ مكسوراً قطّ، كان ينبغي فقط أن يُرى من ذلك المكان. وفي الآخر تستقرّ فيه قلوبٌ بيضاء صغيرة: حرف M وحرف S.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05040d",
  colorScheme: "dark",
};

export default function HeartsV87Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v87: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
