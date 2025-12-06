import { parseAllModifiers } from './parsers/modifiers.js';

async function main() {
  console.log('Starting modifiers parser...');
  try {
    await parseAllModifiers();
    console.log('Done!');
  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  }
}

main();
