export type Group = {
	name: string;
	path: string;
	projects: Project[];
};

export type Project = {
	description?: string;
	name: string;
	path: string;
};

export type Settings = {
	editor: string;
	update: {
		minReleaseAge: number;
	};
};
