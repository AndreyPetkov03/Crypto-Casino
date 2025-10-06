// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "./BetEscrow.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/**
 * @title BetFactory
 * @dev Factory contract that creates and manages multiple BetEscrow contracts
 * @notice This contract allows users to create prediction bets and tracks all active bets
 */
contract BetFactory is Ownable, ReentrancyGuard {
    
    // Struct to track bet information
    struct BetData {
        address betContract;
        address maker;
        uint256 stakeAmount;
        string eventDescription;
        uint256 resolutionTime;
        bool makerSide;
        uint256 createdAt;
        bool active;
    }
    
    // State variables
    address public oracle;
    uint256 public defaultFeePercentage; // Fee in basis points (100 = 1%)
    uint256 public minStakeAmount;
    uint256 public maxStakeAmount;
    uint256 public minResolutionDelay; // Minimum time between creation and resolution
    
    // Arrays and mappings
    BetData[] public allBets;
    mapping(address => uint256[]) public userBets; // maker => bet indices
    mapping(address => bool) public authorizedOracles;
    
    // Events
    event BetCreated(
        uint256 indexed betId,
        address indexed betContract,
        address indexed maker,
        uint256 stakeAmount,
        string eventDescription,
        uint256 resolutionTime
    );
    
    event OracleUpdated(address indexed oldOracle, address indexed newOracle);
    event OracleAuthorized(address indexed oracle, bool authorized);
    event ParametersUpdated(uint256 feePercentage, uint256 minStake, uint256 maxStake);
    
    // Modifiers
    modifier validStakeAmount(uint256 amount) {
        require(amount >= minStakeAmount, "Stake amount too low");
        require(amount <= maxStakeAmount, "Stake amount too high");
        _;
    }
    
    modifier validResolutionTime(uint256 resolutionTime) {
        require(resolutionTime > block.timestamp + minResolutionDelay, "Resolution time too soon");
        _;
    }
    
    /**
     * @dev Constructor to initialize the factory
     * @param _oracle Default oracle address
     * @param _feePercentage Default fee percentage in basis points
     */
    constructor(
        address _oracle,
        uint256 _feePercentage
    ) Ownable(msg.sender) {
        require(_oracle != address(0), "Oracle address cannot be zero");
        require(_feePercentage <= 1000, "Fee cannot exceed 10%"); // Max 10%
        
        oracle = _oracle;
        defaultFeePercentage = _feePercentage;
        minStakeAmount = 0.001 ether; // 0.001 ETH minimum
        maxStakeAmount = 10 ether; // 10 ETH maximum
        minResolutionDelay = 1 hours; // Minimum 1 hour delay
        
        // Authorize the default oracle
        authorizedOracles[_oracle] = true;
        
        emit OracleUpdated(address(0), _oracle);
    }
    
    /**
     * @dev Create a new prediction bet
     * @param stakeAmount Amount each party must stake
     * @param eventDescription Description of the event being bet on
     * @param resolutionTime Timestamp when the bet can be resolved
     * @param makerSide True if maker bets "Yes", false if "No"
     * @return betId The ID of the created bet
     * @return betContract The address of the created BetEscrow contract
     */
    function createBet(
        uint256 stakeAmount,
        string memory eventDescription,
        uint256 resolutionTime,
        bool makerSide
    ) 
        external 
        validStakeAmount(stakeAmount)
        validResolutionTime(resolutionTime)
        nonReentrant
        returns (uint256 betId, address betContract)
    {
        require(bytes(eventDescription).length > 0, "Event description cannot be empty");
        require(bytes(eventDescription).length <= 500, "Event description too long");
        
        // Deploy new BetEscrow contract
        BetEscrow newBet = new BetEscrow(
            msg.sender,
            stakeAmount,
            eventDescription,
            resolutionTime,
            makerSide,
            oracle,
            defaultFeePercentage
        );
        
        betContract = address(newBet);
        betId = allBets.length;
        
        // Store bet data
        BetData memory betData = BetData({
            betContract: betContract,
            maker: msg.sender,
            stakeAmount: stakeAmount,
            eventDescription: eventDescription,
            resolutionTime: resolutionTime,
            makerSide: makerSide,
            createdAt: block.timestamp,
            active: true
        });
        
        allBets.push(betData);
        userBets[msg.sender].push(betId);
        
        emit BetCreated(betId, betContract, msg.sender, stakeAmount, eventDescription, resolutionTime);
        
        return (betId, betContract);
    }
    
    /**
     * @dev Get bet information by ID
     * @param betId The ID of the bet
     * @return Bet data struct
     */
    function getBet(uint256 betId) external view returns (BetData memory) {
        require(betId < allBets.length, "Bet does not exist");
        return allBets[betId];
    }
    
    /**
     * @dev Get all bets created by a user
     * @param user The user address
     * @return Array of bet IDs
     */
    function getUserBets(address user) external view returns (uint256[] memory) {
        return userBets[user];
    }
    
    /**
     * @dev Get total number of bets created
     * @return Total number of bets
     */
    function getTotalBets() external view returns (uint256) {
        return allBets.length;
    }
    
    /**
     * @dev Get active bets (paginated)
     * @param offset Starting index
     * @param limit Maximum number of bets to return
     * @return bets Array of bet data
     * @return hasMore Whether there are more bets available
     */
    function getActiveBets(uint256 offset, uint256 limit) 
        external 
        view 
        returns (BetData[] memory bets, bool hasMore) 
    {
        require(limit > 0 && limit <= 100, "Invalid limit");
        
        uint256 totalBets = allBets.length;
        if (offset >= totalBets) {
            return (new BetData[](0), false);
        }
        
        uint256 end = offset + limit;
        if (end > totalBets) {
            end = totalBets;
        }
        
        uint256 activeCount = 0;
        // First pass: count active bets in range
        for (uint256 i = offset; i < end; i++) {
            if (allBets[i].active) {
                activeCount++;
            }
        }
        
        // Second pass: collect active bets
        bets = new BetData[](activeCount);
        uint256 index = 0;
        for (uint256 i = offset; i < end; i++) {
            if (allBets[i].active) {
                bets[index] = allBets[i];
                index++;
            }
        }
        
        hasMore = end < totalBets;
        return (bets, hasMore);
    }
    
    /**
     * @dev Update oracle address (only owner)
     * @param newOracle New oracle address
     */
    function updateOracle(address newOracle) external onlyOwner {
        require(newOracle != address(0), "Oracle address cannot be zero");
        address oldOracle = oracle;
        oracle = newOracle;
        authorizedOracles[newOracle] = true;
        
        emit OracleUpdated(oldOracle, newOracle);
    }
    
    /**
     * @dev Authorize/deauthorize an oracle (only owner)
     * @param oracleAddress Oracle address to update
     * @param authorized Whether the oracle is authorized
     */
    function setOracleAuthorization(address oracleAddress, bool authorized) external onlyOwner {
        authorizedOracles[oracleAddress] = authorized;
        emit OracleAuthorized(oracleAddress, authorized);
    }
    
    /**
     * @dev Update factory parameters (only owner)
     * @param newFeePercentage New fee percentage in basis points
     * @param newMinStake New minimum stake amount
     * @param newMaxStake New maximum stake amount
     */
    function updateParameters(
        uint256 newFeePercentage,
        uint256 newMinStake,
        uint256 newMaxStake
    ) external onlyOwner {
        require(newFeePercentage <= 1000, "Fee cannot exceed 10%");
        require(newMinStake > 0, "Min stake must be positive");
        require(newMaxStake > newMinStake, "Max stake must be greater than min");
        
        defaultFeePercentage = newFeePercentage;
        minStakeAmount = newMinStake;
        maxStakeAmount = newMaxStake;
        
        emit ParametersUpdated(newFeePercentage, newMinStake, newMaxStake);
    }
    
    /**
     * @dev Emergency function to mark a bet as inactive (only owner)
     * @param betId The ID of the bet to deactivate
     */
    function deactivateBet(uint256 betId) external onlyOwner {
        require(betId < allBets.length, "Bet does not exist");
        allBets[betId].active = false;
    }
}
