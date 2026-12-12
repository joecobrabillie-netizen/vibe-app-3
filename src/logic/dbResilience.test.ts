import test from 'node:test';
import assert from 'node:assert/strict';
import { formatSafePgError, isTransientPgError, withDbRetry } from './dbResilience';

test('isTransientPgError identifies idle pool and scale-to-zero disconnects', () => {
  assert.equal(
    isTransientPgError(new Error('Connection terminated unexpectedly')),
    true
  );
  assert.equal(
    isTransientPgError(Object.assign(new Error('read ECONNRESET'), { code: 'ECONNRESET' })),
    true
  );
  assert.equal(
    isTransientPgError(Object.assign(new Error('starting up'), { code: '57P03' })),
    true
  );
  const wrapped = new Error('Query failed', {
    cause: new Error('Connection terminated due to connection timeout'),
  });
  assert.equal(isTransientPgError(wrapped), true);

  // Non-transient constraint/syntax error must not be treated as transient
  assert.equal(
    isTransientPgError(Object.assign(new Error('duplicate key value'), { code: '23505' })),
    false
  );
});

test('formatSafePgError emits concise single-line text without internal Node fields', () => {
  const err = Object.assign(new Error('Connection terminated unexpectedly'), {
    code: '57P01',
    _events: { error: () => {} },
    _connectionError: false,
  });
  const formatted = formatSafePgError(err);
  assert.equal(formatted, '[57P01] Connection terminated unexpectedly');
  assert.equal(formatted.includes('_events'), false);
  assert.equal(formatted.includes('_connectionError'), false);
});

test('withDbRetry retries transient disconnects and fails fast on permanent errors', async () => {
  let transientCalls = 0;
  const recovered = await withDbRetry(
    async () => {
      transientCalls += 1;
      if (transientCalls < 2) {
        throw new Error('Connection terminated unexpectedly');
      }
      return 'ok';
    },
    { maxAttempts: 3, baseDelayMs: 5 }
  );
  assert.equal(recovered, 'ok');
  assert.equal(transientCalls, 2);

  let permanentCalls = 0;
  await assert.rejects(
    withDbRetry(
      async () => {
        permanentCalls += 1;
        throw Object.assign(new Error('unique violation'), { code: '23505' });
      },
      { maxAttempts: 3, baseDelayMs: 5 }
    ),
    /unique violation/
  );
  assert.equal(permanentCalls, 1);
});
