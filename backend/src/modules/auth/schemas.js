import { z } from 'zod';

export const email = z.string().trim().toLowerCase().email().max(254);
export const password = z.string().min(8, 'At least 8 characters').max(72)
  .refine((v) => /[A-Za-z]/.test(v) && /\d/.test(v), 'Use at least one letter and one number');
const code = z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit code');
const phone = z.string().trim().regex(/^\+?[0-9]{10,13}$/, 'Enter a valid mobile number').optional().or(z.literal('').transform(() => undefined));

export const profileSchema = z.object({
  collegeName: z.string().trim().max(150).optional(),
  departmentName: z.string().trim().max(100).optional(),
  course: z.string().trim().max(100).optional(),
  semester: z.coerce.number().int().min(1).max(12).optional(),
  section: z.string().trim().max(10).optional(),
  rollNumber: z.string().trim().max(40).optional(),
  academicYear: z.string().trim().max(20).optional(),
  employeeId: z.string().trim().max(40).optional(),
}).partial();

export const registerSchema = z.object({
  email, password,
  fullName: z.string().trim().min(2).max(100),
  phone,
  role: z.enum(['STUDENT', 'TEACHER']).default('STUDENT'), // TEACHER only creates a pending request; CR is never self-selectable
  profile: profileSchema.default({}),
});
export const verifyEmailSchema = z.object({ email, code });
export const resendSchema = z.object({ email, purpose: z.enum(['VERIFY_EMAIL', 'LOGIN', 'RESET_PASSWORD']).default('VERIFY_EMAIL') });
export const loginSchema = z.object({ email, password: z.string().min(1).max(72) });
export const loginOtpRequestSchema = z.object({ email });
export const loginOtpVerifySchema = z.object({ email, code });
export const refreshSchema = z.object({ refreshToken: z.string().min(20).max(200) });
export const forgotSchema = z.object({ email });
export const resetSchema = z.object({ email, code, newPassword: password });
export const updateMeSchema = z.object({
  fullName: z.string().trim().min(2).max(100).optional(),
  phone,
  profile: profileSchema.optional(),
});
