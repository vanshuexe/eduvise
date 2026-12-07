/**
 * One-time converter: legacy single-file index.html -> Express/EJS project.
 *
 * Usage: node scripts/convert-legacy.js
 *
 * It extracts embedded images and CSS, splits the page into EJS partials,
 * and updates the five enquiry forms to submit to the Node backend.
 * Re-running it overwrites the generated partials and stylesheet.
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const root = path.resolve(__dirname, '..');
const legacyPath = path.join(root, 'legacy', 'index.html');
const imagesDir = path.join(root, 'public', 'images');
const cssDir = path.join(root, 'public', 'css');
const partialsDir = path.join(root, 'views', 'partials');

fs.mkdirSync(imagesDir, { recursive: true });
fs.mkdirSync(cssDir, { recursive: true });
fs.mkdirSync(partialsDir, { recursive: true });

let html = fs.readFileSync(legacyPath, 'utf8');

/* ------------------------------------------------------------------ */
/* Images                                                              */
/* ------------------------------------------------------------------ */

const imageNames = [
  'eduvise-logo.jpg',
  'eduvise-logo.jpg',
  'eduvise-logo.jpg',
  'partner-parul.png',
  'partner-lpu.jpg',
  'partner-graphic-era.png',
  'partner-amity.png',
  'partner-adtu.png',
  'partner-kaziranga.png',
  'partner-chandigarh.png',
  'event-group.jpg',
  'event-group.jpg',
  'event-group.jpg',
  'event-guests.jpg',
  'event-welcome.jpg',
  'event-felicitation.jpg',
  'event-recognition.jpg',
  'event-registration.jpg',
  'event-qa.jpg',
  'event-discussion.jpg',
  'event-speaker.jpg',
  'student-yash.jpg',
  'student-mehak.jpg',
  'student-raag.jpg',
  'student-shivan.jpg',
  'founder-amar.png',
];

const dataUriRegex = /data:image\/([a-z+]+);base64,([A-Za-z0-9+/=]+)/g;
const byHash = new Map();
const byDataUri = new Map();
let imageIndex = 0;

for (const match of html.matchAll(dataUriRegex)) {
  const [dataUri, mime, base64] = match;
  imageIndex += 1;

  const buffer = Buffer.from(base64, 'base64');
  const hash = crypto.createHash('sha256').update(buffer).digest('hex');

  let filename = byHash.get(hash);
  if (!filename) {
    filename = imageNames[imageIndex - 1] || `image-${imageIndex}.${mime === 'jpeg' ? 'jpg' : mime}`;
    byHash.set(hash, filename);
    const target = path.join(imagesDir, filename);
    if (!fs.existsSync(target)) fs.writeFileSync(target, buffer);
  }
  byDataUri.set(dataUri, filename);
}

if (imageIndex !== 26) {
  console.warn(`Expected 26 embedded images, found ${imageIndex}.`);
}
console.log(`Extracted ${byHash.size} unique images from ${imageIndex} data URIs.`);

/* ------------------------------------------------------------------ */
/* CSS                                                                 */
/* ------------------------------------------------------------------ */

const styleBlocks = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]);
let css = styleBlocks.join('\n\n');

css = css.replace(/url\((["']?)data:image\/[a-z+]+;base64,[A-Za-z0-9+/=]+\1\)/g, (full) => {
  const inner = full.slice(4, -1).replace(/^["']|["']$/g, '');
  const filename = byDataUri.get(inner);
  return filename ? `url("../images/${filename}")` : full;
});

const customCss = `

/* ------------------------------------------------------------------ */
/* Node conversion additions                                            */
/* ------------------------------------------------------------------ */
.consent-line{display:flex;align-items:flex-start;gap:9px;margin:16px 0 4px;font-size:12px;line-height:1.55;color:#5b6b80;font-weight:600}
.consent-line input{margin-top:2px;flex:none}
.form-status{margin:14px 0 0;padding:13px 15px;border-radius:11px;font-size:13px;line-height:1.6;font-weight:600}
.form-status[data-state="success"]{background:#e9f8ee;border:1px solid #b8e5c5;color:#145c2d}
.form-status[data-state="error"]{background:#fdecec;border:1px solid #f3c1c1;color:#8a1f1f}
.form-status[data-state="pending"]{background:#eef4fb;border:1px solid #c9dcf0;color:#20496f}
.form-status a{color:inherit;text-decoration:underline;font-weight:800}
[data-enquiry-form] button[type="submit"][disabled]{opacity:.65;cursor:wait;transform:none;box-shadow:none}
`;

fs.writeFileSync(path.join(cssDir, 'styles.css'), css + customCss);
console.log(`Wrote public/css/styles.css (${css.length + customCss.length} chars).`);

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function replaceOnce(input, find, replacement, label) {
  const index = input.indexOf(find);
  if (index === -1) throw new Error(`Conversion failed, could not find: ${label}`);
  return input.slice(0, index) + replacement + input.slice(index + find.length);
}

function replaceDataUris(markup) {
  return markup.replace(dataUriRegex, (full) => {
    const filename = byDataUri.get(full);
    return filename ? `/images/${filename}` : full;
  });
}

function splitAt(input, starts) {
  const positions = starts.map((marker) => {
    const index = input.indexOf(marker);
    if (index === -1) throw new Error(`Section marker not found: ${marker}`);
    return index;
  });
  if (positions[0] !== 0) throw new Error('First section marker must start at position 0.');
  return positions.map((start, i) => {
    const end = i + 1 < positions.length ? positions[i + 1] : input.length;
    return input.slice(start, end);
  });
}

function writePartial(name, contents) {
  const output = replaceDataUris(contents.trim()) + '\n';
  fs.writeFileSync(path.join(partialsDir, `${name}.ejs`), output);
  return output;
}

/* ------------------------------------------------------------------ */
/* Split the document                                                  */
/* ------------------------------------------------------------------ */

const bodyStart = html.indexOf('<body>');
const bodyEnd = html.indexOf('</body>');
if (bodyStart === -1 || bodyEnd === -1) throw new Error('Body tags not found.');
let body = html.slice(bodyStart + '<body>'.length, bodyEnd);

// Remove the "website demo" banner; this is now a real deployment.
body = body.replace(/<div class="note">[\s\S]*?<\/div>\s*/, '');

const header = body.match(/<header>[\s\S]*?<\/header>/)?.[0];
if (!header) throw new Error('Header not found.');

const mainInner = body.match(/<main>([\s\S]*?)<\/main>/)?.[1];
if (!mainInner) throw new Error('Main content not found.');

const afterMain = body.slice(body.indexOf('</main>') + '</main>'.length, body.indexOf('<footer>')).trim();
const footer = body.match(/<footer>[\s\S]*?<\/footer>/)?.[0];
if (!footer) throw new Error('Footer not found.');
const floatWa = body.match(/<a[^>]*class="float-wa"[\s\S]*?<\/a>/)?.[0];
if (!floatWa) throw new Error('Floating WhatsApp link not found.');

/* ------------------------------------------------------------------ */
/* Header + navigation fixes                                           */
/* ------------------------------------------------------------------ */

let headerHtml = header.replace('href="#universities"', 'href="#university-partners"');
writePartial('header', headerHtml);

/* ------------------------------------------------------------------ */
/* Main sections                                                       */
/* ------------------------------------------------------------------ */

const mainSections = splitAt(mainInner.trim(), [
  '<section class="hero" id="home">',
  '<section class="section pale" id="services">',
  '<section class="section partner-section" id="university-partners">',
  '<section class="section" id="scholarships">',
  '<section class="section pale" id="impact">',
  '<section class="section hungary-gallery" id="hungary-event">',
  '<section class="section pale" id="student-success">',
  '<section class="section" id="social">',
  '<section class="section pale" id="about">',
]);

writePartial('hero', mainSections[0]);
writePartial('services', mainSections[1]);
writePartial('universities', mainSections[2]);
writePartial('scholarships', mainSections[3]);
writePartial('events', mainSections[4] + '\n' + mainSections[5]);
writePartial('students', mainSections[6]);
writePartial('social', mainSections[7].replace(
  /<button class="social-premium social-youtube" onclick="socialNotice\('YouTube'\)" type="button">/,
  '<button class="social-premium social-youtube" data-social-notice="YouTube" type="button">',
));
writePartial('about', mainSections[8]);

/* ------------------------------------------------------------------ */
/* Lower sections                                                      */
/* ------------------------------------------------------------------ */

const lowerSections = splitAt(afterMain, [
  '<section aria-labelledby="study-heading" class="study-materials" id="study-materials">',
  '<section class="section" id="enquiry">',
  '<section class="section careers-section" id="careers">',
  '<section class="partner-section" id="partnerships">',
]);

let studyHtml = lowerSections[0];
let enquiryHtml = lowerSections[1];
let careersHtml = lowerSections[2];
let partnershipsHtml = lowerSections[3];

/* ------------------------------------------------------------------ */
/* Form conversion                                                     */
/* ------------------------------------------------------------------ */

const formOpen = (id, type) =>
  `<form action="/api/enquiries" data-enquiry-form id="${id}" method="post"><input name="type" type="hidden" value="${type}"/>`;

const consentInput = '<input name="consent" required="" type="checkbox" value="yes"/>';
const consentLine = (text) =>
  `<label class="consent-line">${consentInput} ${text}</label>`;

/* Study material: board */
studyHtml = replaceOnce(
  studyHtml,
  '<form id="study-board-form">',
  formOpen('study-board-form', 'study_board'),
  'board form open',
);
studyHtml = replaceOnce(
  studyHtml,
  '<input required="" type="checkbox"/> I agree to share my details with Eduvise Global to receive information about study materials and related educational support.</label>',
  `${consentInput} I agree to share my details with Eduvise Global to receive information about study materials and related educational support.</label>`,
  'board consent',
);
studyHtml = replaceOnce(
  studyHtml,
  '<button class="study-submit" type="submit">Request Board Study Material via WhatsApp ↗</button>',
  '<button class="study-submit" type="submit">Request Board Study Material</button>',
  'board submit',
);
studyHtml = replaceOnce(
  studyHtml,
  '<p class="study-notice">This opens WhatsApp with your request. Tap Send to share it with Eduvise Global. No information is stored on this website preview.</p>',
  '<p class="study-notice">Your request is sent securely to Eduvise Global. Our team will contact you about available study material.</p>',
  'board notice',
);

/* Study material: CUET */
studyHtml = replaceOnce(
  studyHtml,
  '<form id="study-cuet-form">',
  formOpen('study-cuet-form', 'study_cuet'),
  'cuet form open',
);
studyHtml = replaceOnce(
  studyHtml,
  '<input required="" type="checkbox"/> I agree to share my details with Eduvise Global to receive information about study materials and related educational support.</label>',
  `${consentInput} I agree to share my details with Eduvise Global to receive information about study materials and related educational support.</label>`,
  'cuet consent',
);
studyHtml = replaceOnce(
  studyHtml,
  '<button class="study-submit" type="submit">Request CUET Study Material via WhatsApp ↗</button>',
  '<button class="study-submit" type="submit">Request CUET Study Material</button>',
  'cuet submit',
);
studyHtml = replaceOnce(
  studyHtml,
  '<p class="study-notice">This opens WhatsApp with your request. Tap Send to share it with Eduvise Global. No information is stored on this website preview.</p>',
  '<p class="study-notice">Your request is sent securely to Eduvise Global. Our team will contact you about available study material.</p>',
  'cuet notice',
);

/* Student enquiry */
enquiryHtml = replaceOnce(
  enquiryHtml,
  '<form class="form" id="leadform">',
  `<form action="/api/enquiries" class="form" data-enquiry-form id="leadform" method="post"><input name="type" type="hidden" value="student"/>`,
  'student form open',
);
enquiryHtml = replaceOnce(
  enquiryHtml,
  '<p>Choose your preferred course below. No data is saved on this demo website.</p>',
  '<p>Choose your preferred course below and our team will get back to you.</p>',
  'student intro',
);
enquiryHtml = replaceOnce(
  enquiryHtml,
  '<button class="btn dark" type="submit">Send enquiry through WhatsApp ↗</button>',
  `${consentLine('I agree to be contacted by Eduvise Global about my enquiry.')}<button class="btn dark" type="submit">Send enquiry</button>`,
  'student submit',
);
enquiryHtml = replaceOnce(
  enquiryHtml,
  '<p class="fine">By continuing, WhatsApp opens with a prefilled message. Review it and tap Send there. Nothing is submitted automatically or stored by this demo.</p>',
  '<p class="fine">Your details are sent securely to Eduvise Global and used only to respond to this enquiry. You can ask us to delete them at any time.</p>',
  'student fine print',
);
enquiryHtml = replaceOnce(
  enquiryHtml,
  'Choose your preferred course and share your question. This demo will prepare your message and open WhatsApp so you can send it directly to Eduvise Global.',
  'Choose your preferred course and share your question. Our team will review your enquiry and contact you directly.',
  'contact panel copy',
);

/* Careers */
careersHtml = replaceOnce(
  careersHtml,
  '<form id="careerForm">',
  formOpen('careerForm', 'career'),
  'career form open',
);
careersHtml = replaceOnce(
  careersHtml,
  '<input required="" type="checkbox"/> I agree to share these details with Eduvise Global for recruitment enquiries.</label>',
  `${consentInput} I agree to share these details with Eduvise Global for recruitment enquiries.</label>`,
  'career consent',
);
careersHtml = replaceOnce(
  careersHtml,
  '<button class="career-action" type="submit">Prepare Application Email →</button>',
  '<button class="career-action" type="submit">Submit Application</button>',
  'career submit',
);
careersHtml = replaceOnce(
  careersHtml,
  '<p class="career-note">Demo: this opens your email app. No information is stored on this website. Please attach your resume (PDF/DOCX) manually before sending.</p>',
  '<p class="career-note">Your application is sent securely to our team. We may contact you if a suitable opportunity becomes available. Please email your CV to eduvise.career@gmail.com after submitting.</p>',
  'career note',
);
careersHtml = replaceOnce(
  careersHtml,
  'Interested in joining Eduvise Global? Fill in the details below to prepare an email to our team. Attach your CV before sending.',
  'Interested in joining Eduvise Global? Fill in the details below and our team will review your profile.',
  'career intro',
);

/* Partnerships */
partnershipsHtml = replaceOnce(
  partnershipsHtml,
  '<form class="partner-form" id="partner-form">',
  `<form action="/api/enquiries" class="partner-form" data-enquiry-form id="partner-form" method="post"><input name="type" type="hidden" value="partnership"/>`,
  'partner form open',
);
partnershipsHtml = replaceOnce(
  partnershipsHtml,
  '<button type="submit">Send Partnership Enquiry via WhatsApp ↗</button>',
  `${consentLine('I agree to be contacted by Eduvise Global about this partnership enquiry.')}<button type="submit">Send Partnership Enquiry</button>`,
  'partner submit',
);
partnershipsHtml = replaceOnce(
  partnershipsHtml,
  '<small>Your details will be prepared in WhatsApp. Please tap Send there to submit your enquiry. This preview does not store submissions.</small>',
  '<small>Your details are sent securely to Eduvise Global. Our team will respond to the official contact address provided.</small>',
  'partner note',
);

writePartial('study-materials', studyHtml);
writePartial('enquiry', enquiryHtml);
writePartial('careers', careersHtml);
writePartial('partnerships', partnershipsHtml);

/* ------------------------------------------------------------------ */
/* Footer + floating WhatsApp                                          */
/* ------------------------------------------------------------------ */

const footerHtml = footer
  .replace(/©\s*2026\s*Eduvise Global · Website Demo V17/, '© <%= year %> Eduvise Global')
  .replace('<a href="#home">Back to top ↑</a>', '<a href="/privacy">Privacy Notice</a> · <a href="#home">Back to top ↑</a>');
writePartial('footer', footerHtml);
writePartial('float-whatsapp', floatWa);

/* ------------------------------------------------------------------ */
/* index.ejs                                                           */
/* ------------------------------------------------------------------ */

const ejs = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8"/>
  <meta content="width=device-width,initial-scale=1" name="viewport"/>
  <meta content="#081b3b" name="theme-color"/>
  <title>Eduvise Global | Admissions, Scholarships &amp; Study Material</title>
  <meta name="description" content="Eduvise Global helps students with college admissions, career guidance, scholarships, study-abroad planning and Class 12 / CUET study material."/>
  <meta name="robots" content="index,follow"/>
  <link rel="canonical" href="<%= siteUrl %>/"/>
  <meta property="og:type" content="website"/>
  <meta property="og:site_name" content="Eduvise Global"/>
  <meta property="og:title" content="Eduvise Global | From Dreams to Degrees"/>
  <meta property="og:description" content="Personalised college admissions, career guidance and scholarship support for ambitious students."/>
  <meta property="og:url" content="<%= siteUrl %>/"/>
  <meta property="og:image" content="<%= siteUrl %>/images/event-group.jpg"/>
  <meta name="twitter:card" content="summary_large_image"/>
  <link rel="icon" href="/images/eduvise-logo.jpg" type="image/jpeg"/>
  <link rel="preload" as="image" href="/images/eduvise-logo.jpg"/>
  <link rel="stylesheet" href="/css/styles.css"/>
</head>
<body>
<%- include('partials/header') %>
<main>
<%- include('partials/hero') %>
<%- include('partials/services') %>
<%- include('partials/universities') %>
<%- include('partials/scholarships') %>
<%- include('partials/events') %>
<%- include('partials/students') %>
<%- include('partials/social') %>
<%- include('partials/about') %>
<%- include('partials/study-materials') %>
<%- include('partials/enquiry') %>
<%- include('partials/careers') %>
<%- include('partials/partnerships') %>
</main>
<%- include('partials/footer') %>
<%- include('partials/float-whatsapp') %>
<script src="/js/main.js" defer></script>
</body>
</html>
`;

fs.writeFileSync(path.join(root, 'views', 'index.ejs'), ejs);

console.log('Generated views/index.ejs and partials:');
console.log(fs.readdirSync(partialsDir).sort().join(', '));
console.log('Done.');
