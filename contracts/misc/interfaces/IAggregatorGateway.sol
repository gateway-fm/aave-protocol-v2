// SPDX-License-Identifier: UNLICENSED
pragma solidity 0.6.12;

/**
 * @title IAggregator
 * @dev Interface for price aggregator contracts
 * @notice This interface provides standardized methods for price feed aggregators
 */
interface IAggregatorGateway {
  // Events
  event AnswerUpdated(int256 indexed current, uint256 indexed roundId, uint256 updatedAt);
  event NewRound(uint256 indexed roundId, address indexed startedBy, uint256 startedAt);

  /**
   * @notice Returns the number of decimals for the aggregator
   * @return The number of decimals
   */
  function decimals() external view returns (uint8);

  /**
   * @notice Returns the latest answer from the aggregator
   * @return The latest price answer
   */
  function latestAnswer() external view returns (int256);

  /**
   * @notice Returns the timestamp of the latest round
   * @return The timestamp of the latest update
   */
  function latestTimestamp() external view returns (uint256);

  /**
   * @notice Returns the latest round ID
   * @return The latest round identifier
   */
  function latestRound() external view returns (uint256);

  /**
   * @notice Returns the answer for a specific round
   * @param roundId The round ID to query
   * @return The price answer for the specified round
   */
  function getAnswer(uint256 roundId) external view returns (int256);

  /**
   * @notice Returns the timestamp for a specific round
   * @param roundId The round ID to query
   * @return The timestamp for the specified round
   */
  function getTimestamp(uint256 roundId) external view returns (uint256);

  /**
   * @notice Sets a new price answer (admin only)
   * @param price The new price value
   * @dev This function should emit AnswerUpdated and NewRound events
   */
  function setAnswer(int256 price) external;
}
