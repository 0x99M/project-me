import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v95.css";

// The two letters inside the giant heart.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv95-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "لوحةٌ فارغة إلّا من خطوطٍ قليلة، يلمع عليها ضوءٌ ورديّ صغير. يأتي ضوءٌ ذهبيّ وهو الفرشاة: حيثما مضى يُرسم العالم من حوله بضرباتٍ سميكة من الزيت، حقولٌ ونهر، وتلالٌ فيها نوافذ مضيئة، وجبال، وليلٌ تدور كلّ نجمةٍ فيه. هكذا يرسم طريقه إليها. وحين يصير معها ينجذب كلّ الطلاء، وهو لم يجفّ بعد، إلى دوّامةٍ واحدة حولهما، فإذا هي قلب، ذهبيّ من جهته وورديّ من جهتها. ثمّ يُرسم الصباح فوق الليل. وفي الآخر تستقرّ عليه قلوبٌ بيضاء صغيرة: حرف M وحرف S.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05040d",
  colorScheme: "dark",
};

export default function HeartsV95Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v95: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
