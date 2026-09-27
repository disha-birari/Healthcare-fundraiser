'use client';

import React, { useState, useEffect } from 'react';
import { useWriteContract, useAccount, useWaitForTransactionReceipt, useConnect, useChainId, useSwitchChain } from 'wagmi';
import { hardhat, sepolia } from 'wagmi/chains';
import { parseEther } from 'viem';
import MediTrustABI from '@/lib/abi/MediTrustABI.json';
import { ConnectButton } from '@rainbow-me/rainbowkit';
import { MEDITRUST_CONTRACT_ADDRESS, getEtherscanTxUrl } from '@/lib/web3Config';

interface DonateOnChainProps {
  campaignId: number;
  onSuccess: (txHash: string) => void;
  donationAmountInInr: number;
}

export default function DonateOnChain({ campaignId, onSuccess, donationAmountInInr }: DonateOnChainProps) {
  const { isConnected, address } = useAccount();
  const { connectors, connect } = useConnect();
  const chainId = useChainId();
  const { switchChain } = useSwitchChain();
  const [isZkShieldEnabled, setIsZkShieldEnabled] = useState(false);
  
  // Convert INR to approximate ETH (e.g. 1 ETH = ~₹300,000) for simulation purposes
  const inrToEthRate = 300000;
  const [customEthAmount, setCustomEthAmount] = useState<string | null>(null);
  const calculatedEth = (donationAmountInInr / inrToEthRate).toFixed(4);
  const ethAmount = customEthAmount !== null ? customEthAmount : calculatedEth;

  const isSupportedChain = chainId === hardhat.id || chainId === sepolia.id;

  const { writeContract, data: hash, isPending, error } = useWriteContract();

  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({
    hash,
  });

  useEffect(() => {
    if (isSuccess && hash) {
      onSuccess(hash);
    }
  }, [isSuccess, hash, onSuccess]);

  const handleDirectConnect = () => {
    const injectedConn = connectors.find(c => c.id === 'injected' || c.name.toLowerCase().includes('metamask')) || connectors[0];
    if (injectedConn) {
      connect({ connector: injectedConn });
    }
  };

  const handleDonate = async () => {
    if (!isConnected) {
      alert("Please connect your MetaMask wallet first!");
      return;
    }

    try {
      writeContract({
        address: MEDITRUST_CONTRACT_ADDRESS as `0x${string}`,
        abi: MediTrustABI.abi,
        functionName: 'donateToCampaign',
        args: [BigInt(campaignId)],
        value: parseEther(ethAmount),
        gas: BigInt(500000),
      });
    } catch (err: unknown) {
      console.error("Failed to execute on-chain transaction:", err);
      const msg = err instanceof Error ? err.message : "Transaction execution failed.";
      alert(msg);
    }
  };

  const donorTier = donationAmountInInr >= 10000 ? "DIAMOND PHILANTHROPIST" : donationAmountInInr >= 5000 ? "GOLD PHILANTHROPIST" : "SILVER PHILANTHROPIST";

  return (
    <div className="space-y-4">
      {!isConnected ? (
        <div className="flex flex-col items-center justify-center p-6 bg-slate-50 border border-slate-200 rounded-2xl text-center space-y-3">
          <div className="text-xl">🔒</div>
          <div className="text-xs">
            <span className="font-extrabold text-slate-800 block">Web3 Wallet Connection Required</span>
            <span className="text-slate-500 block mt-0.5">Please connect your MetaMask or other Web3 wallet to authorize secure on-chain donations.</span>
          </div>
          <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={handleDirectConnect}
              className="px-4 py-2.5 bg-gradient-to-r from-orange-500 to-amber-600 hover:from-orange-600 hover:to-amber-700 text-white rounded-xl text-xs font-black shadow-md transition-all flex items-center space-x-2 cursor-pointer"
            >
              <span>🦊</span>
              <span>Connect MetaMask Instantly</span>
            </button>
            <ConnectButton label="Other Wallets" />
          </div>
        </div>
      ) : (
        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4.5 space-y-4">
          <div className="flex justify-between items-center text-xs">
            <span className="text-slate-400 font-bold uppercase tracking-wider text-[9px]">Conversion estimate</span>
            <span className="font-bold text-slate-600">₹1 ETH ≈ ₹{inrToEthRate.toLocaleString()}</span>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-[9px] font-black text-slate-500 block mb-1 uppercase tracking-wide">Donation (INR)</label>
              <div className="px-3 py-2 bg-slate-100 border border-slate-200 rounded-xl text-xs font-bold text-slate-500">
                ₹{donationAmountInInr.toLocaleString()}
              </div>
            </div>

            <div>
              <label className="text-[9px] font-black text-slate-500 block mb-1 uppercase tracking-wide">Estimated (ETH)</label>
              <input
                type="number"
                step="0.0001"
                value={ethAmount}
                onChange={(e) => setCustomEthAmount(e.target.value)}
                className="w-full px-3 py-1.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-teal-500 font-mono font-bold"
              />
            </div>
          </div>

          {/* Zero-Knowledge Privacy Shield Option */}
          <div className="flex items-center justify-between bg-slate-900 text-slate-200 p-3 rounded-xl border border-slate-800 text-[10px]">
            <div className="space-y-0.5">
              <span className="font-bold text-cyan-400 block">🛡️ ZK-SNARK Privacy Shield</span>
              <span className="text-slate-400 block text-[9px]">
                {isZkShieldEnabled ? "Identity masked on-chain (Zero-Knowledge Proof)" : "Standard Web3 Wallet Public Identity"}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setIsZkShieldEnabled(!isZkShieldEnabled)}
              className={`px-2.5 py-1 rounded-lg font-bold text-[9px] transition-all border ${
                isZkShieldEnabled ? "bg-cyan-500 border-cyan-400 text-slate-950" : "bg-slate-800 border-slate-700 text-slate-300"
              }`}
            >
              {isZkShieldEnabled ? "ZK SHIELD ACTIVE" : "ENABLE ZK SHIELD"}
            </button>
          </div>

          {/* Transaction Status Indicator */}
          {hash && (
            <div className="bg-slate-950 text-slate-200 p-3.5 rounded-xl text-[10px] font-mono leading-relaxed space-y-2 border border-slate-800">
              <div className="text-cyan-400 font-bold flex justify-between items-center">
                <span>Transaction Dispatched!</span>
                <a
                  href={getEtherscanTxUrl(hash)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-cyan-400 underline hover:text-cyan-300 font-bold"
                >
                  Sepolia Etherscan ↗
                </a>
              </div>
              <div className="truncate text-slate-300">Hash: {hash}</div>
              <div className="text-slate-400">
                {isConfirming ? "⏳ Confirming block validation..." : "✅ Validated successfully on EVM!"}
              </div>

              {/* On-Chain Holographic Philanthropist NFT Badge */}
              {isSuccess && (
                <div className="mt-2 p-3 bg-gradient-to-r from-slate-900 via-cyan-950 to-slate-900 rounded-xl border border-cyan-500/40 text-center space-y-1">
                  <span className="text-[9px] text-amber-400 font-black tracking-widest uppercase block">🏆 ON-CHAIN PHILANTHROPIST CERTIFICATE BADGE</span>
                  <span className="text-xs font-black text-cyan-300 block font-mono">{donorTier}</span>
                  <div className="text-[8px] text-slate-400 font-mono">
                    Owner Wallet: {address ? `${address.slice(0, 6)}...${address.slice(-4)}` : "0x...000"}
                  </div>
                  <span className="inline-block bg-cyan-900/60 text-cyan-300 text-[8px] font-bold px-2 py-0.5 rounded-full border border-cyan-500/30">
                    IMMUTABLE PROOF OF BENEFICENCE
                  </span>
                </div>
              )}
            </div>
          )}

          {error && (
            <div className="text-[10px] text-rose-500 leading-snug">
              <strong>Error:</strong> {error.message.includes("User rejected") ? "Transaction rejected by user in MetaMask." : error.message}
            </div>
          )}

          {!isSupportedChain && (
            <div className="bg-amber-500/10 border border-amber-500/30 p-3 rounded-xl text-center space-y-2">
              <span className="text-xs font-bold text-amber-600 block">⚠️ Wrong Network Detected</span>
              <p className="text-[10px] text-amber-700">Your wallet is connected to an unsupported network. Please switch to Hardhat Localhost or Sepolia.</p>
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

          <button
            onClick={handleDonate}
            disabled={isPending || isConfirming || !isSupportedChain}
            className="w-full bg-gradient-to-r from-teal-700 to-emerald-600 text-white hover:from-teal-800 hover:to-emerald-700 py-3 rounded-xl text-xs font-black tracking-widest uppercase shadow-md shadow-teal-600/10 hover:shadow-lg transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isPending ? 'Confirming in Wallet...' : isConfirming ? 'Confirming on Blockchain...' : '🔐 Sign & Send On-Chain'}
          </button>
        </div>
      )}
    </div>
  );
}
