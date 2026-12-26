import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v63.css";

// The two letters inside the giant heart.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv63-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "حقلٌ من عبّاد الشمس قبل الفجر، رماديّ، كلّ زهرةٍ فيه مطأطئةٌ مغلقة. في وسطه نورٌ ورديّ ينتظر. من طرف الحقل يأتي نورٌ ذهبيّ فوق الأزهار، مباشرةً إليها، والأزهار القريبة منه ترفع رؤوسها وتلتفت تتبعه وهو يمرّ. وحين يجتمعان يخرج من عندهما في الحقل كلّه: تقوم الأزهار وتتفتّح وترفع وجوهها، ذهبيّةً من جهة وورديّةً من الأخرى، وتشرق الشمس وتأتي الفراشات. ثمّ يبتعد المنظر: الأزهار التي تفتّحت قلبٌ في الحقل الأخضر. وأخيرًا تبيضّ بعضها فترسم حرفَي M و S.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05040d",
  colorScheme: "dark",
};

export default function HeartsV63Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v63: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
