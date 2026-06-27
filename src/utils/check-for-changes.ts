import { type AsyncDResult, err, OK_FALSE, OK_TRUE, stringifyError } from '@zokugun/xtry';
import { xtry } from '@zokugun/xtry/async';
import { execa } from 'execa';

export async function checkForChanges(cwd: string): AsyncDResult<boolean> {
	const result = await xtry(execa('git', ['status', '--porcelain'], { cwd }));
	if(result.fails) {
		return err(stringifyError(result.error));
	}

	const stdout = String(result.value.stdout).trim();

	if(stdout.length === 0) {
		return OK_FALSE;
	}

	const lines = stdout.length > 0 ? stdout.split('\n').map((line) => line.trim()).filter(Boolean) : [];
	let rcFilename = '';

	for(const line of lines) {
		if(line.startsWith('??')) {
			return OK_TRUE;
		}
		else {
			const x = line[0];
			const y = line[1];
			if(x !== ' ') {
				if(line.slice(2).startsWith('.artifactrc')) {
					rcFilename = line.slice(2);
				}
				else {
					return OK_TRUE;
				}
			}

			if(y !== ' ') {
				return OK_TRUE;
			}
		}
	}

	const reset = await xtry(execa('git', ['checkout', '--', rcFilename], { cwd }));
	if(reset.fails) {
		return err(stringifyError(reset.error));
	}

	return OK_FALSE;
}
