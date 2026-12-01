import { describe, expect, it } from 'vitest';
import { validateCreateInput } from './validation';
import type { CreateSupportRequestInput, RequestPriority } from './types';

const TITLE_ERROR = 'Title must be between 5 and 120 characters.';
const DESCRIPTION_ERROR = 'Description must be between 10 and 2000 characters.';
const PRIORITY_ERROR = 'Choose a valid priority.';

const valid: CreateSupportRequestInput = {
  title: 'VPN is down',
  description: 'Cannot connect since 9am.',
  priority: 'high',
};

describe('validateCreateInput', () => {
  it('returns no errors for valid input', () => {
    expect(validateCreateInput(valid)).toEqual({});
  });

  it.each([
    ['too short', 'abcd'],
    ['too long', 'a'.repeat(121)],
    ['only spaces', '     '],
    ['short after trimming', '  ab  '],
  ])('rejects a title that is %s', (_case, title) => {
    expect(validateCreateInput({ ...valid, title }).title).toBe(TITLE_ERROR);
  });

  it.each([
    ['at the minimum', 'abcde'],
    ['at the maximum', 'a'.repeat(120)],
    ['valid after trimming', '  abcde  '],
  ])('accepts a title %s', (_case, title) => {
    expect(validateCreateInput({ ...valid, title }).title).toBeUndefined();
  });

  it.each([
    ['too short', 'a'.repeat(9)],
    ['too long', 'a'.repeat(2001)],
    ['only spaces', ' '.repeat(12)],
  ])('rejects a description that is %s', (_case, description) => {
    expect(validateCreateInput({ ...valid, description }).description).toBe(DESCRIPTION_ERROR);
  });

  it('accepts a description at the limits', () => {
    expect(validateCreateInput({ ...valid, description: 'a'.repeat(10) })).toEqual({});
    expect(validateCreateInput({ ...valid, description: 'a'.repeat(2000) })).toEqual({});
  });

  it('rejects an unknown priority', () => {
    const input = { ...valid, priority: '' as RequestPriority };
    expect(validateCreateInput(input).priority).toBe(PRIORITY_ERROR);
  });

  it('reports every invalid field at once', () => {
    const input = { title: '', description: '', priority: '' as RequestPriority };
    expect(validateCreateInput(input)).toEqual({
      title: TITLE_ERROR,
      description: DESCRIPTION_ERROR,
      priority: PRIORITY_ERROR,
    });
  });
});
