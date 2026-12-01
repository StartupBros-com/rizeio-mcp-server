import { PaginationSchema } from './validation.js';

describe('project pagination', () => {
  it('defaults to 50 and preserves an optional pagination cursor', () => {
    expect(PaginationSchema.parse({})).toEqual({ limit: 50 });
    expect(PaginationSchema.parse({ limit: 1, cursor: 'next-page' }))
      .toEqual({ limit: 1, cursor: 'next-page' });
    expect(PaginationSchema.parse({ limit: 100 })).toEqual({ limit: 100 });
  });

  it.each([{ limit: 0 }, { limit: 101 }, { cursor: 42 }])('rejects invalid input %o', (input) => {
    expect(PaginationSchema.safeParse(input).success).toBe(false);
  });

  it('keeps the descriptions used by tools/list with the validation fields', () => {
    expect(PaginationSchema.shape.limit.description).toBe('Maximum number of projects to return');
    expect(PaginationSchema.shape.cursor.description).toBe('Pagination cursor');
  });
});
