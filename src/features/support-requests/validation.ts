import { LIMITS, PRIORITY_LABELS } from './types';
import type { CreateSupportRequestInput, FieldErrors } from './types';

/** Messages match the mock API (server/index.mjs) word for word. */
export const VALIDATION_MESSAGES = {
  title: `Title must be between ${LIMITS.titleMin} and ${LIMITS.titleMax} characters.`,
  description: `Description must be between ${LIMITS.descriptionMin} and ${LIMITS.descriptionMax} characters.`,
  priority: 'Choose a valid priority.',
} as const;

function withinLimits(value: string, min: number, max: number) {
  const length = value.trim().length;
  return length >= min && length <= max;
}

/** Client-side check that mirrors the server. Returns `{}` when the input is valid. */
export function validateCreateInput(input: CreateSupportRequestInput): FieldErrors {
  const errors: FieldErrors = {};
  if (!withinLimits(input.title, LIMITS.titleMin, LIMITS.titleMax)) {
    errors.title = VALIDATION_MESSAGES.title;
  }
  if (!withinLimits(input.description, LIMITS.descriptionMin, LIMITS.descriptionMax)) {
    errors.description = VALIDATION_MESSAGES.description;
  }
  if (!Object.hasOwn(PRIORITY_LABELS, input.priority)) {
    errors.priority = VALIDATION_MESSAGES.priority;
  }
  return errors;
}
