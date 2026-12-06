import { z } from 'zod';

// Trim and lowercase first, then validate (z.email() alone checks the raw input).
const email = z.string().trim().toLowerCase().max(254, 'Enter a valid e-mail address.').pipe(z.email('Enter a valid e-mail address.'));

export const contactSchema = z.object({
  name: z.string().trim().min(1, 'Enter your name.').max(120, 'Keep your name under 120 characters.'),
  email,
  company: z.string().trim().max(160).optional().or(z.literal('')),
  topic: z.enum(['general', 'skilltwin', 'partnership', 'careers', 'press']),
  message: z.string().trim().min(10, 'Write at least 10 characters.').max(5000, 'Keep it under 5,000 characters.'),
});
export type ContactInput = z.infer<typeof contactSchema>;

const password = z
  .string()
  .min(8, 'Use at least 8 characters.')
  .max(72, 'Use at most 72 characters.')
  .refine((v) => /[a-zA-Z]/.test(v) && /\d/.test(v), 'Use at least one letter and one number.');

export const signUpSchema = z.object({
  fullName: z.string().trim().min(1, 'Enter your name.').max(120),
  email,
  password,
});

export const signInSchema = z.object({
  email,
  password: z.string().min(1, 'Enter your password.'),
});

export const forgotSchema = z.object({ email });

export const resetSchema = z
  .object({ password, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { message: 'The passwords do not match.', path: ['confirm'] });

export const educationLevels = [
  { value: 'high_school', label: 'High school' },
  { value: 'diploma', label: 'Diploma or associate degree' },
  { value: 'bachelors', label: "Bachelor's degree" },
  { value: 'masters', label: "Master's degree" },
  { value: 'doctorate', label: 'Doctorate' },
  { value: 'bootcamp', label: 'Bootcamp or certificate' },
  { value: 'self_taught', label: 'Self-taught' },
  { value: 'other', label: 'Other' },
] as const;

export const experienceLevels = [
  { value: 'student', label: 'Student', hint: 'Still studying' },
  { value: 'entry', label: 'Entry level', hint: '0–1 years' },
  { value: 'junior', label: 'Junior', hint: '1–3 years' },
  { value: 'mid', label: 'Mid-level', hint: '3–6 years' },
  { value: 'senior', label: 'Senior', hint: '6–10 years' },
  { value: 'lead', label: 'Lead or manager', hint: '10+ years' },
] as const;

export const proficiencyLabels = ['', 'Aware', 'Beginner', 'Working', 'Advanced', 'Expert'] as const;

export const skillEntrySchema = z.object({
  name: z.string().trim().min(1).max(80),
  skill_id: z.string().uuid().nullable().optional(),
  proficiency: z.number().int().min(1).max(5),
  years_used: z.number().min(0).max(60).nullable().optional(),
});
export type SkillEntry = z.infer<typeof skillEntrySchema>;

const thisYear = new Date().getFullYear();

export const onboardingSchema = z.object({
  full_name: z.string().trim().min(1, 'Enter your name.').max(120),
  country_code: z.string().regex(/^[A-Z]{2}$/, 'Choose your country.').or(z.literal('')),
  education_level: z.enum(['high_school', 'diploma', 'bachelors', 'masters', 'doctorate', 'bootcamp', 'self_taught', 'other'], {
    message: 'Choose your highest education.',
  }),
  field_of_study: z.string().trim().max(120).optional().or(z.literal('')),
  institution: z.string().trim().max(160).optional().or(z.literal('')),
  graduation_year: z
    .union([z.literal(''), z.coerce.number().int().min(1950, 'Enter a year after 1950.').max(thisYear + 8, `Enter a year before ${thisYear + 9}.`)])
    .optional(),
  experience_level: z.enum(['student', 'entry', 'junior', 'mid', 'senior', 'lead'], { message: 'Choose your experience level.' }),
  years_experience: z.coerce.number().min(0, 'Cannot be negative.').max(60, 'Enter 60 or less.'),
  job_title: z.string().trim().max(120).optional().or(z.literal('')),
  skills: z.array(skillEntrySchema).min(1, 'Add at least one skill.').max(40, 'Add up to 40 skills.'),
  interests: z.array(z.string().trim().min(1).max(40)).max(20),
  career_goals: z.string().trim().min(10, 'Describe your goal in a sentence or two.').max(2000),
  preferred_paths: z.array(z.string().trim().min(1).max(80)).min(1, 'Pick at least one path.').max(10),
  target_occupation_id: z.string().uuid().or(z.literal('')),
  weekly_learning_hours: z.coerce.number().int().min(1, 'At least 1 hour.').max(80, 'At most 80 hours.'),
});
export type OnboardingInput = z.infer<typeof onboardingSchema>;

export const profileSchema = z.object({
  full_name: z.string().trim().min(1, 'Enter your name.').max(120),
  headline: z.string().trim().max(160).optional().or(z.literal('')),
  country_code: z.string().regex(/^[A-Z]{2}$/).or(z.literal('')),
});

/** Turns a ZodError into { field: firstMessage }. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join('.') || '_form';
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}
