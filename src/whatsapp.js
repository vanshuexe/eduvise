'use strict';

const config = require('./config');

function buildWhatsAppUrl(type, payload) {
  const number = config.whatsappNumber;
  let lines;

  switch (type) {
    case 'student':
      lines = [
        'Hello Eduvise Global, I would like admission guidance.',
        '',
        `Student: ${payload.student}`,
        `Phone: ${payload.phone}`,
        `Email: ${payload.email}`,
        `Preferred course: ${payload.course}`,
        `Study preference: ${payload.destination}`,
        `Qualification: ${payload.qualification || 'Not provided'}`,
        `City/State: ${payload.city || 'Not provided'}`,
        `Question: ${payload.message || 'Please contact me.'}`,
      ];
      break;
    case 'study_board':
    case 'study_cuet':
      lines = [
        'Hello Eduvise Global, I would like to request study material.',
        `Exam: ${payload.exam}`,
        `Student name: ${payload.name}`,
        `Phone: ${payload.phone}`,
        `Email: ${payload.email}`,
        `${payload.stream ? 'Stream' : 'Course after Class 12'}: ${payload.stream || payload.course}`,
      ];
      break;
    case 'partnership':
      lines = [
        'Hello Eduvise Global, I would like to discuss a university partnership.',
        '',
        `Institution: ${payload.institution}`,
        `Contact Person: ${payload.person}`,
        `Designation: ${payload.role || 'Not provided'}`,
        `Official Email: ${payload.email}`,
        `Phone: ${payload.phone}`,
        `Collaboration: ${payload.collaboration}`,
        `Proposal: ${payload.message || 'Not provided'}`,
      ];
      break;
    default:
      return null;
  }

  return `https://wa.me/${number}?text=${encodeURIComponent(lines.join('\n'))}`;
}

module.exports = { buildWhatsAppUrl };
