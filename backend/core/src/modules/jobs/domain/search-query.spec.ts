import { toBooleanQuery } from './search-query';

describe('toBooleanQuery', () => {
  it('makes one required phrase', () => expect(toBooleanQuery(' kế  toán ')).toBe('+"kế toán"'));
  it('removes the operators of boolean mode', () => expect(toBooleanQuery('java -senior "x" (react)')).toBe('+"java senior react"'));
  it('is empty when nothing can be searched', () => expect(toBooleanQuery('+ c')).toBe(''));
});
