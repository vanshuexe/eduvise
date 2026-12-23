'use strict';

const admissionsList = require('./admissions');
const bedAdmissionsList = require('./bed-admissions');

const SECTION_META = [
  { key: 'site', page: 'Global', label: 'Header, Footer & Contact', path: '/' },
  { key: 'hero', page: 'Home', label: 'Hero & Slideshow', path: '/' },
  { key: 'services', page: 'Home', label: 'Services Cards', path: '/#services' },
  { key: 'about', page: 'Home', label: 'Founder / About', path: '/#about' },
  { key: 'universities', page: 'Home', label: 'University Browser', path: '/#university-partners' },
  { key: 'directory', page: 'Home', label: 'Opportunities & Filter', path: '/#directory' },
  { key: 'scholarships', page: 'Home', label: 'Global Scholarships', path: '/#scholarships' },
  { key: 'events', page: 'Home', label: 'Events & Hungary Gallery', path: '/#impact' },
  { key: 'students', page: 'Home', label: 'Student Success Stories', path: '/#student-success' },
  { key: 'study_materials', page: 'Home', label: 'Study Material Forms', path: '/#study-materials' },
  { key: 'enquiry', page: 'Home', label: 'Student Enquiry Form', path: '/#enquiry' },
  { key: 'location', page: 'Home', label: 'Office Location & Map', path: '/#visit-us' },
  { key: 'careers', page: 'Home', label: 'Careers & Application', path: '/#careers' },
  { key: 'partnerships', page: 'Home', label: 'University Partnerships', path: '/#partnerships' },
  { key: 'gallery', page: 'Gallery', label: 'Photo Albums & Images', path: '/gallery' },
  { key: 'admissions', page: 'Admissions', label: 'Admissions & B.Ed Lists', path: '/admissions' },
  { key: 'privacy', page: 'Privacy', label: 'Privacy Notice', path: '/privacy' },
];

const DEFAULT_CONTENT = {
  site: {
    visible: true,
    brandName: 'Eduvise',
    brandAccent: 'Global',
    brandFull: 'Eduvise Global',
    headerLogo: '/images/eduvise-footer-logo.png',
    footerLogo: '/images/eduvise-footer-logo.png',
    favicon: '/images/eduvise-logo.jpg',
    ogImage: '/images/event-group.jpg',
    homeTitle: 'Eduvise Global | Admissions, Scholarships & Study Material',
    homeDescription:
      'Eduvise Global helps students with college admissions, career guidance, scholarships, study-abroad planning and Class 12 / CUET study material.',
    whatsappNumber: '919394448338',
    whatsappDefaultText: 'Hello Eduvise Global, I would like admission guidance.',
    email: 'Eduvise.Career@gmail.com',
    phonePrimary: '+91 9394448338',
    phoneSecondary: '+91 9707612678',
    addressLine1: 'Nefa Gate, Main Tin Ali, Rowriah',
    addressLine2: 'Jorhat, Assam 785004',
    headerCtaLabel: 'Get guidance',
    headerCtaSub: 'Free guidance · No obligation',
    headerCtaHref: '/#enquiry',
    navLinks: [
      { label: 'Services', href: '/#services' },
      { label: 'Universities', href: '/#university-partners' },
      { label: 'Scholarships', href: '/#scholarships' },
      { label: 'Success Stories', href: '/#student-success' },
      { label: 'Study Material', href: '/#study-materials' },
    ],
    exploreLinks: [
      { label: 'Events', href: '/#impact' },
      { label: 'Gallery', href: '/gallery' },
      { label: 'Admissions by Us', href: '/admissions' },
      { label: 'About', href: '/#about' },
      { label: 'Careers', href: '/#careers' },
      { label: 'Partner With Us', href: '/#partnerships' },
      { label: 'Social', href: '/#social' },
    ],
    footerEyebrow: 'Stay connected',
    footerHeading: 'Follow the Eduvise journey',
    footerDescription:
      'Scholarship alerts, student stories, admission updates, campus news and career tips.',
    footerExploreLinks: [
      { label: 'Universities', href: '/#university-partners' },
      { label: 'Scholarships', href: '/#scholarships' },
      { label: 'Gallery', href: '/gallery' },
      { label: 'Success Stories', href: '/#student-success' },
      { label: 'Admissions by Us', href: '/admissions' },
      { label: 'Study Material', href: '/#study-materials' },
      { label: 'About Us', href: '/#about' },
    ],
    footerContactButton: 'Contact Us',
    footerCareerHeading: 'Career',
    footerCareerText: 'Join our team and grow with us.',
    footerCareerButton: 'View Opportunities',
    copyrightText: 'Eduvise Global. All rights reserved.',
    socials: [
      { platform: 'instagram', label: 'Eduvise Global on Instagram', url: 'https://www.instagram.com/eduvise.careers/' },
      { platform: 'facebook', label: 'Eduvise Global on Facebook', url: 'https://www.facebook.com/share/1D9aaEB1ar/' },
      {
        platform: 'whatsapp',
        label: 'Chat with Eduvise Global on WhatsApp',
        url: 'https://wa.me/919394448338?text=Hello%20Eduvise%20Global%2C%20I%20want%20to%20know%20more.',
      },
      { platform: 'youtube', label: 'Eduvise Global on YouTube', url: 'https://www.youtube.com/@EduviseGlobal' },
    ],
  },

  hero: {
    visible: true,
    eyebrow: 'Student guidance since 2019',
    titleLine1: 'From dreams',
    titleLine2Prefix: 'to',
    titleEmphasis: 'degrees.',
    description:
      'Compare universities, find scholarships and plan your applications with a personal adviser for study in India or abroad.',
    primaryCtaLabel: 'Get free guidance',
    primaryCtaHref: '#enquiry',
    secondaryCtaLabel: 'Chat on WhatsApp',
    secondaryCtaHref:
      'https://wa.me/919394448338?text=Hello%20Eduvise%20Global%2C%20I%20would%20like%20career%20guidance.',
    slides: [
      {
        src: '/images/event-registration.jpg',
        alt: 'Students registering at the Hungary Scholarship Awareness Seminar in Jorhat',
        label: '01 / 02 · Jorhat',
        caption: 'Hungary Scholarship Seminar',
        width: 1250,
        height: 832,
      },
      {
        src: '/images/student-counselling.jpg',
        alt: 'Two students talking with an Eduvise Global adviser across his desk',
        label: '02 / 02 · Guidance desk',
        caption: 'Student counselling session',
        width: 1280,
        height: 903,
      },
    ],
  },

  services: {
    visible: true,
    kicker: 'What we do',
    heading: 'Explore your next big opportunity',
    description:
      'Clear guidance at every step — from choosing a course to preparing your admission journey.',
    items: [
      {
        icon: 'building',
        title: 'Study in India',
        description:
          'Discover universities, degree programmes, admission routes and suitable scholarship opportunities.',
        linkLabel: 'Explore courses →',
        linkHref: '#directory',
      },
      {
        icon: 'globe',
        title: 'Study Abroad',
        description:
          'Learn about international study options, entry requirements and application guidance.',
        linkLabel: 'Plan your journey →',
        linkHref: '#directory',
      },
      {
        icon: 'award',
        title: 'Scholarship Guidance',
        description: 'Understand scholarship eligibility, documentation and application timelines.',
        linkLabel: 'Discover opportunities →',
        linkHref: '#directory',
      },
      {
        icon: 'compass',
        title: 'Career Counselling',
        description: 'Choose a path that matches your interests, strengths and long-term goals.',
        linkLabel: 'Speak to us →',
        linkHref: '#enquiry',
      },
      {
        icon: 'book',
        title: 'Course Selection',
        description: 'Explore engineering, medical, management, law, design and many other fields.',
        linkLabel: 'Select a course →',
        linkHref: '#directory',
      },
      {
        icon: 'checklist',
        title: 'Application Support',
        description: 'Get help understanding the admission process and planning your next steps.',
        linkLabel: 'Ask a question →',
        linkHref: '#enquiry',
      },
    ],
  },

  about: {
    visible: true,
    eyebrow: 'Meet the founder',
    name: 'Amar Balmiki',
    role: 'Founder, Eduvise Global',
    photo: '/images/founder-amar.png',
    photoAlt: 'Portrait of Amar Balmiki',
    paragraphs: [
      'Since 2019, Amar has worked in education to help students decide what to study and where it could take them.',
      'His aim for Eduvise Global is to make reliable advice on courses, careers and scholarships easier for students to find.',
    ],
    ctaLabel: 'Ask the guidance team',
    ctaHref: '#enquiry',
  },

  universities: {
    visible: true,
    eyebrow: 'University directory',
    heading: 'Find your university',
    description: 'Browse by country or select a university below to see its listing.',
    featuredHeading: 'Featured universities',
    countryHeading: 'Browse by country',
    emptyIndiaMessage:
      'Indian university listings are temporarily unavailable. Contact us for current admission guidance.',
    emptyOtherMessage: 'No universities match this search.',
    note: 'Course availability, entry requirements and fees vary by institution. Contact our team for current details.',
  },

  directory: {
    visible: true,
    kicker: 'Opportunities',
    headingLine1: 'Find a university',
    headingLine2: 'or scholarship',
    description: 'Choose where you want to study, then narrow the list to fit your plans.',
    guidesTitle: 'International scholarships',
    guidesDescription:
      'Choose a country to compare funding, study levels, eligibility and application requirements.',
    summaryLabel: 'View universities & scholarships',
    guideCountries: [
      { country: 'Germany', code: 'de', label: 'Germany' },
      { country: 'Italy', code: 'it', label: 'Italy' },
      { country: 'Hungary', code: 'hu', label: 'Hungary' },
      { country: 'United Kingdom', code: 'gb', label: 'UK' },
    ],
  },

  scholarships: {
    visible: true,
    eyebrowLeft: 'Study abroad',
    eyebrowRight: 'Scholarships & application support',
    headingLine1: 'Global scholarships.',
    headingLine2: 'Personal guidance.',
    description:
      'Explore funding options across countries. We help you understand the awards, compare your options and prepare your application.',
    destinations: [
      { name: 'Germany', code: 'de' },
      { name: 'Italy', code: 'it' },
      { name: 'Hungary', code: 'hu' },
      { name: 'UK', code: 'gb' },
    ],
    moreLabel: 'And other destinations',
    primaryCtaLabel: 'Explore scholarships',
    primaryCtaHref: '#directory',
    secondaryCtaLabel: 'Talk to an adviser',
    secondaryCtaHref: '#enquiry',
    supportHeadingLine1: 'From choosing an award',
    supportHeadingLine2: 'to preparing your application.',
    steps: [
      {
        number: '01',
        title: 'Find the right funding',
        description: 'Compare government awards, university scholarships and tuition waivers.',
      },
      {
        number: '02',
        title: 'Check your eligibility',
        description: 'Understand the academic, nationality and financial criteria for each award.',
      },
      {
        number: '03',
        title: 'Plan the application',
        description: 'Organise deadlines, transcripts, references and other required documents.',
      },
      {
        number: '04',
        title: 'Know what’s covered',
        description: 'Review tuition support, living allowances, renewal rules and remaining costs.',
      },
    ],
    note: 'Award availability, funding and eligibility depend on the country, institution and programme. Selection is determined by the scholarship provider.',
  },

  events: {
    visible: true,
    kicker: 'Events & Achievements',
    heading: 'Moments that inspire futures',
    description: 'Explore highlights from Eduvise Global’s education and scholarship events.',
    cards: [
      {
        featured: true,
        tag: 'Featured event · By Amar Balmiki',
        title: 'Biggest Career Counselling of Northeast',
        description:
          'Highlights from one of the region’s largest career guidance events, led by Amar Balmiki.',
        linkLabel: 'View all 7 photographs →',
        href: '/gallery#northeast-career-counselling',
        ariaLabel: 'View the biggest career counselling event of Northeast India photo gallery',
        image: '/images/gallery/northeast-career-counselling/northeast-counselling-01.jpg',
        alt: 'Biggest career counselling event of Northeast India led by Amar Balmiki',
      },
      {
        featured: false,
        tag: '11 October 2026 · Jorhat',
        title: 'Hungary Scholarship Awareness Seminar',
        description:
          'Explore memorable moments, guests and student interactions from our scholarship awareness event.',
        linkLabel: 'View all 9 photographs →',
        href: '#hungary-event',
        ariaLabel: 'View Hungary Scholarship Awareness Seminar photo gallery',
        image: '/images/event-group.jpg',
        alt: 'Hungary Scholarship Awareness Seminar group photograph',
      },
      {
        featured: false,
        tag: 'Career counselling · Jorhat',
        title: 'Air Force School Career Counselling',
        description:
          'Highlights from our career guidance sessions with students at Air Force School, Jorhat.',
        linkLabel: 'View all 8 photographs →',
        href: '/gallery#air-force-gallery',
        ariaLabel: 'View Air Force School career counselling photo gallery',
        image: '/images/gallery/air-force-school/career-counselling-01.jpg',
        alt: 'Career counselling session at Air Force School',
      },
      {
        featured: false,
        tag: 'Career counselling · Jorhat',
        title: 'Army School Career Counselling',
        description:
          'Career guidance and student interactions from our session at Army School, Jorhat.',
        linkLabel: 'View all 7 photographs →',
        href: '/gallery#army-school-gallery',
        ariaLabel: 'View Army School career counselling photo gallery',
        image: '/images/gallery/army-school/army-counselling-01.jpg',
        alt: 'Career counselling session at Army School',
      },
      {
        featured: false,
        tag: 'Career counselling · Namrup',
        title: 'KV Namrup Career Counselling',
        description:
          'Classroom discussion and group moments with students at Kendriya Vidyalaya Namrup, Assam.',
        linkLabel: 'View all 3 photographs →',
        href: '/gallery#kv-namrup-gallery',
        ariaLabel: 'View KV Namrup career counselling photo gallery',
        image: '/images/gallery/kv-namrup/kv-namrup-01.jpg',
        alt: 'Students and counsellor outside Kendriya Vidyalaya Namrup',
      },
      {
        featured: false,
        tag: 'School visit · Barpeta, Assam',
        title: 'Navodaya Vidyalaya, Barpeta',
        description:
          'Student discussions and moments from our visit to Jawahar Navodaya Vidyalaya.',
        linkLabel: 'View all 5 photographs →',
        href: '/gallery#navodaya-barpeta-gallery',
        ariaLabel: 'View Jawahar Navodaya Vidyalaya Barpeta photo gallery',
        image: '/images/gallery/navodaya-barpeta/navodaya-02.jpg',
        alt: 'Student discussion at Jawahar Navodaya Vidyalaya Barpeta',
      },
    ],
    hungaryVisible: true,
    hungaryBackLabel: '← Back to Events & Achievements',
    hungaryKicker: 'Actual Eduvise Global event • 11 October 2026',
    hungaryTitleLine1: 'Hungary Scholarship',
    hungaryTitleEmphasis: 'Awareness Seminar',
    hungaryDescription:
      'Jorhat, Assam · A look back at our scholarship awareness event, featuring student discussions, speaker sessions, guest felicitation and community participation.',
    hungaryCtaLabel: 'Enquire about Hungary ↗',
    hungaryCtaHref:
      'https://wa.me/919394448338?text=Hello%20Eduvise%20Global%2C%20I%20would%20like%20guidance%20on%20studying%20in%20Hungary.',
    hungaryPhotosCtaLabel: 'Explore event photos ↓',
    hungaryFeatureImage: '/images/event-group.jpg',
    hungaryFeatureAlt: 'Group photograph from the Hungary scholarship seminar',
    hungaryFeatureBadge: 'REAL EVENT • JORHAT 2026',
    hungaryIntroKicker: 'Event moments',
    hungaryIntroHeading: 'Inside the seminar',
    hungaryIntroDescription:
      'Explore nine authentic photographs from the event. Tap any photograph to view it larger.',
    hungaryEndTitle: 'More moments coming soon',
    hungaryEndText:
      'Student feedback videos and additional event highlights can be added here after they are supplied and approved for publication.',
    hungaryCategories: [
      { key: 'All', label: 'All Photos' },
      { key: 'Group Photos', label: 'Group Photos' },
      { key: 'Student Interactions', label: 'Student Interactions' },
      { key: 'Ceremony', label: 'Felicitation' },
      { key: 'Seminar Highlights', label: 'Speaker Sessions' },
    ],
    hungaryPhotos: [
      { src: '/images/event-group.jpg', caption: 'Seminar group photograph', category: 'Group Photos' },
      { src: '/images/event-guests.jpg', caption: 'Guests and organising team', category: 'Group Photos' },
      { src: '/images/event-welcome.jpg', caption: 'Guest welcome and felicitation', category: 'Ceremony' },
      { src: '/images/event-felicitation.jpg', caption: 'Ceremonial felicitation', category: 'Ceremony' },
      { src: '/images/event-recognition.jpg', caption: 'Recognition moment', category: 'Ceremony' },
      { src: '/images/event-registration.jpg', caption: 'Student registration and enquiries', category: 'Student Interactions' },
      { src: '/images/event-qa.jpg', caption: 'Student question and answer session', category: 'Student Interactions' },
      { src: '/images/event-discussion.jpg', caption: 'Students engaging in discussion', category: 'Student Interactions' },
      { src: '/images/event-speaker.jpg', caption: 'Speaker addressing attendees', category: 'Seminar Highlights' },
    ],
  },

  students: {
    visible: true,
    kicker: 'Student stories',
    year: '2026',
    headingLine1: 'Our students.',
    headingEmphasis: 'Moving forward.',
    description: 'Real students, real next steps. Meet the people behind these university journeys.',
    moreLabel: 'More student journeys',
    moreLinkLabel: 'See admissions by us →',
    moreLinkHref: '/admissions',
    profiles: [
      {
        name: 'Yash Raj',
        detail: 'Hotel Management · Parul University',
        highlight: '50% scholarship secured',
        image: '/images/student-yash.jpg',
        alt: 'Yash Raj',
        videoUrl: '',
      },
      {
        name: 'Mehak',
        detail: 'B.Sc. Radiology · Parul University',
        highlight: '',
        image: '/images/student-mehak-cropped.jpg',
        alt: 'Mehak',
        videoUrl: '',
      },
      {
        name: 'Raag',
        detail: 'B.Tech · Parul University',
        highlight: '',
        image: '/images/student-raag.jpg',
        alt: 'Raag',
        videoUrl: 'https://www.instagram.com/reel/DN7dv3bAT18/?dlrf=MWlsb3lzNG0zZTJ2dg==',
      },
      {
        name: 'Shivan',
        detail: 'M.Sc. Radiology · Parul University',
        highlight: '',
        image: '/images/student-shivan.jpg',
        alt: 'Shivan',
        videoUrl: '',
      },
    ],
  },

  study_materials: {
    visible: true,
    kicker: 'EDUVISE LEARNING RESOURCES',
    heading: 'Class 12 Board & CUET Study Material',
    description:
      'Preparing for your board examinations or CUET? Register your interest in study material and our team will guide you on available resources.',
    boardTabLabel: 'Class 12 Board Exam',
    boardTitle: 'Class 12 Board Study Material',
    boardDescription: 'Enter your details and choose your stream to request study material.',
    boardStreams: ['Science', 'Commerce', 'Arts / Humanities'],
    boardConsent:
      'I agree to share my details with Eduvise Global to receive information about study materials and related educational support.',
    boardSubmitLabel: 'Request Board Study Material',
    boardNotice:
      'Your request is sent securely to Eduvise Global. Our team will contact you about available study material.',
    cuetTabLabel: 'CUET Exam',
    cuetTitle: 'CUET Exam Study Material',
    cuetDescription:
      'Tell us which course you plan to study after Class 12 so we can understand your CUET preparation needs.',
    cuetConsent:
      'I agree to share my details with Eduvise Global to receive information about study materials and related educational support.',
    cuetSubmitLabel: 'Request CUET Study Material',
    cuetNotice:
      'Your request is sent securely to Eduvise Global. Our team will contact you about available study material.',
  },

  enquiry: {
    visible: true,
    kicker: "Let's talk",
    heading: 'Tell us about your dream course.',
    intro:
      'Choose your preferred course and share your question. Our team will review your enquiry and contact you directly.',
    replyNote: 'We usually reply within one working day.',
    formTitle: 'Student Enquiry Form',
    formDescription: 'Choose your preferred course below and our team will get back to you.',
    courses: [
      'MBBS / Medical',
      'B.Tech / Engineering',
      'BBA',
      'MBA',
      'BCA',
      'MCA',
      'B.Sc',
      'M.Sc',
      'BA / Humanities',
      'B.Com / Commerce',
      'Law (LLB / BA LLB)',
      'Design (B.Des)',
      'Pharmacy',
      'Nursing',
      'B.Ed / D.El.Ed',
      'Hotel Management',
      'Other / Not decided',
    ],
    destinations: ['Study in India', 'Study Abroad', 'Hungary Scholarship', 'Not decided yet'],
    qualifications: [
      'Class 10',
      'Class 11',
      'Class 12',
      'Class 12 completed',
      'Undergraduate',
      'Graduate',
      'Other',
    ],
    consentLabel: 'I agree to be contacted by Eduvise Global about my enquiry.',
    submitLabel: 'Send enquiry',
    finePrint:
      'Your details are sent securely to Eduvise Global and used only to respond to this enquiry. You can ask us to delete them at any time.',
  },

  location: {
    visible: true,
    headingLeft: 'Visit our office',
    headingRight: 'Jorhat, Assam',
    badge: 'Live location on Google Maps',
    titleLine1: 'Visit Eduvise',
    titleLine2: 'Global.',
    intro:
      'Meet our team in Jorhat for one-to-one guidance on courses, admissions and scholarships.',
    addressLine1: 'Nefa Gate, Main Tin Ali, Rowriah',
    addressLine2: 'Jorhat, Assam 785004',
    phone: '+91 93944 48338',
    phoneHref: '+919394448338',
    phoneSecondary: '+91 97076 12678',
    phoneSecondaryHref: '+919707612678',
    directionsUrl:
      'https://www.google.com/maps/dir/?api=1&destination=Eduvise%20Global%20-%20College%20%26%20Career%20Experts%2C%20Nefa%20Gate%2C%20Main%20Tin%20Ali%2C%20Rowriah%2C%20Jorhat%2C%20Assam%20785004',
    directionsLabel: 'Get directions',
    liveUrl: 'https://share.google/1nc0tMIMVplSDfTTK',
    liveLabel: 'Open live location',
    mapEmbedUrl:
      'https://www.google.com/maps?q=Eduvise%20Global%20-%20College%20%26%20Career%20Experts%2C%20Nefa%20Gate%2C%20Main%20Tin%20Ali%2C%20Rowriah%2C%20Jorhat%2C%20Assam%20785004&output=embed',
    captionTitle: 'Eduvise Global',
    captionPlace: 'Nefa Gate · Rowriah, Jorhat',
    captionLinkLabel: 'View on Google Maps',
    reviewsLabel: 'Read reviews on Google',
  },

  careers: {
    visible: true,
    kicker: 'Grow with Eduvise Global',
    heading: 'Careers & Opportunities',
    description:
      'Discover opportunities to join our team or explore career guidance and placement support for students.',
    teamTitle: 'Join Our Team',
    teamDescription:
      'We welcome passionate professionals who want to help students shape their futures.',
    teamTags: [
      'Admission Counselling',
      'Educational Content',
      'Marketing & Outreach',
      'Internships',
    ],
    teamNote:
      'Roles listed are areas of interest, not confirmed vacancies. You may submit a general expression of interest.',
    teamCtaLabel: 'Express Interest',
    studentTitle: 'Student Career & Placement Support',
    studentDescription:
      'Looking for the right next step? Connect with us about career pathways, internships, employability and placement guidance.',
    studentTags: ['Career Guidance', 'Internships', 'Placement Support'],
    studentNote:
      'Opportunities are subject to availability and eligibility. Placement is not guaranteed.',
    studentCtaLabel: 'Enquire Now',
    formKicker: 'Work with us',
    formTitle: 'Send Your Profile',
    formDescription:
      'Interested in joining Eduvise Global? Fill in the details below and our team will review your profile.',
    roles: [
      'Admission Counselling',
      'Educational Content Creation',
      'Marketing & Outreach',
      'Internship',
      'Other / General Application',
    ],
    experienceOptions: ['Fresher', '1–3 years', 'More than 3 years'],
    consentLabel: 'I agree to share these details with Eduvise Global for recruitment enquiries.',
    submitLabel: 'Submit Application',
    formNote:
      'Your application is sent securely to our team. We may contact you if a suitable opportunity becomes available. Please email your CV to Eduvise.Career@gmail.com after submitting.',
  },

  partnerships: {
    visible: true,
    eyebrow: 'INSTITUTIONAL COLLABORATIONS',
    heading: 'Partner With Eduvise Global',
    description:
      "Let's build educational partnerships together. We welcome universities, colleges and educational institutions seeking student recruitment, admission outreach, career counselling initiatives and collaborative educational events across Northeast India.",
    perks: [
      'University admission partnerships & MoUs',
      'Student recruitment & regional outreach',
      'Career counselling sessions & educational events',
    ],
    formTitle: 'University Partnership Enquiry',
    collaborationTypes: [
      'Admission Partnership / MoU',
      'Student Recruitment',
      'Career Counselling & Educational Events',
      'Other Collaboration',
    ],
    consentLabel: 'I agree to be contacted by Eduvise Global about this partnership enquiry.',
    submitLabel: 'Send Partnership Enquiry',
    formNote:
      'Your details are sent securely to Eduvise Global. Our team will respond to the official contact address provided.',
  },

  gallery: {
    visible: true,
    pageTitle: 'Career Counselling Gallery | Eduvise Global',
    metaDescription:
      'Photographs from Eduvise Global’s school sessions at Jawahar Navodaya Vidyalaya Barpeta, KV Namrup, Air Force School and Army School, and our Northeast India career counselling event.',
    ogImage: '/images/gallery/northeast-career-counselling/northeast-counselling-01.jpg',
    backLabel: '← Events & achievements',
    backHref: '/#impact',
    kicker: 'Gallery',
    heading: 'Career counselling across Northeast India',
    lede: 'Photographs from our visits to Navodaya Vidyalaya, KV Namrup, Air Force School and Army School, and the biggest career counselling event of Northeast India.',
    albums: [
      {
        id: 'northeast-career-counselling',
        gridId: 'northeast-photos',
        school: 'Northeast India',
        indexMeta: '7 photographs · By Amar Balmiki',
        kicker: 'Featured event · Led by Amar Balmiki',
        heading: 'The biggest career counselling in Northeast India',
        variant: false,
        intro:
          'A landmark session led by Amar Balmiki, bringing students, parents and educators together for one of the region’s largest career guidance events.',
        place: 'Northeast India',
        album: 'Biggest Career Counselling of Northeast',
        photos: [
          { src: '/images/gallery/northeast-career-counselling/northeast-counselling-01.jpg', width: 1280, height: 851, alt: 'Biggest career counselling event of Northeast India led by Amar Balmiki' },
          { src: '/images/gallery/northeast-career-counselling/northeast-counselling-02.jpg', width: 1280, height: 851, alt: 'Students at the Northeast career counselling event' },
          { src: '/images/gallery/northeast-career-counselling/northeast-counselling-03.jpg', width: 1280, height: 851, alt: 'Career counselling session led by Amar Balmiki' },
          { src: '/images/gallery/northeast-career-counselling/northeast-counselling-04.jpg', width: 1280, height: 851, alt: 'Audience at the biggest career counselling event of Northeast India' },
          { src: '/images/gallery/northeast-career-counselling/northeast-counselling-05.jpg', width: 1280, height: 851, alt: 'Career guidance discussion at the Northeast counselling event' },
          { src: '/images/gallery/northeast-career-counselling/northeast-counselling-06.jpg', width: 1280, height: 851, alt: 'Guests and students at the Northeast career counselling event' },
          { src: '/images/gallery/northeast-career-counselling/northeast-counselling-07.jpg', width: 1280, height: 851, alt: 'Highlights from the Northeast career counselling event' },
        ],
      },
      {
        id: 'air-force-gallery',
        gridId: 'afg-photos',
        school: 'Air Force School',
        indexMeta: '8 photographs · Jorhat, Assam',
        kicker: 'Air Force School · Jorhat, Assam',
        heading: 'Career counselling at Air Force School',
        variant: true,
        intro:
          'A look inside our career guidance sessions with students at Air Force School, Jorhat — exploring course options, career pathways and the next step after school.',
        place: 'Jorhat, Assam',
        album: 'Air Force School Career Counselling',
        photos: [
          { src: '/images/gallery/air-force-school/career-counselling-01.jpg', width: 1280, height: 960, alt: 'Career counselling session at Air Force School' },
          { src: '/images/gallery/air-force-school/career-counselling-02.jpg', width: 1280, height: 960, alt: 'Students attending the career counselling session' },
          { src: '/images/gallery/air-force-school/career-counselling-03.jpg', width: 960, height: 1280, alt: 'Career guidance discussion at Air Force School' },
          { src: '/images/gallery/air-force-school/career-counselling-04.jpg', width: 1280, height: 960, alt: 'Students at the Air Force School counselling event' },
          { src: '/images/gallery/air-force-school/career-counselling-05.jpg', width: 1280, height: 960, alt: 'Career pathways guidance session' },
          { src: '/images/gallery/air-force-school/career-counselling-06.jpg', width: 1280, height: 960, alt: 'Student interaction during the counselling session' },
          { src: '/images/gallery/air-force-school/career-counselling-07.jpg', width: 1280, height: 960, alt: 'Group discussion at the career counselling session' },
          { src: '/images/gallery/air-force-school/career-counselling-08.jpg', width: 1280, height: 960, alt: 'Audience at the Air Force School career counselling session' },
        ],
      },
      {
        id: 'army-school-gallery',
        gridId: 'army-photos',
        school: 'Army School',
        indexMeta: '7 photographs · Jorhat, Assam',
        kicker: 'Army School · Jorhat, Assam',
        heading: 'Career counselling at Army School',
        variant: false,
        intro:
          'Career guidance and student interactions from our session at Army School, Jorhat — helping students understand course choices, career pathways and the next step after school.',
        place: 'Jorhat, Assam',
        album: 'Army School Career Counselling',
        photos: [
          { src: '/images/gallery/army-school/army-counselling-01.jpg', width: 1280, height: 960, alt: 'Career counselling session at Army School' },
          { src: '/images/gallery/army-school/army-counselling-02.jpg', width: 1280, height: 960, alt: 'Students attending the Army School counselling session' },
          { src: '/images/gallery/army-school/army-counselling-03.jpg', width: 1280, height: 960, alt: 'Career guidance discussion at Army School' },
          { src: '/images/gallery/army-school/army-counselling-04.jpg', width: 1280, height: 960, alt: 'Students at the Army School counselling event' },
          { src: '/images/gallery/army-school/army-counselling-05.jpg', width: 1280, height: 960, alt: 'Career pathways guidance for students' },
          { src: '/images/gallery/army-school/army-counselling-06.jpg', width: 960, height: 1280, alt: 'Student interaction during the counselling session' },
          { src: '/images/gallery/army-school/army-counselling-07.jpg', width: 1280, height: 960, alt: 'Audience at the Army School career counselling session' },
        ],
      },
      {
        id: 'kv-namrup-gallery',
        gridId: 'kv-namrup-photos',
        school: 'KV Namrup',
        indexMeta: '3 photographs · Namrup, Assam',
        kicker: 'Kendriya Vidyalaya Namrup · Assam',
        heading: 'Career counselling at KV Namrup',
        variant: true,
        intro:
          'A career guidance session with students at Kendriya Vidyalaya Namrup. These photographs capture the discussion in the classroom and the students together at school.',
        place: 'Namrup, Assam',
        album: 'KV Namrup Career Counselling',
        photos: [
          { src: '/images/gallery/kv-namrup/kv-namrup-01.jpg', width: 960, height: 720, alt: 'Students and counsellor outside Kendriya Vidyalaya Namrup' },
          { src: '/images/gallery/kv-namrup/kv-namrup-02.jpg', width: 1600, height: 1200, alt: 'Group photograph from the KV Namrup career counselling session' },
          { src: '/images/gallery/kv-namrup/kv-namrup-03.jpg', width: 2048, height: 1152, alt: 'Career counselling discussion with students in a KV Namrup classroom' },
        ],
      },
      {
        id: 'navodaya-barpeta-gallery',
        gridId: 'navodaya-barpeta-photos',
        school: 'Navodaya Vidyalaya',
        indexMeta: '5 photographs · Barpeta, Assam',
        kicker: 'Jawahar Navodaya Vidyalaya · Barpeta, Assam',
        heading: 'With students at Navodaya Vidyalaya',
        variant: false,
        intro:
          'A look at our visit to Jawahar Navodaya Vidyalaya in Barpeta — from the student discussion and group photograph to moments around the school.',
        place: 'Barpeta, Assam',
        album: 'Navodaya Vidyalaya Barpeta',
        photos: [
          { src: '/images/gallery/navodaya-barpeta/navodaya-01.jpg', width: 1600, height: 1200, alt: 'Eduvise Global representative outside Jawahar Navodaya Vidyalaya Barpeta' },
          { src: '/images/gallery/navodaya-barpeta/navodaya-02.jpg', width: 1280, height: 960, alt: 'Student discussion at Jawahar Navodaya Vidyalaya Barpeta' },
          { src: '/images/gallery/navodaya-barpeta/navodaya-03.jpg', width: 1200, height: 1600, alt: 'At the entrance to Jawahar Navodaya Vidyalaya Barpeta' },
          { src: '/images/gallery/navodaya-barpeta/navodaya-04.jpg', width: 1600, height: 1200, alt: 'Group photograph with students at Jawahar Navodaya Vidyalaya Barpeta' },
          { src: '/images/gallery/navodaya-barpeta/navodaya-05.jpg', width: 1600, height: 715, alt: 'Speaker addressing students during the Navodaya Vidyalaya visit' },
        ],
      },
    ],
  },

  admissions: {
    visible: true,
    pageTitle: 'Admissions by Us | Eduvise Global',
    metaDescription:
      'Students supported by Eduvise Global in their admissions journey and the courses they chose.',
    backLabel: '← Student stories',
    backHref: '/#student-success',
    kicker: 'Student journeys',
    heading: 'Admissions by us.',
    intro: 'Meet the students we have supported and the courses they chose.',
    listHeading: 'All students',
    ctaPrompt: 'Thinking about your own next step?',
    ctaLinkLabel: 'Talk to an adviser →',
    ctaLinkHref: '/#enquiry',
    whatsappLabel: 'Chat on WhatsApp ↗',
    whatsappHref:
      'https://wa.me/919394448338?text=Hello%20Eduvise%20Global%2C%20I%20would%20like%20admission%20guidance.',
    students: [
      ...admissionsList.map((item) => ({ name: item.name, course: item.course, photo: '' })),
      ...bedAdmissionsList.map((item) => ({ name: item.name, course: `B.Ed · ${item.subject}`, photo: '' })),
    ],
  },

  privacy: {
    visible: true,
    pageTitle: 'Privacy Notice | Eduvise Global',
    metaDescription:
      'How Eduvise Global collects, uses, stores and protects the information you submit through this website.',
    kicker: 'Your information',
    heading: 'Privacy Notice',
    intro:
      'Eduvise Global (“we”, “us”) provides college admissions, career guidance, scholarship support and study-material registration for students. This notice explains what we collect through this website, why we collect it, and the choices you have.',
    calloutTitle: 'In short:',
    calloutText:
      'we collect only the details you type into an enquiry form, use them to respond to you, store them securely, and never sell them. You can ask us to correct or delete your information at any time.',
    backLabel: '← Back to the website',
    sections: [
      {
        heading: '1. Information we collect',
        paragraphs: [
          'Depending on the form you use, we may collect:',
          'We also record the time an enquiry was submitted and a reference number. We do not use advertising or analytics cookies on the public website.',
        ],
        bullets: [
          'Student enquiries: name, phone/WhatsApp number, email address, preferred course, study preference, current qualification, city/state and your question.',
          'Study-material requests: name, phone number, email address, Class 12 stream or preferred course after Class 12, and the exam you are preparing for.',
          'University partnership enquiries: institution name, contact person, designation, official email, phone number, collaboration type and proposal.',
          'Career applications: name, email, phone, area of interest, qualification, experience and a short description about you.',
        ],
      },
      {
        heading: '2. Why we use it',
        paragraphs: [],
        bullets: [
          'To respond to your enquiry and provide the guidance or resources you asked for.',
          'To contact you about admissions, scholarships, study material, partnerships or recruitment where relevant to your request.',
          'To keep a record of enquiries so our team can follow up and improve our service.',
          'To protect the website against spam, abuse and unauthorised access.',
        ],
      },
      {
        heading: '3. Consent and students under 18',
        paragraphs: [
          'We ask you to tick a consent statement before submitting a form. You may withdraw consent at any time by contacting us, and we will stop using your information for follow-up unless we are required to keep it by law.',
          'If you are under 18, please use these forms with the knowledge and consent of a parent or guardian.',
        ],
        bullets: [],
      },
      {
        heading: '4. How we store and protect it',
        paragraphs: [
          'Enquiries are stored in a restricted database on our hosting provider. Access is limited to authorised Eduvise Global staff through a Supabase-authenticated admin panel. Data is transmitted over HTTPS in production. We apply rate limiting and server-side validation to reduce spam and abuse.',
          'No method of transmission or storage is completely secure. If you believe your information has been compromised, contact us immediately.',
        ],
        bullets: [],
      },
      {
        heading: '5. Sharing',
        paragraphs: [
          'We do not sell your personal information. We may share it with:',
          'If you choose to continue a conversation on WhatsApp, that conversation is also governed by WhatsApp’s own privacy policy.',
        ],
        bullets: [
          'Service providers who host the website, store the database or send email on our behalf, under appropriate confidentiality obligations.',
          'Universities or partner institutions only where this is necessary to process an admission or partnership request you have made, and only with your knowledge.',
          'Authorities where required by applicable law or to protect legal rights.',
        ],
      },
      {
        heading: '6. Retention',
        paragraphs: [
          'We keep enquiry records for up to 24 months after the last contact, unless a longer period is required for an active admission, partnership or legal obligation. After that, records are deleted or anonymised. You can request earlier deletion.',
        ],
        bullets: [],
      },
      {
        heading: '7. Your rights',
        paragraphs: [
          'You can ask us to:',
          'To make a request, email Eduvise.Career@gmail.com or call +91 9394448338 or +91 9707612678. Please include enough detail for us to identify your enquiry. We aim to respond within a reasonable period.',
        ],
        bullets: [
          'confirm what information we hold about you;',
          'correct inaccurate details;',
          'delete your information, subject to legal requirements;',
          'withdraw consent or ask us to stop contacting you.',
        ],
      },
      {
        heading: '8. Cookies',
        paragraphs: [
          'The public website does not set advertising or analytics cookies. The admin panel uses essential HttpOnly cookies scoped to /admin only after sign-in to keep the administrator session secure.',
        ],
        bullets: [],
      },
      {
        heading: '9. Changes to this notice',
        paragraphs: [
          'We may update this notice as our services or legal obligations change. The latest version will always be published on this page with the updated date.',
        ],
        bullets: [],
      },
      {
        heading: '10. Contact',
        paragraphs: [
          'Eduvise Global · College & Career Experts',
          'Nefa Gate, Main Tin Ali, Rowriah, Jorhat, Assam 785004',
          'Email: Eduvise.Career@gmail.com',
          'Phone: +91 9394448338, +91 9707612678',
        ],
        bullets: [],
      },
    ],
  },
};

module.exports = { SECTION_META, DEFAULT_CONTENT };
