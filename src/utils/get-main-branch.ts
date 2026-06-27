import { type AsyncDResult, err, ok, stringifyError } from '@zokugun/xtry';
import { xtry } from '@zokugun/xtry/async';
import { execa } from 'execa';

export async function getMainBranch(cwd: string): AsyncDResult<string> {
	const result = await xtry(execa('git', ['symbolic-ref', 'refs/remotes/origin/HEAD'], { cwd }));
	if(result.fails) {
		return err(stringifyError(result.error));
	}

	const stdout = String(result.value.stdout).trim().split('/');

	return ok(stdout.at(-1)!);
}
