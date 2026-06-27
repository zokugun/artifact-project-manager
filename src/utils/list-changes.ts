import { type AsyncDResult, err, ok, stringifyError } from '@zokugun/xtry';
import { xtry } from '@zokugun/xtry/async';
import { execa } from 'execa';

export async function listChanges(cwd: string): AsyncDResult<{ staged: boolean;unstaged: boolean;untracked: boolean }> {
	const result = await xtry(execa('git', ['status', '--porcelain'], { cwd }));
	if(result.fails) {
		return err(stringifyError(result.error));
	}

	const stdout = String(result.value.stdout).trim();
	const lines = stdout.length > 0 ? stdout.split('\n').map((line) => line.trim()).filter(Boolean) : [];

	let staged = false;
	let unstaged = false;
	let untracked = false;

	for(const line of lines) {
		if(line.startsWith('??')) {
			untracked = true;
		}
		else {
			const x = line[0];
			const y = line[1];
			if(x !== ' ') {
				staged = true;
			}

			if(y !== ' ') {
				unstaged = true;
			}
		}
	}

	return ok({ staged, unstaged, untracked });
}
