import { Module } from '@nestjs/common';
import { SubscriptionsModule } from '@modules/subscriptions/subscriptions.module';
import { BundledCitiesGeocodingProvider, GEOCODING_PROVIDER } from './geocoding';
import { PassportResolver } from './passport.resolver';
import { PassportService } from './passport.service';

/**
 * Passport (DIS-110..115): the member's virtual city, gated by `PASSPORT`.
 * `GEOCODING_PROVIDER` is the bundled city catalog. Profiles import this to
 * show the city instead of a distance; the deck reads `passports` in SQL.
 */
@Module({
  imports: [SubscriptionsModule],
  providers: [
    PassportService,
    PassportResolver,
    BundledCitiesGeocodingProvider,
    { provide: GEOCODING_PROVIDER, useExisting: BundledCitiesGeocodingProvider },
  ],
  exports: [PassportService],
})
export class PassportModule {}
