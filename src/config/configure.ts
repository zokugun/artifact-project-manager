import process from 'node:process';
import { isBlankString, isNonBlankString, isNumber } from '@zokugun/is-it-type';
import { type AsyncDResult, err, ok } from '@zokugun/xtry';
import { type Settings } from '../types.js';
import { loadConfig } from './load-config.js';

export async function configure(): AsyncDResult<Settings> {
	const config = await loadConfig();
	if(config.fails) {
		return config;
	}

	const settings: Settings = {
		editor: process.env.EDITOR ?? '',
		update: {
			minReleaseAge: 24,
		},
	};

	if(isNonBlankString<string>(config.value.editor)) {
		settings.editor = config.value.editor;
	}

	if(isBlankString(settings.editor)) {
		return err('Editor setting is not configured');
	}

	if(isNumber(config.value.update?.minReleaseAge)) {
		settings.update.minReleaseAge = config.value.update.minReleaseAge;
	}

	return ok(settings);
}
