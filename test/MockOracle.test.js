const { expect } = require("chai");
const { ethers } = require("hardhat");
const { time } = require("@nomicfoundation/hardhat-toolbox/network-helpers");

describe("MockOracle", function () {
    let MockOracle, BetEscrow;
    let mockOracle, betEscrow;
    let owner, user1, user2, resolver;
    let stakeAmount, resolutionTime;

    beforeEach(async function () {
        [owner, user1, user2, resolver] = await ethers.getSigners();
        
        // Deploy MockOracle
        MockOracle = await ethers.getContractFactory("MockOracle");
        mockOracle = await MockOracle.deploy();
        
        // Deploy a test BetEscrow for integration testing
        BetEscrow = await ethers.getContractFactory("BetEscrow");
        stakeAmount = ethers.parseEther("1.0");
        const currentTime = await time.latest();
        resolutionTime = currentTime + 3600; // 1 hour from now
        
        betEscrow = await BetEscrow.deploy(
            user1.address,
            stakeAmount,
            "Test event for oracle",
            resolutionTime,
            true, // maker bets "Yes"
            await mockOracle.getAddress(),
            100 // 1% fee
        );
    });

    describe("Deployment", function () {
        it("Should set owner as authorized resolver", async function () {
            expect(await mockOracle.authorizedResolvers(owner.address)).to.be.true;
        });

        it("Should have zero pending requests initially", async function () {
            const pendingRequests = await mockOracle.getPendingRequests();
            expect(pendingRequests.length).to.equal(0);
        });
    });

    describe("Resolution Requests", function () {
        it("Should create resolution request successfully", async function () {
            const eventDescription = "Test event";
            
            const tx = await mockOracle.requestResolution(
                await betEscrow.getAddress(),
                eventDescription,
                resolutionTime
            );
            
            const receipt = await tx.wait();
            const event = receipt.logs.find(log => log.fragment?.name === "ResolutionRequested");
            
            expect(event).to.not.be.undefined;
            expect(event.args.betContract).to.equal(await betEscrow.getAddress());
            expect(event.args.eventDescription).to.equal(eventDescription);
            
            // Check that request was added to pending
            const pendingRequests = await mockOracle.getPendingRequests();
            expect(pendingRequests.length).to.equal(1);
        });

        it("Should reject request with invalid bet contract", async function () {
            await expect(
                mockOracle.requestResolution(
                    ethers.ZeroAddress,
                    "Test event",
                    resolutionTime
                )
            ).to.be.revertedWith("Invalid bet contract");
        });

        it("Should reject request with empty event description", async function () {
            await expect(
                mockOracle.requestResolution(
                    await betEscrow.getAddress(),
                    "",
                    resolutionTime
                )
            ).to.be.revertedWith("Event description required");
        });

        it("Should return correct request details", async function () {
            const eventDescription = "Detailed test event";
            
            const tx = await mockOracle.requestResolution(
                await betEscrow.getAddress(),
                eventDescription,
                resolutionTime
            );
            
            const receipt = await tx.wait();
            const event = receipt.logs.find(log => log.fragment?.name === "ResolutionRequested");
            const requestId = event.args.requestId;
            
            const request = await mockOracle.getResolutionRequest(requestId);
            expect(request.betContract).to.equal(await betEscrow.getAddress());
            expect(request.eventDescription).to.equal(eventDescription);
            expect(request.resolutionTime).to.equal(resolutionTime);
            expect(request.resolved).to.be.false;
        });
    });

    describe("Bet Resolution", function () {
        let requestId;

        beforeEach(async function () {
            // Create a matched bet for resolution testing
            await betEscrow.connect(user1).fundBet({ value: stakeAmount });
            await betEscrow.connect(user2).joinBet({ value: stakeAmount });
            
            // Create resolution request
            const tx = await mockOracle.requestResolution(
                await betEscrow.getAddress(),
                "Test resolution event",
                resolutionTime
            );
            
            const receipt = await tx.wait();
            const event = receipt.logs.find(log => log.fragment?.name === "ResolutionRequested");
            requestId = event.args.requestId;
            
            // Fast forward past resolution time
            await time.increaseTo(resolutionTime + 1);
        });

        it("Should resolve bet successfully with true result", async function () {
            await expect(mockOracle.resolveBet(requestId, true))
                .to.emit(mockOracle, "BetResolved")
                .withArgs(requestId, await betEscrow.getAddress(), true, owner.address);
            
            // Check that request is marked as resolved
            const request = await mockOracle.getResolutionRequest(requestId);
            expect(request.resolved).to.be.true;
            expect(request.result).to.be.true;
            
            // Check that bet contract was resolved
            const betInfo = await betEscrow.getBetInfo();
            expect(betInfo.resolved).to.be.true;
            expect(betInfo.winner).to.equal(user1.address); // Maker wins since result matches maker's side
        });

        it("Should resolve bet successfully with false result", async function () {
            await mockOracle.resolveBet(requestId, false);
            
            const betInfo = await betEscrow.getBetInfo();
            expect(betInfo.resolved).to.be.true;
            expect(betInfo.winner).to.equal(user2.address); // Taker wins since result doesn't match maker's side
        });

        it("Should remove request from pending list after resolution", async function () {
            const pendingBefore = await mockOracle.getPendingRequests();
            expect(pendingBefore.length).to.equal(1);
            
            await mockOracle.resolveBet(requestId, true);
            
            const pendingAfter = await mockOracle.getPendingRequests();
            expect(pendingAfter.length).to.equal(0);
        });

        it("Should not allow resolution before resolution time", async function () {
            // Create a new bet with future resolution time
            const futureTime = (await time.latest()) + 7200; // 2 hours from now
            const futureBet = await BetEscrow.deploy(
                user1.address,
                stakeAmount,
                "Future event",
                futureTime,
                true,
                await mockOracle.getAddress(),
                100
            );
            
            // Fund and match the bet
            await futureBet.connect(user1).fundBet({ value: stakeAmount });
            await futureBet.connect(user2).joinBet({ value: stakeAmount });
            
            // Create resolution request
            const tx = await mockOracle.requestResolution(
                await futureBet.getAddress(),
                "Future test event",
                futureTime
            );
            
            const receipt = await tx.wait();
            const event = receipt.logs.find(log => log.fragment?.name === "ResolutionRequested");
            const futureRequestId = event.args.requestId;
            
            await expect(
                mockOracle.resolveBet(futureRequestId, true)
            ).to.be.revertedWith("Resolution time not reached");
        });

        it("Should not allow double resolution", async function () {
            await mockOracle.resolveBet(requestId, true);
            
            await expect(
                mockOracle.resolveBet(requestId, false)
            ).to.be.revertedWith("Already resolved");
        });

        it("Should not allow unauthorized resolver to resolve", async function () {
            await expect(
                mockOracle.connect(user1).resolveBet(requestId, true)
            ).to.be.revertedWith("Not authorized to resolve");
        });
    });

    describe("Batch Resolution", function () {
        let requestIds = [];

        beforeEach(async function () {
            // Create multiple bets and requests
            for (let i = 0; i < 3; i++) {
                const testBet = await BetEscrow.deploy(
                    user1.address,
                    stakeAmount,
                    `Test event ${i}`,
                    resolutionTime,
                    true,
                    await mockOracle.getAddress(),
                    100
                );
                
                await testBet.connect(user1).fundBet({ value: stakeAmount });
                await testBet.connect(user2).joinBet({ value: stakeAmount });
                
                const tx = await mockOracle.requestResolution(
                    await testBet.getAddress(),
                    `Test batch event ${i}`,
                    resolutionTime
                );
                
                const receipt = await tx.wait();
                const event = receipt.logs.find(log => log.fragment?.name === "ResolutionRequested");
                requestIds.push(event.args.requestId);
            }
            
            await time.increaseTo(resolutionTime + 1);
        });

        it("Should batch resolve multiple bets", async function () {
            const results = [true, false, true];
            
            await mockOracle.batchResolveBets(requestIds, results);
            
            // Check that all requests were resolved
            for (let i = 0; i < requestIds.length; i++) {
                const request = await mockOracle.getResolutionRequest(requestIds[i]);
                expect(request.resolved).to.be.true;
                expect(request.result).to.equal(results[i]);
            }
            
            // Check that pending requests list is empty
            const pendingRequests = await mockOracle.getPendingRequests();
            expect(pendingRequests.length).to.equal(0);
        });

        it("Should reject batch resolution with mismatched arrays", async function () {
            const results = [true, false]; // One less than requestIds
            
            await expect(
                mockOracle.batchResolveBets(requestIds, results)
            ).to.be.revertedWith("Arrays length mismatch");
        });
    });

    describe("Authorization Management", function () {
        it("Should allow owner to authorize resolver", async function () {
            await expect(mockOracle.setResolverAuthorization(resolver.address, true))
                .to.emit(mockOracle, "ResolverAuthorized")
                .withArgs(resolver.address, true);
            
            expect(await mockOracle.authorizedResolvers(resolver.address)).to.be.true;
        });

        it("Should allow authorized resolver to resolve bets", async function () {
            // Authorize resolver
            await mockOracle.setResolverAuthorization(resolver.address, true);
            
            // Create and prepare bet for resolution
            await betEscrow.connect(user1).fundBet({ value: stakeAmount });
            await betEscrow.connect(user2).joinBet({ value: stakeAmount });
            
            const tx = await mockOracle.requestResolution(
                await betEscrow.getAddress(),
                "Resolver test event",
                resolutionTime
            );
            
            const receipt = await tx.wait();
            const event = receipt.logs.find(log => log.fragment?.name === "ResolutionRequested");
            const requestId = event.args.requestId;
            
            await time.increaseTo(resolutionTime + 1);
            
            // Resolver should be able to resolve
            await expect(mockOracle.connect(resolver).resolveBet(requestId, true))
                .to.emit(mockOracle, "BetResolved");
        });

        it("Should not allow non-owner to authorize resolver", async function () {
            await expect(
                mockOracle.connect(user1).setResolverAuthorization(resolver.address, true)
            ).to.be.revertedWithCustomError(mockOracle, "OwnableUnauthorizedAccount");
        });
    });

    describe("Pagination", function () {
        beforeEach(async function () {
            // Create multiple pending requests
            for (let i = 0; i < 5; i++) {
                await mockOracle.requestResolution(
                    await betEscrow.getAddress(),
                    `Test event ${i}`,
                    resolutionTime + i * 100
                );
            }
        });

        it("Should return paginated results correctly", async function () {
            const [requests, hasMore] = await mockOracle.getPendingRequestsPaginated(0, 3);
            
            expect(requests.length).to.equal(3);
            expect(hasMore).to.be.true;
            
            const [moreRequests, hasMore2] = await mockOracle.getPendingRequestsPaginated(3, 3);
            expect(moreRequests.length).to.equal(2);
            expect(hasMore2).to.be.false;
        });
    });

    describe("Emergency Functions", function () {
        let requestId;

        beforeEach(async function () {
            const tx = await mockOracle.requestResolution(
                await betEscrow.getAddress(),
                "Emergency test event",
                resolutionTime
            );
            
            const receipt = await tx.wait();
            const event = receipt.logs.find(log => log.fragment?.name === "ResolutionRequested");
            requestId = event.args.requestId;
        });

        it("Should allow owner to emergency resolve", async function () {
            await expect(mockOracle.emergencyResolve(requestId, true))
                .to.emit(mockOracle, "BetResolved")
                .withArgs(requestId, await betEscrow.getAddress(), true, owner.address);
            
            const request = await mockOracle.getResolutionRequest(requestId);
            expect(request.resolved).to.be.true;
            expect(request.result).to.be.true;
        });

        it("Should not allow non-owner to emergency resolve", async function () {
            await expect(
                mockOracle.connect(user1).emergencyResolve(requestId, true)
            ).to.be.revertedWithCustomError(mockOracle, "OwnableUnauthorizedAccount");
        });
    });
});
