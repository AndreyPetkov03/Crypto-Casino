# 🎯 Crypto Casino - Decentralized Prediction Market (Demo)

> **⚠️ DISCLAIMER**: This project is a non-commercial demonstration built for educational and portfolio purposes. It uses testnet tokens only and does not involve real money, gambling, or financial transactions. All bets and payouts occur entirely on blockchain testnets (e.g., Sepolia).

A decentralized prediction market where users can create and join binary bets about real-world events using testnet tokens only.

## 🏗️ Project Status: Phase 1 Complete ✅

**What's Built:**
- ✅ Complete `BetEscrow` smart contract with escrow logic
- ✅ Comprehensive test suite (13 passing tests) 
- ✅ Deployment scripts for testnet
- ✅ Security features (ReentrancyGuard, access control)
- ✅ OpenZeppelin standards implementation

## 🚀 Features

### 🧠 Smart Contract Features
- **Individual Bet Management**: Each bet is its own contract instance
- **Secure Escrow**: Funds are locked until resolution
- **Oracle Resolution**: Configurable oracle system for bet outcomes
- **Bet Lifecycle**: Open → Matched → Resolved/Cancelled
- **Fee System**: Configurable fee percentage
- **Security**: ReentrancyGuard protection and input validation

### 🔧 Key Functions
- `fundBet()`: Maker funds their side of the bet
- `joinBet()`: Taker joins by matching the stake  
- `cancelBet()`: Maker can cancel unmatched bets
- `resolveBet()`: Oracle resolves with true/false outcome

## 🏛️ Architecture

```
Frontend (Phase 2) ↔ BetFactory (Phase 2) ↔ BetEscrow ↔ MockOracle
                                              ↓
                                         Testnet (Sepolia)
```

**Current Implementation:**
- `BetEscrow.sol`: Individual bet contract with full lifecycle management
- Test suite covering all major scenarios
- Deployment scripts for local and testnet deployment

**Planned (Phase 2):**
- `BetFactory.sol`: Deploy and manage multiple bets
- `MockOracle.sol`: Proper oracle infrastructure  
- Frontend: Next.js + TypeScript + TailwindCSS
- Wallet Integration: Wagmi + RainbowKit

## 🛠️ Tech Stack

**Smart Contracts:**
- Solidity ^0.8.20
- Hardhat development framework
- OpenZeppelin contracts (ReentrancyGuard, Ownable)
- Comprehensive test suite with Chai

**Deployment:**
- Ethereum Sepolia testnet
- Hardhat deployment scripts
- Contract verification ready

## 📊 Test Results

```bash
  BetEscrow
    Deployment
      ✔ Should set the correct bet parameters
      ✔ Should set the correct oracle and fee
    Bet Funding and Joining  
      ✔ Should allow maker to fund the bet
      ✔ Should allow taker to join after maker funds
      ✔ Should not allow taker to join with wrong amount
      ✔ Should not allow maker to join own bet
    Bet Cancellation
      ✔ Should allow maker to cancel unfunded bet
      ✔ Should allow maker to cancel funded but unmatched bet
      ✔ Should not allow non-maker to cancel bet
    Bet Resolution
      ✔ Should allow oracle to resolve bet with maker winning
      ✔ Should allow oracle to resolve bet with taker winning
      ✔ Should not allow non-oracle to resolve bet  
      ✔ Should not allow resolution before resolution time

  13 passing (706ms)
```

## 🚀 Quick Start

### Prerequisites
- Node.js (v16 or higher)
- npm or yarn
- Git

### Installation

```bash
# Clone the repository
git clone https://github.com/AndreyPetkov03/Crypto-Casino.git
cd Crypto-Casino

# Install dependencies
npm install

# Compile contracts
npx hardhat compile

# Run tests
npx hardhat test

# Start local hardhat node
npx hardhat node

# Deploy to local network (in another terminal)
npx hardhat run scripts/deploy.js

# Deploy to Sepolia testnet (requires .env setup)
npx hardhat run scripts/deploy.js --network sepolia
```

### Environment Setup

1. Copy `.env.example` to `.env`
2. Fill in your configuration:
   ```bash
   SEPOLIA_URL=https://ethereum-sepolia-rpc.publicnode.com
   PRIVATE_KEY=your_private_key_here
   ETHERSCAN_API_KEY=your_etherscan_api_key_here
   ```

## 📝 How It Works

1. **Create Bet**: User deploys a `BetEscrow` contract with event details
2. **Fund Bet**: Maker sends their stake to the contract
3. **Join Bet**: Another user matches the stake to activate the bet
4. **Wait**: Bet remains active until resolution time
5. **Resolve**: Oracle determines outcome and winner receives funds

## 🔒 Security Features

- **ReentrancyGuard**: Prevents reentrancy attacks
- **Access Control**: Only authorized addresses can perform critical functions
- **Input Validation**: All inputs are validated before processing
- **OpenZeppelin Standards**: Built on battle-tested contract libraries
- **Comprehensive Testing**: 13 test cases covering edge cases

## 🎯 Next Steps (Phase 2)

1. **BetFactory Contract**: Deploy and manage multiple bets
2. **MockOracle Contract**: Proper oracle infrastructure
3. **Frontend Development**: Next.js + TypeScript + TailwindCSS
4. **Wallet Integration**: Wagmi + RainbowKit  
5. **UI Components**: Bet creation, joining, dashboard
6. **Testnet Deployment**: Live demo on Sepolia

## 📋 Project Structure

```
crypto-casino/
├── contracts/
│   └── BetEscrow.sol       # Individual bet contract
├── test/
│   └── BetEscrow.test.js   # Comprehensive test suite
├── scripts/
│   └── deploy.js           # Deployment script
├── artifacts/              # Compiled contracts
├── cache/                  # Hardhat cache
├── .env.example           # Environment template
├── .gitignore             # Git ignore rules
├── hardhat.config.js      # Hardhat configuration
├── package.json           # Dependencies
├── PROGRESS.md            # Development progress
└── README.md              # This file
```

## 🤝 Contributing

This is a portfolio/demonstration project. Feel free to fork and extend it for your own learning purposes!

## 📄 License

MIT License - see the [LICENSE](LICENSE) file for details.

## 🔗 Links

- **Repository**: [https://github.com/AndreyPetkov03/Crypto-Casino](https://github.com/AndreyPetkov03/Crypto-Casino)
- **Developer**: [AndreyPetkov03](https://github.com/AndreyPetkov03)

---

**Built with ❤️ for learning and demonstration purposes only**
