import { randomUUID } from 'node:crypto';
import { extname } from 'node:path';
import type { Readable } from 'node:stream';
import {
  CopyObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { Injectable, OnModuleDestroy, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { ObjectMetadata, PresignedUrlParams, PresignedUrlResult } from './s3.types';

/** CFS S3 adapter, reduced to the reusable direct-upload/download primitives. */
@Injectable()
export class S3Service implements OnModuleDestroy {
  private client?: S3Client;
  constructor(private readonly config: ConfigService) {}

  getBucket() {
    return this.config.get<string>('storage.bucket') ?? '';
  }

  /**
   * Keys the rest of the API stores and passes in are logical; `S3_KEY_PREFIX`
   * (e.g. `dev/alice/`) is prepended here on every call, so several dev machines
   * and the demo seed share one bucket without collisions. Empty in production.
   */
  objectKey(key: string): string {
    return `${this.config.get<string>('storage.keyPrefix') ?? ''}${key}`;
  }

  /** `S3Object` reference for AWS services that read the object themselves (Rekognition). */
  s3ObjectRef(key: string, bucket = this.getBucket()) {
    return { Bucket: bucket, Name: this.objectKey(key) };
  }

  getPublicUrl(key: string, bucket = this.getBucket()): string {
    const endpoint =
      this.config.get<string>('storage.publicUrl') || this.config.get<string>('storage.endpoint');
    const encoded = this.objectKey(key).split('/').map(encodeURIComponent).join('/');
    if (endpoint) return `${endpoint.replace(/\/+$/, '')}/${encodeURIComponent(bucket)}/${encoded}`;
    return `https://${bucket}.s3.${this.config.get<string>('storage.region') || 'us-east-1'}.amazonaws.com/${encoded}`;
  }

  async createPresignedUploadUrl(params: PresignedUrlParams): Promise<PresignedUrlResult> {
    const key =
      params.key ??
      [params.folder?.replace(/^\/+|\/+$/g, ''), `${randomUUID()}${extname(params.filename ?? '')}`]
        .filter(Boolean)
        .join('/');
    const bucket = params.bucket ?? this.getBucket();
    const expiresIn = params.expiresIn ?? this.config.get<number>('storage.presignTtlS') ?? 900;
    const signingDate = new Date();
    signingDate.setUTCMilliseconds(0);
    const url = await getSignedUrl(
      this.getClient(),
      new PutObjectCommand({
        Bucket: bucket,
        Key: this.objectKey(key),
        ContentType: params.contentType,
        ContentLength: params.contentLength,
        ...(params.isPublic ? { ACL: 'public-read' as const } : {}),
      }),
      {
        expiresIn,
        signingDate,
        // Vietnix honors the ACL as a signed header, not a query parameter.
        ...(params.isPublic ? { unhoistableHeaders: new Set(['x-amz-acl']) } : {}),
      },
    );
    return {
      url,
      key,
      bucket,
      method: 'PUT',
      expiresIn,
      expiresAt: new Date(signingDate.getTime() + expiresIn * 1000),
      isPublic: params.isPublic,
    };
  }

  async createPresignedDownloadUrl(params: PresignedUrlParams): Promise<PresignedUrlResult> {
    if (!params.key) throw new Error('A download requires an object key');
    const bucket = params.bucket ?? this.getBucket();
    const expiresIn = params.expiresIn ?? this.config.get<number>('storage.presignTtlS') ?? 900;
    const url = await getSignedUrl(
      this.getClient(),
      new GetObjectCommand({ Bucket: bucket, Key: this.objectKey(params.key) }),
      { expiresIn },
    );
    return {
      url,
      key: params.key,
      bucket,
      method: 'GET',
      expiresIn,
      expiresAt: new Date(Date.now() + expiresIn * 1000),
    };
  }

  async getObjectMetadata(key: string, bucket = this.getBucket()): Promise<ObjectMetadata | null> {
    try {
      // Ported from CFS: Vietnix does not support HEAD. Stop the GET body immediately.
      const result = await this.getClient().send(
        new GetObjectCommand({ Bucket: bucket, Key: this.objectKey(key) }),
      );
      (result.Body as Readable | undefined)?.destroy();
      return {
        key,
        bucket,
        contentType: result.ContentType,
        contentLength: result.ContentLength,
        etag: result.ETag?.replace(/^"|"$/g, ''),
      };
    } catch (error) {
      const status = (error as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode;
      if (status === 404) return null;
      throw new ServiceUnavailableException('Unable to verify the uploaded file in S3.');
    }
  }

  /** Server-side copy; used to keep report evidence after the original is deleted (SAF-12). */
  async copyObject(sourceKey: string, sourceBucket: string, destKey: string, destBucket = this.getBucket()) {
    const source = `${sourceBucket}/${this.objectKey(sourceKey).split('/').map(encodeURIComponent).join('/')}`;
    await this.getClient().send(
      new CopyObjectCommand({ Bucket: destBucket, Key: this.objectKey(destKey), CopySource: source }),
    );
  }

  /** Whole object in memory; for images the API re-encodes (MOD-29, photo originals). */
  async getObjectBytes(key: string, bucket = this.getBucket()): Promise<Buffer> {
    const result = await this.getClient().send(
      new GetObjectCommand({ Bucket: bucket, Key: this.objectKey(key) }),
    );
    if (!result.Body) throw new Error(`Object ${key} has no body`);
    return Buffer.from(await result.Body.transformToByteArray());
  }

  async putObject(key: string, body: Buffer, contentType: string, bucket = this.getBucket()) {
    await this.getClient().send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: this.objectKey(key),
        Body: body,
        ContentType: contentType,
        ContentLength: body.length,
      }),
    );
  }

  /** Server-side upload of a known-length body (the personal data export ZIP, ACC-141). */
  async putObjectStream(
    key: string,
    body: Readable,
    contentType: string,
    contentLength: number,
    bucket = this.getBucket(),
  ) {
    await this.getClient().send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: this.objectKey(key),
        Body: body,
        ContentType: contentType,
        ContentLength: contentLength,
      }),
    );
  }

  async getObjectStream(key: string, bucket = this.getBucket()): Promise<Readable> {
    const result = await this.getClient().send(
      new GetObjectCommand({ Bucket: bucket, Key: this.objectKey(key) }),
    );
    return result.Body as Readable;
  }

  async deleteObject(key: string, bucket = this.getBucket()) {
    await this.getClient().send(new DeleteObjectCommand({ Bucket: bucket, Key: this.objectKey(key) }));
  }

  onModuleDestroy() {
    this.client?.destroy();
  }

  private getClient() {
    if (!this.getBucket()) throw new ServiceUnavailableException('S3_BUCKET is not configured.');
    if (!this.client) {
      const endpoint = this.config.get<string>('storage.endpoint');
      const accessKeyId = this.config.get<string>('storage.accessKeyId');
      const secretAccessKey = this.config.get<string>('storage.secretAccessKey');
      this.client = new S3Client({
        region: this.config.get<string>('storage.region') ?? 'us-east-1',
        ...(endpoint ? { endpoint } : {}),
        forcePathStyle: this.config.get<boolean>('storage.forcePathStyle') ?? Boolean(endpoint),
        ...(accessKeyId && secretAccessKey ? { credentials: { accessKeyId, secretAccessKey } } : {}),
        requestChecksumCalculation: 'WHEN_REQUIRED',
        responseChecksumValidation: 'WHEN_REQUIRED',
      });
    }
    return this.client;
  }
}
