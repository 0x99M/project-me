import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v59.css";

// The two letters inside the giant heart.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv59-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "أرضيّةٌ تُبلَّط، تُرى من فوق: فرشةٌ عارية من ملاطٍ رماديّ، وفي وسطها بلاطةٌ واحدة موضوعة، نجمةٌ بطلاءٍ ورديّ. بعيدًا عنها نجمةٌ بطلاءٍ ذهبيّ مائلة. تنطلق وتمضي إليها مباشرةً، تستقيم وهي آتية، وتوضع إلى جانبها. ومن الاثنتين تُفرش الأرض بلاطةً بعد بلاطة، نجومًا وصلبانًا من الزلّيج: نجومٌ ذهبيّة من جهة وورديّة من الأخرى، وتصنع معًا قلبًا يحيط به خطّ أزرق داكن. ثمّ تُبلَّط بقيّة الأرض حول القلب، نجومٌ فاتحة وصلبانٌ في أحزمةٍ بلون البحر والأزرق والمريميّة تتبع القلب إلى الخارج. وأخيرًا تبيضّ بلاطاتٌ داخل القلب وترسم حرفَي M و S.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05040d",
  colorScheme: "dark",
};

export default function HeartsV59Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v59: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
