import { connectorsForWallets } from '@rainbow-me/rainbowkit';
import { metaMaskWallet, injectedWallet, rainbowWallet, walletConnectWallet } from '@rainbow-me/rainbowkit/wallets';
import { sepolia, hardhat } from 'wagmi/chains';
import { createConfig, http } from 'wagmi';

export const MEDITRUST_CONTRACT_ADDRESS = process.env.NEXT_PUBLIC_CONTRACT_ADDRESS || "0x8464135c8F25Da09e49BC8782676a84730C318bC";

export const getEtherscanTxUrl = (txHash: string) => {
  return `https://sepolia.etherscan.io/tx/${txHash}`;
};

export const getEtherscanAddressUrl = (address: string = MEDITRUST_CONTRACT_ADDRESS) => {
  return `https://sepolia.etherscan.io/address/${address}`;
};

const connectors = connectorsForWallets(
  [
    {
      groupName: 'Popular & Injected',
      wallets: [injectedWallet, metaMaskWallet, rainbowWallet, walletConnectWallet],
    },
  ],
  {
    appName: 'MediTrust AI',
    projectId: 'a5cf6e838634cf4cfbdc7eeeb1ef748b',
  }
);

export const config = createConfig({
  connectors,
  chains: [hardhat, sepolia],
  transports: {
    [hardhat.id]: http('http://127.0.0.1:8545'),
    [sepolia.id]: http(),
  },
  ssr: true,
});


