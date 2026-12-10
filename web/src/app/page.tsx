import Link from "next/link";
import { PotWheel } from "@/components/home/PotWheel";
import { LockExplainer } from "@/components/home/LockExplainer";
import { HeroVideo } from "@/components/home/HeroVideo";
import { LiveActivity } from "@/components/home/LiveActivity";
import { HowItRuns } from "@/components/home/HowItRuns";
import { StockStrip } from "@/components/home/StockStrip";
import s from "./page.module.css";


const FAQ = [
  {
    q: "What do I actually own?",
    a: "Coinbase Tokenized Stocks: tokens on Base backed 1:1 by real shares held in regulated custody. They follow the share price and dividends, but they do not give you voting rights.",
  },
  {
    q: "Who can join a pot?",
    a: "Anyone 18 or older in a country where Coinbase tokenized stocks are offered. That excludes the United States and sanctioned countries.",
  },
  {
    q: "What if someone stops paying?",
    a: "If they already collected, their frozen stock pays their share. If they haven't collected yet, what they missed is taken out of their own payout and given to whoever was short.",
  },
  {
    q: "Who holds the money?",
    a: "Each pot is its own smart contract on Base. Nobody, including us, can move funds out of it except to members by the pot's rules. During the beta, pots are capped at $25 a round and 10 members.",
  },
  {
    q: "What does it cost?",
    a: "No Stockpot fee during the beta. You pay a few cents of Base network fees when you join and pay, plus the swap's normal trading cost, and the pot refuses any trade more than 1% worse than the Chainlink reference price.",
  },
  {
    q: "Can the stock go down?",
    a: "Yes. You are buying shares, and their price moves. Only put in what you are comfortable holding in stocks.",
  },
];

export default function Home() {
  return (
    <>
      <section className={s.hero} aria-labelledby="hero-title">
        <div className={s.stage}>
          <HeroVideo />
          <div className={`wrap ${s.heroTop}`}>
          <h1 id="hero-title" className={s.headline}>
            Your ajo, <span className={s.headlineAccent}>paid out in real stocks.</span>
          </h1>
          <div className={s.heroAside}>
            <p className={s.lede}>
              Save with your people, a few dollars a round. Each round one of you collects the whole pot as NVIDIA,
              Apple, Meta or Google stock on Base.
            </p>
            <div className={s.ctas}>
              <Link href="/start" className="btn btn-primary">
                Start a pot
              </Link>
              <a href="#lock" className={`btn ${s.ghostLight}`}>
                How the lock works
              </a>
            </div>
            <LiveActivity />
          </div>
          </div>
        </div>
        <div className={`wrap ${s.demo}`}>
          <PotWheel />
        </div>
      </section>

      <LockExplainer />

      <section className={s.how} id="how" aria-labelledby="how-title">
        <div className="wrap">
          <h2 id="how-title" className={s.sectionTitle}>
            How a pot runs
          </h2>
          <HowItRuns />
          <p className={s.aside}>
            You may know it as ajo or esusu in Nigeria, susu in Ghana, chama in Kenya, stokvel in South Africa or tanda in
            Mexico: friends saving together and taking turns to collect. Stockpot is the same circle, paid out in stocks.
          </p>
        </div>
      </section>

      <StockStrip />

      <section className={s.faq} aria-labelledby="faq-title">
        <div className={`wrap ${s.faqGrid}`}>
          <h2 id="faq-title" className={s.sectionTitle}>
            Questions people ask in the group chat
          </h2>
          <div className={s.faqList}>
            {FAQ.map((f) => (
              <details key={f.q} className={s.qa}>
                <summary>{f.q}</summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className={s.cta} aria-labelledby="cta-title">
        <div className={`wrap ${s.ctaRow}`}>
          <h2 id="cta-title">Whose turn is it this week?</h2>
          <Link href="/start" className={`btn btn-inverse ${s.ctaBtn}`}>
            Start a pot
          </Link>
        </div>
      </section>
    </>
  );
}
