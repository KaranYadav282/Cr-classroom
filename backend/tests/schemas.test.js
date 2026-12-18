// Run later with: npm test   (needs only Node 20+, after npm install)
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerSchema, resetSchema } from '../src/modules/auth/schemas.js';

test('register accepts valid student and defaults role', () => {
  const r = registerSchema.parse({ email: 'A@Test.com', password: 'abcd1234', fullName: 'Karan Y' });
  assert.equal(r.email, 'a@test.com');
  assert.equal(r.role, 'STUDENT');
});
test('register rejects self-selected CR/admin role', () => {
  assert.throws(() => registerSchema.parse({ email: 'a@test.com', password: 'abcd1234', fullName: 'X Y', role: 'CR' }));
});
test('weak passwords are rejected', () => {
  assert.throws(() => registerSchema.parse({ email: 'a@test.com', password: 'abcdefgh', fullName: 'X Y' }));
  assert.throws(() => resetSchema.parse({ email: 'a@test.com', code: '123456', newPassword: 'short1' }));
});
