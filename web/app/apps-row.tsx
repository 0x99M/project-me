// The row of app links in the footer of every ordinary page. Each page styles it through `className`.
const APPS = [
  { name: "Shadowkit", line: "habits, money and notes on Android", href: "https://shadowkit.app" },
  { name: "Dotpane", line: "dashboards from small panes", href: "https://dotpane.com" },
  { name: "Clipmer", line: "clipboard history for Linux", href: "https://clipmer.app" },
  { name: "ShadowWidget", line: "your own Android widgets", href: "https://shadowwidget.com" },
];

export function AppsRow({ className }: { className: string }) {
  return (
    <nav className={className} aria-labelledby="apps-row-title">
      <h2 id="apps-row-title">Apps by 0x99M</h2>
      <ul>
        {APPS.map((app) => (
          <li key={app.href}>
            <a href={app.href} target="_blank" rel="noopener">
              {app.name}
              <span className="apps-sr"> (opens in a new tab)</span>
            </a>
            : {app.line}
          </li>
        ))}
      </ul>
    </nav>
  );
}
