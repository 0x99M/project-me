import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v45.css";

// The two letters inside the giant heart.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv45-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "غسقٌ فوق ماءٍ ساكن، آخر الضوء الدافئ منخفضٌ في السماء وأولى النجوم فوقه، وخطٌّ داكنٌ من الشجر على الضفّة البعيدة. يأتي سربٌ من الطيور من أحد الجانبين، كلّ طائرٍ فيه ذهبيٌّ في آخر الضوء، ويدور في الهواء وحده، يتمدّد وينطوي ويلتفّ كأنّه جسدٌ واحد. ثمّ يأتي سربٌ ورديٌّ من الجانب الآخر ويدور وحده. ينساق السربان أحدهما نحو الآخر ويتداخلان: سحابةٌ واحدةٌ عظيمةٌ دوّارةٌ من طيورٍ ذهبيّةٍ وورديّة. ثمّ تنفتح السحابة، ويجد كلّ طائرٍ مكانه، الذهبيّة في جانبٍ والورديّة في جانب، حتّى يصير السرب كلّه قلبًا في السماء، وقلبًا في الماء. وتخرج طيورٌ شاحبةٌ من نصفيه فترسم حرف M وحرف S… النقطة الثانية والثلاثون على حافّة القلب الكبير.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05040d",
  colorScheme: "dark",
};

export default function HeartsV45Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v45: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
