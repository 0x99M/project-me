import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v94.css";

// The two letters inside the giant heart.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv94-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "في الليل، أمام دوّامةٍ عظيمة من النجوم، تطفو صدفةٌ مفتوحة تلتفّ كما تلتفّ: بيتٌ من عرق اللؤلؤ، حجرةٌ بعد حجرة، كلّ واحدةٍ أصغر قليلاً من التي قبلها. وفي أعمقها ينتظر ضوءٌ ورديّ. يدخل ضوءٌ ذهبيّ من بابها ويمضي إليها عبر كلّ الحجرات، وكلّ حجرةٍ يدخلها تمتلئ نوراً ويسكنها عالمٌ صغير. وحين يصير معها تنفتح الصدفة: كان خلفها نصفها الآخر، ولا يطابقها في العالم سواه. وجنباً إلى جنب يصير النصفان قلباً، ذهبيّاً من جهته وورديّاً من جهتها. وفي الآخر تستقرّ عليه قلوبٌ بيضاء صغيرة: حرف M وحرف S.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05040d",
  colorScheme: "dark",
};

export default function HeartsV94Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v94: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
