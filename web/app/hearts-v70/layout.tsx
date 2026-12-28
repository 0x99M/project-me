import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v70.css";

// The two letters inside the giant heart.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv70-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "كهفٌ عميق تحت الأرض، مظلمٌ وساكن، فيه ماءٌ لا يتحرّك، وفوق حجرٍ في الماء ينتظر ضوءٌ ورديّ. من أعلى العتمة ينزل ضوءٌ ذهبيّ، مباشرةً إليها، بين الحجارة المتدلّية، وتصحو على الصخر أضواءٌ زرقاء صغيرة بجانب طريقه. وحين يصير عندها تجري الدوائر على الماء، ويبدأ الصخر فوقهما ينفتح حجرًا بعد حجر، فإذا الفتحة قلبٌ ملؤه سماء الصباح، ذهبيٌّ من جهته وورديٌّ من جهتها. تنزل الشمس إلى الماء فيصير فيروزيًّا ويحمل قلبًا ثانيًا، وتتفتّح الأزهار حول الحافّة، وتتدلّى النباتات، وتنزل شلّالاتٌ رفيعة، وتأتي طيورٌ بيضاء. وفي الآخر تستقرّ أمام السماء قلوبٌ بيضاء صغيرة: حرف M وحرف S.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05040d",
  colorScheme: "dark",
};

export default function HeartsV70Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v70: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
