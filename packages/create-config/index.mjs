#!/usr/bin/env node
// @ts-check
import process from 'node:process';
import { run } from './lib.mjs';

run(process.argv.slice(2), {
  cwd: process.cwd(),
  env: process.env,
  stdin: process.stdin,
  stdout: process.stdout,
}).catch((/** @type {unknown} */ error) => {
  console.error(`✗ ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
});
