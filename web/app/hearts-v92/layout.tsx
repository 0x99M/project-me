import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v92.css";

// The two letters inside the giant heart.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv92-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "ساعةٌ رمليّة عظيمة تقف في الليل فوق حافّة عالم، ورملها نجوم. في أسفلها ضوءٌ ورديّ، وفي أعلاها ضوءٌ ذهبيّ، وليس بينهما إلّا طريقٌ واحد، أضيق ما يكون، حيث يمرّ الوقت. يدور مع دوّامة النجوم، ويعبر، وينزل إليها. وحين يصير معها يقف الوقت: تستلقي الساعة على جنبها، نصف الرمل له ونصفه لها، ولا يجري بعد ذلك إلى أيّ جهة. وتستدير الحجرتان فتصيران نصفي قلب، والحلقة الذهبيّة في الوسط هي الخطّ الذي يصيران عنده واحداً. وفي الآخر تستقرّ عليه قلوبٌ بيضاء صغيرة: حرف M وحرف S.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05040d",
  colorScheme: "dark",
};

export default function HeartsV92Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v92: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
