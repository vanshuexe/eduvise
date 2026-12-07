# Eduvise Global — Website Developer Handover

## Project
- Brand: Eduvise Global — College & Career Experts
- Domain: `eduviseglobal.in` (registered separately at GoDaddy)
- Source version: **V21 — Study Material Registration**
- Main source: `index.html` (identical to the provided V21 HTML)
- This package contains the current website frontend source. Images and styles are embedded in the HTML; keep a backup of the original.

## How to preview
Open `index.html` in a browser. For local testing with a web server, from the extracted folder run `python -m http.server 8000` and open `http://localhost:8000`.

## Existing frontend features
- Responsive Eduvise Global landing website, blue/gold theme
- Founder profile, university partners, student success stories, event content
- Student admissions enquiry form
- University partnership enquiry form
- Class 12 Board study-material request form: name, phone, email, stream
- CUET study-material request form: name, phone, email, preferred course after Class 12
- Social and WhatsApp contact links

## Important: what is NOT implemented
- No secure server-side database or stored student enquiries
- No authenticated owner-only admin dashboard or two-factor authentication
- No automated email/WhatsApp notification backend
- No protected study-material library, PDF distribution, or download authorization
- Forms currently rely on client-side WhatsApp message workflows; confirm each form's behavior before launch
- No security audit, hosting deployment, production monitoring or backup system is included

## Developer launch checklist
1. Review source HTML/CSS/JavaScript and verify all sections, images, links and mobile behavior.
2. Verify official contact details, university information, student consent, social URLs and any placeholder links.
3. Choose a hosting platform and deploy a staging site first. Do not replace existing DNS records without checking whether email services depend on them.
4. Connect `eduviseglobal.in` and `www.eduviseglobal.in` to hosting; enable HTTPS and redirect to one canonical domain.
5. Implement secure backend for student, partnership, and study-material enquiries. Validate all inputs on server; add spam and rate-limit protections.
6. Implement authenticated owner-only dashboard with MFA and server-enforced access controls. Never put database credentials, secret keys or personal records in public HTML/JavaScript.
7. Create privacy notice, consent handling, data retention and deletion process appropriate for student data; avoid collecting unnecessary information.
8. Configure transactional notifications and backups; test restore and authorization.
9. Test every form, mobile navigation, accessibility, browser behavior, performance, SEO, and all outbound links.
10. Obtain owner approval before production launch. Hand over hosting, domain, database and admin credentials directly to the owner, never embedded in code.

## Domain / ownership
Domain is managed in the owner's GoDaddy account. Verify domain-contact KYC status before DNS changes. Do not transfer domain ownership to the developer; grant limited access where possible.

## Note
This handover is not a claim that the website is production-ready or secure for collecting personal data. The developer must complete the missing functionality and security checks.
