'use strict';

const { z } = require('zod');

const name = z.string().trim().min(2, 'Please enter your full name.').max(120);
const email = z.string().trim().toLowerCase().max(254).email('Please enter a valid email address.');
const phone = z
  .string()
  .trim()
  .max(24)
  .regex(/^[0-9+().\s-]{8,24}$/, 'Please enter a valid phone number.')
  .refine((value) => (value.match(/\d/g) || []).length >= 8, 'Please enter a valid phone number.');
const optionalText = (max) => z.string().trim().max(max).optional().default('');
const consent = z.literal('yes', { message: 'Please accept the consent statement.' });
const honeypot = z.string().max(200).optional().default('');

const studentSchema = z.object({
  type: z.literal('student'),
  student: name,
  phone,
  email,
  course: z.string().trim().min(1, 'Please choose a course.').max(120),
  destination: z.string().trim().min(1, 'Please choose a study preference.').max(120),
  qualification: optionalText(80),
  city: optionalText(120),
  message: optionalText(2000),
  consent,
  website: honeypot,
});

const studyBoardSchema = z.object({
  type: z.literal('study_board'),
  name,
  phone,
  email,
  stream: z.string().trim().min(1, 'Please choose your stream.').max(80),
  consent,
  website: honeypot,
});

const studyCuetSchema = z.object({
  type: z.literal('study_cuet'),
  name,
  phone,
  email,
  course: z.string().trim().min(1, 'Please enter the course you are looking for.').max(120),
  consent,
  website: honeypot,
});

const partnershipSchema = z.object({
  type: z.literal('partnership'),
  institution: z.string().trim().min(2, 'Please enter the institution name.').max(200),
  person: name,
  role: optionalText(120),
  email,
  phone,
  collaboration: z.string().trim().min(1, 'Please choose a collaboration type.').max(160),
  message: optionalText(2500),
  consent,
  website: honeypot,
});

const careerSchema = z.object({
  type: z.literal('career'),
  applicant: name,
  email,
  mobile: phone,
  role: z.string().trim().min(1, 'Please choose an area of interest.').max(120),
  qualification: optionalText(160),
  experience: optionalText(80),
  note: optionalText(2500),
  consent,
  website: honeypot,
});

const enquirySchema = z.discriminatedUnion('type', [
  studentSchema,
  studyBoardSchema,
  studyCuetSchema,
  partnershipSchema,
  careerSchema,
]);

function normalize(input) {
  const data = enquirySchema.parse(input);

  if (data.type === 'student') {
    return {
      type: data.type,
      name: data.student,
      email: data.email,
      phone: data.phone,
      subject: `Student enquiry — ${data.course}`,
      payload: {
        student: data.student,
        phone: data.phone,
        email: data.email,
        course: data.course,
        destination: data.destination,
        qualification: data.qualification,
        city: data.city,
        message: data.message,
      },
      spam: Boolean(data.website),
    };
  }

  if (data.type === 'study_board') {
    return {
      type: data.type,
      name: data.name,
      email: data.email,
      phone: data.phone,
      subject: `Class 12 Board study material — ${data.stream}`,
      payload: {
        name: data.name,
        phone: data.phone,
        email: data.email,
        stream: data.stream,
        exam: 'Class 12 Board Exam',
      },
      spam: Boolean(data.website),
    };
  }

  if (data.type === 'study_cuet') {
    return {
      type: data.type,
      name: data.name,
      email: data.email,
      phone: data.phone,
      subject: `CUET study material — ${data.course}`,
      payload: {
        name: data.name,
        phone: data.phone,
        email: data.email,
        course: data.course,
        exam: 'CUET Exam',
      },
      spam: Boolean(data.website),
    };
  }

  if (data.type === 'partnership') {
    return {
      type: data.type,
      name: data.person,
      email: data.email,
      phone: data.phone,
      subject: `University partnership — ${data.institution}`,
      payload: {
        institution: data.institution,
        person: data.person,
        role: data.role,
        email: data.email,
        phone: data.phone,
        collaboration: data.collaboration,
        message: data.message,
      },
      spam: Boolean(data.website),
    };
  }

  return {
    type: data.type,
    name: data.applicant,
    email: data.email,
    phone: data.mobile,
    subject: `Career application — ${data.role}`,
    payload: {
      applicant: data.applicant,
      email: data.email,
      mobile: data.mobile,
      role: data.role,
      qualification: data.qualification,
      experience: data.experience,
      note: data.note,
    },
    spam: Boolean(data.website),
  };
}

function formatZodError(error) {
  const issue = error.issues?.[0];
  if (!issue) return 'Please check the information you entered.';

  const labels = {
    student: 'Student name',
    name: 'Name',
    applicant: 'Name',
    person: 'Contact person',
    institution: 'Institution',
    email: 'Email',
    phone: 'Phone',
    mobile: 'Phone',
    course: 'Course',
    destination: 'Study preference',
    qualification: 'Qualification',
    city: 'City / State',
    stream: 'Stream',
    role: 'Designation / area of interest',
    collaboration: 'Collaboration type',
    consent: 'Consent',
    message: 'Message',
    note: 'About you',
  };

  const field = issue.path?.[0];
  return field && labels[field] ? `${labels[field]}: ${issue.message}` : issue.message;
}

module.exports = { enquirySchema, normalize, formatZodError };
