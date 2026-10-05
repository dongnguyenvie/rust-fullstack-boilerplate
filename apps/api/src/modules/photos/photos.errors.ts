import { HttpStatus } from '@nestjs/common';
import { PhotoErrorCode } from '@repo/core';
import { DomainError } from '@core/errors/domain-error';

const STATUS: Record<PhotoErrorCode, HttpStatus> = {
  [PhotoErrorCode.PHOTOS_MAX]: HttpStatus.BAD_REQUEST,
  [PhotoErrorCode.PHOTOS_MIN]: HttpStatus.BAD_REQUEST,
  [PhotoErrorCode.PHOTO_INVALID]: HttpStatus.BAD_REQUEST,
  [PhotoErrorCode.INVALID_ORDER]: HttpStatus.BAD_REQUEST,
  [PhotoErrorCode.VIDEO_INVALID]: HttpStatus.BAD_REQUEST,
  [PhotoErrorCode.NOT_FOUND]: HttpStatus.NOT_FOUND,
  [PhotoErrorCode.FILE_UNAVAILABLE]: HttpStatus.CONFLICT,
};

export class PhotoError extends DomainError<PhotoErrorCode> {
  constructor(code: PhotoErrorCode, extra?: Record<string, unknown>) {
    super(code, STATUS[code], extra);
  }
}
