import { createConfigFake } from '@test/index';
import { RekognitionFaceVerificationProvider } from './rekognition-face-verification.provider';

const send = jest.fn();
jest.mock('@aws-sdk/client-rekognition', () => {
  const command = (type: string) =>
    class {
      readonly type = type;
      constructor(readonly input: Record<string, unknown>) {}
    };
  return {
    RekognitionClient: jest.fn().mockImplementation(() => ({ send })),
    DetectFacesCommand: command('DetectFaces'),
    CompareFacesCommand: command('CompareFaces'),
  };
});
jest.mock('@modules/photos/photo-image', () => ({
  screeningJpeg: jest.fn(async (raw: Buffer) => Buffer.from(`jpeg:${raw}`)),
}));

type Sent = { type: string; input: Record<string, unknown> };
const sent = () => send.mock.calls.map(([c]) => c as Sent);

describe('RekognitionFaceVerificationProvider', () => {
  const s3 = { getObjectBytes: jest.fn(async (key: string) => Buffer.from(key)) };
  const selfie = { storageKey: 'selfie', bucket: 'b' };
  const references = [
    { storageKey: 'p1', bucket: 'b' },
    { storageKey: 'p2', bucket: 'b' },
  ];
  let faces: { Confidence: number }[];
  let similarity: Record<string, (number | undefined)[]>;
  let provider: RekognitionFaceVerificationProvider;

  beforeEach(() => {
    faces = [{ Confidence: 99 }];
    similarity = { 'jpeg:p1': [40, 81.5], 'jpeg:p2': [77] };
    send.mockImplementation(async (c: Sent) => {
      if (c.type === 'DetectFaces') return { FaceDetails: faces };
      const target = String((c.input.TargetImage as { Bytes: Buffer }).Bytes);
      return { FaceMatches: similarity[target]!.map((Similarity) => ({ Similarity })) };
    });
    provider = new RekognitionFaceVerificationProvider(
      createConfigFake({ 'moderation.rekognition': { region: 'us-east-1' } }),
      s3 as never,
    );
  });

  it('MOD-69: compares the selfie (source) with each reference and keeps the best similarity', async () => {
    await expect(provider.verify({ selfie, references })).resolves.toEqual({
      provider: 'rekognition',
      faces: 1,
      similarity: 81.5,
    });
    expect(sent()[0]).toEqual({
      type: 'DetectFaces',
      input: { Image: { Bytes: Buffer.from('jpeg:selfie') }, Attributes: ['DEFAULT'] },
    });
    expect(sent().slice(1)).toEqual([
      {
        type: 'CompareFaces',
        input: {
          SourceImage: { Bytes: Buffer.from('jpeg:selfie') },
          TargetImage: { Bytes: Buffer.from('jpeg:p1') },
          SimilarityThreshold: 0,
          QualityFilter: 'AUTO',
        },
      },
      expect.objectContaining({
        type: 'CompareFaces',
        input: expect.objectContaining({ TargetImage: { Bytes: Buffer.from('jpeg:p2') } }),
      }),
    ]);
  });

  it('MOD-69: no face or several faces (at confidence 90+) compare nothing and score 0', async () => {
    faces = [];
    await expect(provider.verify({ selfie, references })).resolves.toEqual({
      provider: 'rekognition',
      faces: 0,
      similarity: 0,
    });
    faces = [{ Confidence: 95 }, { Confidence: 92 }, { Confidence: 50 }];
    await expect(provider.verify({ selfie, references })).resolves.toEqual({
      provider: 'rekognition',
      faces: 2,
      similarity: 0,
    });
    expect(sent().some((c) => c.type === 'CompareFaces')).toBe(false);
  });

  it('MOD-69: a low-confidence second face does not count', async () => {
    faces = [{ Confidence: 99 }, { Confidence: 89 }];
    await expect(provider.verify({ selfie, references: [references[1]!] })).resolves.toEqual({
      provider: 'rekognition',
      faces: 1,
      similarity: 77,
    });
  });

  it('MOD-69: without references or matches the similarity is 0', async () => {
    await expect(provider.verify({ selfie, references: [] })).resolves.toMatchObject({
      faces: 1,
      similarity: 0,
    });
    similarity['jpeg:p1'] = [undefined];
    await expect(provider.verify({ selfie, references: [references[0]!] })).resolves.toMatchObject({
      similarity: 0,
    });
  });

  it('MOD-68: a provider error reaches the caller', async () => {
    send.mockRejectedValue(new Error('InvalidImageFormatException'));
    await expect(provider.verify({ selfie, references })).rejects.toThrow('InvalidImageFormatException');
  });
});
