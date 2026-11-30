"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { usePublicClient, useReadContracts } from "wagmi";
import type { Address } from "viem";
import { PAYOUT_CHOICES } from "@/lib/stocks";
import { feedAbi, loadDayMoves, sessionStart, type DayMove } from "@/lib/marketHistory";
import s from "./StockStrip.module.css";

/**
 * Live prices for the launch stocks, read straight from the Chainlink feeds on Base that Stockpot's
 * contracts settle against. No API key, and nothing that depends on coinbase.com, so it works in
 * every country. Price per token = feed price per share x the token's B20 multiplier.
 */

// Chainlink equity feeds on Base (same addresses the factory was configured with).
const FEEDS: Record<string, Address> = {
  AAPLc: "0x787f13dEa48Db0897CbCDD985de77809D837F988",
  AMZNc: "0x06A8E4b3aBB3B7543d8396FB2B763d22820cB295",
  GOOGLc: "0x5bF49E0ffA937CE2FfF033c739aD7C634c4D34F2",
  METAc: "0x6526aE6797A76123638b863AeE4dD27Ba4E4b27D",
  MSFTc: "0xeB10A6c9aa7E537aEd766C08c35Dae35B321b18c",
  NVDAc: "0x04689a41629776563E6822F76f2e57D148d28513",
  TSLAc: "0xFaf869185383a24F8cb00e27BdA6b63B9905DCb4",
};

const TOKENS: Record<string, Address> = {
  NVDAc: "0xb20000000000000000000078ee7ce2fE4908108C",
  AAPLc: "0xb200000000000000000000C2e324d24d7eEcd1fb",
  TSLAc: "0xb2000000000000000000001e800a7f5189430cD0",
  MSFTc: "0xB200000000000000000000Ab99cFa739E253872B",
  AMZNc: "0xb200000000000000000000d9192b6B456483C2E8",
  GOOGLc: "0xb2000000000000000000002D0BA3164cc74f58B7",
  METAc: "0xb2000000000000000000008bC8786B856E61707C",
};

const multiplierAbi = [
  { type: "function", name: "multiplier", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
] as const;

// Only the stocks a pot can pay out in, so the strip matches the Start a pot page.
const stocks = PAYOUT_CHOICES.filter((st) => FEEDS[st.ticker] && TOKENS[st.ticker]);
const feedList = stocks.map((st) => FEEDS[st.ticker]);

const contracts = stocks.flatMap((st) => [
  { address: FEEDS[st.ticker], abi: feedAbi, functionName: "latestRoundData" } as const,
  { address: FEEDS[st.ticker], abi: feedAbi, functionName: "decimals" } as const,
  { address: TOKENS[st.ticker], abi: multiplierAbi, functionName: "multiplier" } as const,
]);

/** Regular US trading hours (9:30 to 16:00 New York time, Monday to Friday). Holidays not included. */
function usMarketOpen(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    weekday: "short",
    hour: "numeric",
    minute: "numeric",
    hourCycle: "h23",
  }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  if (get("weekday") === "Sat" || get("weekday") === "Sun") return false;
  const mins = Number(get("hour")) * 60 + Number(get("minute"));
  return mins >= 9 * 60 + 30 && mins < 16 * 60;
}

function ago(seconds: number) {
  if (seconds < 90) return "just now";
  const m = Math.round(seconds / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 48) return `${h} h ago`;
  return `${Math.round(h / 24)} days ago`;
}

const usd = (v: number) =>
  `$${v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function Arrow({ dir }: { dir: "up" | "down" | "flat" }) {
  return (
    <svg className={`${s.arrow} ${dir === "down" ? s.arrowDown : ""}`} viewBox="0 0 12 12" aria-hidden>
      <path d="M6 1.5 10.5 7H7.5v3.5h-3V7H1.5z" fill="currentColor" />
    </svg>
  );
}

function Spark({ points, dir, live }: { points: number[]; dir: "up" | "down" | "flat"; live: boolean }) {
  if (points.length < 2) return <div className={s.sparkEmpty} />;
  const w = 120;
  const h = 32;
  const min = Math.min(...points);
  const max = Math.max(...points);
  const range = max - min || 1;
  const xy = points.map((p, i) => [(i / (points.length - 1)) * w, h - 3 - ((p - min) / range) * (h - 6)] as const);
  const d = xy.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  const [ex, ey] = xy[xy.length - 1];
  return (
    <svg className={`${s.spark} ${dir === "down" ? s.sparkDown : dir === "up" ? s.sparkUp : ""}`} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden>
      <path d={`${d} L${w} ${h} L0 ${h} Z`} className={s.sparkFill} />
      <path d={d} className={s.sparkLine} vectorEffect="non-scaling-stroke" />
      <circle cx={ex} cy={ey} r="2.5" className={live ? s.sparkDotLive : s.sparkDot} />
    </svg>
  );
}

export function StockStrip() {
  const client = usePublicClient();
  const { data } = useReadContracts({
    contracts,
    allowFailure: true,
    query: { refetchInterval: 20_000, refetchOnWindowFocus: true },
  });

  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);

  // Previous close and today's path, loaded once per session.
  const start = sessionStart(now);
  const [moves, setMoves] = useState<(DayMove | null)[]>([]);
  useEffect(() => {
    if (!client) return;
    let alive = true;
    loadDayMoves(client, feedList, start)
      .then((m) => alive && setMoves(m))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [client, start]);

  const prices = useMemo(() => {
    const out: Record<string, { price: number; raw: number; mult: number; updatedAt: number } | undefined> = {};
    stocks.forEach((st, i) => {
      const round = data?.[i * 3]?.result as readonly [bigint, bigint, bigint, bigint, bigint] | undefined;
      const dec = data?.[i * 3 + 1]?.result as number | undefined;
      const mult = data?.[i * 3 + 2]?.result as bigint | undefined;
      if (!round || dec == null || round[1] <= 0n) return;
      // Missing multiplier means 1:1 with the share.
      const m = mult && mult > 0n ? Number(mult) / 1e18 : 1;
      const raw = Number(round[1]) / 10 ** dec;
      out[st.ticker] = { price: raw * m, raw, mult: m, updatedAt: Number(round[3]) };
    });
    return out;
  }, [data]);

  // Ticks seen while the page is open extend the sparkline in real time.
  const [ticks, setTicks] = useState<Record<string, number[]>>({});
  const last = useRef<Record<string, number>>({});
  const [moved, setMoved] = useState<Record<string, "up" | "down">>({});
  useEffect(() => {
    const flash: Record<string, "up" | "down"> = {};
    const add: Record<string, number> = {};
    for (const [t, p] of Object.entries(prices)) {
      if (!p) continue;
      const prev = last.current[t];
      if (prev != null && p.raw !== prev) {
        flash[t] = p.raw > prev ? "up" : "down";
        add[t] = p.raw;
      }
      last.current[t] = p.raw;
    }
    if (Object.keys(add).length) {
      setTicks((cur) => {
        const next = { ...cur };
        for (const [t, v] of Object.entries(add)) next[t] = [...(cur[t] ?? []), v].slice(-40);
        return next;
      });
    }
    if (Object.keys(flash).length) {
      setMoved(flash);
      const timer = setTimeout(() => setMoved({}), 1800);
      return () => clearTimeout(timer);
    }
  }, [prices]);

  const open = usMarketOpen(new Date(now));
  const newest = Math.max(0, ...Object.values(prices).map((p) => p?.updatedAt ?? 0));
  const haveAny = newest > 0;

  return (
    <section className={s.section} aria-labelledby="stocks-title">
      <div className={`wrap ${s.row}`}>
        <div className={s.head}>
          <h2 id="stocks-title" className={s.title}>
            Pots pay out in real, 1:1 backed shares issued by Coinbase on Base
          </h2>
          {haveAny && (
            <p className={s.status} role="status">
              <span className={open ? s.dotLive : s.dotClosed} aria-hidden />
              {open ? "US market open" : "US market closed"}
            </p>
          )}
        </div>
        <ul className={s.list}>
          {stocks.map((st, i) => {
            const p = prices[st.ticker];
            const move = moves[i];
            const tick = moved[st.ticker];
            const change = p && move ? (p.raw - move.prevClose) / move.prevClose : null;
            const dir: "up" | "down" | "flat" =
              change == null || Math.abs(change) < 0.00005 ? "flat" : change > 0 ? "up" : "down";
            const tail = ticks[st.ticker] ?? [];
            const nowRaw = p?.raw ?? move?.series.at(-1);
            const series = move
              ? [...move.series.slice(0, -1), ...tail, ...(nowRaw != null && tail.at(-1) !== nowRaw ? [nowRaw] : [])]
              : [];
            return (
              <li
                key={st.ticker}
                className={`${s.item} ${dir === "up" ? s.itemUp : dir === "down" ? s.itemDown : ""} ${tick ? s.ticked : ""}`}
              >
                <span className={s.company}>{st.company}</span>
                <span className={s.ticker}>{st.ticker}</span>
                <div className={s.priceRow}>
                  <span
                    className={`${s.price} ${tick === "up" ? s.up : tick === "down" ? s.down : ""}`}
                    aria-live="polite"
                  >
                    {p ? usd(p.price) : <span className={s.loading}>loading</span>}
                  </span>
                  {change != null && (
                    <span
                      key={tick ? `${st.ticker}-${p?.raw}` : st.ticker}
                      className={`${s.badge} ${dir === "up" ? s.badgeUp : dir === "down" ? s.badgeDown : s.badgeFlat} ${tick ? s.nudge : ""}`}
                      aria-label={`${change >= 0 ? "Up" : "Down"} ${Math.abs(change * 100).toFixed(2)}% today`}
                    >
                      {dir !== "flat" && <Arrow dir={dir} />}
                      {`${change >= 0 ? "+" : "−"}${Math.abs(change * 100).toFixed(2)}%`}
                    </span>
                  )}
                </div>
                <Spark points={series} dir={dir} live={open} />
              </li>
            );
          })}
        </ul>
        <p className={s.note}>
          {haveAny
            ? open
              ? `Live prices per token from the Chainlink feeds pots settle against, with the change since yesterday's close. Last update ${ago(now / 1000 - newest)}.`
              : `Prices per token from the Chainlink feeds pots settle against, as of the last trading session (${ago(now / 1000 - newest)}). Pots settle when the market reopens.`
            : "Prices per token from the Chainlink feeds pots settle against."}
        </p>
      </div>
    </section>
  );
}
