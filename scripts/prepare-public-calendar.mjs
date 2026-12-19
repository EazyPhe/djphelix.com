import { createReadStream } from 'node:fs';
import { mkdir, readdir, readFile, rename, stat, unlink, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { dirname } from 'node:path';
import { FEED_PATH, httpsLink, isFreshFeed, parsePublicCalendarFeed, publicEventThumbnail, publicHttpsLink, publicVenueAddress } from '../src/lib/publicCalendarFeed.ts';
import { readApprovedCalendarImages } from './public-calendar-images.mjs';

const maxBytes = 512 * 1024;
const destination = 'dist' + FEED_PATH;
const imageDirectory = 'dist/data/event-images';
const feedFields = ['schemaVersion', 'timezone', 'generatedAt', 'startDate', 'endDate', 'availabilitySource', 'publicEvents', 'busyDates'];
const eventFields = ['id', 'title', 'start', 'end', 'venue', 'venueAddress', 'venueUrl', 'thumbnail', 'url'];
const busyFields = ['date', 'status'];

class FeedError extends Error {}

function hasOnlyFields(value, fields) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    && Object.keys(value).every((key) => fields.includes(key));
}

function boundedText(value, maxLength) {
  return typeof value === 'string' && value.trim() !== '' && value.length <= maxLength
    && !/[\p{Cc}\p{Bidi_Control}]/u.test(value);
}

function checkSnapshot(value) {
  if (!hasOnlyFields(value, feedFields) || !Array.isArray(value.publicEvents) || !Array.isArray(value.busyDates)
    || value.busyDates.some((entry) => !hasOnlyFields(entry, busyFields))
    || value.publicEvents.some((entry) => !hasOnlyFields(entry, eventFields)
      || !boundedText(entry.id, 128) || !boundedText(entry.title, 200)
      || (entry.venue !== undefined && !boundedText(entry.venue, 200))
      || (entry.venueAddress !== undefined && !publicVenueAddress(entry.venueAddress))
      || (entry.venueUrl !== undefined && !publicHttpsLink(entry.venueUrl))
      || (entry.thumbnail !== undefined && !publicEventThumbnail(entry.thumbnail))
      || (entry.url !== undefined && !publicHttpsLink(entry.url)))) {
    throw new FeedError('Calendar snapshot has an unapproved field or invalid public listing.');
  }

  const parsed = parsePublicCalendarFeed(value);
  if (!parsed) throw new FeedError('Calendar snapshot does not match the public calendar schema.');
  if (!isFreshFeed(parsed, Date.now())) throw new FeedError('Calendar snapshot is stale or dated too far ahead.');
}

async function fetchSnapshot() {
  const token = process.env.DJ_PUBLIC_CALENDAR_FEED_TOKEN?.trim();
  const link = httpsLink(process.env.DJ_PUBLIC_CALENDAR_FEED_URL);
  if (!link) throw new FeedError('Set DJ_PUBLIC_CALENDAR_FEED_URL to an HTTPS read URL.');
  const url = new URL(link);
  if (url.hash || (!token && !url.search)) {
    throw new FeedError('Use a bearer token or a signed HTTPS read URL without a fragment.');
  }

  const headers = { accept: 'application/json' };
  if (token) headers.authorization = 'Bearer ' + token;

  let response;
  try {
    response = await fetch(url, {
      headers, signal: AbortSignal.timeout(15_000), redirect: 'error', credentials: 'omit', cache: 'no-store'
    });
  } catch {
    throw new FeedError('Calendar snapshot fetch failed or timed out.');
  }

  if (response.status !== 200 || !response.body
    || !/^application\/json(?:\s*;|$)/i.test(response.headers.get('content-type') ?? '')) {
    await response.body?.cancel().catch(() => {});
    throw new FeedError('Calendar source did not return HTTP 200 with an application/json body.');
  }
  return response.body;
}

async function readSnapshot(stream) {
  const chunks = [];
  let size = 0;
  try {
    for await (const chunk of stream) {
      size += chunk.byteLength;
      if (size > maxBytes) throw new FeedError('Calendar snapshot exceeds the 512 KiB limit.');
      chunks.push(chunk);
    }
  } catch (error) {
    if (error instanceof FeedError) throw error;
    throw new FeedError('Could not read the calendar snapshot.');
  }

  try {
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)));
  } catch {
    throw new FeedError('Calendar snapshot is not valid UTF-8 JSON.');
  }
}

async function installImages(images) {
  const expected = new Map(images.map(({ basename, bytes }) => [basename, bytes]));
  if (expected.size) await mkdir(imageDirectory, { recursive: true });
  const listing = await readdir(imageDirectory, { withFileTypes: true }).catch((error) => {
    if (error.code === 'ENOENT') return [];
    throw error;
  });
  // A fresh Pages build has no images. A local rerun must never carry over
  // unreferenced assets from an older snapshot.
  for (const entry of listing) {
    const bytes = expected.get(entry.name);
    if (!entry.isFile() || !bytes) throw new FeedError('Rebuild before replacing calendar image assets.');
    const path = imageDirectory + '/' + entry.name;
    if ((await stat(path)).size !== bytes.length || !(await readFile(path)).equals(bytes)) {
      throw new FeedError('An existing calendar image does not match the approved snapshot.');
    }
    expected.delete(entry.name);
  }
  for (const [basename, bytes] of expected) {
    await writeFile(imageDirectory + '/' + basename, bytes, { flag: 'wx' });
  }
}

async function installSnapshot(value, images) {
  if (!(await stat('dist').catch(() => null))?.isDirectory()) {
    throw new FeedError('Run the website build before preparing the calendar snapshot.');
  }

  const temporary = destination + '.' + randomUUID() + '.tmp';
  try {
    await mkdir(dirname(destination), { recursive: true });
    await installImages(images);
    await writeFile(temporary, JSON.stringify(value) + '\n', { flag: 'wx' });
    await rename(temporary, destination);
  } catch (error) {
    await unlink(temporary).catch(() => {});
    if (error instanceof FeedError) throw error;
    throw new FeedError('Could not install the validated calendar snapshot.');
  }
}

async function main(args) {
  const [flag, fixture, gitDirectory] = args;
  const fromGit = flag === '--stdin' && (args.length === 1 || (args.length === 3 && fixture === '--git-assets' && gitDirectory));
  const localFixture = args.length === 2 && flag === '--fixture' && fixture;
  if (args.length && !fromGit && !localFixture) {
    throw new FeedError('Usage: node scripts/prepare-public-calendar.mjs [--stdin [--git-assets checkout] | --fixture local.json]');
  }

  const stream = fromGit ? process.stdin : localFixture ? createReadStream(fixture) : await fetchSnapshot();
  const value = await readSnapshot(stream);
  checkSnapshot(value);
  const thumbnails = value.publicEvents.flatMap((entry) => entry.thumbnail ? [entry.thumbnail] : []);
  const images = await readApprovedCalendarImages(gitDirectory, thumbnails).catch((error) => {
    throw new FeedError('Could not verify calendar thumbnails. ' + error.message);
  });
  await installSnapshot(value, images);
  console.log('Validated public calendar installed at ' + destination + '.');
}

try {
  await main(process.argv.slice(2));
} catch (error) {
  const message = error instanceof FeedError ? error.message : 'Unexpected calendar preparation failure.';
  console.error(message);
  process.exitCode = 1;
}
