import fse from '@zokugun/fs-extra-plus/async';
import { isArray, isNullable, isRecord } from '@zokugun/is-it-type';
import { type AsyncDResult, err, ok, stringifyError } from '@zokugun/xtry';
import YAML from 'yaml';
import { type Group, type Project } from '../types.js';

export async function loadGroups(): AsyncDResult<Group[]> {
	const cwd = fse.resolve('~', '.artifact-project-manager', 'groups');

	if(!(await fse.isExisting(cwd))) {
		return ok([]);
	}

	if(!(await fse.isDir(cwd))) {
		return err('"~/.artifact-project-manager/groups" should be a directory');
	}

	const files = await fse.walk(cwd, {
		absolute: true,
		collect: true,
		onlyFiles: true,
		filter: ({ path }) => path.endsWith('.yml'),
	});
	if(files.fails) {
		return err(stringifyError(files.error));
	}

	const groups: Group[] = [];

	for(const { path } of files.value) {
		const content = await fse.readFile(path, 'utf8');
		if(content.fails) {
			return err(stringifyError(content.error));
		}

		const records: unknown = YAML.parse(content.value);

		if(isNullable(records)) {
			continue;
		}

		if(!isArray(records)) {
			return err(`Group file ${fse.leafName(path)} must contain an array.`);
		}

		const projects: Project[] = [];

		for(const [index, record] of records.entries()) {
			if(!isRecord(record)) {
				return err(`Project entry at index ${index} must be an object.`);
			}

			const name = String(record.name ?? '').trim();
			const description = String(record.description ?? '').trim();
			const path = String(record.path ?? '').trim();

			if(name.length === 0) {
				return err(`Project entry at index ${index} must define a non-empty 'name'.`);
			}

			if(path.length === 0) {
				return err(`Project entry at index ${index} must define a non-empty 'path'.`);
			}

			projects.push({ name, description, path });
		}

		groups.push({
			name: fse.leafName(path, 1),
			path,
			projects,
		});
	}

	return ok(groups);
}
