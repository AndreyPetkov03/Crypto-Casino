const { ethers } = require("hardhat");

async function main() {
    console.log("Starting deployment...");

    // Get the deployer account
    const [deployer] = await ethers.getSigners();
    console.log("Deploying contracts with account:", deployer.address);
    console.log("Account balance:", ethers.formatEther(await ethers.provider.getBalance(deployer.address)), "ETH");

    // For this example, we'll deploy a single BetEscrow contract
    // In the next phase, we'll create a BetFactory that deploys these
    
    const BetEscrow = await ethers.getContractFactory("BetEscrow");
    
    // Example parameters for a test bet
    const stakeAmount = ethers.parseEther("0.01"); // 0.01 ETH
    const eventDescription = "Will BTC be above $70,000 on December 1st, 2024?";
    const resolutionTime = Math.floor(Date.now() / 1000) + (30 * 24 * 60 * 60); // 30 days from now
    const makerSide = true; // Maker bets "Yes"
    const oracleAddress = deployer.address; // For now, deployer is the oracle
    const feePercentage = 250; // 2.5% fee

    console.log("\nDeploying BetEscrow with parameters:");
    console.log("- Maker:", deployer.address);
    console.log("- Stake Amount:", ethers.formatEther(stakeAmount), "ETH");
    console.log("- Event:", eventDescription);
    console.log("- Resolution Time:", new Date(resolutionTime * 1000).toISOString());
    console.log("- Maker Side: Yes");
    console.log("- Oracle:", oracleAddress);
    console.log("- Fee:", feePercentage / 100, "%");

    const betEscrow = await BetEscrow.deploy(
        deployer.address,
        stakeAmount,
        eventDescription,
        resolutionTime,
        makerSide,
        oracleAddress,
        feePercentage
    );

    await betEscrow.waitForDeployment();
    
    const contractAddress = await betEscrow.getAddress();
    console.log("\n✅ BetEscrow deployed to:", contractAddress);
    
    // Verify the deployment
    const betInfo = await betEscrow.getBetInfo();
    console.log("\n📋 Bet Info:");
    console.log("- State:", ["Open", "Matched", "Resolved", "Cancelled"][betInfo.state]);
    console.log("- Maker:", betInfo.maker);
    console.log("- Stake Amount:", ethers.formatEther(betInfo.stakeAmount), "ETH");
    console.log("- Event:", betInfo.eventDescription);
    
    console.log("\n🎉 Deployment completed successfully!");
    console.log("\nNext steps:");
    console.log("1. Fund the bet: betEscrow.fundBet() with", ethers.formatEther(stakeAmount), "ETH");
    console.log("2. Someone can join: betEscrow.joinBet() with", ethers.formatEther(stakeAmount), "ETH");
    console.log("3. After resolution time, oracle can resolve the bet");
    
    // Save deployment info
    const deploymentInfo = {
        network: (await ethers.provider.getNetwork()).name,
        contractAddress: contractAddress,
        deployer: deployer.address,
        stakeAmount: stakeAmount.toString(),
        eventDescription: eventDescription,
        resolutionTime: resolutionTime,
        deployedAt: new Date().toISOString()
    };
    
    console.log("\n💾 Save this deployment info:");
    console.log(JSON.stringify(deploymentInfo, null, 2));
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error("❌ Deployment failed:", error);
        process.exit(1);
    });
