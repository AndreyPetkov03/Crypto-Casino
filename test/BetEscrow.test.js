const { expect } = require("chai");
const { ethers } = require("hardhat");
const { time } = require("@nomicfoundation/hardhat-toolbox/network-helpers");

describe("BetEscrow", function () {
    let BetEscrow;
    let betEscrow;
    let owner, maker, taker, oracle;
    let stakeAmount;
    let resolutionTime;

    beforeEach(async function () {
        // Get signers
        [owner, maker, taker, oracle] = await ethers.getSigners();
        
        // Deploy BetEscrow
        BetEscrow = await ethers.getContractFactory("BetEscrow");
        
        stakeAmount = ethers.parseEther("1.0"); // 1 ETH
        
        // Get current block timestamp and add 1 hour
        const currentTime = await time.latest();
        resolutionTime = currentTime + 3600; // 1 hour from current block time
        
        betEscrow = await BetEscrow.deploy(
            maker.address,
            stakeAmount,
            "BTC price above $70k on Nov 1?",
            resolutionTime,
            true, // maker bets "Yes"
            oracle.address,
            100 // 1% fee
        );
    });

    describe("Deployment", function () {
        it("Should set the correct bet parameters", async function () {
            const betInfo = await betEscrow.getBetInfo();
            
            expect(betInfo.maker).to.equal(maker.address);
            expect(betInfo.stakeAmount).to.equal(stakeAmount);
            expect(betInfo.eventDescription).to.equal("BTC price above $70k on Nov 1?");
            expect(betInfo.makerSide).to.equal(true);
            expect(betInfo.state).to.equal(0); // BetState.Open
        });

        it("Should set the correct oracle and fee", async function () {
            expect(await betEscrow.oracle()).to.equal(oracle.address);
            expect(await betEscrow.feePercentage()).to.equal(100);
        });
    });

    describe("Bet Funding and Joining", function () {
        it("Should allow maker to fund the bet", async function () {
            await expect(betEscrow.connect(maker).fundBet({ value: stakeAmount }))
                .not.to.be.reverted;
            
            expect(await betEscrow.getBalance()).to.equal(stakeAmount);
        });

        it("Should allow taker to join after maker funds", async function () {
            // First, maker funds the bet
            await betEscrow.connect(maker).fundBet({ value: stakeAmount });
            
            // Then taker joins
            await expect(betEscrow.connect(taker).joinBet({ value: stakeAmount }))
                .to.emit(betEscrow, "BetMatched")
                .withArgs(taker.address, stakeAmount);
            
            const betInfo = await betEscrow.getBetInfo();
            expect(betInfo.taker).to.equal(taker.address);
            expect(betInfo.state).to.equal(1); // BetState.Matched
            expect(await betEscrow.getBalance()).to.equal(stakeAmount * 2n);
        });

        it("Should not allow taker to join with wrong amount", async function () {
            await betEscrow.connect(maker).fundBet({ value: stakeAmount });
            
            await expect(betEscrow.connect(taker).joinBet({ value: ethers.parseEther("0.5") }))
                .to.be.revertedWith("Must send exact stake amount");
        });

        it("Should not allow maker to join own bet", async function () {
            await betEscrow.connect(maker).fundBet({ value: stakeAmount });
            
            await expect(betEscrow.connect(maker).joinBet({ value: stakeAmount }))
                .to.be.revertedWith("Maker cannot join own bet");
        });
    });

    describe("Bet Cancellation", function () {
        it("Should allow maker to cancel unfunded bet", async function () {
            await expect(betEscrow.connect(maker).cancelBet())
                .to.emit(betEscrow, "BetCancelled")
                .withArgs(maker.address, 0);
            
            const betInfo = await betEscrow.getBetInfo();
            expect(betInfo.state).to.equal(3); // BetState.Cancelled
        });

        it("Should allow maker to cancel funded but unmatched bet", async function () {
            await betEscrow.connect(maker).fundBet({ value: stakeAmount });
            
            const initialBalance = await ethers.provider.getBalance(maker.address);
            
            await expect(betEscrow.connect(maker).cancelBet())
                .to.emit(betEscrow, "BetCancelled")
                .withArgs(maker.address, stakeAmount);
            
            const betInfo = await betEscrow.getBetInfo();
            expect(betInfo.state).to.equal(3); // BetState.Cancelled
            expect(await betEscrow.getBalance()).to.equal(0);
        });

        it("Should not allow non-maker to cancel bet", async function () {
            await expect(betEscrow.connect(taker).cancelBet())
                .to.be.revertedWith("Only bet maker can call this function");
        });
    });

    describe("Bet Resolution", function () {
        beforeEach(async function () {
            // Setup a matched bet
            await betEscrow.connect(maker).fundBet({ value: stakeAmount });
            await betEscrow.connect(taker).joinBet({ value: stakeAmount });
            
            // Fast forward past resolution time
            await time.increaseTo(resolutionTime + 1);
        });

        it("Should allow oracle to resolve bet with maker winning", async function () {
            const initialMakerBalance = await ethers.provider.getBalance(maker.address);
            
            await expect(betEscrow.connect(oracle).resolveBet(true)) // Result matches maker's side
                .to.emit(betEscrow, "BetResolved");
            
            const betInfo = await betEscrow.getBetInfo();
            expect(betInfo.winner).to.equal(maker.address);
            expect(betInfo.resolved).to.equal(true);
            expect(betInfo.state).to.equal(2); // BetState.Resolved
        });

        it("Should allow oracle to resolve bet with taker winning", async function () {
            await expect(betEscrow.connect(oracle).resolveBet(false)) // Result doesn't match maker's side
                .to.emit(betEscrow, "BetResolved");
            
            const betInfo = await betEscrow.getBetInfo();
            expect(betInfo.winner).to.equal(taker.address);
            expect(betInfo.resolved).to.equal(true);
        });

        it("Should not allow non-oracle to resolve bet", async function () {
            await expect(betEscrow.connect(maker).resolveBet(true))
                .to.be.revertedWith("Only oracle can call this function");
        });

        it("Should not allow resolution before resolution time", async function () {
            // Deploy a new bet with future resolution time
            const currentTime = await time.latest();
            const futureTime = currentTime + 7200; // 2 hours from current block time
            const futureBet = await BetEscrow.deploy(
                maker.address,
                stakeAmount,
                "Future event",
                futureTime,
                true,
                oracle.address,
                100
            );
            
            await futureBet.connect(maker).fundBet({ value: stakeAmount });
            await futureBet.connect(taker).joinBet({ value: stakeAmount });
            
            await expect(futureBet.connect(oracle).resolveBet(true))
                .to.be.revertedWith("Resolution time not reached");
        });
    });
});
