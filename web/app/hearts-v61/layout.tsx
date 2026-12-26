import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v61.css";

// The two letters inside the giant heart.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv61-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "قاعةٌ معتمة أرضها من حجرٍ مصقول، وعليها شموعٌ كثيرة لا تشتعل منها واحدة؛ إلّا شمعةٌ ورديّة في الوسط بلهبٍ ورديّ تنتظر. من بعيد تأتي شمعةٌ ذهبيّة فوق الأرض، ولهبها يميل إلى الخلف من المسير، تمضي إليها مباشرةً وتقف إلى جانبها. ثمّ ينتقل اللهب من الاثنتين إلى الشموع حولهما، من واحدةٍ إلى التي تليها: حلقةٌ صغيرة، ثمّ خطّ إلى الأسفل، ومن طرفه صعودًا على الجانبين، لهبٌ ذهبيّ من جهة وورديّ من الأخرى، حتّى يلتقيا في الأعلى: قلبٌ من الشموع ضوؤه على الحجر. وأخيرًا تشتعل الشموع التي في داخله بلهبٍ أبيض وترسم حرفَي M و S.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05040d",
  colorScheme: "dark",
};

export default function HeartsV61Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v61: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
