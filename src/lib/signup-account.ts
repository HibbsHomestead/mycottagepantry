import { z } from 'zod'

export const signupName = z.string().trim().min(2).max(100)

export const signupAccountInput = z
  .strictObject({
    fullName: signupName,
    businessName: signupName,
    email: z.email().max(254),
    password: z.string().min(8),
    confirmPassword: z.string(),
    returnTo: z.string().max(1024).optional(),
  })
  .refine((input) => input.password === input.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match.',
  })
