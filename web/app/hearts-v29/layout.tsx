import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v29.css";

// The two letters inside the giant heart.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv29-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "غرفةٌ معتمةٌ أرضُها مصقولة، تتدلّى فيها مئاتُ طيور الكُركيّ الورقيّة البيضاء على خيوط. طائرٌ ذهبيٌّ وآخرُ ورديٌّ يلتقيان أمامها ويدوران معًا، فيسري منهما الضوءُ في الطيور، وتصير المضيئةُ منها قلبًا واحدًا… النقطة السادسة عشرة على حافّة القلب الكبير.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05040d",
  colorScheme: "dark",
};

export default function HeartsV29Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v29: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
