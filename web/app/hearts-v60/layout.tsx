import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v60.css";

// The two letters inside the giant heart.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv60-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "متاهةٌ من أسيجةٍ مقصوصة في حديقةٍ قبل الفجر، معتمة، وفي وسطها نورٌ ورديّ ينتظر. يأتي نورٌ ذهبيّ إلى الباب عند أسفل المتاهة، يدخل، ويأخذ المنعطف الصحيح في كلّ مرّة، بلا طريقٍ خاطئ واحد، وتستيقظ مصابيح صغيرة على الحصى خلفه. يجدها من أوّل مرّة ويبقى إلى جانبها. ومن حيث يقفان تزهر الأسيجة، أبعد فأبعد، زهرٌ ذهبيّ من جهة وورديّ من الأخرى، ويطلع النهار وتتفتّح أزهارٌ صغيرة في العشب. ومن فوق تظهر المتاهة قلبًا. وأخيرًا ترتفع فوقها فوانيس صغيرة ترسم حرفَي M و S.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05040d",
  colorScheme: "dark",
};

export default function HeartsV60Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v60: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
