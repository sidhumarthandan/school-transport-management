import { BadRequestException } from '@nestjs/common';
import { ZodType } from 'zod';

export function parseZod<T>(schema: ZodType<T>, payload: unknown, fallbackMsg: string): T {
  const parsed = schema.safeParse(payload);
  if (!parsed.success) {
    throw new BadRequestException(parsed.error.issues[0]?.message || fallbackMsg);
  }
  return parsed.data;
}
