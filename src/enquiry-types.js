'use strict';

const TYPES = {
  student: {
    label: 'Student enquiry',
    short: 'Student',
    fields: [
      ['student', 'Student name'],
      ['phone', 'Phone / WhatsApp'],
      ['email', 'Email'],
      ['course', 'Preferred course'],
      ['destination', 'Study preference'],
      ['qualification', 'Current qualification'],
      ['city', 'City / State'],
      ['message', 'Question'],
    ],
  },
  study_board: {
    label: 'Class 12 Board study material',
    short: 'Board material',
    fields: [
      ['name', 'Student name'],
      ['phone', 'Phone / WhatsApp'],
      ['email', 'Email'],
      ['stream', 'Class 12 stream'],
      ['exam', 'Exam'],
    ],
  },
  study_cuet: {
    label: 'CUET study material',
    short: 'CUET material',
    fields: [
      ['name', 'Student name'],
      ['phone', 'Phone / WhatsApp'],
      ['email', 'Email'],
      ['course', 'Course after Class 12'],
      ['exam', 'Exam'],
    ],
  },
  partnership: {
    label: 'University partnership',
    short: 'Partnership',
    fields: [
      ['institution', 'Institution'],
      ['person', 'Contact person'],
      ['role', 'Designation'],
      ['email', 'Official email'],
      ['phone', 'Contact number'],
      ['collaboration', 'Collaboration type'],
      ['message', 'Proposal'],
    ],
  },
  career: {
    label: 'Career application',
    short: 'Career',
    fields: [
      ['applicant', 'Applicant name'],
      ['email', 'Email'],
      ['mobile', 'Phone'],
      ['role', 'Area of interest'],
      ['qualification', 'Highest qualification'],
      ['experience', 'Experience'],
      ['note', 'About the applicant'],
    ],
  },
};

const STATUSES = {
  new: 'New',
  contacted: 'Contacted',
  closed: 'Closed',
  spam: 'Spam',
};

function typeLabel(type) {
  return TYPES[type]?.label || type;
}

function typeShort(type) {
  return TYPES[type]?.short || type;
}

function fieldsFor(type) {
  return TYPES[type]?.fields || Object.keys(TYPES).map((key) => [key, key]);
}

module.exports = { TYPES, STATUSES, typeLabel, typeShort, fieldsFor };
