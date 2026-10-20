import type { MemberPrincipal } from '@core/auth/principals';
import { AccountDeletionService } from './services/account-deletion.service';
import { DataExportService } from './services/data-export.service';
import { IdentitiesService } from './services/identities.service';
import { UsersResolver } from './users.resolver';
import { UsersService } from './users.service';

// The real IdentitiesService pulls in `jose` (ESM only); the resolver only needs its token.
jest.mock('./services/identities.service', () => ({ IdentitiesService: class IdentitiesService {} }));

describe('UsersResolver', () => {
  const users = {
    me: jest.fn(),
    updateOnboarding: jest.fn(),
    confirmBirthday: jest.fn(),
    updateLocation: jest.fn(),
    completeOnboarding: jest.fn(),
    updateLocale: jest.fn(),
  };
  const member = { id: 'u1' } as MemberPrincipal;
  const me = { id: 'u1' };
  let resolver: UsersResolver;

  beforeEach(() => {
    jest.resetAllMocks();
    Object.values(users).forEach((fn) => fn.mockResolvedValue(me));
    // Built directly: a testing module would also instantiate the route guards and their dependencies.
    resolver = new UsersResolver(
      users as unknown as UsersService,
      {} as IdentitiesService,
      {} as AccountDeletionService,
      {} as DataExportService,
    );
  });

  it('ENG-270: me returns { me } for the caller', async () => {
    await expect(resolver.me(member)).resolves.toEqual({ me });
    expect(users.me).toHaveBeenCalledWith('u1');
  });

  it('PRO-4b: updateOnboarding passes the input through', async () => {
    const input = { firstName: 'An' };
    await expect(resolver.updateOnboarding(member, input as never)).resolves.toEqual({ me });
    expect(users.updateOnboarding).toHaveBeenCalledWith('u1', input);
  });

  it('PRO-4a: confirmBirthday passes the calendar date', async () => {
    await expect(resolver.confirmBirthday(member, { birthday: '1995-06-01' } as never)).resolves.toEqual({
      me,
    });
    expect(users.confirmBirthday).toHaveBeenCalledWith('u1', '1995-06-01');
  });

  it('PRO-10a: updateLocation passes the input through', async () => {
    const input = { lat: 1, lng: 2, timeZone: 'UTC' };
    await expect(resolver.updateLocation(member, input as never)).resolves.toEqual({ me });
    expect(users.updateLocation).toHaveBeenCalledWith('u1', input);
  });

  it('PRO-9: completeOnboarding returns { me }', async () => {
    await expect(resolver.completeOnboarding(member)).resolves.toEqual({ me });
    expect(users.completeOnboarding).toHaveBeenCalledWith('u1');
  });

  it('APP-7a: updateLocale passes the locale', async () => {
    await expect(resolver.updateLocale(member, { locale: 'vi' } as never)).resolves.toEqual({ me });
    expect(users.updateLocale).toHaveBeenCalledWith('u1', 'vi');
  });
});
