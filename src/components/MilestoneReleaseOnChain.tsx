'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useWriteContract, useAccount, useWaitForTransactionReceipt, useConnect, useChainId, useSwitchChain } from 'wagmi';
import { hardhat, sepolia } from 'wagmi/chains';
import MediTrustABI from '@/lib/abi/MediTrustABI.json';
import { MEDITRUST_CONTRACT_ADDRESS, getEtherscanTxUrl, getEtherscanAddressUrl } from '@/lib/web3Config';
import { ConnectButton } from '@rainbow-me/rainbowkit';

interface MilestoneReleaseProps {
  campaignId: number;
  patientName: string;
  isHospitalVerified: boolean;
  onTrancheReleased?: (step: number, txHash: string) => void;
  onVerifiedOnChain?: (txHash: string) => void;
}

const defaultMilestones = [
  { step: 0, title: "Admission Deposit", percent: 30, desc: "Initial Hospital Admission & ICU Lock (30%)" },
  { step: 1, title: "Surgical Execution", percent: 40, desc: "Surgical Procedure & Therapy Execution (40%)" },
  { step: 2, title: "Post-Op Settlement", percent: 30, desc: "Post-Op Recovery & Discharge Settlement (30%)" },
];

export default function MilestoneReleaseOnChain({
  campaignId,
  patientName,
  isHospitalVerified,
  onTrancheReleased,
  onVerifiedOnChain
}: MilestoneReleaseProps) {
  const { isConnected } = useAccount();
  const { connectors, connect } = useConnect();
  const chainId = useChainId();
  const { switchChain } = useSwitchChain();
  const isSupportedChain = chainId === hardhat.id || chainId === sepolia.id;
  const [activeActionStep, setActiveActionStep] = useState<number | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);
  const handledHashRef = useRef<string | null>(null);

  const handleDirectConnect = () => {
    const injectedConn = connectors.find(c => c.id === 'injected' || c.name.toLowerCase().includes('metamask')) || connectors[0];
    if (injectedConn) {
      connect({ connector: injectedConn });
    }
  };

  const { writeContract, data: hash, isPending, error } = useWriteContract();

  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({
    hash,
  });

  useEffect(() => {
    if (isSuccess && hash && handledHashRef.current !== hash) {
      handledHashRef.current = hash;
      if (isVerifying) {
        if (onVerifiedOnChain) onVerifiedOnChain(hash);
        const timer = setTimeout(() => setIsVerifying(false), 0);
        return () => clearTimeout(timer);
      } else if (activeActionStep !== null) {
        if (onTrancheReleased) onTrancheReleased(activeActionStep, hash);
        const timer = setTimeout(() => setActiveActionStep(null), 0);
        return () => clearTimeout(timer);
      }
    }
  }, [isSuccess, hash, isVerifying, activeActionStep, onVerifiedOnChain, onTrancheReleased]);

  const handleVerifyOnChain = async () => {
    if (!isConnected) {
      alert("Please connect your Web3 wallet first!");
      return;
    }
    setIsVerifying(true);
    try {
      writeContract({
        address: MEDITRUST_CONTRACT_ADDRESS as `0x${string}`,
        abi: MediTrustABI.abi,
        functionName: 'verifyCampaign',
        args: [BigInt(campaignId)],
        gas: BigInt(500000),
      });
    } catch (err: unknown) {
      console.error("Verification transaction failed:", err);
      setIsVerifying(false);
      const msg = err instanceof Error ? err.message : "On-chain verification execution failed.";
      alert(msg);
    }
  };

  const handleReleaseTranche = async (step: number) => {
    if (!isConnected) {
      alert("Please connect your Web3 wallet first!");
      return;
    }
    if (!isHospitalVerified) {
      alert("Campaign must be hospital-verified before releasing milestone escrow tranches!");
      return;
    }

    setActiveActionStep(step);
    setIsVerifying(false);
    try {
      writeContract({
        address: MEDITRUST_CONTRACT_ADDRESS as `0x${string}`,
        abi: MediTrustABI.abi,
        functionName: 'releaseMilestoneTranche',
        args: [BigInt(campaignId), step],
        gas: BigInt(500000),
      });
    } catch (err: unknown) {
      console.error("Tranche release transaction failed:", err);
      setActiveActionStep(null);
      const msg = err instanceof Error ? err.message : "On-chain milestone release failed.";
      alert(msg);
    }
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 text-slate-100 space-y-5 shadow-xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-3.5">
        <div>
          <div className="flex items-center space-x-2">
            <span className="text-emerald-400 font-black text-xs uppercase tracking-widest font-mono">🔐 Smart Contract Escrow</span>
            <span className="bg-slate-800 text-slate-300 text-[9px] font-mono px-2 py-0.5 rounded border border-slate-700">
              {chainId === hardhat.id ? 'Hardhat Local (31337)' : chainId === sepolia.id ? 'Sepolia Testnet' : 'Unsupported Network'}
            </span>
          </div>
          <h4 className="text-sm font-extrabold text-white mt-1">3-Tranche Milestone Payouts — {patientName}</h4>
        </div>

        <a
          href={getEtherscanAddressUrl(MEDITRUST_CONTRACT_ADDRESS)}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[10px] text-cyan-400 hover:text-cyan-300 font-mono font-bold flex items-center space-x-1 shrink-0"
        >
          <span>🌐 View Contract on Etherscan</span>
          <span>↗</span>
        </a>
      </div>

      {!isConnected ? (
        <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-4 text-center space-y-3">
          <p className="text-xs text-slate-400">Connect contract owner/hospital auditor wallet to manage on-chain escrow releases.</p>
          <div className="flex flex-col sm:flex-row justify-center items-center gap-2.5">
            <button
              type="button"
              onClick={handleDirectConnect}
              className="px-4 py-2 bg-gradient-to-r from-orange-500 to-amber-600 hover:from-orange-600 hover:to-amber-700 text-white rounded-xl text-xs font-black shadow-md transition-all flex items-center space-x-2 cursor-pointer"
            >
              <span>🦊</span>
              <span>Connect MetaMask Instantly</span>
            </button>
            <ConnectButton label="Other Wallets" />
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Hospital Verification Banner */}
          <div className="flex items-center justify-between bg-slate-950 p-3.5 rounded-xl border border-slate-800">
            <div className="space-y-0.5">
              <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider block">Hospital Audit Status</span>
              <div className="flex items-center space-x-2">
                <span className={`w-2 h-2 rounded-full ${isHospitalVerified ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`} />
                <span className={`text-xs font-bold ${isHospitalVerified ? 'text-emerald-400' : 'text-amber-400'}`}>
                  {isHospitalVerified ? 'Verified by Hospital Authority' : 'Pending On-Chain Verification'}
                </span>
              </div>
            </div>

            {!isHospitalVerified && (
              <button
                onClick={handleVerifyOnChain}
                disabled={isPending || isConfirming || !isSupportedChain}
                className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold px-3.5 py-1.5 rounded-lg shadow-md transition-all cursor-pointer disabled:opacity-50"
              >
                {isPending && isVerifying ? 'Signing...' : isConfirming && isVerifying ? 'Confirming...' : '✔ Authorize & Verify On-Chain'}
              </button>
            )}
          </div>

          {!isSupportedChain && (
            <div className="bg-amber-500/10 border border-amber-500/30 p-3 rounded-xl text-center space-y-2">
              <span className="text-xs font-bold text-amber-400 block">⚠️ Wrong Network Detected</span>
              <p className="text-[10px] text-amber-200">Switch to Hardhat Localhost or Sepolia to manage on-chain escrow releases.</p>
              <div className="flex justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => switchChain?.({ chainId: hardhat.id })}
                  className="px-3 py-1.5 bg-teal-600 hover:bg-teal-700 text-white rounded-lg text-[10px] font-bold cursor-pointer"
                >
                  Switch to Hardhat (31337)
                </button>
                <button
                  type="button"
                  onClick={() => switchChain?.({ chainId: sepolia.id })}
                  className="px-3 py-1.5 bg-slate-700 hover:bg-slate-800 text-white rounded-lg text-[10px] font-bold cursor-pointer"
                >
                  Switch to Sepolia
                </button>
              </div>
            </div>
          )}

          {/* 3 Milestone Tranches */}
          <div className="space-y-3">
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider block">Milestone Escrow Tranches</span>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {defaultMilestones.map((m) => (
                <div key={m.step} className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 flex flex-col justify-between space-y-3">
                  <div>
                    <div className="flex justify-between items-center text-[10px] font-mono text-slate-400 mb-1">
                      <span>TRANCHE {m.step + 1}</span>
                      <span className="text-cyan-400 font-bold">{m.percent}% Allocation</span>
                    </div>
                    <h5 className="text-xs font-bold text-white leading-snug">{m.title}</h5>
                    <p className="text-[10px] text-slate-400 mt-1 leading-relaxed">{m.desc}</p>
                  </div>

                  <button
                    onClick={() => handleReleaseTranche(m.step)}
                    disabled={!isHospitalVerified || isPending || isConfirming || !isSupportedChain}
                    className="w-full bg-cyan-600 hover:bg-cyan-500 text-white text-[11px] font-bold py-2 rounded-lg transition-all shadow cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    {isPending && activeActionStep === m.step
                      ? 'Signing...'
                      : isConfirming && activeActionStep === m.step
                      ? 'Confirming Block...'
                      : `💸 Release Tranche ${m.step + 1}`}
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Status & Hash Banner */}
          {hash && (
            <div className="bg-slate-950 border border-cyan-500/30 p-3 rounded-xl text-[10px] font-mono leading-relaxed space-y-1">
              <div className="text-cyan-400 font-bold">On-Chain Action Dispatched!</div>
              <div className="truncate text-slate-300">Transaction Hash: {hash}</div>
              <div className="flex justify-between items-center pt-1">
                <span className="text-slate-400">{isConfirming ? "⏳ Confirming block validation..." : "✅ Validated on Sepolia!"}</span>
                <a
                  href={getEtherscanTxUrl(hash)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-cyan-400 hover:underline font-bold"
                >
                  View on Sepolia Etherscan ↗
                </a>
              </div>
            </div>
          )}

          {error && (
            <div className="text-[10px] text-rose-400 leading-snug bg-rose-950/40 p-2.5 rounded-lg border border-rose-900">
              <strong>Error:</strong> {error.message.includes("User rejected") ? "Transaction rejected in MetaMask." : error.message}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
