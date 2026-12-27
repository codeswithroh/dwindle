import { GithubLogo } from "@phosphor-icons/react";
import { Link, useLocation } from "wouter";
import { Wordmark } from "./Wordmark";

const LINKS = [["/bench", "Bench"], ["/rounds", "Rounds"]] as const;
export const REPOSITORY = "https://github.com/codeswithroh/dwindle";

export function Nav() {
  const [path] = useLocation();
  return (
    <header className="nav">
      <nav className="nav-links" aria-label="Main">
        {LINKS.map(([href, label]) => (
          <Link key={href} href={href} className={path.startsWith(href) ? "is-here" : ""}>{label}</Link>
        ))}
        <a href="/#mine">Mine</a>
      </nav>
      <Link href="/" aria-label="Dwindle home" className="nav-home"><Wordmark /></Link>
      <div className="nav-end">
        <a className="icon-button" href={REPOSITORY} title="Source on GitHub" aria-label="Source on GitHub"><GithubLogo size={20} weight="fill" /></a>
        <Link href="/bench" className="button small">Shrink one</Link>
      </div>
    </header>
  );
}
