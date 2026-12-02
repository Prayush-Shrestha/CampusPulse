import { z } from 'zod';

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .email('Enter a valid email address')
    .transform((value) => value.toLowerCase()),
  password: z.string().min(1, 'Password is required').max(200),
});

const passwordSchema = z
  .string()
  .min(8, 'Use at least 8 characters')
  .max(72, 'Use no more than 72 characters')
  .regex(/[a-z]/, 'Include a lowercase letter')
  .regex(/[A-Z]/, 'Include an uppercase letter')
  .regex(/[0-9]/, 'Include a number');

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((value) => (value ? value : undefined));

export const registerSchema = z.object({
  firstName: z.string().trim().min(1, 'First name is required').max(100),
  lastName: z.string().trim().min(1, 'Last name is required').max(100),
  email: z
    .string()
    .trim()
    .email('Enter a valid email address')
    .max(255)
    .transform((value) => value.toLowerCase()),
  password: passwordSchema,
  studentId: optionalText(50),
  department: optionalText(120),
  yearLevel: z.coerce.number().int().min(1).max(6).optional(),
  phone: optionalText(30),
});

export const updateProfileSchema = z
  .object({
    firstName: z.string().trim().min(1).max(100).optional(),
    lastName: z.string().trim().min(1).max(100).optional(),
    studentId: z
      .string()
      .trim()
      .max(50)
      .nullable()
      .optional()
      .transform((value) => (value === '' ? null : value)),
    department: z
      .string()
      .trim()
      .max(120)
      .nullable()
      .optional()
      .transform((value) => (value === '' ? null : value)),
    yearLevel: z.coerce.number().int().min(1).max(6).nullable().optional(),
    phone: z
      .string()
      .trim()
      .max(30)
      .nullable()
      .optional()
      .transform((value) => (value === '' ? null : value)),
    bio: z
      .string()
      .trim()
      .max(2_000)
      .nullable()
      .optional()
      .transform((value) => (value === '' ? null : value)),
    avatarUrl: z
      .string()
      .trim()
      .url('Enter a valid image URL')
      .max(500)
      .nullable()
      .optional()
      .transform((value) => (value === '' ? null : value)),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Provide at least one profile field to update',
  });

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required').max(200),
    newPassword: passwordSchema,
  })
  .refine((value) => value.currentPassword !== value.newPassword, {
    message: 'Choose a password that is different from your current password',
    path: ['newPassword'],
  });

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
