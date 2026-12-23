import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v44.css";

// The two letters inside the giant heart.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv44-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "حديقةٌ في ضوء العصر الذهبيّ، وعلى حافّةٍ خشبيّةٍ عصوان لنفخ الفقاعات، ذهبيّةٌ وورديّة، في حلقة كلٍّ منهما غشاءٌ من الصابون. يهبّ نسيمٌ فينتفخ الغشاء في الحلقة الذهبيّة حتّى يصير فقاعةً تنفلت وتصعد وحدها متمايلة. ثمّ تخرج فقاعةٌ ورديّةٌ من الحلقة الأخرى وتسبح وحدها في جانبها. يحملهما الهواء إحداهما نحو الأخرى حتّى تتلامسا وتلتحما: فقاعتان في واحدة، بينهما جدارٌ واحدٌ لامع، وكلٌّ منهما ما زالت نفسها. وتخرج فقاعاتٌ صغيرةٌ من العصوين وتصعد خلفهما وتستقرّ حولهما، كبيرةً وصغيرة، حتّى يكتمل منها قلبٌ والفقاعتان الكبيرتان أعلاه. ويصعد رذاذٌ دقيقٌ داخل الذهبيّة فيكتب حرف M وداخل الورديّة فيكتب حرف S… النقطة الحادية والثلاثون على حافّة القلب الكبير.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05040d",
  colorScheme: "dark",
};

export default function HeartsV44Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v44: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
