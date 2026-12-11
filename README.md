<p align="center">
  <img src="web/public/og.png" alt="Stockpot: your ajo, paid out in real stocks" width="720">
</p>

# Stockpot

**Your ajo, paid out in real stocks.** Stockpot is a rotating savings circle on Base. Friends each pay a few dollars of USDC every round, and each round one of them collects the whole pot as Coinbase tokenized stock: NVIDIA, Apple, Meta or Alphabet. Part of every payout stays locked until that person has paid all their remaining rounds, so nobody can collect early and disappear.

**Try it: [usestockpot.vercel.app](https://usestockpot.vercel.app)** · Built for **Base Stocks Maxxing**, track **Meme and Community Economies** ("Local-first stock apps").

## Why

Hundreds of millions of people already save this way. It's called ajo or esusu in Nigeria, susu in Ghana and the Caribbean, chama in Kenya, stokvel in South Africa, tontine in francophone Africa, tanda in Mexico, chit fund in India, arisan in Indonesia and paluwagan in the Philippines. Two things hold these circles back:

1. **The payout is cash**, which loses value fast in high-inflation economies.
2. **Trust.** The classic failure is someone who collects early and then stops paying. So circles stay small and only include people who already know each other.

Stockpot fixes both. The payout is a real stock, and **the stock you collect is your collateral**.

## How it works

1. **Start a pot.** Pick the amount ($1 to $25 a round), the number of people (3 to 10), how often (daily or weekly) and the stock. Share the invite link.
2. **Everyone pays each round** in USDC. Base Account users can switch on auto-pay; everyone else taps Pay.
3. **Each round, one member collects.** A keeper buys the stock on Aerodrome. The pot checks the stock it receives against Chainlink's price (1% slippage guard) and pays it to that round's collector.
4. **The lock.** When you collect, stock worth 1.25× what you still owe stays frozen in the pot, and a slice unfreezes with each round you pay. If you skip a round after collecting, your frozen stock pays that round's collector. If you skip before collecting, the missed amount comes out of your own payout.

```mermaid
flowchart LR
  A[Members pay USDC] --> B[Pot]
  B -->|keeper swaps on Aerodrome| C[Stock]
  C -->|checked against Chainlink| D[This round's collector]
  D -->|1.25x of what they still owe| E[Frozen in the pot]
  E -->|a slice per round paid| D
  E -->|if they skip| F[That round's collector]
```

## What's in it

- **Web app:** start, join, pay and claim from any wallet on Base. The homepage has a video hero, live stock prices, an interactive pot demo and a lock simulator, plus a live activity bar of real pots. **Live stats** shows every pot on-chain. When you collect, you get a **shareable payout card** for WhatsApp or X.
- **Agent skill:** a [Bankr](https://bankr.bot) skill, so you can start, join, pay and claim by talking to Bankr on X, Telegram or Farcaster.
- **Keeper:** collects auto-payments, settles rounds that are due, and pushes stock to members. It runs every 15 minutes, test-running each settlement before sending it.
- **Contracts:** no admin control over funds, not upgradeable, verified source code.

## Live on Base mainnet

| What | Address |
| --- | --- |
| PotFactory (creates every pot; verified, exact match) | [`0x7Dfcb2Ca510afE1766D63c2CA6EE67C6e7Be1313`](https://basescan.org/address/0x7Dfcb2Ca510afE1766D63c2CA6EE67C6e7Be1313#code) |
| Example pot, "Bankr test" (verified, exact match) | [`0xbf93D4b2Ec6b94e6D554a2cc1Fda1B49b2781787`](https://basescan.org/address/0xbf93D4b2Ec6b94e6D554a2cc1Fda1B49b2781787#code) |
| Owner (configuration only, cannot move funds) | `0xE2456263C1109790433F8428ecA4C05f8941550f` |
| Keeper (pays gas only; every call it makes is open to anyone) | `0x12b695f48BeC9AD5bdF1591b2b4De93746160857` |

- **Payout stocks in the app:** NVDAc, AAPLc, METAc and GOOGLc, the four with Aerodrome pools the keeper can buy from. The factory also has TSLAc, MSFTc and AMZNc switched on, ready for when there's liquidity.
- **Allowlisted router:** Aerodrome's equity SwapRouter `0x698cb2b6dd822994581fea6ea4fc755d1363a92f`.
- **Live pots:** see [Live stats](https://usestockpot.vercel.app/stats/).

### Real usage

- The **Bankr test** pot has three members. Round 1 was paid by tweeting `@bankrbot pay my stockpot round`. Bankr ran the Stockpot skill and sent the payment from the member's own wallet.
- Rounds settle on mainnet through Aerodrome, with every fill checked against Chainlink.

## Use Stockpot from Bankr

`skills/stockpot` is a Bankr skill. To install it, tell Bankr:

```
install the stockpot skill from https://github.com/TheEammneulChinedu/stockpot/tree/main/skills/stockpot
```

Then talk to it in plain words: "start a stockpot for 3 people, $2 a week, in NVIDIA", "join this pot: <link>", "pay my stockpot round", "withdraw my stock". The skill's scripts read Base directly and only build unsigned transactions. Bankr submits them from your own wallet after you confirm. The scripts have no dependencies, and the ABI encoder is checked against viem.

## Signing in

Any wallet on Base works.

- **Desktop:** a browser wallet (MetaMask, Rabby, OKX and others are detected automatically), or WalletConnect with a phone wallet.
- **Phone:** WalletConnect from Chrome or Safari, or open the site inside a wallet's own browser. Where WalletConnect's relay is blocked, as it is in Nigeria, an "Open in your wallet app" option copies the link for the wallet's browser.
- **Base Account:** email or passkey. It's the only wallet that supports **auto-pay** (spend permissions). Its sign-in page is blocked in some countries, so it's never the only option.

Every transaction carries the Builder Code `bc_ft9no3f0` (ERC-8021).

## How a round settles

1. `pullAll()`: the pot pulls each auto-pay member's contribution through their Base Account spend permission. A failed pull is skipped and never blocks the round.
2. `settleRound(target, spender, data)`: anyone can call this once everyone has paid or the round's deadline has passed.
   - Misses are handled first: frozen stock is taken, or a debt is recorded.
   - The collector's own debts are repaid in USDC.
   - `swapAmount()` USDC is swapped through an allowlisted router. The pot ignores what the calldata claims and checks the stock it actually received against `Chainlink price × B20 multiplier × (1 − slippage)`, with slippage at 1% by default and capped at 3%.
   - Settlement reverts if the price feed is stale (more than 26 hours old, as at weekends), so it never settles at Friday's price.
3. **Payout:** `1.25 × remaining obligation` stays frozen and the rest is claimable. `claimFor()` pushes it to the member; if a transfer is blocked, only that claim reverts, never the pot.

**Keeper fairness rules:**
- A round with missed payments is never settled until it has been open for at least 24 hours.
- Misses are never counted on a Saturday or Sunday (New York time).
- Rounds where everyone has paid settle straight away.

**Safety rails:**
- No admin control over funds, and no upgradeability.
- Beta caps: $1–$25 a round and 3–10 members.
- Slippage guard capped at 3%.
- Reentrancy guard.

## Repo

| Folder | What |
| --- | --- |
| `contracts/` | Foundry. `PotFactory.sol` handles configuration, CREATE2 pots and Chainlink pricing; `Pot.sol` is one circle. 17 tests. |
| `web/` | Next.js 15 static app: `/`, `/start`, `/pot?address=`, `/pots`, `/stats`. |
| `keeper/` | One-shot tick script (tsx + viem): pull, settle, push. |
| `skills/stockpot/` | The Bankr skill: `SKILL.md` plus zero-dependency scripts. |
| `.github/workflows/keeper.yml` | Runs the keeper. Triggered every 15 minutes by cron-job.org, with GitHub's own timer as a backup; never two runs at once. |

## Run it

```bash
# contracts
cd contracts
forge install foundry-rs/forge-std --no-git   # once: test library, not committed
forge test                                     # 17 tests (via_ir; see foundry.toml)

# web
cd ../web
cp .env.production .env.local   # live factory, builder code, stocks, WalletConnect project ID
npm install && npm run dev      # or: npm run build → static site in out/

# keeper (one tick)
cd ../keeper && npm install
KEEPER_PRIVATE_KEY=0x… FACTORY_ADDRESS=0x… BUILDER_CODE=… npm run tick

# verify a pot on Basescan
cd ../contracts && ETHERSCAN_API_KEY=… bash verify-pot.sh 0xPotAddress
```

To deploy your own factory: run `contracts/check.sh` (read-only checks against live Base), then `OWNER=0x… ./deploy.sh` (uses the encrypted keystore account `stockpot-owner`). Coinbase B20 stocks use **8 decimals**; the contracts read decimals from each token.

## What's next

- Choose a country flag when you join, visible only to your own pot.
- More payout stocks, starting with Tesla, as USDC pools open up on Aerodrome or Hydrex.
- Auto-pay inside the Base App mini-app, once spend permissions are supported there.
- A custom domain, and getting the contracts marked as trusted with wallet security scanners.

## Not legal or investment advice

Coinbase tokenized stocks are available only to eligible persons outside the US and carry no voting rights. Pooling contributions to buy securities can raise regulatory questions in some countries; get advice before scaling beyond the capped beta.
