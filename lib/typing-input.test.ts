import { test } from 'node:test';
import assert from 'node:assert/strict';

async function parser() {
  return (await import('./typing-input')).parseTyping;
}

test('accepts typing input', async () => {
  const parseTyping = await parser();
  assert.deepEqual(parseTyping({ author: 'Аня', clientId: 'tab-1' }), {
    ok: true, value: { author: 'Аня', clientId: 'tab-1' },
  });
});

test('trims fields and accepts inclusive length boundaries', async () => {
  const parseTyping = await parser();
  for (const [author, clientId] of [['A', '1'], ['A'.repeat(50), '1'.repeat(100)]]) {
    assert.deepEqual(parseTyping({ author: ` ${author} `, clientId: ` ${clientId} ` }), {
      ok: true, value: { author, clientId },
    });
  }
});

for (const [name, raw] of [
  ['empty author', { author: '', clientId: 'tab' }],
  ['blank author', { author: '  ', clientId: 'tab' }],
  ['empty clientId', { author: 'A', clientId: '' }],
  ['blank clientId', { author: 'A', clientId: '  ' }],
  ['null', null],
  ['long author', { author: 'A'.repeat(51), clientId: 'tab' }],
  ['long clientId', { author: 'A', clientId: '1'.repeat(101) }],
] as const) {
  test(`rejects ${name}`, async () => {
    const result = (await parser())(raw);
    assert.equal(result.ok, false);
    if (!result.ok) assert.ok(result.error.length > 0);
  });
}
