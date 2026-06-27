import { Command } from '@zokugun/cli-utils/commander';
import pkg from '../package.json' with { type: 'json' };
import { add } from './commands/add.js';
import { updateAll } from './commands/update-all.js';

const program = new Command();

program
	.version(pkg.version, '-v, --version')
	.description(pkg.description);

program
	.command('add')
	.description('')
	.action(add);

program
	.command('update-all')
	.description('')
	.alias('ua')
	.action(updateAll);

program.parse();
