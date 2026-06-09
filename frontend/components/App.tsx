"use client";
import { useEffect, useState } from "react";
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { parseEther, formatEther } from "viem";
import { ConnectButton } from "./ConnectButton";

const ADDR = (process.env.NEXT_PUBLIC_CONTRACT_ADDRESS || "0x0") as `0x${string}`;
const ABI = [
  { name: "start", type: "function", stateMutability: "payable", inputs: [{ name: "targetDays", type: "uint256" }], outputs: [] },
  { name: "checkIn", type: "function", stateMutability: "nonpayable", inputs: [{ name: "id", type: "uint256" }], outputs: [] },
  { name: "getStreak", type: "function", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }], outputs: [{ type: "tuple", components: [{ name: "user", type: "address" }, { name: "stake", type: "uint256" }, { name: "targetDays", type: "uint256" }, { name: "currentStreak", type: "uint256" }, { name: "lastCheckin", type: "uint256" }, { name: "active", type: "bool" }, { name: "failed", type: "bool" }, { name: "createdAt", type: "uint256" }] }] },
  { name: "getMyStreaks", type: "function", stateMutability: "view", inputs: [{ name: "u", type: "address" }], outputs: [{ type: "uint256[]" }] },
  { name: "forfeitPot", type: "function", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { name: "totalStreaks", type: "function", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
] as const;

function StreakCard({ id, busy, w }: any) {
  const { data: s, refetch } = useReadContract({ address: ADDR, abi: ABI, functionName: "getStreak", args: [id] });
  if (!s) return null;
  const pct = s.targetDays > 0n ? Math.min(100, Number(s.currentStreak*100n/s.targetDays)) : 0;
  const canCheckIn = s.active && !s.failed && (Date.now()/1000 - Number(s.lastCheckin)) >= 86400;
  return (
    <div className="bg-gray-900 border border-gray-800 rounded-2xl p-4 space-y-2">
      <div className="flex justify-between"><span className="font-bold">🔥 {s.currentStreak.toString()} / {s.targetDays.toString()} days</span><span className={`text-xs ${s.failed?"text-red-400":s.active?"text-green-400":"text-gray-500"}`}>{s.failed?"Failed":s.active?"Active":"Done"}</span></div>
      <div className="h-2 bg-gray-800 rounded-full overflow-hidden"><div className="h-full bg-gradient-to-r from-amber-500 to-orange-500 transition-all" style={{width:`${pct}%`}} /></div>
      <div className="text-xs text-gray-500">Staked {formatEther(s.stake)} USDC</div>
      {s.active && !s.failed && <button onClick={()=>w(id)} disabled={busy||!canCheckIn} className="w-full py-2 bg-amber-500 text-black font-bold rounded-lg hover:bg-amber-400 disabled:opacity-40 text-sm">{busy?"...":canCheckIn?"✅ Check In Today":"Already checked in"}</button>}
    </div>
  );
}

export default function App() {
  const { address, isConnected } = useAccount();
  const [form, setForm] = useState({ days: "30", stake: "10" });
  const { data: total, refetch: rTotal } = useReadContract({ address: ADDR, abi: ABI, functionName: "totalStreaks" });
  const { data: pot } = useReadContract({ address: ADDR, abi: ABI, functionName: "forfeitPot" });
  const { data: mine, refetch: rMy } = useReadContract({ address: ADDR, abi: ABI, functionName: "getMyStreaks", args: address ? [address] : undefined, query: { enabled: !!address } });
  const { writeContract, data: txHash, isPending, reset } = useWriteContract();
  const { isSuccess, isLoading: isConfirming } = useWaitForTransactionReceipt({ hash: txHash, query: { enabled: !!txHash } });
  useEffect(() => { if(!isSuccess) return; rTotal(); rMy(); reset(); }, [isSuccess]); // eslint-disable-line
  const busy = isPending || isConfirming;
  const w = (id: bigint) => writeContract({ address: ADDR, abi: ABI, functionName: "checkIn", args: [id] });

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white flex flex-col">
      <header className="border-b border-gray-800 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3"><span className="text-2xl">🔥</span><span className="font-bold text-lg">Arc Streak</span><span className="text-xs bg-amber-500/20 text-amber-400 border border-amber-500/30 px-2 py-0.5 rounded-full">{total?.toString() ?? "0"} streaks</span></div>
        <ConnectButton />
      </header>
      <main className="flex-1 max-w-xl mx-auto w-full px-4 py-8 space-y-6">
        <div className="text-center"><h1 className="text-4xl font-extrabold bg-gradient-to-br from-amber-400 to-orange-500 bg-clip-text text-transparent">Daily Streak 🔥</h1><p className="text-gray-400 text-sm mt-1">Check in daily. Miss a day, lose your stake.</p></div>
        {busy && <div className="text-center text-sm text-amber-400 bg-amber-500/10 border border-amber-500/20 rounded-xl py-3 animate-pulse">{isPending ? "Confirm in wallet..." : "Processing..."}</div>}
        <div className="bg-gradient-to-br from-amber-500/10 to-orange-500/10 border border-amber-500/20 rounded-2xl p-4 text-center"><div className="text-xs text-gray-500">Forfeit Pot (bonus for finishers)</div><div className="text-xl font-black text-amber-300">{pot?formatEther(pot):"0"} USDC</div></div>
        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 space-y-4">
          <h2 className="font-semibold">Start a Streak</h2>
          <div className="grid grid-cols-2 gap-3"><div className="space-y-1"><label className="text-xs text-gray-500 uppercase tracking-wider">Target Days</label><input value={form.days} onChange={e=>setForm(f=>({...f,days:e.target.value}))} type="number" className="w-full bg-gray-800 border border-gray-700 rounded-xl px-3 py-2.5 text-sm focus:outline-none" /></div><div className="space-y-1"><label className="text-xs text-gray-500 uppercase tracking-wider">Stake (USDC)</label><input value={form.stake} onChange={e=>setForm(f=>({...f,stake:e.target.value}))} type="number" className="w-full bg-gray-800 border border-gray-700 rounded-xl px-3 py-2.5 text-sm focus:outline-none" /></div></div>
          <button onClick={()=>writeContract({address:ADDR,abi:ABI,functionName:"start",args:[BigInt(form.days||"1")],value:parseEther(form.stake||"0")})} disabled={!isConnected||busy} className="w-full py-3 font-bold rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-black hover:opacity-90 disabled:opacity-40">{busy?"...":"Start Streak 🔥"}</button>
        </div>
        {mine && mine.length > 0 && <div className="space-y-3"><h2 className="text-xs text-gray-500 uppercase tracking-widest">My Streaks</h2>{mine.slice().reverse().map(id => <StreakCard key={id.toString()} id={id} busy={busy} w={w} />)}</div>}
      </main>
      <footer className="border-t border-gray-800 py-4 text-center text-gray-600 text-xs">Built on <a href="https://arc.network" target="_blank" rel="noopener noreferrer" className="text-amber-400 hover:underline">Arc Network</a></footer>
    </div>
  );
}
