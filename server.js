'use strict';

/**
 * GiftNest - a tiny gift website builder.
 *
 * Zero dependencies: run with `node server.js`.
 * Data is stored in data/gifts.json and data/uploads/.
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = Number(process.env.PORT) || 3000;
const ROOT = __dirname;
const DATA_DIR = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(ROOT, 'data');
const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
const DB_FILE = path.join(DATA_DIR, 'gifts.json');

const APP_NAME = 'GiftNest';
const APP_VERSION = '1.3.0';
const BUILD_STAMP = '2026-12-27 01:27 IST';

// Only these files are served to the browser (server.js, package.json etc. stay private).
const STATIC_FILES = {
  '/': 'index.html',
  '/index.html': 'index.html',
  '/create': 'create.html',
  '/create/': 'create.html',
  '/create.html': 'create.html',
  '/style.css': 'style.css',
  '/home.js': 'home.js',
  '/create.js': 'create.js',
  '/gift.js': 'gift.js',
  '/404.html': '404.html',
};

const GIFT_TYPES = {
  birthday: { label: 'Happy birthday', price: 149, wasPrice: 399, maxPhotos: 6 },
  'thank-you': { label: 'Thank you', price: 99, wasPrice: 299, maxPhotos: 6 },
  sorry: { label: "I'm sorry", price: 99, wasPrice: 299, maxPhotos: 4 },
  love: { label: 'I love you', price: 19, wasPrice: null, maxPhotos: 4 },
  portrait: { label: 'Love portrait', price: 49, wasPrice: 149, maxPhotos: 1 },
};

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
};

fs.mkdirSync(UPLOAD_DIR, { recursive: true });

let db = loadDb();

function loadDb() {
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && parsed.gifts && typeof parsed.gifts === 'object') {
      return parsed;
    }
  } catch (err) {
    if (err.code !== 'ENOENT') console.error('Could not read gifts.json:', err.message);
  }
  return { gifts: {} };
}

function saveDb() {
  const tmp = DB_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, DB_FILE);
}

function newId() {
  let id;
  do {
    id = crypto.randomBytes(4).toString('hex');
  } while (db.gifts[id]);
  return id;
}

function cleanString(value, max) {
  if (typeof value !== 'string') return '';
  return value.replace(/\r\n/g, '\n').replace(/[ \t]+$/gm, '').slice(0, max).trim();
}

function publicGift(g) {
  return {
    id: g.id,
    gift: g.gift,
    to: g.to,
    from: g.from,
    relation: g.relation,
    headline: g.headline,
    message: g.message,
    photos: g.photos,
    portrait: g.portrait || { mode: 'languages', phrase: '', clarity: 45, glow: 70 },
    published: !!g.published,
    createdAt: g.createdAt,
    publishedAt: g.publishedAt || null,
  };
}

function json(res, status, body) {
  const data = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(data),
    'Cache-Control': 'no-store',
  });
  res.end(data);
}

function notFound(res) {
  const page = path.join(ROOT, '404.html');
  fs.readFile(page, (err, buf) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Not found');
    }
    res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(buf);
  });
}

function sendFile(res, filePath, method) {
  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) return notFound(res);
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Content-Length': stat.size,
      'Cache-Control': 'no-cache',
    });
    if (method === 'HEAD') return res.end();
    fs.createReadStream(filePath).pipe(res);
  });
}

function readJson(req, maxBytes = 8 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(Object.assign(new Error('That request is too large.'), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch (err) {
        reject(Object.assign(new Error('Invalid JSON body.'), { status: 400 }));
      }
    });
    req.on('error', reject);
  });
}

async function handleApi(req, res, pathname, url) {
  const parts = pathname.split('/').filter(Boolean); // ['api', ...]
  const resource = parts[1];

  if (resource === 'meta' && req.method === 'GET') {
    return json(res, 200, {
      name: APP_NAME,
      version: APP_VERSION,
      built: BUILD_STAMP,
      giftTypes: GIFT_TYPES,
    });
  }

  if (resource === 'upload' && req.method === 'POST') {
    const body = await readJson(req);
    const match = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(body.dataUrl || ''));
    if (!match) {
      return json(res, 400, { error: 'Please upload a JPG, PNG or WebP image.' });
    }
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length > 4 * 1024 * 1024) {
      return json(res, 413, { error: 'That photo is too large (max 4 MB).' });
    }
    const ext = match[1] === 'image/png' ? '.png' : match[1] === 'image/webp' ? '.webp' : '.jpg';
    const name = crypto.randomBytes(8).toString('hex') + ext;
    fs.writeFileSync(path.join(UPLOAD_DIR, name), buffer);
    return json(res, 201, { url: '/uploads/' + name });
  }

  if (resource === 'gifts') {
    const id = parts[2];

    if (!id) {
      if (req.method === 'GET') {
        const ids = String(url.searchParams.get('ids') || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
          .slice(0, 50);
        const gifts = ids.map((i) => db.gifts[i]).filter(Boolean).map(publicGift);
        return json(res, 200, { gifts });
      }
      if (req.method === 'POST') {
        const body = await readJson(req);
        const type = GIFT_TYPES[body.gift] ? body.gift : 'birthday';
        const gift = {
          id: newId(),
          gift: type,
          to: '',
          from: '',
          relation: 'partner',
          headline: '',
          message: '',
          photos: [],
          portrait: { mode: 'languages', phrase: '', clarity: 45, glow: 70 },
          published: false,
          createdAt: new Date().toISOString(),
          publishedAt: null,
        };
        db.gifts[gift.id] = gift;
        saveDb();
        return json(res, 201, publicGift(gift));
      }
      return json(res, 405, { error: 'Method not allowed.' });
    }

    const gift = db.gifts[id];
    if (!gift) return json(res, 404, { error: 'Gift not found.' });

    if (req.method === 'GET') {
      return json(res, 200, publicGift(gift));
    }

    if (req.method === 'PUT') {
      if (gift.published) {
        return json(res, 409, { error: "This gift is already published, so it can't be changed." });
      }
      const body = await readJson(req);
      if (typeof body.to === 'string') gift.to = cleanString(body.to, 40);
      if (typeof body.from === 'string') gift.from = cleanString(body.from, 40);
      if (typeof body.relation === 'string' && ['partner', 'best friend', 'family', 'someone special'].includes(body.relation)) {
        gift.relation = body.relation;
      }
      if (typeof body.headline === 'string') gift.headline = cleanString(body.headline, 90);
      if (typeof body.message === 'string') gift.message = cleanString(body.message, 1500);
      if (Array.isArray(body.photos)) {
        gift.photos = body.photos
          .filter((p) => typeof p === 'string' && /^\/uploads\/[a-f0-9]{16}\.(jpg|png|webp)$/.test(p))
          .slice(0, GIFT_TYPES[gift.gift].maxPhotos);
      }
      if (body.portrait && typeof body.portrait === 'object') {
        if (!gift.portrait) gift.portrait = { mode: 'languages', phrase: '', clarity: 45, glow: 70 };
        if (body.portrait.mode === 'custom' || body.portrait.mode === 'languages') gift.portrait.mode = body.portrait.mode;
        if (typeof body.portrait.phrase === 'string') gift.portrait.phrase = cleanString(body.portrait.phrase, 48);
        if (Number.isFinite(body.portrait.clarity)) gift.portrait.clarity = Math.max(0, Math.min(100, Math.round(body.portrait.clarity)));
        if (Number.isFinite(body.portrait.glow)) gift.portrait.glow = Math.max(0, Math.min(100, Math.round(body.portrait.glow)));
      }
      saveDb();
      return json(res, 200, publicGift(gift));
    }

    if (req.method === 'POST' && parts[3] === 'publish') {
      if (gift.published) return json(res, 200, publicGift(gift));
      if (!gift.to || !gift.from || !gift.message) {
        return json(res, 400, { error: 'Add their name, your name and your letter before publishing.' });
      }
      if (gift.gift === 'portrait' && !gift.photos.length) {
        return json(res, 400, { error: 'Add their photo for the portrait before publishing.' });
      }
      gift.published = true;
      gift.publishedAt = new Date().toISOString();
      saveDb();
      return json(res, 200, publicGift(gift));
    }

    return json(res, 405, { error: 'Method not allowed.' });
  }

  return json(res, 404, { error: 'Not found.' });
}

const server = http.createServer((req, res) => {
  let url;
  try {
    url = new URL(req.url, 'http://' + (req.headers.host || 'localhost'));
  } catch (err) {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('Bad request');
  }

  let pathname;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch (err) {
    pathname = url.pathname;
  }

  if (pathname.startsWith('/api/')) {
    handleApi(req, res, pathname, url).catch((err) => {
      const status = err.status || 500;
      if (status >= 500) console.error(err);
      if (!res.headersSent) json(res, status, { error: err.status ? err.message : 'Something went wrong on the server.' });
    });
    return;
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('Method not allowed');
  }

  if (pathname === '/g' || pathname.startsWith('/g/')) {
    return sendFile(res, path.join(ROOT, 'gift.html'), req.method);
  }
  if (pathname.startsWith('/uploads/')) {
    const name = path.basename(pathname);
    if (!/^[a-f0-9]{16}\.(jpg|png|webp)$/.test(name)) return notFound(res);
    return sendFile(res, path.join(UPLOAD_DIR, name), req.method);
  }

  const page = STATIC_FILES[pathname];
  if (page) return sendFile(res, path.join(ROOT, page), req.method);
  return notFound(res);
});

server.listen(PORT, () => {
  console.log(APP_NAME + ' v' + APP_VERSION + ' running at http://localhost:' + PORT);
  console.log('Data folder: ' + DATA_DIR);
});
