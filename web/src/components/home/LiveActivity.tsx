"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { keccak256, type Address } from "viem";
import { timeAgo, useActivity, type Activity } from "@/lib/useActivity";
import s from "./LiveActivity.module.css";

/** A small avatar coloured from the address, so the same person always looks the same. */
function Avatar({ addr }: { addr: Address }) {
  const h = keccak256(addr);
  const hue = parseInt(h.slice(2, 6), 16) % 360;
  const hue2 = (hue + 40 + (parseInt(h.slice(6, 8), 16) % 80)) % 360;
  return (
    <span
      className={s.avatar}
      aria-hidden="true"
      style={{ background: `linear-gradient(135deg, hsl(${hue} 70% 55%), hsl(${hue2} 75% 40%))` }}
    />
  );
}

function Line({ a }: { a: Activity }) {
  const who = <span className={s.who}>{`${a.who.slice(0, 4)}…${a.who.slice(-4)}`}</span>;
  const pot = <strong>{a.potName}</strong>;
  switch (a.kind) {
    case "created":
      return <>{who} started {pot}</>;
    case "joined":
      return <>{who} joined {pot}</>;
    case "paid":
      return <>{who} paid round {a.round} in {pot}</>;
    case "payout":
      return <>{who} collected round {a.round} of {pot} in stock</>;
  }
}

export function LiveActivity() {
  const { items } = useActivity();
  return <ActivityBar items={items} />;
}

export function ActivityBar({ items }: { items: Activity[] }) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const [, tick] = useState(0);

  useEffect(() => {
    if (items.length < 2 || paused) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t = setInterval(() => setI((x) => (x + 1) % items.length), reduced ? 8000 : 4500);
    return () => clearInterval(t);
  }, [items.length, paused]);

  // keep "x minutes ago" fresh
  useEffect(() => {
    const t = setInterval(() => tick((x) => x + 1), 30_000);
    return () => clearInterval(t);
  }, []);

  if (!items.length) return null;
  const a = items[i % items.length];

  return (
    <div
      className={s.bar}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <span className={s.live} aria-hidden="true" />
      <Link key={a.key} href={`/pot/?address=${a.pot}`} className={s.item}>
        <Avatar addr={a.who} />
        <span className={s.text}>
          <Line a={a} />
        </span>
      </Link>
      {a.time !== undefined && <span className={s.time}>{timeAgo(a.time)}</span>}
      <Link href="/stats" className={s.all}>
        See all <span aria-hidden="true">›</span>
      </Link>
    </div>
  );
}
