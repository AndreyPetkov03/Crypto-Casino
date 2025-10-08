# 🎯 Crypto Casino - Decentralized Prediction Market (Demo)

> **⚠️ DISCLAIMER**: This project is a non-commercial demonstration built for educational and portfolio purposes. It uses testnet tokens only and does not involve real money, gambling, or financial transactions. All bets and payouts occur entirely on blockchain testnets (e.g., Sepolia).

A decentralized prediction market where users can create and join binary bets about real-world events using testnet tokens only.

## 🏗️ Project Status: Phase 2 Complete ✅

**Phase 1 - Individual Bet Contracts:**
- ✅ Complete `BetEscrow` smart contract with escrow logic
- ✅ Security features (ReentrancyGuard, access control)
- ✅ OpenZeppelin standards implementation

**Phase 2 - Factory Pattern & Oracle Infrastructure:**
- ✅ `BetFactory` contract for efficient bet deployment and management
- ✅ `MockOracle` contract with request/resolution system and batch processing
- ✅ Comprehensive test suite (50 passing tests)
- ✅ Enhanced deployment scripts and development tools

## 🚀 Features

### 🧠 Smart Contract Features

**🏭 BetFactory (Factory Pattern):**
- **Efficient Deployment**: Create multiple bets through a single factory
- **Bet Management**: Track, query, and paginate all created bets
- **Parameter Control**: Configurable stake limits and fee percentages
- **User Tracking**: Monitor all bets created by each user
- **Access Control**: Owner functions for oracle and parameter management

**🔮 MockOracle (Resolution System):**
- **Request System**: Request resolution for bet outcomes
- **Batch Processing**: Resolve multiple bets in a single transaction
- **Multi-Resolver**: Support multiple authorized resolvers
- **Emergency Functions**: Owner override capabilities for edge cases

**💰 BetEscrow (Individual Bets):**
- **Secure Escrow**: Funds locked until resolution with ReentrancyGuard
- **Bet Lifecycle**: Open → Matched → Resolved/Cancelled
- **Oracle Integration**: Automated resolution through oracle system
- **Fee Distribution**: Configurable fees sent to contract owner

### 🔧 Key Functions

**Factory Operations:**
- `createBet()`: Deploy new bet through factory
- `getBet(betId)`: Get bet information by ID
- `getUserBets(user)`: Get all bets created by user
- `getActiveBets()`: Get paginated list of active bets

**Oracle Operations:**
- `requestResolution()`: Request bet outcome resolution
- `resolveBet()`: Resolve individual bet with true/false result
- `batchResolveBets()`: Resolve multiple bets efficiently

**Individual Bet Operations:**
- `fundBet()`: Maker funds their side of the bet
- `joinBet()`: Taker matches the stake to activate bet
- `cancelBet()`: Maker cancels unmatched bets

## 🏛️ Architecture

```
Frontend (Phase 3) ↔ BetFactory ↔ BetEscrow ↔ MockOracle
                          ↓              ↓           ↓
                      User Bets → Individual Bets → Resolutions
                          ↓              ↓           ↓
                         Testnet (Sepolia) Ready
```

**Current Implementation (Phase 2 Complete):**
- `BetFactory.sol`: Factory pattern for efficient bet deployment
- `MockOracle.sol`: Request/resolution system with batch processing
- `BetEscrow.sol`: Individual bet contracts with full lifecycle
- Comprehensive test suite with 50 passing tests
- Enhanced deployment scripts and development tools

**Planned (Phase 3):**
- Frontend: Next.js + TypeScript + TailwindCSS
- Wallet Integration: Wagmi + RainbowKit
- UI Components: Bet creation, joining, and oracle dashboard
- Testnet Deployment: Live demo on Sepolia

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
  BetEscrow (Individual Bet Contracts)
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

  BetFactory (Factory Pattern)
    Deployment
      ✔ Should set the correct initial parameters
      ✔ Should authorize the initial oracle
    Bet Creation
      ✔ Should create a new bet successfully
      ✔ Should increment bet ID for subsequent bets
      ✔ Should reject bets with stake amount too low/high
      ✔ Should reject bets with resolution time too soon
    Bet Retrieval & Management
      ✔ Should return correct bet information
      ✔ Should return user bets correctly
      ✔ Should return active bets with pagination
    Owner Functions & Integration
      ✔ Should allow owner to update parameters
      ✔ Should create functional BetEscrow contracts

  MockOracle (Resolution System)
    Resolution Requests
      ✔ Should create resolution request successfully
      ✔ Should return correct request details
    Bet Resolution
      ✔ Should resolve bet successfully with true/false result
      ✔ Should remove request from pending list after resolution
      ✔ Should not allow unauthorized resolver to resolve
    Batch Resolution
      ✔ Should batch resolve multiple bets
    Authorization Management
      ✔ Should allow owner to authorize resolver
      ✔ Should allow authorized resolver to resolve bets

  50 passing (1s) - Phase 2 Complete ✅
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

# Deploy Phase 2 contracts to local network (in another terminal)
npx hardhat run scripts/deployPhase2.js

# Deploy to Sepolia testnet (requires .env setup)
npx hardhat run scripts/deployPhase2.js --network sepolia

# Run specific test suites
npm run test:factory    # Test BetFactory
npm run test:oracle     # Test MockOracle  
npm run test:escrow     # Test BetEscrow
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

1. **Create Bet**: User calls `BetFactory.createBet()` with event details and stake amount
2. **Fund Bet**: Maker sends their stake to the newly deployed `BetEscrow` contract
3. **Join Bet**: Another user matches the stake to activate the bet
4. **Request Resolution**: Oracle requests resolution when event time arrives
5. **Resolve**: Authorized resolver determines outcome and winner receives funds

## 🔒 Security Features

- **ReentrancyGuard**: Prevents reentrancy attacks
- **Access Control**: Only authorized addresses can perform critical functions
- **Input Validation**: All inputs are validated before processing
- **OpenZeppelin Standards**: Built on battle-tested contract libraries
- **Comprehensive Testing**: 50 test cases covering all functionality and edge cases

## 🎯 Next Steps (Phase 3)

1. **Frontend Development**: Next.js + TypeScript + TailwindCSS application
2. **Wallet Integration**: Wagmi + RainbowKit for seamless wallet connection
3. **UI Components**: 
   - Bet creation form with validation
   - Active bets dashboard with real-time updates
   - Join bet interface with stake matching
   - Oracle resolution admin panel
4. **Enhanced Features**:
   - Real-time bet status updates
   - User bet history and statistics
   - Event categorization and filtering
5. **Production Deployment**: 
   - Deploy contracts to Sepolia testnet
   - Verify contracts on Etherscan
   - Host frontend on Vercel with live demo

## 📋 Project Structure

```
crypto-casino/
├── contracts/
│   ├── BetEscrow.sol       # Individual bet contract with escrow logic
│   ├── BetFactory.sol      # Factory for deploying multiple bets
│   └── MockOracle.sol      # Oracle system for bet resolution
├── test/
│   ├── BetEscrow.test.js   # Individual bet contract tests (13 tests)
│   ├── BetFactory.test.js  # Factory pattern tests (15 tests)
│   └── MockOracle.test.js  # Oracle resolution tests (22 tests)
├── scripts/
│   ├── deploy.js           # Original deployment script
│   └── deployPhase2.js     # Complete Phase 2 deployment
├── artifacts/              # Compiled contracts
├── cache/                  # Hardhat cache
├── .env.example           # Environment template
├── .gitignore             # Git ignore rules
├── hardhat.config.js      # Hardhat configuration
├── package.json           # Dependencies with enhanced scripts
├── PROGRESS.md            # Development progress tracking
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
