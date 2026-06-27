import { type AsyncDResult, err, ok, stringifyError } from '@zokugun/xtry';
import { xtry } from '@zokugun/xtry/async';
import { execa } from 'execa';

export async function getCurrentBranch(cwd: string): AsyncDResult<string> {
	const result = await xtry(execa('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { cwd }));
	if(result.fails) {
		return err(stringifyError(result.error));
	}

	const stdout = String(result.value.stdout).trim();

	return ok(stdout);
}
