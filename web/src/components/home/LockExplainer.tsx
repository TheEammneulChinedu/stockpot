"use client";

import { motion } from "motion/react";
import { useMemo, useState } from "react";
import { LOCK_BUFFER } from "@/lib/potMath";
import s from "./LockExplainer.module.css";

/**
 * Follow one member's payout through a 5-person, $5-a-round pot. Same rules as Pot.sol, in dollars at
 * a constant price: at your turn, 1.25 x what you still owe stays frozen (never more than the payout).
 * Each later round you pay unfreezes an equal share; a round you skip is paid from the frozen stock.
 */
const N = 5;
const C = 5;
const POT = N * C;

type Step = { round: number; kind: "before" | "collect" | "paid" | "skipped"; wallet: number; frozen: number; moved: number; text: string };

const money = (v: number) => `$${(Math.round(v * 100) / 100).toLocaleString("en-US", { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;

function simulate(turn: number, skips: Set<number>): Step[] {
  const steps: Step[] = [];
  let wallet = 0;
  let frozen = 0;
  let left = 0;
  for (let r = 0; r < N; r++) {
    if (r < turn) {
      steps.push({ round: r, kind: "before", wallet, frozen, moved: 0, text: `You pay ${money(C)} in. Someone else collects this round.` });
    } else if (r === turn) {
      const owe = C * (N - 1 - turn);
      frozen = Math.min(POT, owe * LOCK_BUFFER);
      wallet = POT - frozen;
      left = N - 1 - turn;
      steps.push({
        round: r,
        kind: "collect",
        wallet,
        frozen,
        moved: 0,
        text:
          owe === 0
            ? `You collect the whole ${money(POT)} as stock. You've already paid every round, so none of it is frozen.`
            : `You collect the whole ${money(POT)} as stock. You still owe ${money(owe)}, so ${money(frozen)} (1.25 × ${money(owe)}${frozen === POT ? ", capped at your payout" : ""}) stays frozen in the pot.${wallet > 0 ? ` ${money(wallet)} is yours right away.` : " Your wallet starts at $0, and the stock moves into it as you pay each remaining round."}`,
      });
    } else if (skips.has(r)) {
      const taken = Math.min(C, frozen);
      frozen -= taken;
      left -= 1;
      steps.push({ round: r, kind: "skipped", wallet, frozen, moved: taken, text: `You skip. ${money(taken)} of your frozen stock pays this round's collector instead, so they're never short.` });
    } else {
      const unfreeze = left > 0 ? frozen / left : 0;
      frozen -= unfreeze;
      wallet += unfreeze;
      left -= 1;
      steps.push({ round: r, kind: "paid", wallet, frozen, moved: unfreeze, text: `You pay ${money(C)}, so ${money(unfreeze)} of your stock unfreezes and moves to your wallet.` });
    }
  }
  return steps;
}

export function LockExplainer() {
  const [turn, setTurn] = useState(0);
  const [skips, setSkips] = useState<Set<number>>(new Set());
  const [at, setAt] = useState(0); // which round is showing

  const steps = useMemo(() => simulate(turn, skips), [turn, skips]);
  const now = steps[at];
  const done = at === N - 1;
  const kept = steps[N - 1].wallet;
  const lost = POT - kept;

  function pickTurn(t: number) {
    setTurn(t);
    setSkips(new Set());
    setAt(t);
  }
  function toggleSkip(r: number) {
    const next = new Set(skips);
    if (next.has(r)) next.delete(r);
    else next.add(r);
    setSkips(next);
    setAt(r);
  }

  return (
    <section className={s.section} id="lock" aria-labelledby="lock-title">
      <div className={`wrap ${s.grid}`}>
        <div className={s.copy}>
          <h2 id="lock-title">Nobody can collect and disappear.</h2>
          <p>
            In a normal ajo, the risk is someone collecting early, then not paying. In Stockpot, part of your payout
            stays frozen in the pot until you&apos;ve paid everything you owe.
          </p>
          <p>
            Every round you pay, a share unfreezes into your wallet. Skip one, and your frozen stock pays that
            round&apos;s collector instead. Nobody has to chase anyone.
          </p>
          <p className={s.small}>
            Why 1.25×? The extra quarter covers the stock price falling up to 20% while it&apos;s frozen.
          </p>
        </div>

        <div className={s.demo} aria-labelledby="lock-sim-title">
          <div className={s.demoHead}>
            <h3 id="lock-sim-title">Try it: what happens if you skip?</h3>
            <p>Pick when you collect, then skip a round or two and watch your stock.</p>
          </div>
          <div className={s.block}>
            <p className={s.label} id="lock-turn">
              Pick when you collect <span>(5 people, {money(C)} a round)</span>
            </p>
            <div className={s.turns} role="radiogroup" aria-labelledby="lock-turn">
              {Array.from({ length: N }, (_, i) => (
                <button key={i} role="radio" aria-checked={turn === i} data-on={turn === i} onClick={() => pickTurn(i)}>
                  <span className={s.long}>Round </span>
                  {i + 1}
                </button>
              ))}
            </div>
          </div>

          <div className={s.block}>
            <p className={s.label} id="lock-rounds">
              Then step through the rounds{turn < N - 1 && <span> (try skipping a payment)</span>}
            </p>
            <ol className={s.timeline} aria-labelledby="lock-rounds">
              {steps.map((st) => (
                <li key={st.round} data-active={st.round === at} data-kind={st.kind}>
                  <button className={s.roundBtn} onClick={() => setAt(st.round)} aria-current={st.round === at ? "step" : undefined}>
                    <span className={s.roundNum}>
                      <span className={s.long}>Round </span>
                      {st.round + 1}
                    </span>
                    <span className={s.roundKind}>
                      {st.kind === "before" ? "You pay" : st.kind === "collect" ? "You collect" : st.kind === "paid" ? "You pay" : "You skip"}
                    </span>
                  </button>
                  {st.round > turn && (
                    <button className={s.skipBtn} data-skip={st.kind === "skipped"} onClick={() => toggleSkip(st.round)} aria-label={`Round ${st.round + 1}: ${st.kind === "skipped" ? "pay instead" : "skip this payment"}`}>
                      {st.kind === "skipped" ? "Undo skip" : "Skip"}
                    </button>
                  )}
                </li>
              ))}
            </ol>
          </div>

          <div className={s.state} aria-live="polite">
            <div className={s.figures}>
              <div>
                <span className={s.figLabel}>In your wallet</span>
                <span className={s.figValue} data-tone="wallet">
                  {money(now.wallet)}
                </span>
              </div>
              <div>
                <span className={s.figLabel}>Frozen in the pot</span>
                <span className={s.figValue} data-tone="frozen">
                  {money(now.frozen)}
                </span>
              </div>
            </div>
            <div className={s.bar} aria-hidden="true">
              <motion.div className={s.barWallet} initial={false} animate={{ width: `${(now.wallet / POT) * 100}%` }} transition={{ type: "spring", stiffness: 140, damping: 22 }} />
              <motion.div className={s.barFrozen} initial={false} animate={{ width: `${(now.frozen / POT) * 100}%` }} transition={{ type: "spring", stiffness: 140, damping: 22 }} />
            </div>
            <p className={s.caption}>
              <strong>Round {at + 1}:</strong> {now.text}
            </p>
            {done && turn < N - 1 && (
              <p className={s.result}>
                {lost === 0
                  ? `You paid every round: all ${money(POT)} of stock is yours.`
                  : `You kept ${money(kept)} of stock. ${money(lost)} covered the ${skips.size === 1 ? "round" : "rounds"} you skipped, so everyone else still got paid in full.`}
              </p>
            )}
            <div className={s.nav}>
              <button className="btn btn-ghost btn-sm" onClick={() => setAt(Math.max(0, at - 1))} disabled={at === 0}>
                Previous round
              </button>
              <button className="btn btn-primary btn-sm" onClick={() => setAt(done ? 0 : at + 1)}>
                {done ? "Start again" : "Next round"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
