import { site } from '../data/site';

const { email } = site.contact;

const buildMailto = (recipient: string, subject: string, body: string) =>
  recipient
    ? `mailto:${recipient}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
    : undefined;

const returnFormBody = [
  'Hello DJ Phelix,',
  '',
  'I am returning a completed planning document for review.',
  '',
  'Name: ',
  'Event name or client: ',
  'Event date: ',
  'Venue: ',
  'Document attached: ',
  'Questions or changes that need attention: ',
  '',
  'I saved the completed PDF before attaching it. I have not included tax IDs, banking details, payment-card information, identification, or other sensitive records.'
].join('\r\n');

const w9RequestBody = [
  'Hello DJ Phelix,',
  '',
  'Please review my request for a W-9 for vendor setup.',
  '',
  'Requester name: ',
  'Venue / business name: ',
  'Business email: ',
  'Reason for requesting a W-9: ',
  'Event name and date (when applicable): ',
  'Submission deadline: ',
  '',
  'I understand that this request requires manual review and does not grant document access automatically.'
].join('\r\n');

const vendorInquiryBody = [
  'Hello DJ Phelix,',
  '',
  'I need help with vendor onboarding or event administration.',
  '',
  'Requester name: ',
  'Venue / business name: ',
  'Business email: ',
  'Event name and date: ',
  'Requirement: vendor registration / contract / purchase order / invoice / insurance requirement / other',
  'Deadline: ',
  'Portal or submission instructions: ',
  'Notes: ',
  '',
  'I will not include tax IDs, banking details, passwords, or other sensitive information in this email.'
].join('\r\n');

export const returnFormHref = buildMailto(email.operations, 'Completed planning form | DJ Phelix', returnFormBody);
export const w9RequestHref = buildMailto(email.billing, 'W-9 request | DJ Phelix', w9RequestBody);
export const vendorInquiryHref = buildMailto(email.business, 'Vendor onboarding inquiry | DJ Phelix', vendorInquiryBody);
