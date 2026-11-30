import 'dotenv/config';
import { z } from 'zod';

const ConfigSchema = z.object({
  apiKey: z.string().min(1, 'RIZE_API_KEY is required'),
  logLevel: z.enum(['error', 'warn', 'info', 'debug']).default('info'),
  cacheConfig: z.object({
    maxSize: z.number().default(1000),
    ttl: z.number().default(5 * 60 * 1000) // 5 minutes
  }),
  rateLimiting: z.object({
    enabled: z.boolean().default(true),
    maxRequests: z.number().default(100),
    windowMs: z.number().default(60 * 1000) // 1 minute
  })
});

export type Config = z.infer<typeof ConfigSchema>;

function optionalInt(value: string | undefined): number | undefined {
  return value ? parseInt(value) : undefined;
}

export function loadConfig(): Config {
  const rateLimiting = process.env.RATE_LIMITING;
  const config = {
    apiKey: process.env.RIZE_API_KEY || '',
    logLevel: process.env.LOG_LEVEL || undefined,
    cacheConfig: {
      maxSize: optionalInt(process.env.CACHE_MAX_SIZE),
      ttl: optionalInt(process.env.CACHE_TTL)
    },
    rateLimiting: {
      enabled: rateLimiting ? rateLimiting !== 'false' : undefined,
      maxRequests: optionalInt(process.env.RATE_LIMIT_MAX),
      windowMs: optionalInt(process.env.RATE_LIMIT_WINDOW)
    }
  };

  return ConfigSchema.parse(config);
}
