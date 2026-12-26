export interface ChangedFile {
  filename: string;
  previous_filename?: string;
  status: string;
  changes: number;
}
export const TYPES: string[];
export const ACCEPTED: string;
export const MOST_LINES: number;
export const RUNS: number;
export const JOBS: number;
export const MOST_EXTRA: number;
export function section(body: string | null | undefined, heading: string): string;
export function raceProblems(text: string): string[];
export function closedIssues(body: string): number[];
export function contributionProblems(change: {
  pull: { title: string; body: string | null; user: { login: string; type: string } };
  files: ChangedFile[];
  issues: object[];
  owner: string;
}): { problems: string[]; firstReads: string[]; own: boolean };
