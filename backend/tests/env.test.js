import { test } from 'node:test';
import assert from 'node:assert/strict';

const NAMES = ['AIRTABLE_TOKEN', 'AIRTABLE_API_KEY'];

async function tokenWith(vars) {
  const saved = NAMES.map((n) => [n, process.env[n]]);
  // Empty strings (not deletes) so a local .env can't fill them back in.
  for (const n of NAMES) process.env[n] = vars[n] || '';
  try {
    const { env } = await import(`../src/config/env.js?case=${Math.random()}`);
    return env.airtableToken;
  } finally {
    for (const [n, value] of saved) {
      if (value === undefined) delete process.env[n];
      else process.env[n] = value;
    }
  }
}

test('Airtable token is read from AIRTABLE_TOKEN or AIRTABLE_API_KEY', async () => {
  assert.equal(await tokenWith({ AIRTABLE_TOKEN: 'a' }), 'a');
  assert.equal(await tokenWith({ AIRTABLE_API_KEY: 'b' }), 'b');
  assert.equal(await tokenWith({ AIRTABLE_TOKEN: 'a', AIRTABLE_API_KEY: 'b' }), 'a');
  assert.equal(await tokenWith({}), '');
});
