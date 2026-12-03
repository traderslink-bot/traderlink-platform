'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const startTime = pid => fs.readFileSync('/proc/' + pid + '/stat', 'utf8').split(') ').at(-1).split(' ')[19];

// 2026-12-03 05:49 UTC — Lock the database directory inode so replacing the database file cannot replace the lock.
function acquireWriterCustody(databasePath) {
  const directory = path.dirname(databasePath);
  assert.equal(fs.realpathSync(directory), directory, 'writer_directory_alias');
  const fd = fs.openSync(directory, fs.constants.O_RDONLY | fs.constants.O_DIRECTORY | fs.constants.O_NOFOLLOW);
  try {
    const result = spawnSync('/usr/bin/flock', ['--nonblock', '3'], {
      stdio: ['ignore', 'ignore', 'ignore', fd], timeout: 2000,
    });
    assert.equal(result.status, 0, 'writer_custody_unavailable');
    const owner = { pid: process.pid, startTicks: startTime(process.pid), fd };
    verifyWriterCustody(databasePath, owner);
    return Object.freeze(owner);
  } catch (error) {
    fs.closeSync(fd);
    throw error;
  }
}

// 2026-12-03 05:49 UTC — Verify the exact live process and its open file description, not a lockfile or recorded PID alone.
function verifyWriterCustody(databasePath, owner) {
  assert(Number.isSafeInteger(owner.pid) && owner.pid > 0 && Number.isSafeInteger(owner.fd) && owner.fd >= 3);
  const proc = '/proc/' + owner.pid;
  assert.equal(startTime(owner.pid), owner.startTicks, 'writer_process_changed');
  const directory = fs.statSync(path.dirname(databasePath), { bigint: true });
  const held = fs.statSync(proc + '/fd/' + owner.fd, { bigint: true });
  assert(held.isDirectory() && held.ino === directory.ino && held.dev === directory.dev, 'writer_lock_inode_changed');
  const info = fs.readFileSync(proc + '/fdinfo/' + owner.fd, 'utf8');
  assert(/^lock:\s+\d+: FLOCK\s+ADVISORY\s+WRITE\s/mu.test(info), 'writer_lock_not_held');
  assert.equal(startTime(owner.pid), owner.startTicks, 'writer_process_changed');
}

module.exports = { acquireWriterCustody, verifyWriterCustody };
