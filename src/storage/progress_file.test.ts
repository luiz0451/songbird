import assert from 'node:assert/strict';
import {
  mkdtempDisposableSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import {test} from 'node:test';
import {NO_PROGRESS, recordAnswer} from '../study/progress.ts';
import {loadProgress, progressPath, saveProgress} from './progress_file.ts';

test('keeps the progress between two runs', () => {
  using folder = mkdtempDisposableSync(join(tmpdir(), 'songbird-'));
  const path = progressPath({XDG_DATA_HOME: folder.path});
  assert.deepEqual(loadProgress(path), NO_PROGRESS);
  const progress = recordAnswer(NO_PROGRESS, 'iam-1', true, new Date());
  saveProgress(path, progress);
  assert.deepEqual(loadProgress(path), progress);
  assert.deepEqual(readdirSync(dirname(path)), ['progress.json']);
});

test('names a broken file and does not touch it', () => {
  using folder = mkdtempDisposableSync(join(tmpdir(), 'songbird-'));
  const path = join(folder.path, 'progress.json');
  writeFileSync(path, '{"version":');
  assert.throws(() => loadProgress(path), /progress\.json.*not JSON/);
  assert.equal(readFileSync(path, 'utf8'), '{"version":');
});
