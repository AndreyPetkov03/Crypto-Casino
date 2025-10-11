'use client';

import { useState } from 'react';
import { useAccount } from 'wagmi';
import { ConnectButton } from '@rainbow-me/rainbowkit';

export default function Home() {
  const [count, setCount] = useState(0);
  const { isConnected, address } = useAccount();

  return (
    <div className="min-h-screen bg-gray-900 text-white">
      <div className="container mx-auto px-4 py-8">
        <h1 className="text-4xl font-bold text-center mb-8">
          Crypto Casino
        </h1>
        <p className="text-center text-gray-400 mb-8">
          Decentralized Prediction Market
        </p>
        <div className="text-center">
          <p className="text-green-400 mb-4">✅ Basic Next.js page working!</p>
          <p className="text-blue-400 mb-4">✅ React state working!</p>
          <p className="text-purple-400 mb-4">✅ Web3 setup working!</p>
          
          <div className="mb-8">
            <ConnectButton />
          </div>
          
          {isConnected && (
            <div className="mb-4">
              <p className="text-yellow-400">Connected: {address?.slice(0, 6)}...{address?.slice(-4)}</p>
            </div>
          )}
          
          <div className="flex items-center justify-center space-x-4">
            <button 
              onClick={() => setCount(count - 1)}
              className="px-4 py-2 bg-red-600 hover:bg-red-700 rounded-lg transition-colors"
            >
              -
            </button>
            <span className="text-2xl font-bold">{count}</span>
            <button 
              onClick={() => setCount(count + 1)}
              className="px-4 py-2 bg-green-600 hover:bg-green-700 rounded-lg transition-colors"
            >
              +
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
