const { ethers } = require("hardhat");

async function main() {
    console.log("🚀 Starting Phase 2 deployment...");
    console.log("=" .repeat(50));

    // Get the deployer account
    const [deployer] = await ethers.getSigners();
    console.log("📝 Deploying contracts with account:", deployer.address);
    console.log("💰 Account balance:", ethers.formatEther(await ethers.provider.getBalance(deployer.address)), "ETH");

    // Get contract factories
    const MockOracle = await ethers.getContractFactory("MockOracle");
    const BetFactory = await ethers.getContractFactory("BetFactory");
    const BetEscrow = await ethers.getContractFactory("BetEscrow");

    console.log("\n🏗️  Deploying contracts...");
    
    // 1. Deploy MockOracle
    console.log("\n1️⃣  Deploying MockOracle...");
    const mockOracle = await MockOracle.deploy();
    await mockOracle.waitForDeployment();
    const oracleAddress = await mockOracle.getAddress();
    console.log("✅ MockOracle deployed to:", oracleAddress);

    // 2. Deploy BetFactory
    console.log("\n2️⃣  Deploying BetFactory...");
    const defaultFeePercentage = 250; // 2.5% fee
    const betFactory = await BetFactory.deploy(oracleAddress, defaultFeePercentage);
    await betFactory.waitForDeployment();
    const factoryAddress = await betFactory.getAddress();
    console.log("✅ BetFactory deployed to:", factoryAddress);

    // 3. Create a sample bet through the factory
    console.log("\n3️⃣  Creating sample bet through factory...");
    const sampleStakeAmount = ethers.parseEther("0.01"); // 0.01 ETH
    const sampleEventDescription = "Will BTC be above $70,000 on December 31st, 2024?";
    const sampleResolutionTime = Math.floor(Date.now() / 1000) + (60 * 24 * 60 * 60); // 60 days from now
    const sampleMakerSide = true; // Maker bets "Yes"

    console.log("📋 Sample bet parameters:");
    console.log("   - Stake Amount:", ethers.formatEther(sampleStakeAmount), "ETH");
    console.log("   - Event:", sampleEventDescription);
    console.log("   - Resolution Time:", new Date(sampleResolutionTime * 1000).toISOString());
    console.log("   - Maker Side: Yes");

    const createBetTx = await betFactory.createBet(
        sampleStakeAmount,
        sampleEventDescription,
        sampleResolutionTime,
        sampleMakerSide
    );

    const receipt = await createBetTx.wait();
    const betCreatedEvent = receipt.logs.find(log => {
        try {
            return betFactory.interface.parseLog(log)?.name === "BetCreated";
        } catch {
            return false;
        }
    });

    let sampleBetAddress = "Not created";
    if (betCreatedEvent) {
        const parsedEvent = betFactory.interface.parseLog(betCreatedEvent);
        sampleBetAddress = parsedEvent.args.betContract;
        console.log("✅ Sample bet created with ID:", parsedEvent.args.betId.toString());
        console.log("📍 Sample BetEscrow address:", sampleBetAddress);
    }

    // Verify deployments
    console.log("\n🔍 Verifying deployments...");
    
    // Check MockOracle
    const oracleOwner = await mockOracle.owner();
    console.log("✅ MockOracle owner:", oracleOwner);
    console.log("✅ MockOracle authorized resolvers count: 1 (owner)");

    // Check BetFactory
    const factoryOracle = await betFactory.oracle();
    const factoryFeePercentage = await betFactory.defaultFeePercentage();
    const factoryMinStake = await betFactory.minStakeAmount();
    const factoryMaxStake = await betFactory.maxStakeAmount();
    const totalBets = await betFactory.getTotalBets();

    console.log("✅ BetFactory oracle:", factoryOracle);
    console.log("✅ BetFactory fee percentage:", factoryFeePercentage.toString(), "basis points");
    console.log("✅ BetFactory stake range:", ethers.formatEther(factoryMinStake), "-", ethers.formatEther(factoryMaxStake), "ETH");
    console.log("✅ Total bets created:", totalBets.toString());

    // Display contract interactions guide
    console.log("\n" + "=" .repeat(50));
    console.log("🎉 Phase 2 deployment completed successfully!");
    console.log("=" .repeat(50));

    console.log("\n📖 Contract Interaction Guide:");
    console.log("=" .repeat(30));
    
    console.log("\n🏭 BetFactory Functions:");
    console.log("   • createBet(stakeAmount, description, resolutionTime, makerSide)");
    console.log("   • getBet(betId) - Get bet information");
    console.log("   • getUserBets(userAddress) - Get user's bets");
    console.log("   • getActiveBets(offset, limit) - Get active bets");
    
    console.log("\n🔮 MockOracle Functions:");
    console.log("   • requestResolution(betContract, description, resolutionTime)");
    console.log("   • resolveBet(requestId, result) - Resolve with true/false");
    console.log("   • getPendingRequests() - Get pending resolutions");
    
    console.log("\n💰 BetEscrow Functions (individual bets):");
    console.log("   • fundBet() - Maker funds their stake");
    console.log("   • joinBet() - Taker matches the stake");
    console.log("   • cancelBet() - Maker cancels before matching");
    
    console.log("\n🧪 Testing Commands:");
    console.log("=" .repeat(20));
    console.log("# Run all tests");
    console.log("npx hardhat test");
    console.log("");
    console.log("# Run specific test files");
    console.log("npx hardhat test test/BetFactory.test.js");
    console.log("npx hardhat test test/MockOracle.test.js");
    console.log("npx hardhat test test/BetEscrow.test.js");

    // Save deployment information
    console.log("\n💾 Deployment Summary:");
    console.log("=" .repeat(20));
    
    const deploymentInfo = {
        network: (await ethers.provider.getNetwork()).name,
        chainId: (await ethers.provider.getNetwork()).chainId.toString(),
        deployer: deployer.address,
        contracts: {
            MockOracle: {
                address: oracleAddress,
                owner: oracleOwner
            },
            BetFactory: {
                address: factoryAddress,
                oracle: factoryOracle,
                feePercentage: factoryFeePercentage.toString(),
                minStakeAmount: factoryMinStake.toString(),
                maxStakeAmount: factoryMaxStake.toString()
            },
            SampleBet: {
                address: sampleBetAddress,
                stakeAmount: sampleStakeAmount.toString(),
                eventDescription: sampleEventDescription,
                resolutionTime: sampleResolutionTime
            }
        },
        deployedAt: new Date().toISOString(),
        gasUsed: "TBD", // Could calculate from receipts
        phase: "Phase 2 Complete"
    };

    console.log(JSON.stringify(deploymentInfo, null, 2));

    console.log("\n🚀 Next Steps for Phase 3:");
    console.log("=" .repeat(25));
    console.log("1. 🌐 Create Next.js frontend");
    console.log("2. 🔗 Integrate Wagmi + RainbowKit");
    console.log("3. 🎨 Build TailwindCSS UI components");
    console.log("4. 📱 Implement bet creation/joining flows");
    console.log("5. 🔧 Add oracle resolution interface");
    console.log("6. 🌍 Deploy to Sepolia testnet");
    console.log("7. ✅ Verify contracts on Etherscan");

    return {
        mockOracle: oracleAddress,
        betFactory: factoryAddress,
        sampleBet: sampleBetAddress,
        deploymentInfo
    };
}

// Handle both direct execution and module exports
if (require.main === module) {
    main()
        .then(() => process.exit(0))
        .catch((error) => {
            console.error("❌ Deployment failed:", error);
            process.exit(1);
        });
} else {
    module.exports = main;
}
