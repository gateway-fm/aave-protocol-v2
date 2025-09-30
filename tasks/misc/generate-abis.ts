import { task } from 'hardhat/config';
import * as fs from 'fs/promises';
import * as path from 'path';

task('generate-abis', 'Generate ABIs from artifacts/contracts to abis folder').setAction(
  async (taskArgs, hre) => {
    const rootDir = process.cwd();
    const artifactsDir = path.join(rootDir, 'artifacts/contracts');
    const abisDir = path.join(rootDir, 'abis');

    // Create abis directory if it doesn't exist
    await fs.mkdir(abisDir, { recursive: true });

    async function processDir(dir: string, relative: string) {
      const abisSubDir = path.join(abisDir, relative);
      await fs.mkdir(abisSubDir, { recursive: true });

      const entries = await fs.readdir(dir, { withFileTypes: true });
      for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);
        const relPath = path.join(relative, entry.name);

        if (entry.isDirectory()) {
          await processDir(fullPath, relPath);
        } else if (
          entry.isFile() &&
          path.extname(entry.name) === '.json' &&
          !entry.name.endsWith('.dbg.json')
        ) {
          const content = await fs.readFile(fullPath, 'utf8');
          const json = JSON.parse(content);
          const abi = json.abi;
          if (abi !== undefined) {
            const abiPath = path.join(abisDir, relPath);
            await fs.writeFile(abiPath, JSON.stringify(abi, null, 2) + '\n');
          }
        }
      }
    }

    await processDir(artifactsDir, '');
    console.log('ABIs generated successfully.');
  }
);
