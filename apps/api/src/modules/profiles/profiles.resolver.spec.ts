import { GUARDS_METADATA } from '@nestjs/common/constants';
import type { MemberPrincipal } from '@core/auth/principals';
import { MemberAuthGuard } from '@core/guards/member-auth.guard';
import { ProfilesResolver } from './profiles.resolver';
import type { ProfilesService } from './profiles.service';
import type { MyProfileService } from './services/my-profile.service';

describe('ProfilesResolver', () => {
  const profiles = {
    myProfile: jest.fn(),
    updateProfile: jest.fn(),
    myDiscoverySettings: jest.fn(),
    updateDiscoverySettings: jest.fn(),
    pauseProfile: jest.fn(),
    resumeProfile: jest.fn(),
    publicProfile: jest.fn(),
  };
  const member = { id: 'user-1' } as MemberPrincipal;
  let resolver: ProfilesResolver;

  // @MemberGuard() pulls in the auth guards' providers, so the resolver is built directly (ENG-444).
  beforeEach(() => {
    resolver = new ProfilesResolver(
      profiles as unknown as MyProfileService,
      profiles as unknown as ProfilesService,
    );
  });

  it('wraps the own profile in `profile` for read, update, pause and resume (PRO-30, PRO-60, PRO-63)', async () => {
    for (const method of ['myProfile', 'pauseProfile', 'resumeProfile'] as const) {
      profiles[method].mockResolvedValue({ bio: method });
      await expect(resolver[method](member)).resolves.toEqual({ profile: { bio: method } });
      expect(profiles[method]).toHaveBeenCalledWith('user-1');
    }
    const input = { bio: 'hi' };
    profiles.updateProfile.mockResolvedValue({ bio: 'hi' });
    await expect(resolver.updateProfile(member, input)).resolves.toEqual({ profile: { bio: 'hi' } });
    expect(profiles.updateProfile).toHaveBeenCalledWith('user-1', input);
  });

  it('wraps discovery settings in `settings` (PRO-50..53)', async () => {
    profiles.myDiscoverySettings.mockResolvedValue({ maxDistanceKm: 80 });
    await expect(resolver.myDiscoverySettings(member)).resolves.toEqual({ settings: { maxDistanceKm: 80 } });
    const input = { maxDistanceKm: 10 };
    profiles.updateDiscoverySettings.mockResolvedValue({ maxDistanceKm: 10 });
    await expect(resolver.updateDiscoverySettings(member, input)).resolves.toEqual({
      settings: { maxDistanceKm: 10 },
    });
    expect(profiles.updateDiscoverySettings).toHaveBeenCalledWith('user-1', input);
  });

  it('asks for the public profile as the signed-in viewer (P2.1)', async () => {
    profiles.publicProfile.mockResolvedValue({ userId: 'other' });
    await expect(resolver.profile(member, { userId: 'other' })).resolves.toEqual({
      profile: { userId: 'other' },
    });
    expect(profiles.publicProfile).toHaveBeenCalledWith('user-1', 'other');
  });

  it('ENG-69: every operation is a member operation', () => {
    for (const method of Object.keys(profiles) as (keyof typeof profiles)[]) {
      const op = method === 'publicProfile' ? 'profile' : method;
      expect(Reflect.getMetadata(GUARDS_METADATA, ProfilesResolver.prototype[op])).toContain(MemberAuthGuard);
    }
  });
});
