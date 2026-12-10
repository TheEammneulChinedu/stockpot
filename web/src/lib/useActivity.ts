"use client";

import { useEffect, useState } from "react";
import { createPublicClient, fallback, getAbiItem, http, type Address } from "viem";
import { base } from "viem/chains";
import { potAbi } from "./abi/Pot";
import { potFactoryAbi } from "./abi/PotFactory";
import { FACTORY_ADDRESS } from "./wagmi";

/**
 * Recent activity across every pot, newest first: pots started, people joining, rounds paid and
 * payouts. Two passes:
 *  1. From each pot's current state (always works): who joined and who has collected. No times.
 *  2. From Base event logs, walking back from the latest block, which adds exact times. Public RPCs
 *     limit log searches, so this goes one small chunk at a time across several RPCs, and if it
 *     fails the first pass stays on screen.
 */
export type Activity = {
  kind: "created" | "joined" | "paid" | "payout";
  who: Address;
  pot: Address;
  potName: string;
  round?: number;
  time?: number; // unix seconds, when known
  key: string;
};

// A dedicated client: several public Base RPCs, tried in turn if one refuses or rate-limits.
const client = createPublicClient({
  chain: base,
  batch: { multicall: true },
  transport: fallback([
    http("https://mainnet.base.org"),
    http("https://base-rpc.publicnode.com"),
    http("https://base.llamarpc.com"),
    http("https://1rpc.io/base"),
  ]),
});

const EVENTS = [
  getAbiItem({ abi: potFactoryAbi, name: "PotCreated" }),
  getAbiItem({ abi: potAbi, name: "Joined" }),
  getAbiItem({ abi: potAbi, name: "Contributed" }),
  getAbiItem({ abi: potAbi, name: "RoundSettled" }),
];
const WANT = 12;
const MAX_BLOCKS_BACK = 900_000n; // about 3 weeks of Base blocks

type PotInfo = { pot: Address; name: string; captain: Address; members: Address[]; collected: boolean[] };

async function readPots(factory: Address): Promise<PotInfo[]> {
  const n = Number(await client.readContract({ address: factory, abi: potFactoryAbi, functionName: "potCount" }));
  const pots = (await Promise.all(
    Array.from({ length: n }, (_, i) =>
      client.readContract({ address: factory, abi: potFactoryAbi, functionName: "allPots", args: [BigInt(i)] }),
    ),
  )) as Address[];
  return Promise.all(
    pots.map(async (pot) => {
      const [name, captain, members] = await Promise.all([
        client.readContract({ address: pot, abi: potAbi, functionName: "name" }).catch(() => "a pot"),
        client.readContract({ address: pot, abi: potAbi, functionName: "captain" }),
        client.readContract({ address: pot, abi: potAbi, functionName: "members" }),
      ]);
      const list = members as readonly { account: Address; collected: boolean }[];
      return {
        pot,
        name: name as string,
        captain: captain as Address,
        members: list.map((m) => m.account),
        collected: list.map((m) => m.collected),
      };
    }),
  );
}

/** Pass 1: activity we can see in each pot's state right now, newest pots first. */
function fromState(pots: PotInfo[]): Activity[] {
  const out: Activity[] = [];
  for (const p of [...pots].reverse()) {
    p.collected.forEach((c, i) => {
      if (c) out.push({ kind: "payout", who: p.members[i], pot: p.pot, potName: p.name, round: i + 1, key: `s-pay-${p.pot}-${i}` });
    });
    [...p.members].reverse().forEach((m, i) =>
      out.push({ kind: "joined", who: m, pot: p.pot, potName: p.name, key: `s-join-${p.pot}-${i}` }),
    );
    if (!p.members.length) out.push({ kind: "created", who: p.captain, pot: p.pot, potName: p.name, key: `s-new-${p.pot}` });
  }
  return out.slice(0, WANT);
}

/** Pass 2: the same story from event logs, with times. Throws if the RPCs won't serve logs. */
async function fromLogs(factory: Address, pots: PotInfo[]): Promise<Activity[]> {
  const nameOf = new Map(pots.map((p) => [p.pot.toLowerCase(), p.name]));
  const addresses = [factory, ...pots.map((p) => p.pot)];
  const latest = await client.getBlockNumber();
  const floor = latest > MAX_BLOCKS_BACK ? latest - MAX_BLOCKS_BACK : 0n;

  type RawLog = Awaited<ReturnType<typeof client.getLogs<undefined, typeof EVENTS>>>[number];
  const found: RawLog[] = [];
  let chunk = 10_000n;
  let to = latest;
  let failures = 0;
  while (to > floor && found.length < WANT) {
    const from = to - chunk + 1n > floor ? to - chunk + 1n : floor;
    try {
      const logs = await client.getLogs({ address: addresses, events: EVENTS, fromBlock: from, toBlock: to });
      found.push(...logs);
      to = from - 1n;
      failures = 0;
    } catch {
      // Too wide for this RPC, or rate-limited: narrow the window and try again, then give up.
      failures++;
      if (chunk > 1_000n) chunk /= 2n;
      if (failures > 6) throw new Error("logs unavailable");
      await new Promise((r) => setTimeout(r, 400));
    }
  }

  found.sort((a, b) => Number((b.blockNumber ?? 0n) - (a.blockNumber ?? 0n)) || (b.logIndex ?? 0) - (a.logIndex ?? 0));
  const top = found.slice(0, WANT);
  const times = new Map<bigint, number>();
  for (const b of new Set(top.map((l) => l.blockNumber!))) {
    times.set(b, Number((await client.getBlock({ blockNumber: b })).timestamp));
  }

  return top.map((l) => {
    const args = l.args as Record<string, unknown>;
    const time = times.get(l.blockNumber!);
    const key = `${l.transactionHash}-${l.logIndex}`;
    if (l.eventName === "PotCreated") {
      const pot = args.pot as Address;
      return { kind: "created", who: args.captain as Address, pot, potName: (args.name as string) || "a pot", time, key };
    }
    const pot = l.address as Address;
    const potName = nameOf.get(pot.toLowerCase()) ?? "a pot";
    if (l.eventName === "Joined") return { kind: "joined", who: args.member as Address, pot, potName, time, key };
    if (l.eventName === "Contributed")
      return { kind: "paid", who: args.member as Address, pot, potName, round: Number(args.round as bigint) + 1, time, key };
    return { kind: "payout", who: args.collector as Address, pot, potName, round: Number(args.round as bigint) + 1, time, key };
  });
}

export function useActivity(refreshMs = 120_000) {
  const [items, setItems] = useState<Activity[]>([]);

  useEffect(() => {
    if (!FACTORY_ADDRESS) return;
    const factory = FACTORY_ADDRESS as Address;
    let stop = false;
    let timed = false;

    async function load() {
      let pots: PotInfo[] = [];
      try {
        pots = await readPots(factory);
        if (!timed && !stop) setItems(fromState(pots));
      } catch (e) {
        console.warn("[stockpot] activity: could not read pots", e);
        return;
      }
      try {
        const withTimes = await fromLogs(factory, pots);
        if (withTimes.length && !stop) {
          timed = true;
          setItems(withTimes);
        }
      } catch (e) {
        console.warn("[stockpot] activity: event logs unavailable, showing pot state instead", e);
      }
    }

    load();
    const t = setInterval(load, refreshMs);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, [refreshMs]);

  return { items };
}

export function timeAgo(unix: number, now = Date.now() / 1000) {
  const s = Math.max(0, Math.round(now - unix));
  if (s < 60) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} minute${m === 1 ? "" : "s"} ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} hour${h === 1 ? "" : "s"} ago`;
  const d = Math.round(h / 24);
  return `${d} day${d === 1 ? "" : "s"} ago`;
}
