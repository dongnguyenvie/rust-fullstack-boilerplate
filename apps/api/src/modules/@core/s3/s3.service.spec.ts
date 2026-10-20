import {
  CopyObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
} from '@aws-sdk/client-s3';
import { ServiceUnavailableException } from '@nestjs/common';
import { createConfigFake } from '@test/index';
import { S3Service } from './s3.service';

const base = {
  'storage.bucket': 'hf-test',
  'storage.region': 'ap-southeast-1',
  'storage.accessKeyId': 'AKIDTEST',
  'storage.secretAccessKey': 'secret',
};

function make(values: Record<string, unknown> = {}) {
  return new S3Service(createConfigFake({ ...base, ...values }));
}

/** Replaces the SDK client so command inputs can be asserted without a network call. */
function withSend(service: S3Service, send: jest.Mock) {
  (service as unknown as { client: unknown }).client = { send, destroy: jest.fn() };
  return send;
}

describe('S3Service', () => {
  describe('S3_KEY_PREFIX', () => {
    it('prepends the prefix to a logical key (ENG-44)', () => {
      expect(make({ 'storage.keyPrefix': 'dev/alice/' }).objectKey('files/u1/a.jpg')).toBe(
        'dev/alice/files/u1/a.jpg',
      );
      expect(make().objectKey('files/u1/a.jpg')).toBe('files/u1/a.jpg');
    });

    it('builds the Rekognition S3Object reference with the prefix (ENG-47)', () => {
      const service = make({ 'storage.keyPrefix': 'dev/' });
      expect(service.s3ObjectRef('files/a.jpg')).toEqual({ Bucket: 'hf-test', Name: 'dev/files/a.jpg' });
      expect(service.s3ObjectRef('files/a.jpg', 'other')).toEqual({
        Bucket: 'other',
        Name: 'dev/files/a.jpg',
      });
    });

    it('applies the prefix to copy source and destination, put and delete (ENG-44)', async () => {
      const service = make({ 'storage.keyPrefix': 'dev/' });
      const send = withSend(service, jest.fn().mockResolvedValue({}));
      await service.copyObject('files/a b.jpg', 'src', 'evidence/x/a.jpg', 'dst');
      await service.putObject('files/a.jpg', Buffer.from('xy'), 'image/jpeg');
      await service.deleteObject('derived/u/blur/h.jpg');

      const [copy, put, del] = send.mock.calls.map(([cmd]) => cmd);
      expect(copy).toBeInstanceOf(CopyObjectCommand);
      expect(copy.input).toEqual({
        Bucket: 'dst',
        Key: 'dev/evidence/x/a.jpg',
        CopySource: 'src/dev/files/a%20b.jpg',
      });
      expect(put).toBeInstanceOf(PutObjectCommand);
      expect(put.input).toMatchObject({
        Bucket: 'hf-test',
        Key: 'dev/files/a.jpg',
        ContentType: 'image/jpeg',
        ContentLength: 2,
      });
      expect(del).toBeInstanceOf(DeleteObjectCommand);
      expect(del.input).toEqual({ Bucket: 'hf-test', Key: 'dev/derived/u/blur/h.jpg' });
    });
  });

  describe('getPublicUrl', () => {
    it('uses the public URL origin, then bucket, then the encoded prefixed key', () => {
      const service = make({
        'storage.keyPrefix': 'dev/',
        'storage.publicUrl': 'https://cdn.test/',
        'storage.endpoint': 'https://s3.test',
      });
      expect(service.getPublicUrl('files/a b.jpg')).toBe('https://cdn.test/hf-test/dev/files/a%20b.jpg');
    });

    it('falls back to the endpoint', () => {
      expect(make({ 'storage.endpoint': 'https://s3.test' }).getPublicUrl('k.jpg', 'b')).toBe(
        'https://s3.test/b/k.jpg',
      );
    });

    it('uses the AWS virtual-host form without an endpoint', () => {
      expect(make().getPublicUrl('k.jpg')).toBe('https://hf-test.s3.ap-southeast-1.amazonaws.com/k.jpg');
    });
  });

  describe('presigned URLs', () => {
    it('returns the logical key under the folder and signs the prefixed key (ENG-44)', async () => {
      const service = make({ 'storage.keyPrefix': 'dev/alice/', 'storage.endpoint': 'https://s3.test' });
      const result = await service.createPresignedUploadUrl({
        folder: '/files/u1/profile_photo/',
        filename: 'photo.jpg',
        contentType: 'image/jpeg',
        contentLength: 10,
      });
      expect(result.key).toMatch(/^files\/u1\/profile_photo\/[0-9a-f-]{36}\.jpg$/);
      expect(result).toMatchObject({ bucket: 'hf-test', method: 'PUT', expiresIn: 900 });
      expect(new URL(result.url).pathname).toBe(`/hf-test/dev/alice/${result.key}`);
      expect(result.expiresAt.getTime() - Date.now()).toBeLessThanOrEqual(900 * 1000);
    });

    it('signs the public-read ACL as a header only for a public upload', async () => {
      const service = make({ 'storage.endpoint': 'https://s3.test' });
      const pub = await service.createPresignedUploadUrl({ key: 'k.jpg', isPublic: true, expiresIn: 60 });
      expect(new URL(pub.url).searchParams.get('X-Amz-SignedHeaders')).toContain('x-amz-acl');
      expect(pub.expiresIn).toBe(60);
      const priv = await service.createPresignedUploadUrl({ key: 'k.jpg' });
      expect(new URL(priv.url).searchParams.get('X-Amz-SignedHeaders')).not.toContain('x-amz-acl');
    });

    it('signs a GET for the prefixed key and refuses one without a key', async () => {
      const service = make({
        'storage.keyPrefix': 'dev/',
        'storage.endpoint': 'https://s3.test',
        'storage.presignTtlS': 300,
      });
      const result = await service.createPresignedDownloadUrl({ key: 'files/a.jpg' });
      expect(new URL(result.url).pathname).toBe('/hf-test/dev/files/a.jpg');
      expect(result).toMatchObject({ key: 'files/a.jpg', method: 'GET', expiresIn: 300 });
      await expect(service.createPresignedDownloadUrl({})).rejects.toThrow(
        'A download requires an object key',
      );
    });

    it('refuses to build a client without a bucket', async () => {
      const service = make({ 'storage.bucket': '' });
      await expect(service.createPresignedUploadUrl({ key: 'k' })).rejects.toBeInstanceOf(
        ServiceUnavailableException,
      );
    });
  });

  describe('getObjectMetadata', () => {
    it('reads type, length and etag through a prefixed GET (ENG-44)', async () => {
      const service = make({ 'storage.keyPrefix': 'dev/' });
      const destroy = jest.fn();
      const send = withSend(
        service,
        jest.fn().mockResolvedValue({
          ContentType: 'image/png',
          ContentLength: 5,
          ETag: '"abc"',
          Body: { destroy },
        }),
      );
      await expect(service.getObjectMetadata('files/a.png')).resolves.toEqual({
        key: 'files/a.png',
        bucket: 'hf-test',
        contentType: 'image/png',
        contentLength: 5,
        etag: 'abc',
      });
      expect(send.mock.calls[0][0]).toBeInstanceOf(GetObjectCommand);
      expect(send.mock.calls[0][0].input).toEqual({ Bucket: 'hf-test', Key: 'dev/files/a.png' });
      expect(destroy).toHaveBeenCalled();
    });

    it('returns null for a missing object and 503 for any other failure', async () => {
      const service = make();
      const send = withSend(service, jest.fn());
      send.mockRejectedValueOnce({ $metadata: { httpStatusCode: 404 } });
      await expect(service.getObjectMetadata('k')).resolves.toBeNull();
      send.mockRejectedValueOnce({ $metadata: { httpStatusCode: 500 } });
      await expect(service.getObjectMetadata('k')).rejects.toBeInstanceOf(ServiceUnavailableException);
    });
  });
});
