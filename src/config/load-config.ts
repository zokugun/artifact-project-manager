import fse from '@zokugun/fs-extra-plus/async';
import { isNonBlankString, isNumber, isRecord } from '@zokugun/is-it-type';
import { type AsyncDResult, err, ok, stringifyError } from '@zokugun/xtry';
import YAML from 'yaml';

type Config = {
	editor?: string;
	update?: {
		minReleaseAge?: number;
	};
};

export async function loadConfig(): AsyncDResult<Config> {
	const path = fse.resolve('~', '.artifact-project-manager', 'config.yml');

	if(!(await fse.isExisting(path))) {
		return ok({});
	}

	if(!(await fse.isFile(path))) {
		return err('"~/.artifact-project-manager/config.yml" should be a file');
	}

	const content = await fse.readFile(path, 'utf8');
	if(content.fails) {
		return err(stringifyError(content.error));
	}

	const result: Config = {};

	const record: unknown = YAML.parse(content.value);

	if(!isRecord(record)) {
		return err(`Config file ${fse.leafName(path)} must contain an object.`);
	}

	const editor = String(record.editor ?? '').trim();

	if(isNonBlankString(editor)) {
		result.editor = editor;
	}

	if(isRecord(record.update)) {
		result.update = {};

		if(isNumber(record.update['min-release-age'])) {
			result.update.minReleaseAge = record.update['min-release-age'];
		}
	}

	return ok(result);
}
