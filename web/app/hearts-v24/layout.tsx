import type { Metadata, Viewport } from "next";
import { Great_Vibes } from "next/font/google";
import "./hearts-v24.css";

// The two letters inside the giant heart.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv24-mark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "صينيّة خشبٍ على بطّانيّةٍ حمراء في ضوء المصباح، وكوبان من الشوكولاتة الساخنة، يملؤهما إبريقٌ نحاسيّ، فيتعانق بخاراهما ويرسمان قلبًا، وتكتب ذرّتان من الضوء حرفين فيه… النقطة الثانية عشرة على حافّة القلب الكبير.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05040d",
  colorScheme: "dark",
};

export default function HeartsV24Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={mark.variable}>
      {/* Scoped to /hearts-v24: one fixed, non-scrolling dark screen with no overscroll flash. */}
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
