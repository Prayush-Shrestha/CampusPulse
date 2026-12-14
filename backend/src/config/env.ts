import 'dotenv/config';
import { z } from 'zod';

const emptyToUndefined = (value: unknown) => (value === '' ? undefined : value);

const optionalString = z.preprocess(emptyToUndefined, z.string().optional());
const optionalPort = z.preprocess(
  emptyToUndefined,
  z.coerce.number().int().positive().optional(),
);

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(5000),
    FRONTEND_URL: z.string().min(1).default('http://localhost:3000'),

    DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
    TEST_DATABASE_URL: optionalString,

    JWT_ACCESS_SECRET: z
      .string()
      .min(32, 'JWT_ACCESS_SECRET must be at least 32 characters'),
    JWT_REFRESH_SECRET: z
      .string()
      .min(32, 'JWT_REFRESH_SECRET must be at least 32 characters'),
    ACCESS_TOKEN_TTL: z.string().min(1).default('15m'),
    REFRESH_TOKEN_TTL: z.string().min(1).default('7d'),
    COOKIE_SAME_SITE: z.preprocess(
      emptyToUndefined,
      z.enum(['lax', 'strict', 'none']).default('lax'),
    ),
    BCRYPT_SALT_ROUNDS: z.coerce.number().int().min(10).max(15).default(12),

    CLOUDINARY_CLOUD_NAME: optionalString,
    CLOUDINARY_API_KEY: optionalString,
    CLOUDINARY_API_SECRET: optionalString,

    SMTP_HOST: optionalString,
    SMTP_PORT: optionalPort,
    SMTP_USER: optionalString,
    SMTP_PASSWORD: optionalString,
    SMTP_FROM: optionalString,

    UPLOAD_DIR: z.string().min(1).default('uploads'),
    MAX_FILE_SIZE_MB: z.coerce.number().int().positive().default(5),
  })
  .superRefine((value, ctx) => {
    if (value.JWT_ACCESS_SECRET === value.JWT_REFRESH_SECRET) {
      ctx.addIssue({
        code: 'custom',
        message: 'JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be different',
        path: ['JWT_REFRESH_SECRET'],
      });
    }

    const placeholderPrefix = 'replace-with-';

    if (
      value.JWT_ACCESS_SECRET.startsWith(placeholderPrefix) ||
      value.JWT_REFRESH_SECRET.startsWith(placeholderPrefix)
    ) {
      ctx.addIssue({
        code: 'custom',
        message: 'Replace the placeholder JWT secrets with strong random values',
        path: ['JWT_ACCESS_SECRET'],
      });
    }
  });

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const details = parsed.error.issues
    .map((issue) => `${issue.path.join('.') || 'environment'}: ${issue.message}`)
    .join('\n');

  console.error(`Invalid environment configuration:\n${details}`);
  process.exit(1);
}

const environment = parsed.data;

export const env = {
  ...environment,
  // Tests must never point at the development database, even if a process has
  // already loaded the development DATABASE_URL.
  DATABASE_URL:
    environment.NODE_ENV === 'test' && environment.TEST_DATABASE_URL
      ? environment.TEST_DATABASE_URL
      : environment.DATABASE_URL,
};
export type Env = z.infer<typeof envSchema>;
