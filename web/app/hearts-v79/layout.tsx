import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v79.css";

// The two letters inside the giant heart.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv79-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "الأرض في الليل ولا مصباح عليها. بعيداً حول العالم ينتظر ضوءٌ ورديّ في العتمة. يطير ضوءٌ ذهبيّ منخفضاً فوق البحار والجبال إليها مباشرةً، وحيثما مرّ أضاءت المصابيح من تحته. وحين يصير معها ينتشر نورهما فوق اليابسة: بلدةً بعد بلدة، والطرق من كلّ واحدةٍ إلى الأخرى، ذهبيّةً من جهته وورديّةً من جهتها، ويقف الشفق القطبيّ فوق رأس العالم. ومن بعيد تصير المصابيح كلّها قلباً واحداً كبيراً، ويبدأ الصباح على حافّة الأرض. وفي الآخر تستقرّ أمامه قلوبٌ بيضاء صغيرة: حرف M وحرف S.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05040d",
  colorScheme: "dark",
};

export default function HeartsV79Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v79: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
