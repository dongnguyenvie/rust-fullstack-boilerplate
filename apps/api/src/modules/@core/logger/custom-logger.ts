import { ConsoleLogger, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { captureLoggedError } from '../observability/capture-error';

@Injectable()
export class CustomLogger extends ConsoleLogger {
  constructor(private readonly configService: ConfigService) {
    super();
  }

  log(message: string, context?: string) {
    if (this.isProduction()) return;
    super.log(message, context ?? this.context);
  }

  debug(message: string, context?: string) {
    if (this.isProduction()) return;
    super.debug(message, context ?? this.context);
  }

  verbose(message: string, context?: string) {
    if (this.isProduction()) return;
    super.verbose(message, context ?? this.context);
  }

  warn(message: string, context?: string) {
    super.warn(message, context ?? this.context);
  }

  /** Unexpected failures only (ENG-79): also sent to Sentry. Expected fail-open paths use `warn`. */
  error(message: unknown, stack?: string, context?: string) {
    super.error(message, stack, context ?? this.context);
    captureLoggedError(message, stack, context ?? this.context);
  }

  private isProduction(): boolean {
    return this.configService.get<boolean>('env.isProduction') ?? false;
  }
}
