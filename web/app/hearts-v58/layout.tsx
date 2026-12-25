import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v58.css";

// The two letters inside the giant heart.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv58-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "بيتٌ يُرى من فوق، عارٍ رماديّ معتم. نورٌ ذهبيّ يُدخل الأثاث من الباب قطعةً بعد قطعة ويضعه كيفما اتّفق: سجّادة باهتة، أريكة، طاولة، كرسيّان، رفّ، مصباح لا يضيء، وأصص فيها عيدان يابسة. امتلأ البيت وبقي كئيبًا. ثمّ يخرج النور الذهبيّ إلى نورٍ ورديّ ينتظر في الخارج ويعود به إلى البيت. في وسط الغرفة يلمس النور الورديّ الأرض لمسةً واحدة، فتسري منها موجةٌ في البيت كلّه: يدفأ الخشب، تدخل الشمس من النوافذ، يستقيم كلّ شيء ويأخذ مكانه، يضيء المصباح وتشتعل المدفأة وتورق العيدان وتزهر. ومن موضع اللمسة تنبسط سجّادةٌ على هيئة قلب، ذهبيّة من جهة وورديّة من الأخرى، يتفتّح الزهر حولها، وتصير الأرض الجرداء في الخارج حديقةً بأشجارها وفراشاتها. يجلس النوران جنبًا إلى جنب على الأريكة، وأزهارٌ بيضاء صغيرة ترسم حرفَي M و S.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05040d",
  colorScheme: "dark",
};

export default function HeartsV58Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v58: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
