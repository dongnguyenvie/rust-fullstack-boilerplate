// Validates required env vars at application startup
import { plainToInstance } from 'class-transformer';
import { IsIn, IsNumber, IsOptional, IsString, Matches, validateSync } from 'class-validator';

class EnvironmentVariables {
  @IsString()
  DATABASE_URL: string;

  @IsString()
  @IsOptional()
  REDIS_HOST: string;

  @IsNumber()
  @IsOptional()
  REDIS_PORT: number;

  @IsString()
  JWT_PRIVATE_KEY: string;

  @IsString()
  JWT_PUBLIC_KEY: string;

  // Admits every caller through every guard. Local-only debugging aid.
  // Validated so `BYPASS_AUTH=1` fails boot by name instead of silently
  // leaving auth on.
  @IsIn(['true', 'false'])
  @IsOptional()
  BYPASS_AUTH?: string;

  // Seeds the demo staff accounts at startup. Same reasoning as BYPASS_AUTH.
  @IsIn(['true', 'false'])
  @IsOptional()
  SEED_ON_START?: string;

  @IsString()
  @IsOptional()
  PUBLIC_WEB_URL?: string;

  // Reverse-proxy hops in front of the API that Express may trust when it
  // derives `req.ip` from `x-forwarded-for` (rate-limit keys). A non-negative
  // integer only: a typo must not silently trust a client-written header.
  @Matches(/^\d+$/, { message: 'TRUST_PROXY_HOPS must be a non-negative integer' })
  @IsOptional()
  TRUST_PROXY_HOPS?: string;
}

export function validate(config: Record<string, unknown>) {
  const validated = plainToInstance(EnvironmentVariables, config, {
    enableImplicitConversion: true,
  });
  const errors = validateSync(validated, { skipMissingProperties: false });

  if (errors.length > 0) {
    throw new Error(errors.toString());
  }
  return validated;
}
