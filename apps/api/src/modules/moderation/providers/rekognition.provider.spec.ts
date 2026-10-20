import { createConfigFake } from '@test/index';
import { RekognitionProvider } from './rekognition.provider';

const send = jest.fn();
jest.mock('@aws-sdk/client-rekognition', () => {
  const command = (type: string) =>
    class {
      readonly type = type;
      constructor(readonly input: Record<string, unknown>) {}
    };
  return {
    RekognitionClient: jest.fn().mockImplementation(() => ({ send })),
    DetectModerationLabelsCommand: command('DetectModerationLabels'),
    DetectFacesCommand: command('DetectFaces'),
  };
});
jest.mock('@modules/photos/photo-image', () => ({ screeningJpeg: jest.fn() }));
const { screeningJpeg } = jest.requireMock('@modules/photos/photo-image') as { screeningJpeg: jest.Mock };
const { RekognitionClient } = jest.requireMock('@aws-sdk/client-rekognition') as {
  RekognitionClient: jest.Mock;
};

type Sent = { type: string; input: Record<string, unknown> };
const sent = () => send.mock.calls.map(([c]) => c as Sent);

describe('RekognitionProvider', () => {
  const s3 = {
    getObjectBytes: jest.fn(),
    s3ObjectRef: jest.fn((key: string, bucket: string) => ({ Bucket: bucket, Name: `dev/alice/${key}` })),
  };
  const config: Record<string, unknown> = {
    'moderation.rekognition': { region: 'ap-southeast-1', accessKeyId: 'AKIA', secretAccessKey: 'secret' },
  };
  let provider: RekognitionProvider;

  beforeEach(() => {
    delete config['storage.endpoint'];
    send.mockImplementation(async (c: Sent) =>
      c.type === 'DetectFaces'
        ? { FaceDetails: [{ Confidence: 99.5 }, { Confidence: 90 }, { Confidence: 89.9 }] }
        : {
            ModerationLabels: [
              { Name: 'Suggestive', ParentName: '', Confidence: 72 },
              { Name: 'Swimwear', ParentName: 'Suggestive' },
            ],
          },
    );
    provider = new RekognitionProvider(createConfigFake(config), s3 as never);
  });

  it('MOD-3: screens prepared bytes with DetectModerationLabels at MinConfidence 50 and maps the labels', async () => {
    const bytes = Buffer.from('jpeg');
    const result = await provider.screen({ storageKey: 'k', bucket: 'b', bytes });
    expect(sent()).toEqual([
      { type: 'DetectModerationLabels', input: { Image: { Bytes: bytes }, MinConfidence: 50 } },
    ]);
    expect(result).toEqual({
      provider: 'rekognition',
      labels: [
        { name: 'Suggestive', parent: '', confidence: 72 },
        { name: 'Swimwear', parent: 'Suggestive', confidence: 0 },
      ],
      faces: null,
    });
    expect(s3.getObjectBytes).not.toHaveBeenCalled();
    expect(RekognitionClient).toHaveBeenCalledWith({
      region: 'ap-southeast-1',
      credentials: { accessKeyId: 'AKIA', secretAccessKey: 'secret' },
    });
  });

  it('MOD-5: counts faces at confidence 90 or more only when asked', async () => {
    const result = await provider.screen({
      storageKey: 'k',
      bucket: 'b',
      bytes: Buffer.from('x'),
      detectFaces: true,
    });
    expect(sent().map((c) => c.type)).toEqual(['DetectModerationLabels', 'DetectFaces']);
    expect(sent()[1]!.input).toEqual({ Image: { Bytes: Buffer.from('x') }, Attributes: ['DEFAULT'] });
    expect(result.faces).toBe(2);
  });

  it('reads and re-encodes the object itself when no bytes were prepared', async () => {
    s3.getObjectBytes.mockResolvedValue(Buffer.from('raw'));
    screeningJpeg.mockResolvedValue(Buffer.from('small'));
    await provider.screen({ storageKey: 'k', bucket: 'b' });
    expect(s3.getObjectBytes).toHaveBeenCalledWith('k', 'b');
    expect(screeningJpeg).toHaveBeenCalledWith(Buffer.from('raw'), 2048);
    expect(sent()[0]!.input.Image).toEqual({ Bytes: Buffer.from('small') });
  });

  it('sends the raw bytes when they cannot be decoded but fit the 5 MB limit', async () => {
    s3.getObjectBytes.mockResolvedValue(Buffer.from('raw'));
    screeningJpeg.mockRejectedValue(new Error('unsupported image'));
    await provider.screen({ storageKey: 'k', bucket: 'b' });
    expect(sent()[0]!.input.Image).toEqual({ Bytes: Buffer.from('raw') });
  });

  it('ENG-47: a large undecodable object on AWS is read by Rekognition through s3ObjectRef (key prefix applied)', async () => {
    s3.getObjectBytes.mockResolvedValue(Buffer.alloc(5 * 1024 * 1024 + 1));
    screeningJpeg.mockRejectedValue(new Error('unsupported image'));
    await provider.screen({ storageKey: 'files/u/a.heic', bucket: 'b' });
    expect(s3.s3ObjectRef).toHaveBeenCalledWith('files/u/a.heic', 'b');
    expect(sent()[0]!.input.Image).toEqual({ S3Object: { Bucket: 'b', Name: 'dev/alice/files/u/a.heic' } });
  });

  it('MOD-6: with a custom endpoint (MinIO) the decode error is thrown so the job retries', async () => {
    config['storage.endpoint'] = 'http://minio:9000';
    s3.getObjectBytes.mockResolvedValue(Buffer.alloc(5 * 1024 * 1024 + 1));
    screeningJpeg.mockRejectedValue(new Error('unsupported image'));
    await expect(provider.screen({ storageKey: 'k', bucket: 'b' })).rejects.toThrow('unsupported image');
    expect(send).not.toHaveBeenCalled();
  });

  it('MOD-6: a Rekognition error reaches the caller', async () => {
    send.mockRejectedValue(new Error('ThrottlingException'));
    await expect(provider.screen({ storageKey: 'k', bucket: 'b', bytes: Buffer.from('x') })).rejects.toThrow(
      'ThrottlingException',
    );
  });

  it('uses the default AWS credential chain without dedicated keys, and builds the client once', async () => {
    config['moderation.rekognition'] = { region: 'us-east-1' };
    provider = new RekognitionProvider(createConfigFake(config), s3 as never);
    RekognitionClient.mockClear();
    await provider.screen({ storageKey: 'k', bucket: 'b', bytes: Buffer.from('x') });
    await provider.screen({ storageKey: 'k', bucket: 'b', bytes: Buffer.from('x') });
    expect(RekognitionClient).toHaveBeenCalledTimes(1);
    expect(RekognitionClient).toHaveBeenCalledWith({ region: 'us-east-1' });
  });
});
