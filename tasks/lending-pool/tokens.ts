import { task } from 'hardhat/config';
import { HardhatRuntimeEnvironment } from 'hardhat/types';
import { verifyContract } from '../../helpers/contracts-helpers';

task('tokens:deploy', 'Deploy a set of mock tokens based on hardcoded configuration').setAction(
  async (_, DRE: HardhatRuntimeEnvironment) => {
    await DRE.run('set-DRE');

    const tokensConfig = [
      {
        name: 'Test DAI',
        symbol: 'TDAI',
        decimals: 18,
        isWETH9: false,
      },
      {
        name: 'Test USDC',
        symbol: 'TUSDC',
        decimals: 6,
        isWETH9: false,
      },
      {
        name: 'Test USDT',
        symbol: 'TUSDT',
        decimals: 6,
        isWETH9: false,
      },
      {
        name: 'Test AAVE',
        symbol: 'TAAVE',
        decimals: 18,
        isWETH9: false,
      },
      {
        name: 'Wrapped Ether',
        symbol: 'WETH',
        decimals: 18,
        isWETH9: true,
      },
    ];

    const deployedTokens: { [key: string]: string } = {};

    for (const config of tokensConfig) {
      let token;
      if (config.isWETH9) {
        const factory = await DRE.ethers.getContractFactory('WETH9MockedAlt');
        token = await factory.deploy();
      } else {
        const factory = await DRE.ethers.getContractFactory('MintableERC20Alt');
        token = await factory.deploy(config.name, config.symbol, config.decimals);
      }
      await token.deployed();
      deployedTokens[config.symbol] = token.address;
      console.log(`Deployed ${config.symbol} at: ${token.address}`);
    }

    console.log('All mock tokens deployed:');
    console.log(JSON.stringify(deployedTokens, null, 2));
  }
);

task('tokens:verify', 'Verify the deployed mock tokens using hardhat-etherscan').setAction(
  async (_, DRE: HardhatRuntimeEnvironment) => {
    await DRE.run('set-DRE');

    const tokenAddresses = {
      TDAI: '0x078413b8b5a2614081813619c594fE84Ef839535',
      TUSDC: '0x68aDA6476E1c5Ec173b139953657623f87c426e8',
      TUSDT: '0xE717Ed40b4ca6972267B7a5ff4E863496A5f79A3',
      TAAVE: '0xCe06F92A73e888a7eb8885Bf4741eF4E5490f8Fb',
      WETH: '0xf87e64a2764DB5BC7FA33c703e3C8aDA91613EE2',
    };

    const tokenConfigs = {
      TDAI: {
        contract: 'MintableERC20Alt',
        constructorArgs: ['Test DAI', 'TDAI', 18],
      },
      TUSDC: {
        contract: 'MintableERC20Alt',
        constructorArgs: ['Test USDC', 'TUSDC', 6],
      },
      TUSDT: {
        contract: 'MintableERC20Alt',
        constructorArgs: ['Test USDT', 'TUSDT', 6],
      },
      TAAVE: {
        contract: 'MintableERC20Alt',
        constructorArgs: ['Test AAVE', 'TAAVE', 18],
      },
      WETH: {
        contract: 'WETH9MockedAlt',
        constructorArgs: [],
      },
    };

    let allVerified = true;

    for (const [symbol, address] of Object.entries(tokenAddresses)) {
      const config = tokenConfigs[symbol];
      try {
        console.log(`\nVerifying ${symbol} at ${address}...`);
        const contract = await DRE.ethers.getContractAt(config.contract, address);
        await verifyContract(config.contract, contract, config.constructorArgs);
        console.log(`${symbol} verified successfully`);
      } catch (error) {
        console.log(`Failed to verify ${symbol}: ${(error as Error).message}`);
        allVerified = false;
      }
    }

    if (allVerified) {
      console.log('\nAll tokens verified successfully!');
    } else {
      console.log('\nSome tokens failed verification.');
      process.exit(1);
    }
  }
);
