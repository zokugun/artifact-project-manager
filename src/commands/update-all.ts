import { logger } from '@zokugun/cli-utils';
import fse from '@zokugun/fs-extra-plus/async';
import { stringifyError, xtry } from '@zokugun/xtry/async';
import { execa } from 'execa';
import { configure } from '../config/configure.js';
import { loadGroups } from '../groups/load-groups.js';
import { checkForChanges } from '../utils/check-for-changes.js';
import { getCurrentBranch } from '../utils/get-current-branch.js';
import { getMainBranch } from '../utils/get-main-branch.js';
import { listChanges } from '../utils/list-changes.js';

export async function updateAll(): Promise<void> {
	logger.beginTimer();

	const configureResult = await configure();
	if(configureResult.fails) {
		logger.fatal(configureResult.error);
	}

	const settings = configureResult.value;

	const groups = await loadGroups();
	if(groups.fails) {
		logger.fatal(groups.error);
	}

	const total = groups.value.reduce((total, { projects }) => total + projects.length, 0);
	let index = 0;

	for(const group of groups.value) {
		for(const project of group.projects) {
			index += 1;

			const resolved = fse.resolve(project.path);

			logger.info(`${index}/${total}> Processing ${project.name} → ${resolved}`);

			if(!(await fse.isDir(resolved))) {
				logger.fatal(`${project.name}: path does not exist or is not a directory`);
			}

			const currentBranch = await getCurrentBranch(resolved);
			if(currentBranch.fails) {
				logger.warn(`Skipping ${project.name}: no commit`);
				continue;
			}

			const mainBranch = await getMainBranch(resolved);
			if(mainBranch.fails) {
				logger.fatal(mainBranch.error);
			}

			const existingChanges = await listChanges(resolved);
			if(existingChanges.fails) {
				logger.fatal(`'git status --porcelain' failed for ${project.name}: ${existingChanges.error}`);
			}

			const { staged, unstaged, untracked } = existingChanges.value;

			if(staged && (unstaged || untracked)) {
				logger.warn(`Skipping ${project.name}: mixed staged and unstaged/untracked changes`);
				continue;
			}

			const stashName = `${currentBranch.value}-artifact-update`;
			let stashCreated = false;

			if(staged && !unstaged && !untracked) {
				const stashResult = await xtry(execa('git', ['stash', 'push', '-m', stashName], { cwd: resolved }));
				if(stashResult.fails) {
					logger.fatal(`Failed to stash changes for ${project.name}: ${stringifyError(stashResult.error)}`);
				}

				stashCreated = true;
			}
			else if(!staged && (unstaged || untracked)) {
				const stashResult = await xtry(execa('git', ['stash', 'push', '-m', stashName, '--include-untracked'], { cwd: resolved }));
				if(stashResult.fails) {
					logger.fatal(`Failed to stash changes for ${project.name}: ${stringifyError(stashResult.error)}`);
				}

				stashCreated = true;
			}

			let switchedToMain = false;

			if(currentBranch.value !== mainBranch.value) {
				const checkoutResult = await xtry(execa('git', ['checkout', mainBranch.value], { cwd: resolved }));
				if(checkoutResult.fails) {
					logger.fatal(`Failed to switch to ${mainBranch.value} for ${project.name}: ${stringifyError(checkoutResult.error)}`);
				}

				switchedToMain = true;
			}

			logger.info(`${index}/${total}> Running 'artifact update' in ${project.name}`);
			const updateResult = await xtry(execa('artifact', ['update', '--min-release-age', `${settings.update.minReleaseAge}`], { cwd: resolved, stdio: 'inherit' }));

			if(updateResult.fails) {
				logger.error(`'artifact update' failed for ${project.name}: ${stringifyError(updateResult.error)} → opening editor for debug`);

				const editorResult = await xtry(execa(settings.editor, ['--new-window', '--wait', resolved], { stdio: 'inherit' }));
				if(editorResult.fails) {
					logger.fatal(`Failed to open editor for ${project.name}: ${stringifyError(editorResult.error)}`);
				}
			}
			else {
				const afterChanges = await checkForChanges(resolved);
				if(afterChanges.fails) {
					logger.fatal(`'git status --porcelain' failed for ${project.name}: ${afterChanges.error}`);
				}

				if(afterChanges.value) {
					logger.info(`${index}/${total}> Changes detected in ${project.name} → opening editor for review`);

					const editorResult = await xtry(execa(settings.editor, ['--new-window', '--wait', resolved], { stdio: 'inherit' }));
					if(editorResult.fails) {
						logger.fatal(`Failed to open editor for ${project.name}: ${stringifyError(editorResult.error)}`);
					}
				}
				else {
					logger.info(`${index}/${total}> No changes after update for ${project.name}`);
				}
			}

			if(switchedToMain) {
				const checkoutResult = await xtry(execa('git', ['checkout', currentBranch.value], { cwd: resolved }));
				if(checkoutResult.fails) {
					logger.fatal(`Failed to restore branch ${currentBranch.value} for ${project.name}: ${stringifyError(checkoutResult.error)}`);
				}
			}

			if(stashCreated) {
				const popResult = await xtry(execa('git', ['stash', 'pop'], { cwd: resolved }));
				if(popResult.fails) {
					logger.fatal(`Failed to restore stashed changes for ${project.name}: ${stringifyError(popResult.error)}`);
				}
			}
		}
	}

	logger.finishTimer();
}
