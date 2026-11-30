"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import s from "./HowItRuns.module.css";

const STEPS = [
  {
    title: "Start a pot",
    body: "Pick 3 to 10 people, an amount from $1 to $25, daily or weekly, and the stock it pays out in. You take seat 1 and collect first.",
  },
  {
    title: "Share the link",
    body: "Drop it in your WhatsApp group or on X. Friends open it in their wallet app and take the next seat. The pot starts when it's full.",
  },
  {
    title: "Pay each round",
    body: "Everyone taps Pay once a round. As soon as all have paid, the round settles within minutes on a weekday.",
  },
  {
    title: "Collect your turn",
    body: "On your turn, the pot buys the stock at a fair price and it lands in your wallet, with part frozen until you've paid every round.",
  },
];

const PEOPLE = ["Ada", "Bayo", "Chidi", "Dami", "Efe"];

function Visual({ step }: { step: number }) {
  if (step === 0)
    return (
      <div className={s.card}>
        <p className={s.cardTitle}>Office ajo</p>
        <dl className={s.facts}>
          <div>
            <dt>People</dt>
            <dd>5</dd>
          </div>
          <div>
            <dt>Each round</dt>
            <dd>$5</dd>
          </div>
          <div>
            <dt>How often</dt>
            <dd>Weekly</dd>
          </div>
          <div>
            <dt>Pays out in</dt>
            <dd>NVIDIA</dd>
          </div>
        </dl>
        <p className={s.note}>You&apos;re seat 1: you collect $25 of NVIDIA in round 1.</p>
      </div>
    );
  if (step === 1)
    return (
      <div className={s.card}>
        <div className={s.bubble}>
          <p>Our ajo is now on Stockpot 🫶 Take a seat:</p>
          <p className={s.link}>usestockpot.vercel.app/pot/…</p>
        </div>
        <ul className={s.seats} aria-label="Seats filling up">
          {PEOPLE.map((p, i) => (
            <motion.li key={p} initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.25 + i * 0.35 }}>
              <span>{p[0]}</span>
              {p}
            </motion.li>
          ))}
        </ul>
        <motion.p className={s.note} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 2.1 }}>
          5 of 5 seats taken: the pot starts.
        </motion.p>
      </div>
    );
  if (step === 2)
    return (
      <div className={s.card}>
        <p className={s.cardTitle}>Round 1</p>
        <ul className={s.paid}>
          {PEOPLE.map((p, i) => (
            <li key={p}>
              <span className={s.avatar}>{p[0]}</span>
              {p}
              <motion.span className={s.tick} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.3 + i * 0.4 }}>
                Paid $5
              </motion.span>
            </li>
          ))}
        </ul>
        <motion.p className={s.note} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 2.4 }}>
          Everyone&apos;s in: $25 settles into NVIDIA stock.
        </motion.p>
      </div>
    );
  return (
    <div className={s.card}>
      <p className={s.cardTitle}>Chidi collects round 3</p>
      <p className={s.big}>$25 of NVIDIA</p>
      <div className={s.split}>
        <motion.span className={s.wallet} initial={{ width: "0%" }} animate={{ width: "50%" }} transition={{ delay: 0.3, duration: 0.8 }} />
        <motion.span className={s.frozen} initial={{ width: "0%" }} animate={{ width: "50%" }} transition={{ delay: 0.3, duration: 0.8 }} />
      </div>
      <div className={s.splitKey}>
        <span>
          <i className={s.keyWallet} /> $12.50 in his wallet now
        </span>
        <span>
          <i className={s.keyFrozen} /> $12.50 frozen: he still owes 2 rounds ($10 × 1.25)
        </span>
      </div>
    </div>
  );
}

export function HowItRuns() {
  const [step, setStep] = useState(0);
  const [touched, setTouched] = useState(false);
  const reduce = useReducedMotion();

  // Walk through the steps on its own until someone picks one.
  useEffect(() => {
    if (touched || reduce) return;
    const t = setTimeout(() => setStep((v) => (v + 1) % STEPS.length), 5500);
    return () => clearTimeout(t);
  }, [step, touched, reduce]);

  return (
    <div className={s.root}>
      <ol className={s.steps} role="tablist" aria-label="How a pot runs">
        {STEPS.map((st, i) => (
          <li key={st.title}>
            <button
              role="tab"
              aria-selected={step === i}
              className={s.step}
              data-on={step === i}
              onClick={() => {
                setStep(i);
                setTouched(true);
              }}
            >
              <span className={s.num}>{i + 1}</span>
              <span className={s.stepText}>
                <span className={s.stepTitle}>{st.title}</span>
                <span className={s.stepBody}>{st.body}</span>
              </span>
              {step === i && !touched && !reduce && <motion.span className={s.progress} key={step} initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 5.5, ease: "linear" }} />}
            </button>
            {step === i && (
              <div className={s.inline} aria-hidden="true">
                <Visual step={i} />
              </div>
            )}
          </li>
        ))}
      </ol>
      <div className={s.stage} role="tabpanel" aria-live="polite">
        <AnimatePresence mode="wait">
          <motion.div key={step} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.25 }}>
            <Visual step={step} />
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
