"use client";

import { useEffect, useState } from "react";
import { getAbiItem, type Address } from "viem";
import { usePublicClient } from "wagmi";
import { potAbi } from "./abi/Pot";
import { potFactoryAbi } from "./abi/PotFactory";
import { FACTORY_ADDRESS } from "./wagmi";

/**
 * Recent onchain activity across every pot, newest first: pots started, people joining, rounds paid
 * and payouts. Read straight from Base logs (no indexer): we walk back from the latest block in
 * small chunks until we have enough events, then look up when each happened.
 */
export type Activity = {
  kind: "created" | "joined" | "paid" | "payout";
  who: Address;
  pot: Address;
  potName: string;
  stock?: Address;
  round?: number;
  amount?: bigint;
  time: number; // unix seconds
  tx: string;
};

const EVENTS = [
  getAbiItem({ abi: potFactoryAbi, name: "PotCreated" }),
  getAbiItem({ abi: potAbi, name: "Joined" }),
  getAbiItem({ abi: potAbi, name: "Contributed" }),
  getAbiItem({ abi: potAbi, name: "RoundSettled" }),
];

const CHUNK = 9_999n; // most public Base RPCs cap a log query at 10,000 blocks
const MAX_CHUNKS = 80; // about 18 days of Base blocks
const PARALLEL = 4;
const WANT = 12;

export function useActivity(refreshMs = 60_000) {
  const client = usePublicClient();
  const [items, setItems] = useState<Activity[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!client || !FACTORY_ADDRESS) return;
    let stop = false;
    const factory = FACTORY_ADDRESS as Address;

    async function load() {
      try {
        const n = (await client!.readContract({ address: factory, abi: potFactoryAbi, functionName: "potCount" })) as bigint;
        const pots = (await Promise.all(
          Array.from({ length: Number(n) }, (_, i) =>
            client!.readContract({ address: factory, abi: potFactoryAbi, functionName: "allPots", args: [BigInt(i)] }),
          ),
        )) as Address[];
        const names = (await Promise.all(
          pots.map((p) => client!.readContract({ address: p, abi: potAbi, functionName: "name" }).catch(() => "a pot")),
        )) as string[];
        const nameOf = new Map(pots.map((p, i) => [p.toLowerCase(), names[i]]));

        const latest = await client!.getBlockNumber();
        type RawLog = Awaited<ReturnType<typeof client.getLogs<undefined, typeof EVENTS>>>[number];
        const found: RawLog[] = [];
        for (let c = 0; c < MAX_CHUNKS && found.length < WANT && !stop; c += PARALLEL) {
          const batch = await Promise.all(
            Array.from({ length: PARALLEL }, (_, k) => {
              const to = latest - BigInt(c + k) * (CHUNK + 1n);
              const from = to - CHUNK;
              if (to < 0n) return Promise.resolve([] as RawLog[]);
              return client!
                .getLogs({ address: [factory, ...pots], events: EVENTS, fromBlock: from < 0n ? 0n : from, toBlock: to })
                .catch(() => [] as RawLog[]);
            }),
          );
          for (const logs of batch) found.push(...logs);
        }

        found.sort((a, b) => Number((b.blockNumber ?? 0n) - (a.blockNumber ?? 0n)) || (b.logIndex ?? 0) - (a.logIndex ?? 0));
        const top = found.slice(0, WANT);
        const blocks = [...new Set(top.map((l) => l.blockNumber!))];
        const times = new Map(
          await Promise.all(
            blocks.map(async (b) => [b, Number((await client!.getBlock({ blockNumber: b })).timestamp)] as const),
          ),
        );

        const out: Activity[] = [];
        for (const l of top) {
          const time = times.get(l.blockNumber!) ?? 0;
          const tx = l.transactionHash ?? "";
          const args = l.args as Record<string, unknown>;
          if (l.eventName === "PotCreated") {
            const pot = args.pot as Address;
            out.push({ kind: "created", who: args.captain as Address, pot, potName: (args.name as string) || nameOf.get(pot.toLowerCase()) || "a pot", stock: args.stock as Address, time, tx });
          } else {
            const pot = l.address as Address;
            const potName = nameOf.get(pot.toLowerCase()) ?? "a pot";
            if (l.eventName === "Joined") out.push({ kind: "joined", who: args.member as Address, pot, potName, time, tx });
            else if (l.eventName === "Contributed")
              out.push({ kind: "paid", who: args.member as Address, pot, potName, round: Number(args.round as bigint) + 1, amount: args.amount as bigint, time, tx });
            else if (l.eventName === "RoundSettled")
              out.push({ kind: "payout", who: args.collector as Address, pot, potName, round: Number(args.round as bigint) + 1, time, tx });
          }
        }
        if (!stop) setItems(out);
      } catch {
        // Leave whatever we had; the ticker hides itself when there's nothing to show.
      } finally {
        if (!stop) setReady(true);
      }
    }

    load();
    const t = setInterval(load, refreshMs);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, [client, refreshMs]);

  return { items, ready };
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
