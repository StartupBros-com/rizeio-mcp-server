import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { RizeApiService } from './rize-api.js';

const request = jest.fn<(query: string) => Promise<unknown>>();

jest.mock('graphql-request', () => ({
  ...jest.requireActual<typeof import('graphql-request')>('graphql-request'),
  GraphQLClient: class {
    request(query: string) {
      return request(query);
    }
  }
}));

const failure = 'Rize API Error: productivity data is unavailable';
const fixtureDetails = 'synthetic provider response / synthetic bearer';
const empty = { summaries: { buckets: [] } };
const populated = { summaries: { buckets: [{
  date: '2026-01-01', focusTime: 120, trackedTime: 180
}] } };

describe('Rize productivity retrieval', () => {
  beforeEach(() => { request.mockReset(); });

  it('distinguishes request failure from successful empty summaries', async () => {
    const api = new RizeApiService('synthetic-fixture-key');
    request.mockRejectedValueOnce(new Error(fixtureDetails)).mockResolvedValueOnce(empty);
    await expect(api.getSummaries('2026-01-01', '2026-01-01')).rejects.toMatchObject({ message: failure });
    await expect(api.getSummaries('2026-01-01', '2026-01-01')).resolves.toEqual([]);
    expect(request).toHaveBeenCalledTimes(2);
  });

  it('retries failed analytics but still caches successful analytics', async () => {
    const api = new RizeApiService('synthetic-fixture-key');
    request.mockRejectedValueOnce(new Error(fixtureDetails)).mockResolvedValueOnce(populated);
    await expect(api.getAnalytics('day')).rejects.toMatchObject({ message: failure });
    const retrieved = await api.getAnalytics('day');
    expect(retrieved.metrics).toHaveLength(1);
    expect(retrieved.metrics[0].totalFocusTime).toBe(2);
    await expect(api.getAnalytics('day')).resolves.toEqual(retrieved);
    expect(request).toHaveBeenCalledTimes(2);
  });
});
