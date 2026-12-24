import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v54.css";

// The two letters inside the giant heart.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv54-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "بركةُ ماءٍ في ضوء النهار تُرى من فوق: ماءٌ صافٍ أخضرُ مزرقّ تتحرّك فيه شبكةُ ضوء الشمس، وعليه بضعُ زهراتٍ طافية. ينساب قاربٌ من ورقٍ ذهبيٍّ من جانبٍ وحده، يدور وهو يمضي، ثمّ يسكن. ثمّ قاربٌ من ورقٍ ورديٍّ وحده من الجانب الآخر. ثمّ يلتفت كلٌّ منهما إلى الآخر وينسابان معًا إلى الوسط جنبًا إلى جنب. ثمّ تأتي القوارب الصغيرة من الضفّتين، ذهبيّةٌ من ضفّةٍ وورديّةٌ من ضفّة، وترسو حولهما مقدّمةً إلى مؤخّرة: قلبٌ من قوارب الورق. وأخيرًا تنساب زهراتٌ بيضاء وتستقرّ فيه: حرف M وحرف S… النقطة الحادية والأربعون على حافّة القلب الكبير.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05040d",
  colorScheme: "dark",
};

export default function HeartsV54Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v54: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
