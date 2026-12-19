import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { promisify } from 'node:util';

const run = promisify(execFile);
const thumbnailPath = /^\/data\/event-images\/([a-f0-9]{64}\.webp)$/u;
const maxFileBytes = 512 * 1024;
const maxTotalBytes = 8 * 1024 * 1024;
const maxImages = 64;
const maxSide = 1600;
const maxPixels = maxSide * maxSide;
const staticChunkLayouts = new Set([
  'VP8 ', 'VP8L', 'VP8X,VP8 ', 'VP8X,VP8L', 'VP8X,ALPH,VP8 '
]);

async function readGit(gitDirectory, args, maxBuffer) {
  try {
    const { stdout } = await run('git', ['--no-replace-objects', '--literal-pathspecs', '-C', gitDirectory, ...args], {
      encoding: 'buffer', maxBuffer, timeout: 10_000, windowsHide: true
    });
    return stdout;
  } catch {
    throw new Error('Could not read a thumbnail from the calendar repository.');
  }
}

function checkWebpContainer(bytes) {
  if (bytes.length < 20 || bytes.toString('latin1', 0, 4) !== 'RIFF'
    || bytes.readUInt32LE(4) !== bytes.length - 8 || bytes.toString('latin1', 8, 12) !== 'WEBP') {
    throw new Error('Calendar thumbnail is not a complete WebP image.');
  }

  // A still image needs at most the extended header, transparency, and pixel data.
  // The allowlist excludes animation, metadata, and chunks the decoder might ignore.
  const chunks = [];
  for (let offset = 12; offset < bytes.length;) {
    if (bytes.length - offset < 8 || chunks.length === 3) {
      throw new Error('Calendar thumbnail has an unsupported WebP layout.');
    }
    const chunk = bytes.toString('latin1', offset, offset + 4);
    const size = bytes.readUInt32LE(offset + 4);
    const payload = offset + 8;
    const end = payload + size;
    offset = end + (size % 2);
    if (offset > bytes.length || (size % 2 && bytes[end] !== 0)) {
      throw new Error('Calendar thumbnail has an invalid WebP chunk.');
    }
    if (chunk === 'VP8X' && (size !== 10 || (bytes.readUInt32LE(payload) & ~0x10) !== 0)) {
      throw new Error('Calendar thumbnail has unsupported WebP features.');
    }
    chunks.push(chunk);
  }
  if (!staticChunkLayouts.has(chunks.join(','))) {
    throw new Error('Calendar thumbnail must be a still WebP without metadata.');
  }
}

async function checkDecodedImage(sharp, bytes) {
  checkWebpContainer(bytes);
  const image = sharp(bytes, { failOn: 'warning', limitInputPixels: maxPixels });
  const { format, width, height, pages, exif, icc, xmp, iptc } = await image.metadata();
  if (format !== 'webp' || (pages ?? 1) !== 1 || exif || icc || xmp || iptc
    || !width || !height || width > maxSide || height > maxSide || width * height > maxPixels) {
    throw new Error('Calendar thumbnail is not a supported still WebP.');
  }
  await image.raw().toBuffer();
}

export async function readApprovedCalendarImages(gitDirectory, thumbnails) {
  const names = new Set();
  for (const thumbnail of thumbnails) {
    const path = thumbnail?.path;
    const match = typeof path === 'string' ? thumbnailPath.exec(path) : null;
    if (!match || match[0] !== path) throw new Error('Calendar thumbnail has an invalid public path.');
    names.add(match[1]);
    if (names.size > maxImages) throw new Error('Calendar snapshot exceeds the 64-thumbnail limit.');
  }

  if (!names.size) return [];
  if (!gitDirectory) throw new Error('Calendar thumbnails require a Git snapshot source.');
  const { default: sharp } = await import('sharp');

  let total = 0;
  const images = [];
  for (const basename of names) {
    const gitPath = 'event-images/' + basename;
    const listing = await readGit(gitDirectory, ['ls-tree', '-l', '-z', '--full-tree', 'HEAD', '--', gitPath], 4096);
    const [info, path] = listing.toString('utf8').split('\t');
    const blob = /^100(?:644|755) blob [a-f0-9]+ +([0-9]+)$/u.exec(info);
    if (!blob || path !== gitPath + '\0') throw new Error('Calendar thumbnail is missing or is not a regular Git blob.');

    const size = Number(blob[1]);
    if (size > maxFileBytes) throw new Error('Calendar thumbnail exceeds the 512 KiB limit.');
    total += size;
    if (total > maxTotalBytes) throw new Error('Calendar thumbnails exceed the 8 MiB total limit.');

    const bytes = await readGit(gitDirectory, ['cat-file', 'blob', 'HEAD:' + gitPath], maxFileBytes);
    if (bytes.length !== size || createHash('sha256').update(bytes).digest('hex') + '.webp' !== basename) {
      throw new Error('Calendar thumbnail does not match its content hash.');
    }
    try {
      await checkDecodedImage(sharp, bytes);
    } catch {
      throw new Error('Calendar thumbnail must be a decodable still WebP without metadata, at most 1600 pixels per side.');
    }
    images.push({ basename, bytes });
  }
  return images;
}
