import type { Readable } from 'node:stream';
import { Readable as NodeReadable } from 'node:stream';
import { randomUUID } from 'node:crypto';
import type { ObjectMetadata, PresignedUrlParams, PresignedUrlResult } from '@core/s3/s3.types';

const HOST = 'http://s3.e2e.test';

interface StoredObject {
  body: Buffer;
  contentType: string;
}

/**
 * In-memory stand-in for `S3Service` (ENG-452): no network, no bucket. A presigned upload URL
 * is `http://s3.e2e.test/<bucket>/<key>?upload`; `upload()` plays the part of the client's PUT.
 */
export class FakeS3 {
  readonly objects = new Map<string, StoredObject>();

  getBucket() {
    return 'e2e-bucket';
  }

  objectKey(key: string) {
    return key;
  }

  s3ObjectRef(key: string, bucket = this.getBucket()) {
    return { Bucket: bucket, Name: key };
  }

  getPublicUrl(key: string, bucket = this.getBucket()) {
    return `${HOST}/${bucket}/${key}`;
  }

  async createPresignedUploadUrl(params: PresignedUrlParams): Promise<PresignedUrlResult> {
    const key =
      params.key ??
      [params.folder, `${randomUUID()}${params.filename?.match(/\.[^.]+$/)?.[0] ?? ''}`]
        .filter(Boolean)
        .join('/');
    const bucket = params.bucket ?? this.getBucket();
    const expiresIn = params.expiresIn ?? 900;
    return {
      url: `${HOST}/${bucket}/${key}?upload`,
      method: 'PUT',
      key,
      bucket,
      expiresIn,
      expiresAt: new Date(Date.now() + expiresIn * 1000),
      isPublic: params.isPublic,
    };
  }

  async createPresignedDownloadUrl(params: PresignedUrlParams): Promise<PresignedUrlResult> {
    const bucket = params.bucket ?? this.getBucket();
    const expiresIn = params.expiresIn ?? 900;
    return {
      url: `${HOST}/${bucket}/${params.key}?download`,
      method: 'GET',
      key: params.key ?? '',
      bucket,
      expiresIn,
      expiresAt: new Date(Date.now() + expiresIn * 1000),
    };
  }

  async getObjectMetadata(key: string, bucket = this.getBucket()): Promise<ObjectMetadata | null> {
    const found = this.objects.get(this.id(bucket, key));
    if (!found) return null;
    return {
      key,
      bucket,
      contentType: found.contentType,
      contentLength: found.body.length,
      etag: `e2e-${found.body.length}`,
    };
  }

  async copyObject(sourceKey: string, sourceBucket: string, destKey: string, destBucket = this.getBucket()) {
    const found = this.objects.get(this.id(sourceBucket, sourceKey));
    if (found) this.objects.set(this.id(destBucket, destKey), found);
  }

  async getObjectBytes(key: string, bucket = this.getBucket()): Promise<Buffer> {
    const found = this.objects.get(this.id(bucket, key));
    if (!found) throw new Error(`FakeS3: no object ${key}`);
    return found.body;
  }

  async getObjectStream(key: string, bucket = this.getBucket()): Promise<Readable> {
    return NodeReadable.from(await this.getObjectBytes(key, bucket));
  }

  async putObject(key: string, body: Buffer, contentType: string, bucket = this.getBucket()) {
    this.objects.set(this.id(bucket, key), { body, contentType });
  }

  async putObjectStream(
    key: string,
    body: Readable,
    contentType: string,
    _contentLength: number,
    bucket = this.getBucket(),
  ) {
    const chunks: Buffer[] = [];
    for await (const chunk of body) chunks.push(Buffer.from(chunk));
    this.objects.set(this.id(bucket, key), { body: Buffer.concat(chunks), contentType });
  }

  async deleteObject(key: string, bucket = this.getBucket()) {
    this.objects.delete(this.id(bucket, key));
  }

  /** The client side of a presigned PUT. */
  upload(uploadUrl: string, body: Buffer, contentType: string) {
    const url = new URL(uploadUrl);
    const [bucket = '', ...key] = decodeURIComponent(url.pathname.slice(1)).split('/');
    this.objects.set(this.id(bucket, key.join('/')), { body, contentType });
  }

  private id(bucket: string, key: string) {
    return `${bucket}/${key}`;
  }
}
