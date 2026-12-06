import { describe, expect, it } from 'vitest';
import { contactSchema, fieldErrors, onboardingSchema, resetSchema, signUpSchema } from '@/lib/validation';
import { formatBytes, initials } from '@/lib/utils';

describe('contact form', () => {
  it('accepts a valid message and normalises the e-mail', () => {
    const r = contactSchema.safeParse({ name: ' Sam ', email: 'Sam@Example.org ', company: '', topic: 'general', message: 'Hello there, Kurova team.' });
    expect(r.success).toBe(true);
    expect(r.success && r.data.email).toBe('sam@example.org');
  });
  it('rejects short messages and bad e-mails with readable errors', () => {
    const r = contactSchema.safeParse({ name: '', email: 'nope', topic: 'general', message: 'hi' });
    expect(r.success).toBe(false);
    const errors = fieldErrors(r.success ? (undefined as never) : r.error);
    expect(errors.name).toBe('Enter your name.');
    expect(errors.email).toBe('Enter a valid e-mail address.');
    expect(errors.message).toBe('Write at least 10 characters.');
  });
});

describe('passwords', () => {
  it('requires 8+ characters with a letter and a number', () => {
    expect(signUpSchema.safeParse({ fullName: 'A', email: 'a@b.co', password: 'short1' }).success).toBe(false);
    expect(signUpSchema.safeParse({ fullName: 'A', email: 'a@b.co', password: 'longpassword' }).success).toBe(false);
    expect(signUpSchema.safeParse({ fullName: 'A', email: 'a@b.co', password: 'longpass1' }).success).toBe(true);
  });
  it('requires matching confirmation on reset', () => {
    const r = resetSchema.safeParse({ password: 'longpass1', confirm: 'longpass2' });
    expect(r.success).toBe(false);
    expect(fieldErrors(r.success ? (undefined as never) : r.error).confirm).toBe('The passwords do not match.');
  });
});

describe('onboarding', () => {
  const valid = {
    full_name: 'Ananya Rao',
    country_code: 'IN',
    education_level: 'bachelors',
    field_of_study: 'Mathematics',
    institution: '',
    graduation_year: '2025',
    experience_level: 'entry',
    years_experience: '1',
    job_title: '',
    skills: [{ name: 'SQL', skill_id: null, proficiency: 4 }],
    interests: ['Data'],
    career_goals: 'Become a data analyst within a year.',
    preferred_paths: ['data-analyst'],
    target_occupation_id: '',
    weekly_learning_hours: '8',
  };
  it('accepts a complete profile and coerces numbers', () => {
    const r = onboardingSchema.safeParse(valid);
    expect(r.success).toBe(true);
    expect(r.success && r.data.years_experience).toBe(1);
    expect(r.success && r.data.weekly_learning_hours).toBe(8);
  });
  it('requires at least one skill and one path', () => {
    const r = onboardingSchema.safeParse({ ...valid, skills: [], preferred_paths: [] });
    expect(r.success).toBe(false);
    const e = fieldErrors(r.success ? (undefined as never) : r.error);
    expect(e.skills).toBe('Add at least one skill.');
    expect(e.preferred_paths).toBe('Pick at least one path.');
  });
  it('rejects out-of-range proficiency and hours', () => {
    expect(onboardingSchema.safeParse({ ...valid, skills: [{ name: 'SQL', proficiency: 6 }] }).success).toBe(false);
    expect(onboardingSchema.safeParse({ ...valid, weekly_learning_hours: '0' }).success).toBe(false);
  });
});

describe('utils', () => {
  it('builds initials', () => {
    expect(initials('Harshovardhan Bhardwaj')).toBe('HB');
    expect(initials('Madhav')).toBe('M');
    expect(initials(null)).toBe('?');
  });
  it('formats file sizes', () => {
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(184320)).toBe('180 KB');
    expect(formatBytes(5 * 1024 * 1024)).toBe('5.0 MB');
  });
});
