import { createConfigFake, useFixedClock, useRealClock } from '@test/index';
import { VIDEO_SCREENING_RULES } from '../moderation.constants';
import { RekognitionVideoProvider } from './rekognition-video.provider';

const send = jest.fn();
jest.mock('@aws-sdk/client-rekognition', () => {
  const command = (type: string) =>
    class {
      readonly type = type;
      constructor(readonly input: Record<string, unknown>) {}
    };
  return {
    RekognitionClient: jest.fn().mockImplementation(() => ({ send })),
    StartContentModerationCommand: command('Start'),
    GetContentModerationCommand: command('Get'),
  };
});

type Sent = { type: string; input: Record<string, unknown> };
const item = (Name: string, Confidence: number, ParentName = '') => ({
  ModerationLabel: { Name, Confidence, ParentName },
});

describe('RekognitionVideoProvider', () => {
  const s3 = {
    s3ObjectRef: jest.fn((key: string, bucket: string) => ({ Bucket: bucket, Name: `prefix/${key}` })),
  };
  let pages: Record<string, unknown>[];
  let provider: RekognitionVideoProvider;

  beforeEach(() => {
    useFixedClock();
    pages = [];
    send.mockImplementation(async (c: Sent) =>
      c.type === 'Start' ? { JobId: 'job-1' } : (pages.shift() ?? { JobStatus: 'IN_PROGRESS' }),
    );
    provider = new RekognitionVideoProvider(
      createConfigFake({ 'moderation.rekognition': { region: 'us-east-1' } }),
      s3 as never,
    );
  });

  afterEach(useRealClock);

  it('MOD-73: starts content moderation on the S3 object (ENG-47 key reference) at MinConfidence 50', async () => {
    pages = [{ JobStatus: 'SUCCEEDED', ModerationLabels: [] }];
    await expect(provider.screen({ storageKey: 'files/u/v.mp4', bucket: 'b' })).resolves.toEqual({
      provider: 'rekognition',
      labels: [],
      faces: null,
    });
    expect(send.mock.calls[0][0]).toMatchObject({
      type: 'Start',
      input: { Video: { S3Object: { Bucket: 'b', Name: 'prefix/files/u/v.mp4' } }, MinConfidence: 50 },
    });
    expect(send.mock.calls[1][0]).toMatchObject({
      type: 'Get',
      input: { JobId: 'job-1', NextToken: undefined, SortBy: 'NAME' },
    });
  });

  it('MOD-73: polls every 5 s while the job runs, then keeps the highest confidence per label across pages', async () => {
    pages = [
      { JobStatus: 'IN_PROGRESS' },
      {
        JobStatus: 'SUCCEEDED',
        ModerationLabels: [item('Suggestive', 60), item('Explicit Nudity', 70), {}],
        NextToken: 't2',
      },
      { JobStatus: 'SUCCEEDED', ModerationLabels: [item('Explicit Nudity', 95), item('Suggestive', 55)] },
    ];
    const result = provider.screen({ storageKey: 'k', bucket: 'b' });
    await jest.advanceTimersByTimeAsync(VIDEO_SCREENING_RULES.pollIntervalMs);
    const { labels } = await result;
    expect(labels).toEqual([
      { name: 'Suggestive', parent: '', confidence: 60 },
      { name: 'Explicit Nudity', parent: '', confidence: 95 },
    ]);
    const gets = send.mock.calls.map(([c]) => c as Sent).filter((c) => c.type === 'Get');
    expect(gets.map((c) => c.input.NextToken)).toEqual([undefined, undefined, 't2']);
  });

  it('MOD-73: a FAILED job is a provider failure', async () => {
    pages = [{ JobStatus: 'FAILED', StatusMessage: 'Unsupported codec' }];
    await expect(provider.screen({ storageKey: 'k', bucket: 'b' })).rejects.toThrow(
      'Video moderation FAILED: Unsupported codec',
    );
  });

  it('MOD-73: no job id is a provider failure', async () => {
    send.mockResolvedValueOnce({});
    await expect(provider.screen({ storageKey: 'k', bucket: 'b' })).rejects.toThrow(
      'no video moderation job id',
    );
  });

  it('MOD-73: gives up after 5 minutes of IN_PROGRESS', async () => {
    const result = provider.screen({ storageKey: 'k', bucket: 'b' });
    const rejected = expect(result).rejects.toThrow(`timed out after ${VIDEO_SCREENING_RULES.timeoutMs} ms`);
    await jest.advanceTimersByTimeAsync(
      VIDEO_SCREENING_RULES.timeoutMs + VIDEO_SCREENING_RULES.pollIntervalMs,
    );
    await rejected;
    const polls = send.mock.calls.filter(([c]) => (c as Sent).type === 'Get').length;
    expect(polls).toBe(VIDEO_SCREENING_RULES.timeoutMs / VIDEO_SCREENING_RULES.pollIntervalMs);
  });
});
