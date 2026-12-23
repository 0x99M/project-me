import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v52.css";

// The two letters inside the giant heart.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv52-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "بلاطٌ حجريٌّ في ضوء الخريف المائل، يُرى من فوق. تنزل ورقةٌ ذهبيّةٌ من الهواء فتدفعها الريح فوق الحجارة وحدها، تدور، حتّى تسكن. ثمّ ورقةٌ ورديّةٌ وحدها في جانبها. ثمّ تأخذهما الريح معًا وتجمعهما في الوسط، ساقًا إلى ساق. ثمّ تهبّ هبّة: تأتي الأوراق فوق الحجارة من الجانبين، ذهبيّةٌ من جانبٍ وورديّةٌ من جانب، تتقلّب، وحيث تستقرّ تصير قلبًا، ذهبيًّا في نصفٍ وورديًّا في نصف. وأخيرًا تنزل عليه أوراقٌ صغيرةٌ شاحبة: حرف M وحرف S… النقطة التاسعة والثلاثون على حافّة القلب الكبير.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05040d",
  colorScheme: "dark",
};

export default function HeartsV52Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v52: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
