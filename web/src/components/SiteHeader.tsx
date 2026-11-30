"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useAccount } from "wagmi";
import { ConnectButton } from "./ConnectButton";
import { Wordmark } from "./Logo";
import s from "./SiteHeader.module.css";

export function SiteHeader() {
  const { isConnected } = useAccount();
  const path = usePathname() ?? "/";
  const here = (href: string) => (path.replace(/\/$/, "") === href ? "page" : undefined);

  // "How it works" is a section of the homepage: underline it while that section is on screen.
  const onHome = path === "/" || path === "";
  const [howVisible, setHowVisible] = useState(false);
  useEffect(() => {
    if (!onHome) {
      setHowVisible(false);
      return;
    }
    const el = document.getElementById("how");
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setHowVisible(e.isIntersecting), { rootMargin: "-35% 0px -45% 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [onHome]);
  return (
    <header className={s.header}>
      <div className={`wrap ${s.row}`}>
        <Link href="/" className={s.brand} aria-label="Stockpot home">
          <Wordmark />
        </Link>
        <nav className={s.nav} aria-label="Main">
          <Link href="/#how" className={`${s.link} ${s.wide}`} aria-current={howVisible ? "location" : undefined}>
            How it works
          </Link>
          <Link href="/stats" className={`${s.link} ${s.wide}`} aria-current={here("/stats")}>
            Live stats
          </Link>
          {isConnected && (
            <Link href="/pots" className={s.link} aria-current={here("/pots")}>
              My pots
            </Link>
          )}
          <Link
            href="/start"
            className={`btn btn-primary btn-sm ${isConnected ? s.wide : ""}`}
            aria-current={here("/start")}
          >
            Start a pot
          </Link>
          <ConnectButton />
        </nav>
      </div>
    </header>
  );
}
