// @ts-check
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import { matchSnapshot } from '../../../test-utils/index.mjs';
import { fixtureProject, runCli } from './helpers.mjs';

/**
 * Contract snapshot: what the CLI prints. The help text and the run summary
 * (written/skipped files, the install command) are the CLI's user interface —
 * refactoring it must leave them byte-identical.
 *
 * Update after an intended change: `UPDATE_SNAPSHOTS=1 yarn test`.
 */

const snapshotPath = fileURLToPath(new URL('./__snapshots__/output.json', import.meta.url));

describe('CLI output', () => {
  it('--help', (t) => {
    const project = fixtureProject();
    t.after(project.cleanup);
    matchSnapshot(snapshotPath, '--help', runCli(project.dir, ['--help']).split('\n'));
  });

  it('a first run, then a second run over the same project', (t) => {
    const project = fixtureProject();
    t.after(project.cleanup);
    matchSnapshot(snapshotPath, 'first run', runCli(project.dir, ['--stack', 'nest']).split('\n'));
    matchSnapshot(snapshotPath, 'second run', runCli(project.dir, ['--stack', 'nest']).split('\n'));
  });
});
