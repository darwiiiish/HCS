import { withPool } from './prisma.service';

describe('withPool', () => {
  const url = 'postgresql://hcs:hcs@db:5432/hcs?schema=public';

  it('gives the API a pool of its own size', () => {
    expect(withPool(url, undefined)).toBe(`${url}&connection_limit=10`);
    expect(withPool(url, '25')).toBe(`${url}&connection_limit=25`);
    expect(withPool('postgresql://db/hcs', undefined)).toBe('postgresql://db/hcs?connection_limit=10');
  });

  it('keeps a pool the address sets, and nonsense falls back', () => {
    expect(withPool(`${url}&connection_limit=4`, '25')).toBe(`${url}&connection_limit=4`);
    expect(withPool(url, 'lots')).toBe(`${url}&connection_limit=10`);
    expect(withPool(undefined)).toBeUndefined();
  });
});
