import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v30.css";

// The two letters inside the giant heart.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv30-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "أرضٌ خشبيّةٌ داكنةٌ مصقولة، عليها صفّان طويلان من أحجار الدومينو: صفٌّ ذهبيٌّ وصفٌّ ورديّ. يسقط الحجرُ الأوّل من كلٍّ منهما فيتتابع السقوطُ حتى يرسما قلبًا ويكتبا حرفَيهما فيه، ثم يلتقيان في وسطه عند حجرين طويلين يميل كلٌّ منهما على الآخر فيسنده، ويسري الضوءُ في كلّ ما سقط… النقطة السابعة عشرة على حافّة القلب الكبير.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05040d",
  colorScheme: "dark",
};

export default function HeartsV30Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v30: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
