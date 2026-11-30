"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import type { Address } from "viem";
import { useReadContract, useReadContracts } from "wagmi";
import { potAbi } from "@/lib/abi/Pot";
import { potFactoryAbi } from "@/lib/abi/PotFactory";
import { usd } from "@/lib/pot";
import { PAYOUT_CHOICES } from "@/lib/stocks";
import { useStockAddresses } from "@/lib/useStockAddresses";
import { FACTORY_ADDRESS } from "@/lib/wagmi";
import s from "./stats.module.css";

const STATUS_LABEL = ["Filling up", "Running", "Finished"];
type Filter = "all" | 0 | 1 | 2;

/** Counts up to a number when it first appears or changes. */
function CountUp({ value, format = (v: number) => String(Math.round(v)) }: { value: number; format?: (v: number) => string }) {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(reduce ? value : 0);
  useEffect(() => {
    if (reduce) {
      setShown(value);
      return;
    }
    const from = shown;
    const start = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const k = Math.min(1, (t - start) / 900);
      setShown(from + (value - from) * (1 - Math.pow(1 - k, 3)));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, reduce]);
  return <>{format(shown)}</>;
}

export default function StatsPage() {
  const factory = FACTORY_ADDRESS as Address;
  const stocks = useStockAddresses();
  const tickerOf = useMemo(() => {
    const m: Record<string, string> = {};
    for (const [t, addr] of Object.entries(stocks)) m[addr.toLowerCase()] = t;
    return m;
  }, [stocks]);

  const { data: count } = useReadContract({
    address: factory,
    abi: potFactoryAbi,
    functionName: "potCount",
    query: { enabled: Boolean(FACTORY_ADDRESS), refetchInterval: 30_000 },
  });
  const n = Number(count ?? 0n);

  const { data: potAddrs } = useReadContracts({
    contracts: Array.from({ length: n }, (_, i) => ({
      address: factory,
      abi: potFactoryAbi,
      functionName: "allPots" as const,
      args: [BigInt(i)] as const,
    })),
    query: { enabled: n > 0 },
  });
  const pots = (potAddrs ?? []).map((d) => d.result as Address | undefined).filter(Boolean) as Address[];

  const fields = ["name", "memberCount", "round", "status", "totalUsdcContributed", "maxMembers", "stock", "contribution"] as const;
  const { data: potData } = useReadContracts({
    contracts: pots.flatMap((p) => fields.map((f) => ({ address: p, abi: potAbi, functionName: f }))),
    query: { enabled: pots.length > 0, refetchInterval: 30_000 },
  });

  const rows = pots
    .map((p, i) => {
      const get = (k: number) => potData?.[i * fields.length + k]?.result;
      return {
        address: p,
        name: (get(0) as string) ?? "…",
        members: Number((get(1) as bigint) ?? 0n),
        round: Number((get(2) as bigint) ?? 0n),
        status: Number(get(3) ?? 0),
        contributed: (get(4) as bigint) ?? 0n,
        maxMembers: Number((get(5) as bigint) ?? 0n),
        ticker: tickerOf[((get(6) as string) ?? "").toLowerCase()] ?? "",
        contribution: get(7) as bigint | undefined,
      };
    })
    .reverse(); // newest first

  const seats = rows.reduce((t, r) => t + r.members, 0);
  const rounds = rows.reduce((t, r) => t + (r.status === 2 ? r.maxMembers : r.round), 0);
  const contributed = rows.reduce((t, r) => t + r.contributed, 0n);
  const finished = rows.filter((r) => r.status === 2).length;

  const [filter, setFilter] = useState<Filter>("all");
  const [stockFilter, setStockFilter] = useState<string | null>(null);
  const inStock = rows.filter((r) => !stockFilter || r.ticker === stockFilter);
  const shown = inStock.filter((r) => filter === "all" || r.status === filter);
  const countOf = (f: Filter) => (f === "all" ? inStock.length : inStock.filter((r) => r.status === f).length);

  // What people are saving into: pots and USDC paid in, per payout stock.
  const byStock = PAYOUT_CHOICES.map((st) => {
    const mine = rows.filter((r) => r.ticker === st.ticker);
    return { ticker: st.ticker, company: st.company, pots: mine.length, paid: mine.reduce((t, r) => t + r.contributed, 0n) };
  });
  const maxPots = Math.max(1, ...byStock.map((b) => b.pots));

  if (!FACTORY_ADDRESS) {
    return (
      <div className={`wrap ${s.empty}`}>
        <p>Stats appear here as soon as the contracts are live on Base mainnet.</p>
      </div>
    );
  }

  return (
    <>
      <section className={s.band} aria-labelledby="stats-title">
        <div className="wrap">
          <div className={s.head}>
            <h1 id="stats-title">Live stats</h1>
            <p className={s.live}>
              <span className={s.dot} aria-hidden="true" />
              Read straight from the Stockpot contracts on Base, refreshed every 30 seconds. Nothing here is
              self-reported.
            </p>
          </div>
          <div className={s.tiles}>
            {[
              { v: n, l: "Pots started" },
              { v: seats, l: "Seats filled" },
              { v: Number(contributed) / 1e6, l: "USDC paid in", f: (x: number) => `$${Math.round(x).toLocaleString("en-US")}` },
              { v: rounds, l: "Rounds paid out" },
              { v: finished, l: "Pots completed" },
            ].map((t, i) => (
              <motion.div
                key={t.l}
                className={s.tile}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.06 }}
              >
                <span className={s.tileValue}>
                  <CountUp value={t.v} format={t.f} />
                </span>
                <span className={s.tileLabel}>{t.l}</span>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <div className={`wrap ${s.body}`}>
        <section className={s.saving} aria-labelledby="saving-title">
          <div className={s.savingHead}>
            <h2 id="saving-title">What people are saving into</h2>
            <p>Tap a stock to see its pots.</p>
          </div>
          <ul className={s.stockBars}>
            {byStock.map((b, i) => (
              <li key={b.ticker}>
                <button
                  className={s.stockBar}
                  data-on={stockFilter === b.ticker}
                  aria-pressed={stockFilter === b.ticker}
                  onClick={() => setStockFilter(stockFilter === b.ticker ? null : b.ticker)}
                >
                  <span className={s.stockName}>
                    {b.company}
                    <span className={s.ticker}>{b.ticker}</span>
                  </span>
                  <span className={s.barTrack} aria-hidden="true">
                    <motion.span
                      initial={{ width: 0 }}
                      animate={{ width: `${(b.pots / maxPots) * 100}%` }}
                      transition={{ duration: 0.9, delay: i * 0.08, ease: "easeOut" }}
                    />
                  </span>
                  <span className={s.stockNums}>
                    <span>
                      <strong>{b.pots}</strong> {b.pots === 1 ? "pot" : "pots"}
                    </span>
                    <span className={s.paidIn}>{usd(b.paid)} paid in</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="pots-title">
          <div className={s.listHead}>
            <h2 id="pots-title">
              {stockFilter ? (
                <>
                  Pots paying out in {byStock.find((b) => b.ticker === stockFilter)?.company}{" "}
                  <button className={s.clear} onClick={() => setStockFilter(null)}>
                    Show all stocks
                  </button>
                </>
              ) : (
                "Every pot"
              )}
            </h2>
            <div className={s.filters} role="tablist" aria-label="Filter pots">
              {(["all", 0, 1, 2] as Filter[]).map((f) => (
                <button key={String(f)} role="tab" aria-selected={filter === f} data-on={filter === f} onClick={() => setFilter(f)}>
                  {f === "all" ? "All" : STATUS_LABEL[f]}
                  <span className={s.count}>{countOf(f)}</span>
                </button>
              ))}
            </div>
          </div>

          {shown.length === 0 ? (
            <p className={s.none}>{rows.length === 0 ? "No pots yet. Be the first:" : "No pots here yet."} <Link href="/start">Start a pot</Link></p>
          ) : (
            <ul className={s.list}>
              <li className={s.colHead} aria-hidden="true">
                <span>Pot</span>
                <span>Seats</span>
                <span>Status</span>
                <span>Paid in</span>
              </li>
              {shown.map((r) => (
                <li key={r.address} className={s.row} data-status={r.status}>
                  <Link href={`/pot/?address=${r.address}`} className={s.rowLink}>
                    <span className={s.potCell}>
                      <span className={s.potName}>{r.name}</span>
                      <span className={s.potMeta}>
                        {r.contribution !== undefined ? `${usd(r.contribution)} a round` : ""}
                        {r.ticker && <span className={s.ticker}>{r.ticker}</span>}
                      </span>
                    </span>
                    <span className={s.seats} aria-label={`${r.members} of ${r.maxMembers} seats taken`}>
                      <span className={s.dots}>
                        {Array.from({ length: r.maxMembers }, (_, i) => (
                          <i key={i} data-filled={i < r.members} />
                        ))}
                      </span>
                      <span className={s.seatText}>
                        {r.members}/{r.maxMembers}
                      </span>
                    </span>
                    <span className={s.statusCell}>
                      <span className={s.chip} data-status={r.status}>
                        {STATUS_LABEL[r.status]}
                        {r.status === 1 && `, round ${r.round + 1}`}
                      </span>
                      {r.status === 1 && r.maxMembers > 0 && (
                        <span className={s.progress} aria-hidden="true">
                          <span style={{ width: `${(r.round / r.maxMembers) * 100}%` }} />
                        </span>
                      )}
                    </span>
                    <span className={s.paid}>{usd(r.contributed)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
