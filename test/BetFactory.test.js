const { expect } = require("chai");
const { ethers } = require("hardhat");
const { time } = require("@nomicfoundation/hardhat-toolbox/network-helpers");

describe("BetFactory", function () {
    let BetFactory, MockOracle, BetEscrow;
    let betFactory, mockOracle;
    let owner, user1, user2, oracle;
    let defaultStakeAmount, defaultFeePercentage;

    beforeEach(async function () {
        [owner, user1, user2, oracle] = await ethers.getSigners();
        
        // Deploy MockOracle first
        MockOracle = await ethers.getContractFactory("MockOracle");
        mockOracle = await MockOracle.deploy();
        
        // Deploy BetFactory
        BetFactory = await ethers.getContractFactory("BetFactory");
        defaultFeePercentage = 250; // 2.5%
        betFactory = await BetFactory.deploy(
            await mockOracle.getAddress(),
            defaultFeePercentage
        );
        
        // Get BetEscrow factory for testing
        BetEscrow = await ethers.getContractFactory("BetEscrow");
        
        defaultStakeAmount = ethers.parseEther("1.0");
    });

    describe("Deployment", function () {
        it("Should set the correct initial parameters", async function () {
            expect(await betFactory.oracle()).to.equal(await mockOracle.getAddress());
            expect(await betFactory.defaultFeePercentage()).to.equal(defaultFeePercentage);
            expect(await betFactory.minStakeAmount()).to.equal(ethers.parseEther("0.001"));
            expect(await betFactory.maxStakeAmount()).to.equal(ethers.parseEther("10"));
        });

        it("Should authorize the initial oracle", async function () {
            expect(await betFactory.authorizedOracles(await mockOracle.getAddress())).to.be.true;
        });
    });

    describe("Bet Creation", function () {
        it("Should create a new bet successfully", async function () {
            const currentTime = await time.latest();
            const resolutionTime = currentTime + 7200; // 2 hours
            const eventDescription = "Will ETH be above $3000 tomorrow?";
            
            const tx = await betFactory.connect(user1).createBet(
                defaultStakeAmount,
                eventDescription,
                resolutionTime,
                true // maker bets "Yes"
            );
            
            const receipt = await tx.wait();
            const event = receipt.logs.find(log => log.fragment?.name === "BetCreated");
            
            expect(event).to.not.be.undefined;
            expect(event.args.betId).to.equal(0);
            expect(event.args.maker).to.equal(user1.address);
            expect(event.args.stakeAmount).to.equal(defaultStakeAmount);
        });

        it("Should increment bet ID for subsequent bets", async function () {
            const currentTime = await time.latest();
            const resolutionTime = currentTime + 7200;
            
            // Create first bet
            await betFactory.connect(user1).createBet(
                defaultStakeAmount,
                "Event 1",
                resolutionTime,
                true
            );
            
            // Create second bet
            const tx = await betFactory.connect(user2).createBet(
                defaultStakeAmount,
                "Event 2",
                resolutionTime + 3600,
                false
            );
            
            const receipt = await tx.wait();
            const event = receipt.logs.find(log => log.fragment?.name === "BetCreated");
            expect(event.args.betId).to.equal(1);
        });

        it("Should reject bets with stake amount too low", async function () {
            const currentTime = await time.latest();
            const resolutionTime = currentTime + 7200;
            const lowStake = ethers.parseEther("0.0001"); // Below minimum
            
            await expect(
                betFactory.connect(user1).createBet(
                    lowStake,
                    "Test event",
                    resolutionTime,
                    true
                )
            ).to.be.revertedWith("Stake amount too low");
        });

        it("Should reject bets with stake amount too high", async function () {
            const currentTime = await time.latest();
            const resolutionTime = currentTime + 7200;
            const highStake = ethers.parseEther("15"); // Above maximum
            
            await expect(
                betFactory.connect(user1).createBet(
                    highStake,
                    "Test event",
                    resolutionTime,
                    true
                )
            ).to.be.revertedWith("Stake amount too high");
        });

        it("Should reject bets with resolution time too soon", async function () {
            const currentTime = await time.latest();
            const soonResolutionTime = currentTime + 1800; // 30 minutes (less than 1 hour minimum)
            
            await expect(
                betFactory.connect(user1).createBet(
                    defaultStakeAmount,
                    "Test event",
                    soonResolutionTime,
                    true
                )
            ).to.be.revertedWith("Resolution time too soon");
        });

        it("Should reject bets with empty event description", async function () {
            const currentTime = await time.latest();
            const resolutionTime = currentTime + 7200;
            
            await expect(
                betFactory.connect(user1).createBet(
                    defaultStakeAmount,
                    "",
                    resolutionTime,
                    true
                )
            ).to.be.revertedWith("Event description cannot be empty");
        });
    });

    describe("Bet Retrieval", function () {
        beforeEach(async function () {
            const currentTime = await time.latest();
            
            // Create multiple bets
            await betFactory.connect(user1).createBet(
                defaultStakeAmount,
                "Event 1",
                currentTime + 7200,
                true
            );
            
            await betFactory.connect(user2).createBet(
                ethers.parseEther("0.5"),
                "Event 2",
                currentTime + 10800,
                false
            );
            
            await betFactory.connect(user1).createBet(
                ethers.parseEther("2.0"),
                "Event 3",
                currentTime + 14400,
                true
            );
        });

        it("Should return correct bet information", async function () {
            const bet = await betFactory.getBet(0);
            
            expect(bet.maker).to.equal(user1.address);
            expect(bet.stakeAmount).to.equal(defaultStakeAmount);
            expect(bet.eventDescription).to.equal("Event 1");
            expect(bet.makerSide).to.be.true;
            expect(bet.active).to.be.true;
        });

        it("Should return user bets correctly", async function () {
            const user1Bets = await betFactory.getUserBets(user1.address);
            const user2Bets = await betFactory.getUserBets(user2.address);
            
            expect(user1Bets.length).to.equal(2);
            expect(user1Bets[0]).to.equal(0);
            expect(user1Bets[1]).to.equal(2);
            
            expect(user2Bets.length).to.equal(1);
            expect(user2Bets[0]).to.equal(1);
        });

        it("Should return correct total bet count", async function () {
            expect(await betFactory.getTotalBets()).to.equal(3);
        });

        it("Should return active bets with pagination", async function () {
            const [bets, hasMore] = await betFactory.getActiveBets(0, 2);
            
            expect(bets.length).to.equal(2);
            expect(hasMore).to.be.true;
            expect(bets[0].eventDescription).to.equal("Event 1");
            expect(bets[1].eventDescription).to.equal("Event 2");
        });
    });

    describe("Owner Functions", function () {
        it("Should allow owner to update oracle", async function () {
            const newOracle = oracle.address;
            
            await expect(betFactory.updateOracle(newOracle))
                .to.emit(betFactory, "OracleUpdated")
                .withArgs(await mockOracle.getAddress(), newOracle);
            
            expect(await betFactory.oracle()).to.equal(newOracle);
            expect(await betFactory.authorizedOracles(newOracle)).to.be.true;
        });

        it("Should allow owner to authorize/deauthorize oracles", async function () {
            const newOracle = oracle.address;
            
            await expect(betFactory.setOracleAuthorization(newOracle, true))
                .to.emit(betFactory, "OracleAuthorized")
                .withArgs(newOracle, true);
            
            expect(await betFactory.authorizedOracles(newOracle)).to.be.true;
            
            await betFactory.setOracleAuthorization(newOracle, false);
            expect(await betFactory.authorizedOracles(newOracle)).to.be.false;
        });

        it("Should allow owner to update parameters", async function () {
            const newFeePercentage = 300; // 3%
            const newMinStake = ethers.parseEther("0.01");
            const newMaxStake = ethers.parseEther("20");
            
            await expect(
                betFactory.updateParameters(newFeePercentage, newMinStake, newMaxStake)
            ).to.emit(betFactory, "ParametersUpdated")
            .withArgs(newFeePercentage, newMinStake, newMaxStake);
            
            expect(await betFactory.defaultFeePercentage()).to.equal(newFeePercentage);
            expect(await betFactory.minStakeAmount()).to.equal(newMinStake);
            expect(await betFactory.maxStakeAmount()).to.equal(newMaxStake);
        });

        it("Should not allow non-owner to update parameters", async function () {
            await expect(
                betFactory.connect(user1).updateParameters(300, ethers.parseEther("0.01"), ethers.parseEther("20"))
            ).to.be.revertedWithCustomError(betFactory, "OwnableUnauthorizedAccount");
        });
    });

    describe("Integration with BetEscrow", function () {
        it("Should create functional BetEscrow contracts", async function () {
            const currentTime = await time.latest();
            const resolutionTime = currentTime + 7200;
            
            const tx = await betFactory.connect(user1).createBet(
                defaultStakeAmount,
                "Integration test event",
                resolutionTime,
                true
            );
            
            const receipt = await tx.wait();
            const event = receipt.logs.find(log => log.fragment?.name === "BetCreated");
            const betContractAddress = event.args.betContract;
            
            // Connect to the created BetEscrow contract
            const betEscrow = BetEscrow.attach(betContractAddress);
            
            // Verify the bet was created with correct parameters
            const betInfo = await betEscrow.getBetInfo();
            expect(betInfo.maker).to.equal(user1.address);
            expect(betInfo.stakeAmount).to.equal(defaultStakeAmount);
            expect(betInfo.eventDescription).to.equal("Integration test event");
            expect(betInfo.makerSide).to.be.true;
            
            // Test bet functionality
            await betEscrow.connect(user1).fundBet({ value: defaultStakeAmount });
            await betEscrow.connect(user2).joinBet({ value: defaultStakeAmount });
            
            const updatedBetInfo = await betEscrow.getBetInfo();
            expect(updatedBetInfo.taker).to.equal(user2.address);
            expect(updatedBetInfo.state).to.equal(1); // BetState.Matched
        });
    });
});
