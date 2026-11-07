import test from 'node:test';

// Test ticket: one deliberate break per rule on a stub workspace (RB-1.21 Tests needed).
test.todo('module -> other module crate is reported');
test.todo('kernel -> infra, infra -> modules and kernel -> app edges are reported');
test.todo('port -> module, infra or sqlx/axum is reported');
test.todo('non-bin -> app and any crate -> bin are reported');
test.todo('kernel/testkit in [dependencies] is reported');
test.todo('crate name or folder naming mismatch is reported');
test.todo('module src layout, layer imports and two operations in one http file are reported');
