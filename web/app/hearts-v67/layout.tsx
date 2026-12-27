import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v67.css";

// The two letters inside the giant heart.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv67-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "أرضٌ منبسطة قبل الفجر يغطّيها ضبابٌ منخفض: حقلٌ من ترابٍ عارٍ في صفوف داخل قناة، وطواحين هواءٍ ساكنة حوله. في وسط الحقل، عند بئرٍ صغيرة، نورٌ ورديّ ينتظر. من بعيدٍ على الدرب يأتي نورٌ ذهبيّ، مباشرةً إليها: يعبر الجسر الخشبيّ ويمضي بين الصفوف، وتضيء المصابيح على أعمدتها على جانبَي طريقه. وحين يجتمعان يخرج من عندهما على الحقل كلّه: يطلع التوليب من التراب صفًّا بعد صفّ ويتفتّح، ذهبيًّا من جهةٍ وورديًّا من الأخرى، وتطير البتلات مع الريح، وينقشع الضباب وتشرق الشمس، وتدور الطواحين، وتخضرّ المروج، وتأتي الفراشات والإوزّ. ثمّ يبتعد المشهد: حقل التوليب داخل قناته قلب. وفي الآخر يبيضّ بعضه: حرف M وحرف S.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05040d",
  colorScheme: "dark",
};

export default function HeartsV67Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v67: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
