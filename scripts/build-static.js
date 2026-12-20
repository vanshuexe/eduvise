'use strict';

const fs = require('node:fs');
const path = require('node:path');
const ejs = require('ejs');
const { listPublicCatalog } = require('../src/catalog');
const { getSiteContent } = require('../src/cms');
const admissions = require('../src/admissions');
const bedAdmissions = require('../src/bed-admissions');

const projectRoot = path.resolve(__dirname, '..');
const viewsDirectory = path.join(projectRoot, 'views');
const outputDirectory = path.join(projectRoot, 'dist');
const productionDomain = process.env.VERCEL_PROJECT_PRODUCTION_URL;
const siteUrl = (
  process.env.SITE_URL ||
  (productionDomain ? `https://${productionDomain}` : 'https://eduviseglobal.in')
).replace(/\/+$/, '');
const cms = getSiteContent();
const locals = {
  siteUrl,
  year: new Date().getFullYear(),
  staticSite: true,
  catalogItems: listPublicCatalog(),
  cms,
};

async function build() {
  fs.cpSync(path.join(projectRoot, 'public'), outputDirectory, { recursive: true, force: true });

  const [homePage, privacyPage, galleryPage, admissionsPage] = await Promise.all([
    ejs.renderFile(path.join(viewsDirectory, 'index.ejs'), locals),
    ejs.renderFile(path.join(viewsDirectory, 'privacy.ejs'), locals),
    ejs.renderFile(path.join(viewsDirectory, 'gallery.ejs'), locals),
    ejs.renderFile(path.join(viewsDirectory, 'admissions.ejs'), locals),
  ]);

  fs.writeFileSync(path.join(outputDirectory, 'index.html'), homePage);
  fs.writeFileSync(path.join(outputDirectory, 'privacy.html'), privacyPage);
  fs.writeFileSync(path.join(outputDirectory, 'gallery.html'), galleryPage);
  fs.writeFileSync(path.join(outputDirectory, 'admissions.html'), admissionsPage);
  console.log('Static site built in dist/.');
}

build().catch((error) => {
  console.error('[build:static] Failed to generate the static site:', error);
  process.exitCode = 1;
});
