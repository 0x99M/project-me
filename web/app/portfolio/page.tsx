import { hex } from "./hex";
import { OrbVideo, type OrbName } from "./orb-video";
import { AppsRow } from "../apps-row";

type App = {
  id: OrbName;
  name: string;
  meta: string;
  blurb: string;
  pitch: string;
  /** The orb's own colour, for the number, button and glow. */
  color: { accent: string; buttonText: string; glow: string; tint: string };
  link: { href: string; label: string };
  /** A second, smaller link under the button. */
  more?: { href: string; label: string };
  image: { src: string; alt: string; width: number; height: number };
};

const apps: App[] = [
  {
    id: "shadowkit",
    name: "Shadowkit",
    meta: "Android · Linux",
    blurb: "Money, habits, notes, journal",
    pitch:
      "Your life, one quiet app. Money, habits, notes and a journal on your phone; network, focus and battery on your computer. Offline. No account.",
    color: { accent: "#62e6f5", buttonText: "#04212a", glow: "rgba(58,112,255,.55)", tint: "rgba(98,230,245,.13)" },
    link: { href: "https://shadowkit.app", label: "shadowkit.app" },
    image: {
      src: "/portfolio/shadowkit.png",
      alt: "Shadowkit on two phones: the Today screen and a habit streak grid",
      width: 1200,
      height: 630,
    },
  },
  {
    id: "clipmer",
    name: "Clipmer",
    meta: "Linux desktop",
    blurb: "Clipboard history for Linux",
    pitch:
      "Everything you copied, one shortcut away. Search, pin, annotate and auto-paste on GNOME and Wayland.",
    color: { accent: "#ffb03a", buttonText: "#2b1600", glow: "rgba(255,90,34,.45)", tint: "rgba(255,176,58,.12)" },
    link: { href: "https://clipmer.app", label: "clipmer.app" },
    image: {
      src: "/portfolio/clipmer.png",
      alt: "Clipmer's clipboard history popup",
      width: 1920,
      height: 956,
    },
  },
  {
    id: "shadowwidget",
    name: "ShadowWidget",
    meta: "Android · On Google Play",
    blurb: "Home-screen widgets from any API",
    pitch:
      "Build your own Android widgets. Connect any API, design it by hand or in code, and pin it. Your API keys stay on your phone and go only to their own API. No account, no analytics, no ads.",
    color: { accent: "#ff6a55", buttonText: "#111114", glow: "rgba(255,106,85,.45)", tint: "rgba(255,106,85,.12)" },
    link: { href: "https://shadowwidget.com", label: "shadowwidget.com" },
    more: { href: "https://play.google.com/store/apps/details?id=com.x99m.shadowwidget", label: "Get it on Google Play" },
    image: {
      src: "/portfolio/shadowwidget.png",
      alt: "Five widgets drawn by ShadowWidget: London weather, a flight, 30-day uptime, a three-day forecast and repository stats",
      width: 1808,
      height: 1116,
    },
  },
];

const socials = [
  { label: "Follow on X", href: "https://x.com/0x99M", primary: true },
  { label: "GitHub", href: "https://github.com/0x99M" },
  { label: "LinkedIn", href: "https://www.linkedin.com/in/mustafa-alsheikh/" },
];

const tickerWords = ["Shadowkit", "Clipmer", "ShadowWidget", "Small apps, built solo", "Linux · Android · Web"];

function Arrow() {
  return (
    <span className="pf-arrow" aria-hidden="true">
      ↗
    </span>
  );
}

function AppSection({ app, index }: { app: App; index: number }) {
  const style = {
    "--app-accent": app.color.accent,
    "--app-button-text": app.color.buttonText,
    "--app-glow": app.color.glow,
    "--app-tint": app.color.tint,
  } as React.CSSProperties;
  const flip = index % 2 === 1;

  return (
    <section id={app.id} className={index === apps.length - 1 ? "pf-wrap pf-app pf-app-last pf-reveal" : "pf-wrap pf-app pf-reveal"} style={style} aria-labelledby={`${app.id}-name`}>
      <div className={flip ? "pf-app-panel pf-app-flip" : "pf-app-panel"}>
        <div className="pf-app-copy">
          <div className="pf-app-head">
            <OrbVideo name={app.id} size={120} className="pf-app-orb" />
            <p className="pf-app-meta">
              <span className="pf-app-num">{hex(index + 1)}</span> · {app.meta}
            </p>
          </div>
          <h2 id={`${app.id}-name`} className={app.name.length > 10 ? "pf-app-name pf-app-name-long" : "pf-app-name"}>
            {app.name}
          </h2>
          <p className="pf-app-pitch">{app.pitch}</p>
          <div className="pf-app-links">
            <a className="pf-btn pf-btn-app" href={app.link.href} target="_blank" rel="noopener noreferrer">
              {app.link.label} <Arrow />
            </a>
            {app.more && (
              <a className="pf-text-link pf-app-more" href={app.more.href} target="_blank" rel="noopener noreferrer">
                {app.more.label} <Arrow />
              </a>
            )}
          </div>
        </div>
        <div className="pf-app-shot pf-parallax">
          <div className="pf-app-glow pf-glow" aria-hidden="true" style={{ animationDelay: `${-2 * index}s` }} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            className="pf-shot"
            src={app.image.src}
            alt={app.image.alt}
            width={app.image.width}
            height={app.image.height}
            loading="lazy"
            decoding="async"
          />
        </div>
      </div>
    </section>
  );
}

export default function PortfolioPage() {
  return (
    <main className="pf-page">
      <div className="pf-waves" aria-hidden="true">
        <svg viewBox="0 0 2880 520" preserveAspectRatio="none">
          <g fill="none" strokeWidth="1.2">
            <path d="M0 260 C 360 180, 720 340, 1080 260 S 1800 180, 2160 260 S 2880 340, 2880 260" stroke="rgba(199,123,255,.35)" />
            <path d="M0 280 C 360 210, 720 360, 1080 280 S 1800 210, 2160 280 S 2880 360, 2880 280" stroke="rgba(255,79,163,.22)" />
            <path d="M0 300 C 360 240, 720 380, 1080 300 S 1800 240, 2160 300 S 2880 380, 2880 300" stroke="rgba(138,92,255,.28)" />
            <path d="M0 240 C 360 160, 720 320, 1080 240 S 1800 160, 2160 240 S 2880 320, 2880 240" stroke="rgba(199,123,255,.16)" />
          </g>
        </svg>
      </div>

      <header className="pf-wrap pf-header pf-in">
        <a href="#top" className="pf-logo">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/portfolio/orbs/ox99m-small.webp" alt="" width={40} height={40} />
          <span>0x99M</span>
        </a>
        <nav aria-label="Main" className="pf-nav">
          {apps.map((app) => (
            <a key={app.id} href={`#${app.id}`}>
              {app.name}
            </a>
          ))}
          <a href="#earlier">Earlier work</a>
          <a className="pf-btn pf-btn-small" href="https://x.com/0x99M" target="_blank" rel="noopener noreferrer">
            Follow on X <Arrow />
          </a>
        </nav>
      </header>

      <section id="top" className="pf-wrap pf-hero">
        <div className="pf-hero-copy">
          <p className="pf-eyebrow pf-in pf-d1">Solo developer · Linux, Android, web</p>
          <h1 className="pf-title pf-in pf-d2">
            <span className="pf-shine">0x99M</span>
          </h1>
          <p className="pf-tagline pf-in pf-d3">Small apps, built solo.</p>
          <p className="pf-lede pf-in pf-d4">
            Shadowkit, Clipmer and ShadowWidget: designed, built and run by one person, each with its own orb.
          </p>
          <div className="pf-actions pf-in pf-d5">
            <a className="pf-btn" href="#shadowkit">
              See the apps
            </a>
            <a className="pf-ghost" href="https://github.com/0x99M" target="_blank" rel="noopener noreferrer">
              GitHub <Arrow />
            </a>
          </div>
        </div>

        <div
          className="pf-stage-wrap pf-in pf-d2"
          role="img"
          aria-label="The 0x99M orb in the middle, with the Shadowkit, Clipmer and ShadowWidget orbs circling it"
        >
          <div className="pf-stage">
            <svg className="pf-ring" viewBox="0 0 100 100" aria-hidden="true">
              <circle cx="50" cy="50" r="46" fill="none" stroke="rgba(199,123,255,.28)" strokeWidth="0.25" strokeDasharray="0.6 1.8" />
              <circle cx="50" cy="50" r="34" fill="none" stroke="rgba(255,79,163,.16)" strokeWidth="0.2" strokeDasharray="0.4 2.4" />
            </svg>
            <div className="pf-stage-center pf-float">
              <OrbVideo name="ox99m" size={600} eager />
            </div>
            <div className="pf-orbit">
              <div className="pf-satellite pf-sat-1">
                <div className="pf-counter">
                  <div className="pf-bob1">
                    <OrbVideo name="shadowkit" size={180} eager />
                  </div>
                </div>
              </div>
              <div className="pf-satellite pf-sat-2">
                <div className="pf-counter">
                  <div className="pf-bob2">
                    <OrbVideo name="clipmer" size={180} eager />
                  </div>
                </div>
              </div>
              <div className="pf-satellite pf-sat-3">
                <div className="pf-counter">
                  <div className="pf-bob3">
                    <OrbVideo name="shadowwidget" size={180} eager />
                  </div>
                </div>
              </div>
            </div>
            <span className="pf-spark pf-spark-1" aria-hidden="true" />
            <span className="pf-spark pf-spark-2" aria-hidden="true" />
            <span className="pf-spark pf-spark-3" aria-hidden="true" />
            <span className="pf-spark pf-spark-4" aria-hidden="true" />
            <span className="pf-spark pf-spark-5" aria-hidden="true" />
            <span className="pf-spark pf-spark-6" aria-hidden="true" />
          </div>
        </div>
      </section>

      <div className="pf-ticker" aria-hidden="true">
        <div className="pf-ticker-track">
          {[0, 1].map((copy) =>
            tickerWords.map((word) => (
              <span key={`${copy}-${word}`} className="pf-ticker-item">
                <span>{word}</span>
                <span className="pf-ticker-star">✦</span>
              </span>
            )),
          )}
        </div>
      </div>

      <section className="pf-wrap pf-strip pf-reveal" aria-label="The apps at a glance">
        {apps.map((app) => (
          <a
            key={app.id}
            href={`#${app.id}`}
            className="pf-card pf-strip-card"
            style={{ "--app-accent": app.color.accent } as React.CSSProperties}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="pf-card-orb" src={`/portfolio/orbs/${app.id}-small.webp`} alt="" width={56} height={56} />
            <span className="pf-strip-text">
              <span className="pf-strip-name">{app.name}</span>
              <span className="pf-strip-blurb">{app.blurb}</span>
            </span>
          </a>
        ))}
      </section>

      {apps.map((app, index) => (
        <AppSection key={app.id} app={app} index={index} />
      ))}

      <section id="earlier" className="pf-wrap pf-earlier pf-reveal" aria-labelledby="earlier-title">
        <h2 id="earlier-title" className="pf-earlier-title">
          Earlier work
        </h2>
        <div className="pf-earlier-grid">
          <article className="pf-card pf-earlier-card">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/portfolio/dotpane.png"
              alt="A Dotpane canvas: weather, to-do, music and uptime panes on a dotted grid"
              width={1698}
              height={851}
              loading="lazy"
              decoding="async"
            />
            <div className="pf-earlier-body">
              <p className="pf-earlier-meta">
                <span className="pf-earlier-num">{hex(apps.length + 1)}</span> · Web app · Open source
              </p>
              <h3>Dotpane</h3>
              <p>
                Small HTML, CSS and JS panes on a dotted grid, calling your APIs while the keys stayed on the server. It
                ran until December 2026.
              </p>
              <a className="pf-text-link" href="https://github.com/0x99M/dotpane" target="_blank" rel="noopener noreferrer">
                Source on GitHub <Arrow />
              </a>
              <a className="pf-text-link" href="https://dotpane.com" target="_blank" rel="noopener noreferrer">
                dotpane.com <Arrow />
              </a>
            </div>
          </article>
          <article className="pf-card pf-earlier-card">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/portfolio/videos-recipes.png"
              alt="Videos.Recipes showing a recipe extracted from a video"
              width={1920}
              height={955}
              loading="lazy"
              decoding="async"
            />
            <div className="pf-earlier-body">
              <p className="pf-earlier-meta">
                <span className="pf-earlier-num">{hex(apps.length + 2)}</span> · AI SaaS · Open source
              </p>
              <h3>Videos.Recipes</h3>
              <p>
                Paste a YouTube cooking video, get a clean recipe: ingredients, steps, searchable, exportable to PDF or
                DOCX.
              </p>
              <a
                className="pf-text-link"
                href="https://github.com/0x99M/videos-recipes"
                target="_blank"
                rel="noopener noreferrer"
              >
                Source on GitHub <Arrow />
              </a>
            </div>
          </article>
          <article className="pf-card pf-earlier-card pf-earlier-text">
            <div className="pf-earlier-body">
              <p className="pf-earlier-meta">
                <span className="pf-earlier-num">{hex(apps.length + 3)}</span> · Fintech SaaS
              </p>
              <h3>Backtesting</h3>
              <p>
                Test a trading strategy across asset classes before it touches real money. Next.js and FastAPI, Auth0
                and Paddle.
              </p>
            </div>
          </article>
        </div>
      </section>

      <footer className="pf-footer">
        <div className="pf-wrap pf-footer-inner pf-reveal">
          <div className="pf-footer-orb pf-float">
            <OrbVideo name="ox99m" size={260} />
          </div>
          <h2 className="pf-footer-title">
            <span className="pf-shine">Next one&apos;s coming.</span>
          </h2>
          <p className="pf-footer-lede">Follow along while it gets built.</p>
          <div className="pf-actions pf-actions-center">
            {socials.map((social) => (
              <a
                key={social.href}
                href={social.href}
                className={social.primary ? "pf-btn" : "pf-ghost"}
                target="_blank"
                rel="noopener noreferrer"
              >
                {social.label} <Arrow />
              </a>
            ))}
          </div>
          <AppsRow className="pf-apps" />
          <p className="pf-copy">© {new Date().getFullYear()} Mustafa Alsheikh · 0x99m.com</p>
        </div>
      </footer>
    </main>
  );
}
