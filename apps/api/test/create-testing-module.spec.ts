import { Controller, Injectable, type CanActivate } from '@nestjs/common';
import { MemberAuthGuard, MemberGuard } from '@core/guards/member-auth.guard';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { createTestingModule } from './create-testing-module';

@Injectable()
class Dep {}

@Controller()
class Guarded {
  constructor(readonly dep: Dep) {}
  @MemberGuard()
  handler() {}
}

describe('createTestingModule guard fakes', () => {
  it('ENG-444: builds a @MemberGuard resolver without the guards dependencies', async () => {
    const module = await createTestingModule([Guarded, Dep]);
    expect(module.get(Guarded)).toBeInstanceOf(Guarded);
  });

  it('ENG-444: a per-guard override replaces the pass-through fake', async () => {
    const deny: CanActivate = { canActivate: () => false };
    const module = await createTestingModule([Guarded, Dep], [], {}, { guards: [[MemberAuthGuard, deny]] });
    expect(module.get(MemberAuthGuard)).toBe(deny);
  });

  it('ENG-444: realGuards keeps the real guards, which then need their dependencies', async () => {
    expect(Reflect.getMetadata(GUARDS_METADATA, Guarded.prototype.handler)).toContain(MemberAuthGuard);
    await expect(createTestingModule([Guarded, Dep], [], {}, { realGuards: true })).rejects.toThrow();
  });
});
