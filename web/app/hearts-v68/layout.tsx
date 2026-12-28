import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v68.css";

// The two letters inside the giant heart.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv68-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "كتابٌ قديم مغلق على طاولة في غرفةٍ معتمة. ينفتح وتتقلّب أوراقه، وعلى الصفحة اليمنى عصفورةٌ ورقيّة ورديّة على غصنٍ تنتظر. من اليسار يأتي عصفورٌ ورقيّ ذهبيّ، مباشرةً إليها: يطير فوق الصفحة البيضاء وفوق طيّة الكتاب، وتنهض أزهارٌ ورقيّة صغيرة على جانبَي طريقه. وحين يصير عندها يخرج من عندهما على الصفحتين: تنهض من الكتاب طبقةٌ بعد طبقة من الورق المقصوص، تلالٌ وأشجارٌ وبيوت، ذهبيّةٌ على صفحته وورديّةٌ على صفحتها، وفي الوسط قلبٌ من طبقاتٍ كثيرة فيه بلادٌ كاملة وخلفه شمس، وتنزل نجومٌ وغيومٌ من ورقٍ على خيوط. ثمّ يصعد الاثنان إلى القلب ويدور كلٌّ منهما حول الآخر أمام شمسه. وفي الآخر تحطّ عليه قلوبٌ ورقيّة بيضاء صغيرة: حرف M وحرف S.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05040d",
  colorScheme: "dark",
};

export default function HeartsV68Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v68: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
