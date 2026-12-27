import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v66.css";

// The two letters inside the giant heart.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv66-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "حلقةٌ من اليابسة في بحرٍ ليليّ، نائمة، في داخلها بحيرةٌ وعند رأسها ممرّ. في البحيرة، على رصيف جزيرةٍ صغيرة، قنديلٌ ورديّ ينتظر. من عرض البحر يأتي قاربٌ صغير بشراعٍ ذهبيّ وقنديلٍ ذهبيّ، مباشرةً إليها: يعبر الممرّ ثمّ البحيرة، وتضيء القناديل الصغيرة على العوّامات على جانبَي طريقه. وحين يرسو عند الرصيف بجانبها يخرج من عندهما: يصفو الماء فيروزيًّا، ويتلوّن المرجان فيه، ذهبيًّا من جهةٍ وورديًّا من الأخرى، وتشرق الشمس، وتخضرّ الحلقة وتزهر ذهبًا ووردًا، وتسبح الأسماك وتأتي النوارس. ثمّ يبتعد المشهد: الجزيرة من فوق قلب. وفي الآخر تطفو على البحيرة زهراتٌ بيضاء في كلٍّ منها نور: حرف M وحرف S.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05040d",
  colorScheme: "dark",
};

export default function HeartsV66Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v66: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
