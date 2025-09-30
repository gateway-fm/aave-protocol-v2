// SPDX-License-Identifier: UNLICENSED
pragma solidity 0.6.12;

interface IPriceOracleGateway {
  function setAssetSources(address[] calldata assets, address[] calldata sources) external;

  function setFallbackOracle(address fallbackOracle) external;

  function getAssetsPrices(
    address[] calldata assets
  ) external view returns (uint256[] memory prices);

  function getSourceOfAsset(address asset) external view returns (address source);

  function getFallbackOracle() external view returns (address fb);

  function getAssetPrice(address asset) external view returns (uint256 price);
}
