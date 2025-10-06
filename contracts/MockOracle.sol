// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "./BetEscrow.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/**
 * @title MockOracle
 * @dev Mock oracle contract for resolving prediction bets
 * @notice This is a simplified oracle for demo purposes. In production, this would integrate with real data feeds
 */
contract MockOracle is Ownable, ReentrancyGuard {
    
    // Struct to track resolution requests
    struct ResolutionRequest {
        address betContract;
        string eventDescription;
        uint256 resolutionTime;
        bool resolved;
        bool result;
        uint256 requestedAt;
        address requester;
    }
    
    // State variables
    mapping(bytes32 => ResolutionRequest) public resolutionRequests;
    mapping(address => bool) public authorizedResolvers; // Addresses that can resolve bets
    mapping(address => uint256) public resolverFees; // Fees for resolvers
    
    bytes32[] public pendingRequests;
    
    // Events
    event ResolutionRequested(
        bytes32 indexed requestId,
        address indexed betContract,
        string eventDescription,
        uint256 resolutionTime
    );
    
    event BetResolved(
        bytes32 indexed requestId,
        address indexed betContract,
        bool result,
        address resolver
    );
    
    event ResolverAuthorized(address indexed resolver, bool authorized);
    event ResolverFeeSet(address indexed resolver, uint256 fee);
    
    // Modifiers
    modifier onlyAuthorizedResolver() {
        require(authorizedResolvers[msg.sender] || msg.sender == owner(), "Not authorized to resolve");
        _;
    }
    
    /**
     * @dev Constructor
     */
    constructor() Ownable(msg.sender) {
        // Owner is automatically an authorized resolver
        authorizedResolvers[msg.sender] = true;
    }
    
    /**
     * @dev Request resolution for a bet
     * @param betContract Address of the bet contract
     * @param eventDescription Description of the event
     * @param resolutionTime When the bet should be resolved
     * @return requestId Unique identifier for this resolution request
     */
    function requestResolution(
        address betContract,
        string memory eventDescription,
        uint256 resolutionTime
    ) external returns (bytes32 requestId) {
        require(betContract != address(0), "Invalid bet contract");
        require(bytes(eventDescription).length > 0, "Event description required");
        
        // Generate unique request ID
        requestId = keccak256(abi.encodePacked(
            betContract,
            eventDescription,
            resolutionTime,
            block.timestamp,
            msg.sender
        ));
        
        require(resolutionRequests[requestId].betContract == address(0), "Request already exists");
        
        // Store resolution request
        resolutionRequests[requestId] = ResolutionRequest({
            betContract: betContract,
            eventDescription: eventDescription,
            resolutionTime: resolutionTime,
            resolved: false,
            result: false,
            requestedAt: block.timestamp,
            requester: msg.sender
        });
        
        pendingRequests.push(requestId);
        
        emit ResolutionRequested(requestId, betContract, eventDescription, resolutionTime);
        
        return requestId;
    }
    
    /**
     * @dev Resolve a bet with the given result
     * @param requestId The resolution request ID
     * @param result True/False outcome of the event
     */
    function resolveBet(
        bytes32 requestId,
        bool result
    ) external onlyAuthorizedResolver nonReentrant {
        ResolutionRequest storage request = resolutionRequests[requestId];
        require(request.betContract != address(0), "Request does not exist");
        require(!request.resolved, "Already resolved");
        require(block.timestamp >= request.resolutionTime, "Resolution time not reached");
        
        // Update request status
        request.resolved = true;
        request.result = result;
        
        // Remove from pending requests
        _removePendingRequest(requestId);
        
        // Call the bet contract to resolve
        try BetEscrow(request.betContract).resolveBet(result) {
            emit BetResolved(requestId, request.betContract, result, msg.sender);
        } catch Error(string memory reason) {
            // Revert the resolution if bet contract call fails
            request.resolved = false;
            pendingRequests.push(requestId);
            revert(string(abi.encodePacked("Bet resolution failed: ", reason)));
        }
    }
    
    /**
     * @dev Batch resolve multiple bets
     * @param requestIds Array of request IDs
     * @param results Array of corresponding results
     */
    function batchResolveBets(
        bytes32[] memory requestIds,
        bool[] memory results
    ) external onlyAuthorizedResolver nonReentrant {
        require(requestIds.length == results.length, "Arrays length mismatch");
        require(requestIds.length <= 50, "Too many requests"); // Limit to prevent gas issues
        
        for (uint256 i = 0; i < requestIds.length; i++) {
            ResolutionRequest storage request = resolutionRequests[requestIds[i]];
            
            // Check if request exists and is not resolved
            if (request.betContract == address(0) || request.resolved) {
                continue; // Skip invalid or already resolved requests
            }
            
            // Check if resolution time has been reached
            if (block.timestamp < request.resolutionTime) {
                continue; // Skip requests that are not ready for resolution
            }
            
            // Update request status
            request.resolved = true;
            request.result = results[i];
            
            // Remove from pending requests
            _removePendingRequest(requestIds[i]);
            
            // Try to call the bet contract to resolve
            try BetEscrow(request.betContract).resolveBet(results[i]) {
                emit BetResolved(requestIds[i], request.betContract, results[i], msg.sender);
            } catch {
                // If bet contract call fails, revert the resolution for this request
                request.resolved = false;
                pendingRequests.push(requestIds[i]);
                // Continue with other requests instead of failing the whole batch
                continue;
            }
        }
    }
    
    /**
     * @dev Get resolution request details
     * @param requestId The request ID
     * @return Resolution request data
     */
    function getResolutionRequest(bytes32 requestId) external view returns (ResolutionRequest memory) {
        return resolutionRequests[requestId];
    }
    
    /**
     * @dev Get all pending resolution requests
     * @return Array of pending request IDs
     */
    function getPendingRequests() external view returns (bytes32[] memory) {
        return pendingRequests;
    }
    
    /**
     * @dev Get pending requests with pagination
     * @param offset Starting index
     * @param limit Maximum number of requests to return
     * @return requests Array of request IDs
     * @return hasMore Whether there are more requests
     */
    function getPendingRequestsPaginated(uint256 offset, uint256 limit) 
        external 
        view 
        returns (bytes32[] memory requests, bool hasMore) 
    {
        require(limit > 0 && limit <= 100, "Invalid limit");
        
        uint256 totalRequests = pendingRequests.length;
        if (offset >= totalRequests) {
            return (new bytes32[](0), false);
        }
        
        uint256 end = offset + limit;
        if (end > totalRequests) {
            end = totalRequests;
        }
        
        requests = new bytes32[](end - offset);
        for (uint256 i = offset; i < end; i++) {
            requests[i - offset] = pendingRequests[i];
        }
        
        hasMore = end < totalRequests;
        return (requests, hasMore);
    }
    
    /**
     * @dev Authorize/deauthorize a resolver
     * @param resolver Address to authorize/deauthorize
     * @param authorized Whether the address is authorized
     */
    function setResolverAuthorization(address resolver, bool authorized) external onlyOwner {
        require(resolver != address(0), "Invalid resolver address");
        authorizedResolvers[resolver] = authorized;
        emit ResolverAuthorized(resolver, authorized);
    }
    
    /**
     * @dev Set fee for a resolver
     * @param resolver Resolver address
     * @param fee Fee amount in wei
     */
    function setResolverFee(address resolver, uint256 fee) external onlyOwner {
        resolverFees[resolver] = fee;
        emit ResolverFeeSet(resolver, fee);
    }
    
    /**
     * @dev Emergency function to manually mark a request as resolved (owner only)
     * @param requestId The request ID
     * @param result The resolution result
     */
    function emergencyResolve(bytes32 requestId, bool result) external onlyOwner {
        ResolutionRequest storage request = resolutionRequests[requestId];
        require(request.betContract != address(0), "Request does not exist");
        require(!request.resolved, "Already resolved");
        
        request.resolved = true;
        request.result = result;
        _removePendingRequest(requestId);
        
        emit BetResolved(requestId, request.betContract, result, msg.sender);
    }
    
    /**
     * @dev Get resolution statistics
     * @return totalRequests Total number of resolution requests
     * @return pendingCount Number of pending requests
     * @return resolvedCount Number of resolved requests
     */
    function getResolutionStats() external view returns (
        uint256 totalRequests,
        uint256 pendingCount,
        uint256 resolvedCount
    ) {
        pendingCount = pendingRequests.length;
        // Note: This is a simplified calculation. In production, you'd want to track these more efficiently
        totalRequests = pendingCount; // This would need to be tracked separately for accuracy
        resolvedCount = totalRequests - pendingCount;
        
        return (totalRequests, pendingCount, resolvedCount);
    }
    
    /**
     * @dev Internal function to remove a request from pending array
     * @param requestId The request ID to remove
     */
    function _removePendingRequest(bytes32 requestId) internal {
        for (uint256 i = 0; i < pendingRequests.length; i++) {
            if (pendingRequests[i] == requestId) {
                // Move last element to this position and pop
                pendingRequests[i] = pendingRequests[pendingRequests.length - 1];
                pendingRequests.pop();
                break;
            }
        }
    }
    
    /**
     * @dev Withdraw fees collected by the oracle (owner only)
     * @param to Address to send fees to
     * @param amount Amount to withdraw
     */
    function withdrawFees(address payable to, uint256 amount) external onlyOwner {
        require(to != address(0), "Invalid recipient");
        require(amount <= address(this).balance, "Insufficient balance");
        to.transfer(amount);
    }
    
    /**
     * @dev Receive function to accept fees
     */
    receive() external payable {}
}
