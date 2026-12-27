export function plan(nameStatus: string): { tests: string[]; changed: string[]; added: string[] };
export function provesChange(
  report: { numFailedTests: number; testResults: { status: string; assertionResults: unknown[] }[] },
  type: string | undefined,
): boolean;
