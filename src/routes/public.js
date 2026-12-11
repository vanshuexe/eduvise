'use strict';

const express = require('express');
const rateLimit = require('express-rate-limit');
const config = require('../config');
const { normalize, formatZodError } = require('../validation');
const { insertEnquiry, getEnquiry } = require('../db');
const { buildWhatsAppUrl } = require('../whatsapp');
const { sendEnquiryNotification, sendAcknowledgement } = require('../mailer');

const router = express.Router();
const { listPublicCatalog } = require('../catalog');
const admissions = require('../admissions');
const bedAdmissions = require('../bed-admissions');

router.get('/api/catalog', (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({ items: listPublicCatalog() });
});

let reviewsCache = { expires: 0, value: null };
router.get('/api/google-reviews', async (req, res) => {
  if (!config.googlePlacesKey || !config.googlePlaceId) return res.json({ configured: false });
  if (reviewsCache.expires > Date.now()) return res.json(reviewsCache.value);
  try {
    const response = await fetch(`https://places.googleapis.com/v1/places/${encodeURIComponent(config.googlePlaceId)}`, {
      headers: {
        'X-Goog-Api-Key': config.googlePlacesKey,
        'X-Goog-FieldMask': 'displayName,rating,userRatingCount,reviews,googleMapsUri',
      },
      signal: AbortSignal.timeout(6000),
    });
    if (!response.ok) throw new Error(`Google Places returned ${response.status}`);
    const place = await response.json();
    const value = {
      configured: true,
      rating: place.rating,
      count: place.userRatingCount,
      url: place.googleMapsUri,
      reviews: (place.reviews || []).map((review) => ({
        author: review.authorAttribution?.displayName || 'Google reviewer',
        authorUrl: review.authorAttribution?.uri,
        rating: review.rating,
        text: review.text?.text || '',
        time: review.publishTime,
      })),
    };
    reviewsCache = { expires: Date.now() + 60 * 60 * 1000, value };
    res.json(value);
  } catch (error) {
    console.error('[google-reviews]', error.message);
    res.status(503).json({ configured: true, available: false });
  }
});

const enquiryLimiter = rateLimit({
  windowMs: config.enquiryRateLimit.windowMs,
  limit: config.enquiryRateLimit.limit,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    ok: false,
    message: 'Too many requests. Please wait a few minutes and try again, or contact us on WhatsApp.',
  },
});

function isSameOrigin(req) {
  const origin = req.get('origin');
  if (!origin) return true;
  try {
    return new URL(origin).host === req.get('host');
  } catch {
    return false;
  }
}

router.get('/', (req, res) => {
  res.render('index', {
    siteUrl: config.siteUrl,
    year: new Date().getFullYear(),
    catalogItems: listPublicCatalog(),
  });
});

router.get('/gallery', (req, res) => {
  res.render('gallery', {
    siteUrl: config.siteUrl,
    year: new Date().getFullYear(),
  });
});

router.get('/admissions', (req, res) => {
  res.render('admissions', {
    siteUrl: config.siteUrl,
    year: new Date().getFullYear(),
    admissions,
    bedAdmissions,
  });
});

router.get('/privacy', (req, res) => {
  res.render('privacy', {
    siteUrl: config.siteUrl,
    year: new Date().getFullYear(),
  });
});

router.get('/healthz', (req, res) => {
  res.json({ ok: true, service: 'eduvise-global', time: new Date().toISOString() });
});

router.post('/api/enquiries', enquiryLimiter, async (req, res) => {
  res.set('Cache-Control', 'no-store');

  if (!isSameOrigin(req)) {
    return res.status(403).json({ ok: false, message: 'Request rejected. Please reload the page and try again.' });
  }

  let enquiry;
  try {
    enquiry = normalize(req.body || {});
  } catch (error) {
    if (error.name === 'ZodError') {
      return res.status(400).json({ ok: false, message: formatZodError(error) });
    }
    throw error;
  }

  // Honeypot triggered: acknowledge without storing so bots do not retry.
  if (enquiry.spam) {
    return res.status(201).json({
      ok: true,
      id: null,
      whatsappUrl: null,
      message: 'Thank you. Your enquiry has been received.',
    });
  }

  const id = insertEnquiry(enquiry);
  const stored = getEnquiry(id);
  const whatsappUrl = buildWhatsAppUrl(enquiry.type, enquiry.payload);

  res.status(201).json({
    ok: true,
    id,
    whatsappUrl,
    message:
      'Thank you. Your enquiry has been received and our team will contact you soon.',
  });

  // Notifications must never delay or fail the visitor's submission.
  sendEnquiryNotification(stored).catch((error) => {
    console.error('[mail] Failed to send admin notification:', error.message);
  });
  sendAcknowledgement(stored, whatsappUrl).catch((error) => {
    console.error('[mail] Failed to send acknowledgement:', error.message);
  });
});

module.exports = router;
