import { PermissionKey } from '@repo/core';
import { PoliciesGuard } from './policies.guard';
import { PERMISSIONS_KEY } from './permissions.guard';
import { IS_PROTECTED_KEY } from './unified-auth.guard';

describe('PoliciesGuard decorator', () => {
  const decorate = (options?: Parameters<typeof PoliciesGuard>[0]) => {
    class Resolver {
      op() {}
    }
    PoliciesGuard(options)(
      Resolver.prototype,
      'op',
      Object.getOwnPropertyDescriptor(Resolver.prototype, 'op')!,
    );
    return Resolver.prototype.op;
  };

  it('ADM-2: marks the route protected and wires the auth and permission guards', () => {
    const op = decorate();
    expect(Reflect.getMetadata(IS_PROTECTED_KEY, op)).toBe(true);
    expect(Reflect.getMetadata('__guards__', op)).toHaveLength(2);
  });

  it('ADM-4: stores the required permissions, none by default', () => {
    expect(Reflect.getMetadata(PERMISSIONS_KEY, decorate())).toEqual([]);
    const perm = Object.values(PermissionKey)[0]!;
    expect(Reflect.getMetadata(PERMISSIONS_KEY, decorate({ permissions: [perm] }))).toEqual([perm]);
  });
});
