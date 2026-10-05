import { HttpStatus } from '@nestjs/common';
import { FileErrorCode } from '@repo/core';
import { DomainError } from '@core/errors/domain-error';

const STATUS: Record<FileErrorCode, HttpStatus> = {
  [FileErrorCode.FILE_INVALID]: HttpStatus.BAD_REQUEST,
  [FileErrorCode.FILE_MISMATCH]: HttpStatus.BAD_REQUEST,
  [FileErrorCode.FILE_UNAVAILABLE]: HttpStatus.CONFLICT,
  [FileErrorCode.FILE_ATTACHED]: HttpStatus.CONFLICT,
  [FileErrorCode.NOT_FOUND]: HttpStatus.NOT_FOUND,
};

export class FileError extends DomainError<FileErrorCode> {
  constructor(code: FileErrorCode, extra?: Record<string, unknown>) {
    super(code, STATUS[code], extra);
  }
}
