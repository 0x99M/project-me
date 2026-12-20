import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v39.css";

// The two letters inside the giant heart.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv39-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "فضاءٌ عميق، بسُدُمه ونجومه البعيدة، والزمكان مرسومٌ صفحةً واسعةً من خطوطٍ مضيئة. نجمٌ ذهبيٌّ يعبرها وحده، تنخفض الصفحة تحته وطريقه مستقيم. ونجمٌ ورديٌّ وحده يعبر ناحيةً أخرى منها. يتقاطع طريقاهما: تميل الصفحة تحت كلٍّ منهما نحو الآخر، وتسري فيها موجة، فلا يعود أيٌّ منهما يمضي مستقيمًا. يبتعدان، كلٌّ في قوسٍ واسع، ثمّ يهويان أحدهما نحو الآخر، ويلتفّان حول بعضهما أقرب فأقرب حتّى يستقرّا في موضعٍ واحد، يدوران معًا أسطع ممّا كانا. ومن دورانهما تخرج في الصفحة أمواجٌ حلزونيّة، ويجتمع حولهما الغبار. ثمّ ترتفع العين: الطريقان اللذان سلكاهما قلب، خطٌّ من ضوءٍ ذهبيٍّ من جانبٍ وورديٍّ من الآخر، والنجمان يدوران في وسطه. وحين تمرّ الأمواج تستيقظ نجومٌ على حافّته، ونجومٌ في داخله ترسم كوكبتين: حرف M وحرف S… النقطة السادسة والعشرون على حافّة القلب الكبير.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05040d",
  colorScheme: "dark",
};

export default function HeartsV39Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v39: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
