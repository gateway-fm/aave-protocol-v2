import { task, types } from 'hardhat/config';
import {
  getAaveOracle,
  getLendingPool,
  getLendingPoolAddressesProvider,
  getLendingPoolConfiguratorProxy,
  getPriceOracle,
} from '../../helpers/contracts-getters';

import { deployUiPoolDataProviderV2V3 } from '../../helpers/contracts-deployments';
import { ConfigNames, loadPoolConfig } from '../../helpers/configuration';
import { eNetwork } from '../../helpers/types';
import { HardhatRuntimeEnvironment } from 'hardhat/types';
import { waitForTx } from '../../helpers/misc-utils';
import {
  MOCK_CHAINLINK_AGGREGATORS_PRICES,
  ZERO_ADDRESS,
  chainlinkAggregatorProxy,
  chainlinkEthUsdAggregatorProxy,
} from '../../helpers/constants';

task('lp:deposit', 'Deposit tokens into LendingPool')
  .addParam('asset', 'The asset address')
  .addParam('amount', 'Amount to deposit (in wei)')
  .addParam('behalf', 'Address on behalf of which to deposit')
  .addParam('caller', 'The signer index (0 for main, 1,2,3...)')
  .setAction(async ({ asset, amount, behalf, caller }, DRE: HardhatRuntimeEnvironment) => {
    await DRE.run('set-DRE');
    const network = <eNetwork>DRE.network.name;
    const poolConfig = loadPoolConfig(ConfigNames.Aave);
    const lendingPool = await getLendingPool();
    const signers = await DRE.ethers.getSigners();
    const signerMain = signers[0];
    const signer = signers[caller];

    // Get the ERC20 contract for the asset
    const assetContract = await DRE.ethers.getContractAt('MintableERC20Alt', asset);

    // Output signer
    console.log(`Depositing from address: ${signer.address}`);

    // Check balance
    const balance = await assetContract.balanceOf(signer.address);
    if (balance.lt(amount)) {
      // Log
      console.log(`Insufficient balance: ${balance.toString()}. Need ${amount}.`);
      // Mint tokens log
      console.log(`Minting tokens...`);
      // For simplicity, we assume the asset has a mint function (like in test environments)
      const mintTx = await assetContract.connect(signerMain).mint(signer.address, amount);
      await mintTx.wait();
      console.log('Minting confirmed.');
    }

    // Approve LendingPool to spend the tokens
    console.log(`Approving ${amount} tokens for LendingPool...`);
    const approveTx = await assetContract.connect(signer).approve(lendingPool.address, amount);
    await approveTx.wait();
    console.log('Approval confirmed.');

    // Now deposit
    const tx = await lendingPool.connect(signer).deposit(asset, amount, behalf, 0);
    console.log('Deposit tx:', tx.hash);
    await tx.wait();
    console.log('Deposit confirmed.');
  });

task('lp:withdraw', 'Withdraw tokens from LendingPool')
  .addParam('asset', 'The asset address')
  .addParam('amount', 'Amount to withdraw (in wei)')
  .addParam('to', 'Recipient address')
  .addParam('caller', 'The signer index (0 for main, 1,2,3...)')
  .setAction(async ({ asset, amount, to, caller }, DRE: HardhatRuntimeEnvironment) => {
    await DRE.run('set-DRE');
    const network = <eNetwork>DRE.network.name;
    const poolConfig = loadPoolConfig(ConfigNames.Aave);
    const lendingPool = await getLendingPool();
    const signers = await DRE.ethers.getSigners();
    const signer = signers[caller];

    const tx = await lendingPool.connect(signer).withdraw(asset, amount, to);
    console.log('Withdraw tx:', tx.hash);
    await tx.wait();
    console.log('Withdraw confirmed.');
  });

task('lp:borrow', 'Borrow tokens from LendingPool')
  .addParam('asset', 'The asset address')
  .addParam('amount', 'Amount to borrow (in wei)')
  .addParam('behalf', 'Address on behalf of which to borrow')
  .addParam('mode', 'Interest rate mode (1: stable, 2: variable)')
  .addParam('caller', 'The signer index (0 for main, 1,2,3...)')
  .setAction(async ({ asset, amount, behalf, mode, caller }, DRE: HardhatRuntimeEnvironment) => {
    await DRE.run('set-DRE');
    const network = <eNetwork>DRE.network.name;
    const poolConfig = loadPoolConfig(ConfigNames.Aave);
    const lendingPool = await getLendingPool();
    const signers = await DRE.ethers.getSigners();
    const signer = signers[caller];

    console.log('=== BORROW DEBUG LOGS ===');
    console.log('Signer address:', signer.address);
    console.log('Asset:', asset);
    console.log('Amount:', amount);
    console.log('Behalf:', behalf);
    console.log('Mode:', mode);

    // Get reserve data
    const reserveData = await lendingPool.getReserveData(asset);
    console.log('Reserve Data:');
    console.log('- aTokenAddress:', reserveData.aTokenAddress);
    console.log('- stableDebtTokenAddress:', reserveData.stableDebtTokenAddress);
    console.log('- variableDebtTokenAddress:', reserveData.variableDebtTokenAddress);
    console.log('- configuration:', reserveData.configuration.toString());
    console.log('- liquidityIndex:', reserveData.liquidityIndex.toString());
    console.log('- variableBorrowIndex:', reserveData.variableBorrowIndex.toString());
    console.log('- currentLiquidityRate:', reserveData.currentLiquidityRate.toString());
    console.log('- currentVariableBorrowRate:', reserveData.currentVariableBorrowRate.toString());
    console.log('- currentStableBorrowRate:', reserveData.currentStableBorrowRate.toString());
    console.log('- lastUpdateTimestamp:', reserveData.lastUpdateTimestamp.toString());
    console.log('- id:', reserveData.id.toString());

    // Get user account data
    const userAccountData = await lendingPool.getUserAccountData(behalf);
    console.log('User Account Data:');
    console.log('- totalCollateralETH:', userAccountData.totalCollateralETH.toString());
    console.log('- totalDebtETH:', userAccountData.totalDebtETH.toString());
    console.log('- availableBorrowsETH:', userAccountData.availableBorrowsETH.toString());
    console.log(
      '- currentLiquidationThreshold:',
      userAccountData.currentLiquidationThreshold.toString()
    );
    console.log('- ltv:', userAccountData.ltv.toString());
    console.log('- healthFactor:', userAccountData.healthFactor.toString());

    // Get user configuration
    const userConfig = await lendingPool.getUserConfiguration(behalf);
    console.log('User Configuration:', userConfig.toString());

    // Get addresses provider and price oracle
    const addressesProviderAddress = await lendingPool.getAddressesProvider();
    const addressesProvider = await DRE.ethers.getContractAt(
      'ILendingPoolAddressesProvider',
      addressesProviderAddress
    );
    const priceOracleAddress = await addressesProvider.getPriceOracle();
    const priceOracle = await DRE.ethers.getContractAt('IPriceOracleGetter', priceOracleAddress);
    const assetPrice = await priceOracle.getAssetPrice(asset);
    console.log('Asset Price (ETH):', assetPrice.toString());

    // Calculate amount in ETH
    const reserveConfig = await lendingPool.getConfiguration(asset);
    const decimals = reserveConfig.data.and(255); // Last 8 bits for decimals
    const amountInETH = assetPrice.mul(amount).div(DRE.ethers.BigNumber.from(10).pow(decimals));
    console.log('Amount in ETH:', amountInETH.toString());

    // Check available liquidity
    const assetContract = await DRE.ethers.getContractAt(
      '@openzeppelin/contracts/token/ERC20/IERC20.sol:IERC20',
      asset
    );
    const availableLiquidity = await assetContract.balanceOf(reserveData.aTokenAddress);
    console.log('Available Liquidity:', availableLiquidity.toString());

    // Check if amount <= available liquidity
    if (DRE.ethers.BigNumber.from(amount).gt(availableLiquidity)) {
      console.log('ERROR: Amount exceeds available liquidity');
    } else {
      console.log('Amount is within available liquidity');
    }

    // Check if health factor would be ok after borrow
    const newTotalDebtETH = userAccountData.totalDebtETH.add(amountInETH);
    let newHealthFactor;
    if (newTotalDebtETH.eq(0)) {
      console.log('WARNING: Division by zero in health factor calculation - debt is zero');
      newHealthFactor = DRE.ethers.constants.MaxUint256;
    } else {
      newHealthFactor = userAccountData.totalCollateralETH
        .mul(userAccountData.currentLiquidationThreshold)
        .div(10000)
        .div(newTotalDebtETH);
    }
    console.log('Projected Health Factor after borrow:', newHealthFactor.toString());
    if (newHealthFactor.lt(DRE.ethers.BigNumber.from(10).pow(18))) {
      // 1 ether
      console.log('WARNING: Projected health factor below 1');
    }

    console.log('=== END DEBUG LOGS ===');

    try {
      const tx = await lendingPool.connect(signer).borrow(asset, amount, mode, 0, behalf);
      console.log('Borrow tx:', tx.hash);
      await tx.wait();
      console.log('Borrow confirmed.');
    } catch (error) {
      console.error('Borrow failed:', (error as Error).message);
      throw error;
    }
  });

task('lp:repay', 'Repay borrowed tokens to LendingPool')
  .addParam('asset', 'The asset address')
  .addParam('amount', 'Amount to repay (in wei)')
  .addParam('mode', 'Interest rate mode (1: stable, 2: variable)')
  .addParam('behalf', 'Address on behalf of which to repay')
  .addParam('caller', 'The signer index (0 for main, 1,2,3...)')
  .setAction(async ({ asset, amount, mode, behalf, caller }, DRE: HardhatRuntimeEnvironment) => {
    await DRE.run('set-DRE');
    const network = <eNetwork>DRE.network.name;
    const poolConfig = loadPoolConfig(ConfigNames.Aave);
    const lendingPool = await getLendingPool();
    const signers = await DRE.ethers.getSigners();
    const signer = signers[caller];

    const tx = await lendingPool.connect(signer).repay(asset, amount, mode, behalf);
    console.log('Repay tx:', tx.hash);
    await tx.wait();
  });

task('lp:reserve-data', 'Get reserve data for an asset')
  .addParam('asset', 'The asset address')
  .setAction(async ({ asset }, DRE: HardhatRuntimeEnvironment) => {
    await DRE.run('set-DRE');
    const lendingPool = await getLendingPool();
    const reserveData = await lendingPool.getReserveData(asset);
    console.log('Reserve Data:', reserveData);
  });

task('lp:set-mock-aggregator-prices', 'Set all asset prices in the oracle to mock data').setAction(
  async ({}, DRE: HardhatRuntimeEnvironment) => {
    await DRE.run('set-DRE');
    const network = <eNetwork>DRE.network.name;
    const poolConfig = loadPoolConfig(ConfigNames.Aave);

    // Get addresses provider and oracle
    console.log('Fetching LendingPoolAddressesProvider and PriceOracle...');
    const addressesProvider = await getLendingPoolAddressesProvider();
    const priceOracleAddress = await addressesProvider.getPriceOracle();
    const priceOracle = await getAaveOracle(priceOracleAddress);

    // Get reserve assets from pool config
    const reserveAssets = poolConfig.ReserveAssets[network] || {};

    // Set mock prices for each asset
    console.log('Setting mock prices for assets in the oracle...');
    for (const [symbol, assetAddress] of Object.entries(reserveAssets) as [string, string][]) {
      if (assetAddress !== ZERO_ADDRESS && MOCK_CHAINLINK_AGGREGATORS_PRICES[symbol]) {
        //get aggregator
        const source = await priceOracle.getSourceOfAsset(assetAddress);
        if (source.toString() === ZERO_ADDRESS) {
          console.log(`No aggregator found for ${symbol} (${assetAddress}). Skipping price set.`);
          continue;
        }
        // get agg contract
        const aggregator = await DRE.ethers.getContractAt('IAggregatorGateway', source);

        const mockPrice = MOCK_CHAINLINK_AGGREGATORS_PRICES[symbol];
        await waitForTx(await aggregator.setAnswer(mockPrice));
        console.log(`Set mock price for ${symbol} (${assetAddress}): ${mockPrice}`);
      }
    }

    console.log('Mock prices set for all assets in the oracle.');
  }
);

task('lp:enable-borrowing', 'Enable borrowing for an asset')
  .addParam('asset', 'The asset address')
  .addParam('stable', 'Enable stable borrowing (true/false)', false, types.boolean)
  .setAction(async ({ asset, stable }, DRE: HardhatRuntimeEnvironment) => {
    await DRE.run('set-DRE');
    const configurator = await getLendingPoolConfiguratorProxy();
    console.log(`Enabling borrowing for asset: ${asset}, stable: ${stable}`);
    const tx = await configurator.enableBorrowingOnReserve(asset, stable);
    await tx.wait();
    console.log('Borrowing enabled.');
  });

task('lp:deploy-ui-pool-data-provider-v2v3', 'Deploys the UiPoolDataProviderV2V3 contract')
  .addFlag('verify', 'Verify UiPoolDataProviderV2V3 contract via Etherscan API.')
  .setAction(async ({ verify }, DRE: HardhatRuntimeEnvironment) => {
    await DRE.run('set-DRE');
    const network = <eNetwork>DRE.network.name;
    const chainlinkAggregatorProxyAddress = chainlinkAggregatorProxy[network];
    const chainlinkEthUsdAggregatorProxyAddress = chainlinkEthUsdAggregatorProxy[network];

    console.log(
      `\n- UiPoolDataProviderV2V3 network base token price aggregator: ${chainlinkAggregatorProxyAddress}`
    );
    console.log(
      `\n- UiPoolDataProviderV2V3 market reference currency price aggregator: ${chainlinkEthUsdAggregatorProxyAddress}`
    );

    console.log(`\n- UiPoolDataProviderV2V3 deployment`);
    const uiPoolDataProviderV2V3 = await deployUiPoolDataProviderV2V3(
      chainlinkAggregatorProxyAddress,
      chainlinkEthUsdAggregatorProxyAddress,
      verify
    );

    console.log('UiPoolDataProviderV2V3 deployed at:', uiPoolDataProviderV2V3.address);
  });
