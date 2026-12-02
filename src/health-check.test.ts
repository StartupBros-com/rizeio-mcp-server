import { afterAll, beforeAll, describe, expect, it, jest } from '@jest/globals';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';

const mockRequest = jest.fn<(query: string) => Promise<unknown>>();
const [clientTransport, mockServerTransport] = InMemoryTransport.createLinkedPair();

jest.mock('graphql-request', () => ({
  ...jest.requireActual<typeof import('graphql-request')>('graphql-request'),
  GraphQLClient: class {
    request(query: string) {
      return mockRequest(query);
    }
  }
}));
jest.mock('@modelcontextprotocol/sdk/server/stdio.js', () => ({
  StdioServerTransport: class {
    constructor() {
      return mockServerTransport;
    }
  }
}));
jest.mock('dotenv/config', () => ({}));
jest.mock('winston', () => ({
  createLogger: () => ({ info() {}, error() {}, debug() {} }),
  format: { combine() {}, timestamp() {}, errors() {}, json() {} },
  transports: { File: class {} }
}));

const client = new Client({ name: 'rize-health-fixture', version: '1.0.0' });
const signals = ['SIGINT', 'SIGTERM'] as const;
const originalListeners = signals.map(signal => new Set(process.listeners(signal)));
const originalApiKey = process.env.RIZE_API_KEY;

beforeAll(async () => {
  process.env.RIZE_API_KEY = 'synthetic-fixture-key';
  await import('./index.js');
  await client.connect(clientTransport);
});

afterAll(async () => {
  try {
    await client.close();
  } finally {
    if (originalApiKey === undefined) {
      delete process.env.RIZE_API_KEY;
    } else {
      process.env.RIZE_API_KEY = originalApiKey;
    }
    signals.forEach((signal, index) => {
      for (const listener of process.listeners(signal)) {
        if (!originalListeners[index].has(listener)) {
          process.removeListener(signal, listener);
        }
      }
    });
  }
});

async function healthText(): Promise<string> {
  const result = await client.callTool({ name: 'health_check', arguments: {} });
  if (!Array.isArray(result.content) || result.content[0]?.type !== 'text') {
    throw new Error('Expected health_check text content');
  }
  return result.content[0].text;
}

describe('health_check over MCP', () => {
  it('advertises account information availability without claiming a live probe', async () => {
    const { tools } = await client.listTools();
    expect(tools.find(tool => tool.name === 'health_check')?.description)
      .toBe('Check whether Rize account information is available (may be cached)');
  });

  it('reports cold failures and missing users as unavailable, and does not probe on a cache hit', async () => {
    mockRequest.mockRejectedValueOnce(new Error('synthetic transport unavailable'));
    const coldFailure = await healthText();
    expect(coldFailure).toContain('Rize account information: Unavailable');
    expect(coldFailure).toContain('API Connection: Not independently verified');
    expect(coldFailure).toContain('Error: synthetic transport unavailable');
    expect(mockRequest).toHaveBeenCalledTimes(1);

    for (const response of [{ currentUser: null }, {}]) {
      mockRequest.mockResolvedValueOnce(response);
      const missingUser = await healthText();
      expect(missingUser).toContain('Rize account information: Unavailable');
      expect(missingUser).toContain('API Connection: Not independently verified');
    }
    expect(mockRequest).toHaveBeenCalledTimes(3);

    mockRequest.mockResolvedValueOnce({
      currentUser: { email: 'fixture@example.invalid', name: 'Fixture' }
    });
    const coldSuccess = await healthText();
    expect(coldSuccess).toContain('Rize account information: Available (may be cached)');
    expect(coldSuccess).toContain('API Connection: Not independently verified');
    expect(coldSuccess).toContain('Version: 1.0.0');
    expect(mockRequest).toHaveBeenCalledTimes(4);
    expect(mockRequest).toHaveBeenLastCalledWith(expect.stringContaining('query CurrentUser'));

    mockRequest.mockRejectedValue(new Error('warm cache must not contact transport'));
    const warmSuccess = await healthText();
    expect(warmSuccess).toContain('Rize account information: Available (may be cached)');
    expect(warmSuccess).toContain('API Connection: Not independently verified');
    expect(warmSuccess).not.toContain('API Connection: OK');
    expect(mockRequest).toHaveBeenCalledTimes(4);
  });
});
