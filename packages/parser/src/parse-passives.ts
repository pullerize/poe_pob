import { parseAllPassives } from './parsers/passives.js';

async function main() {
  console.log('Starting passives parser...');
  try {
    await parseAllPassives();
    console.log('Done!');
  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  }
}

main();
