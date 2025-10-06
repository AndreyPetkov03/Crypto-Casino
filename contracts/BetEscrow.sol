// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title BetEscrow
 * @dev Individual bet contract that holds funds and manages bet lifecycle
 * @notice This contract represents a single prediction bet between two parties
 */
contract BetEscrow is ReentrancyGuard, Ownable {
    
    // Bet states
    enum BetState { Open, Matched, Resolved, Cancelled }
    
    struct BetInfo {
        address maker;              // User who created the bet
        address taker;              // User who joined the bet  
        uint256 stakeAmount;        // Amount each user stakes
        string eventDescription;    // Description of the event being bet on
        uint256 resolutionTime;     // Timestamp when bet can be resolved
        bool makerSide;             // True if maker bets "Yes", false if "No"
        bool oracleResult;          // True/False result from oracle
        address winner;             // Address of the winner
        BetState state;             // Current state of the bet
        bool resolved;              // Whether the bet has been resolved
    }
    
    BetInfo public bet;
    address public oracle;          // Oracle address that can resolve bets
    uint256 public feePercentage;   // Fee percentage (basis points: 100 = 1%)
    
    // Events
    event BetCreated(address indexed maker, uint256 stakeAmount, string eventDescription, uint256 resolutionTime);
    event BetMatched(address indexed taker, uint256 stakeAmount);
    event BetResolved(address indexed winner, bool result, uint256 payout);
    event BetCancelled(address indexed maker, uint256 refund);
    
    // Modifiers
    modifier onlyOracle() {
        require(msg.sender == oracle, "Only oracle can call this function");
        _;
    }
    
    modifier onlyWhenOpen() {
        require(bet.state == BetState.Open, "Bet is not open");
        _;
    }
    
    modifier onlyWhenMatched() {
        require(bet.state == BetState.Matched, "Bet is not matched");
        _;
    }
    
    modifier onlyAfterResolutionTime() {
        require(block.timestamp >= bet.resolutionTime, "Resolution time not reached");
        _;
    }
    
    modifier onlyMaker() {
        require(msg.sender == bet.maker, "Only bet maker can call this function");
        _;
    }
    
    /**
     * @dev Constructor to initialize a new bet
     * @param _maker Address of the bet creator
     * @param _stakeAmount Amount to be staked by each party
     * @param _eventDescription Description of the event
     * @param _resolutionTime Timestamp when bet can be resolved
     * @param _makerSide True if maker bets "Yes", false if "No"
     * @param _oracle Oracle address
     * @param _feePercentage Fee percentage in basis points
     */
    constructor(
        address _maker,
        uint256 _stakeAmount,
        string memory _eventDescription,
        uint256 _resolutionTime,
        bool _makerSide,
        address _oracle,
        uint256 _feePercentage
    ) Ownable(_maker) {
        require(_stakeAmount > 0, "Stake amount must be greater than 0");
        require(_resolutionTime > block.timestamp, "Resolution time must be in the future");
        require(_oracle != address(0), "Oracle address cannot be zero");
        require(_feePercentage <= 1000, "Fee cannot exceed 10%"); // Max 10%
        
        bet = BetInfo({
            maker: _maker,
            taker: address(0),
            stakeAmount: _stakeAmount,
            eventDescription: _eventDescription,
            resolutionTime: _resolutionTime,
            makerSide: _makerSide,
            oracleResult: false,
            winner: address(0),
            state: BetState.Open,
            resolved: false
        });
        
        oracle = _oracle;
        feePercentage = _feePercentage;
        
        emit BetCreated(_maker, _stakeAmount, _eventDescription, _resolutionTime);
    }
    
    /**
     * @dev Allows the bet maker to fund their side of the bet
     */
    function fundBet() external payable onlyMaker onlyWhenOpen {
        require(msg.value == bet.stakeAmount, "Must send exact stake amount");
        // Bet is now funded and ready for taker
    }
    
    /**
     * @dev Allows another user to join the bet by taking the opposite side
     */
    function joinBet() external payable onlyWhenOpen nonReentrant {
        require(msg.sender != bet.maker, "Maker cannot join own bet");
        require(msg.value == bet.stakeAmount, "Must send exact stake amount");
        require(address(this).balance >= bet.stakeAmount * 2, "Maker must fund bet first");
        
        bet.taker = msg.sender;
        bet.state = BetState.Matched;
        
        emit BetMatched(msg.sender, msg.value);
    }
    
    /**
     * @dev Allows the maker to cancel an unmatched bet and get refund
     */
    function cancelBet() external onlyMaker onlyWhenOpen nonReentrant {
        bet.state = BetState.Cancelled;
        
        uint256 refundAmount = address(this).balance;
        if (refundAmount > 0) {
            payable(bet.maker).transfer(refundAmount);
        }
        
        emit BetCancelled(bet.maker, refundAmount);
    }
    
    /**
     * @dev Oracle resolves the bet with true/false result
     * @param result True/False outcome of the event
     */
    function resolveBet(bool result) external onlyOracle onlyWhenMatched onlyAfterResolutionTime nonReentrant {
        require(!bet.resolved, "Bet already resolved");
        
        bet.oracleResult = result;
        bet.resolved = true;
        bet.state = BetState.Resolved;
        
        // Determine winner based on result and maker's side
        // If result matches maker's side, maker wins, otherwise taker wins
        address winner = (result == bet.makerSide) ? bet.maker : bet.taker;
        bet.winner = winner;
        
        // Calculate payouts
        uint256 totalStake = bet.stakeAmount * 2;
        uint256 fee = (totalStake * feePercentage) / 10000;
        uint256 payout = totalStake - fee;
        
        // Transfer winnings to winner
        payable(winner).transfer(payout);
        
        // Transfer fee to contract owner (if any)
        if (fee > 0) {
            payable(owner()).transfer(fee);
        }
        
        emit BetResolved(winner, result, payout);
    }
    
    /**
     * @dev Get bet information
     */
    function getBetInfo() external view returns (BetInfo memory) {
        return bet;
    }
    
    /**
     * @dev Get contract balance
     */
    function getBalance() external view returns (uint256) {
        return address(this).balance;
    }
    
    /**
     * @dev Check if bet can be resolved
     */
    function canResolve() external view returns (bool) {
        return bet.state == BetState.Matched && 
               block.timestamp >= bet.resolutionTime && 
               !bet.resolved;
    }
}
