import type { Metadata, Viewport } from "next";
import { Great_Vibes, Noto_Naskh_Arabic } from "next/font/google";
import "./hearts-v12.css";

// The two letters at the end.
const mark = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hv12-mark",
  display: "swap",
});

// The hand the fruit writes its two words in; the engine lays the letters out from it.
const naskh = Noto_Naskh_Arabic({
  subsets: ["arabic"],
  weight: "500",
  variable: "--font-hv12-naskh",
  display: "swap",
});

export const metadata: Metadata = {
  title: "M ❤ S",
  description: "الشاطئ: قاربان يصلان إلى البيت… مودّة ورحمة في كلّ الفصول.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#03040a",
  colorScheme: "dark",
};

export default function HeartsV12Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={`${mark.variable} ${naskh.variable}`}>
      {/* Scoped to /hearts-v12: one fixed, non-scrolling dark screen with no overscroll flash. */}
      <style
        dangerouslySetInnerHTML={{
          __html:
            "html,body{height:100%;overflow:hidden;overscroll-behavior:none;background:#03040a}",
        }}
      />
      {children}
    </div>
  );
}
