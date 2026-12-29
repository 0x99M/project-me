import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v73.css";

// The two letters inside the giant heart.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv73-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "ليلة مطرٍ في غابةٍ مظلمة، وعند البركة بيتٌ قديم من زجاج، مغلقٌ معتم، أعمى الغبارُ ألواحه، وفي داخله ينتظر ضوءٌ ورديّ. يأتي ضوءٌ ذهبيّ عبر الغابة، مباشرةً إليها، تصحو المصابيح مصباحًا بعد مصباح إلى جانب طريقه، ويعبر البركة حجرًا حجرًا ويدخل من الباب. وحين يصير معها يدفأ البيت: يجري الضوء في أضلاعه، ويصفو زجاجه، ويملؤه النخل وشجر الثمر والزهر حتى السقف، ذهبيٌّ من جهته وورديٌّ من جهتها، ويسكن المطر وتطلع النجوم: فإذا واجهة البيت قلبٌ مليءٌ بالحديقة، والبركة تحمله مرّةً ثانية. وفي الآخر تستقرّ على الزجاج قلوبٌ بيضاء صغيرة: حرف M وحرف S.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05040d",
  colorScheme: "dark",
};

export default function HeartsV73Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v73: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
