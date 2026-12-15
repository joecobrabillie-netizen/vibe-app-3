import crypto from 'node:crypto';
import fs from 'node:fs';
import type http from 'node:http';
import path from 'node:path';
import express, { type Express } from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import { adminAuth } from '../lib/firebase-admin.ts';
import { requireAuth, type AuthRequest } from '../middleware/auth.ts';
import {
  canUsersSendDmInDb,
  deleteDirectMessageInDb,
  editDirectMessageInDb,
  getMessagesSnapshotInDb,
  getVisiblePartnerIdsForPresence,
  markDmThreadReadInDb,
  markIncomingMessagesDeliveredInDb,
  sendDirectMessageInDb,
  toggleDirectMessageReactionInDb,
  togglePinDirectMessageInDb,
  touchUserPresenceInDb,
  updateDmThreadSettingsInDb,
} from '../db/messages.ts';
import { validateAttachmentUploadMeta } from '../logic/messages.ts';
import type { DirectMessage, DirectMessageAttachment, DmThreadState } from '../types/vibe.ts';

const SAFE_ID_PATTERN = /^[a-zA-Z0-9_.:-]{2,120}$/;
const ALLOWED_DEMO_PROFILE_IDS = new Set(['user_maya', 'user_leo', 'user_sora']);
const SAFE_MEDIA_FILENAME_PATTERN =
  /^[a-f0-9-]{8,64}\.(jpg|jpeg|png|webp|gif|mp4|webm|mov|ogg|mp3|wav|m4a|aac|pdf|txt|csv|zip|doc|docx|xls|xlsx|ppt|pptx)$/;

const UPLOAD_DIR = path.resolve(process.cwd(), 'uploads', 'messages');

const MIME_BY_EXT: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  mp4: 'video/mp4',
  webm: 'video/webm',
  mov: 'video/quicktime',
  ogg: 'audio/ogg',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  m4a: 'audio/mp4',
  aac: 'audio/aac',
  pdf: 'application/pdf',
  txt: 'text/plain; charset=utf-8',
  csv: 'text/csv; charset=utf-8',
  zip: 'application/zip',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
};

const EXT_BY_MIME: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'video/quicktime': 'mov',
  'audio/webm': 'webm',
  'audio/ogg': 'ogg',
  'audio/mp4': 'm4a',
  'audio/aac': 'aac',
  'audio/mpeg': 'mp3',
  'audio/wav': 'wav',
  'application/pdf': 'pdf',
  'text/plain': 'txt',
  'text/csv': 'csv',
  'application/zip': 'zip',
  'application/x-zip-compressed': 'zip',
  'application/msword': 'doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'application/vnd.ms-excel': 'xls',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
  'application/vnd.ms-powerpoint': 'ppt',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'pptx',
};

const ALLOWED_EXTENSIONS_BY_KIND: Record<'image' | 'video' | 'document' | 'audio', Set<string>> = {
  image: new Set(['jpg', 'jpeg', 'png', 'webp', 'gif']),
  video: new Set(['mp4', 'webm', 'mov']),
  audio: new Set(['webm', 'ogg', 'm4a', 'aac', 'mp3', 'wav']),
  document: new Set(['pdf', 'txt', 'csv', 'zip', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx']),
};

function matchesMagicBytes(
  kind: 'image' | 'video' | 'document' | 'audio',
  ext: string,
  buf: Buffer
): boolean {
  if (buf.length < 2) return false;
  if (kind === 'image') {
    if (ext === 'jpg' || ext === 'jpeg') {
      return buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    }
    if (ext === 'png') {
      return (
        buf.length >= 8 &&
        buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
      );
    }
    if (ext === 'gif') {
      return buf.length >= 4 && buf.subarray(0, 4).toString('ascii') === 'GIF8';
    }
    if (ext === 'webp') {
      return (
        buf.length >= 12 &&
        buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
        buf.subarray(8, 12).toString('ascii') === 'WEBP'
      );
    }
    return false;
  }

  if (kind === 'video') {
    if (ext === 'mp4' || ext === 'mov') {
      return (
        buf.length >= 8 &&
        (buf.subarray(4, 8).toString('ascii') === 'ftyp' ||
          buf.subarray(4, 8).toString('ascii') === 'moov' ||
          buf.subarray(4, 8).toString('ascii') === 'mdat')
      );
    }
    if (ext === 'webm') {
      return (
        buf.length >= 4 &&
        buf[0] === 0x1a &&
        buf[1] === 0x45 &&
        buf[2] === 0xdf &&
        buf[3] === 0xa3
      );
    }
    return false;
  }

  if (kind === 'audio') {
    if (ext === 'webm') {
      return buf.length >= 4 && buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3;
    }
    if (ext === 'ogg') {
      return buf.length >= 4 && buf.subarray(0, 4).toString('ascii') === 'OggS';
    }
    if (ext === 'm4a') {
      return buf.length >= 8 && buf.subarray(4, 8).toString('ascii') === 'ftyp';
    }
    if (ext === 'mp3') {
      return (
        (buf.length >= 3 && buf.subarray(0, 3).toString('ascii') === 'ID3') ||
        (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0)
      );
    }
    if (ext === 'wav') {
      return (
        buf.length >= 12 &&
        buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
        buf.subarray(8, 12).toString('ascii') === 'WAVE'
      );
    }
    if (ext === 'aac') {
      return buf[0] === 0xff && (buf[1] & 0xf0) === 0xf0;
    }
    return false;
  }

  // Document
  if (ext === 'pdf') {
    return buf.length >= 5 && buf.subarray(0, 5).toString('ascii') === '%PDF-';
  }
  if (ext === 'zip' || ext === 'docx' || ext === 'xlsx' || ext === 'pptx') {
    return buf[0] === 0x50 && buf[1] === 0x4b;
  }
  if (ext === 'doc' || ext === 'xls' || ext === 'ppt') {
    return (
      (buf.length >= 4 &&
        buf[0] === 0xd0 &&
        buf[1] === 0xcf &&
        buf[2] === 0x11 &&
        buf[3] === 0xe0) ||
      (buf[0] === 0x50 && buf[1] === 0x4b)
    );
  }
  if (ext === 'txt' || ext === 'csv') {
    if (buf.includes(0)) return false;
    const head = buf.subarray(0, 256).toString('utf8').trimStart().toLowerCase();
    if (
      head.startsWith('<!doctype') ||
      head.startsWith('<html') ||
      head.startsWith('<script') ||
      head.startsWith('<svg')
    ) {
      return false;
    }
    return true;
  }
  return false;
}

function resolveUploadExtension(
  kind: 'image' | 'video' | 'document' | 'audio',
  fileName: string,
  mimeType: string
): string | null {
  const cleanMime = mimeType.trim().toLowerCase().split(';')[0];
  const extFromMime = EXT_BY_MIME[cleanMime] || '';
  const match = fileName.trim().match(/\.([a-zA-Z0-9]{1,10})$/);
  const extFromName = match ? match[1].toLowerCase() : '';
  const candidate = extFromName || extFromMime;
  if (!candidate) return null;
  if (!ALLOWED_EXTENSIONS_BY_KIND[kind].has(candidate)) return null;
  return candidate;
}

type OutboundWsEvent =
  | { type: 'auth:ok'; userId: string }
  | { type: 'auth:error'; error: string }
  | { type: 'pong' }
  | { type: 'presence:update'; userId: string; online: boolean; lastActiveAt?: string }
  | { type: 'typing'; partnerId: string; isTyping: boolean }
  | { type: 'message:new'; message: DirectMessage }
  | { type: 'message:edited'; message: DirectMessage }
  | { type: 'message:deleted'; message: DirectMessage }
  | { type: 'message:reaction'; message: DirectMessage }
  | { type: 'message:pinned'; message: DirectMessage }
  | { type: 'thread:read'; threadId: string; partnerId: string; messageIds: string[]; readAt: string }
  | { type: 'thread:delivered'; threadId: string; messageIds: string[]; deliveredAt: string }
  | { type: 'thread:state'; threadState: DmThreadState };

export function registerMessagesServer(app: Express, httpServer: http.Server): void {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });

  const userSockets = new Map<string, Set<WebSocket>>();
  const lastPresenceTouchAt = new Map<string, number>();

  const getOnlineUserIds = (): Set<string> => {
    const online = new Set<string>();
    for (const [userId, sockets] of userSockets.entries()) {
      for (const ws of sockets) {
        if (ws.readyState === WebSocket.OPEN) {
          online.add(userId);
          break;
        }
      }
    }
    return online;
  };

  const isUserOnline = (userId: string): boolean => {
    const sockets = userSockets.get(userId);
    if (!sockets) return false;
    for (const ws of sockets) {
      if (ws.readyState === WebSocket.OPEN) return true;
    }
    return false;
  };

  const sendToUser = (userId: string, event: OutboundWsEvent): void => {
    const sockets = userSockets.get(userId);
    if (!sockets || sockets.size === 0) return;
    const payload = JSON.stringify(event);
    for (const ws of sockets) {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(payload);
      }
    }
  };

  const broadcastPresence = async (userId: string, online: boolean, lastActiveAt?: string) => {
    const connected = Array.from(getOnlineUserIds()).filter((id) => id !== userId);
    if (connected.length === 0) return;
    try {
      const visibleIds = await getVisiblePartnerIdsForPresence(userId, connected);
      for (const targetId of visibleIds) {
        sendToUser(targetId, {
          type: 'presence:update',
          userId,
          online,
          ...(lastActiveAt ? { lastActiveAt } : {}),
        });
      }
    } catch {
      // Ignore transient presence broadcast failures
    }
  };

  const wss = new WebSocketServer({
    server: httpServer,
    path: '/ws/messages',
    maxPayload: 64 * 1024,
  });

  wss.on('connection', (ws) => {
    let authedUserId: string | null = null;
    const authTimer = setTimeout(() => {
      if (!authedUserId && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'auth:error', error: 'Authentication timeout.' }));
        ws.close(4001, 'Auth timeout');
      }
    }, 8000);

    ws.on('message', async (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(raw.toString('utf8')) as Record<string, unknown>;
      } catch {
        return;
      }

      if (!authedUserId) {
        if (msg.type !== 'auth') {
          ws.send(JSON.stringify({ type: 'auth:error', error: 'Authenticate first.' }));
          ws.close(4001, 'Unauthenticated');
          return;
        }
        let resolvedUserId: string | null = null;
        if (typeof msg.token === 'string' && msg.token.trim()) {
          try {
            const decoded = await adminAuth.verifyIdToken(msg.token.trim());
            resolvedUserId = decoded.uid;
          } catch {
            ws.send(JSON.stringify({ type: 'auth:error', error: 'Invalid Firebase token.' }));
            ws.close(4001, 'Invalid token');
            return;
          }
        } else if (
          typeof msg.demoProfileId === 'string' &&
          ALLOWED_DEMO_PROFILE_IDS.has(msg.demoProfileId)
        ) {
          resolvedUserId = msg.demoProfileId;
        }

        if (!resolvedUserId) {
          ws.send(JSON.stringify({ type: 'auth:error', error: 'Invalid credentials.' }));
          ws.close(4001, 'Unauthorized');
          return;
        }

        clearTimeout(authTimer);
        authedUserId = resolvedUserId;
        const wasOffline = !isUserOnline(resolvedUserId);
        let set = userSockets.get(resolvedUserId);
        if (!set) {
          set = new Set();
          userSockets.set(resolvedUserId, set);
        }
        set.add(ws);

        ws.send(JSON.stringify({ type: 'auth:ok', userId: resolvedUserId }));

        try {
          const lastActiveAt = await touchUserPresenceInDb(resolvedUserId);
          lastPresenceTouchAt.set(resolvedUserId, Date.now());
          if (wasOffline) {
            void broadcastPresence(resolvedUserId, true, lastActiveAt);
          }

          const deliveredRows = await markIncomingMessagesDeliveredInDb(resolvedUserId);
          if (deliveredRows.length > 0) {
            const bySenderThread = new Map<
              string,
              { senderId: string; threadId: string; messageIds: string[]; deliveredAt: string }
            >();
            for (const row of deliveredRows) {
              const key = `${row.senderId}::${row.threadId}`;
              const bucket = bySenderThread.get(key) ?? {
                senderId: row.senderId,
                threadId: row.threadId,
                messageIds: [],
                deliveredAt: row.deliveredAt,
              };
              bucket.messageIds.push(row.id);
              bySenderThread.set(key, bucket);
            }
            for (const bucket of bySenderThread.values()) {
              sendToUser(bucket.senderId, {
                type: 'thread:delivered',
                threadId: bucket.threadId,
                messageIds: bucket.messageIds,
                deliveredAt: bucket.deliveredAt,
              });
            }
          }
        } catch (err) {
          console.error('WS presence/delivery update error:', err);
        }
        return;
      }

      // Authenticated frame handlers
      if (msg.type === 'ping') {
        const nowMs = Date.now();
        const prevTouch = lastPresenceTouchAt.get(authedUserId) ?? 0;
        if (nowMs - prevTouch > 25_000) {
          lastPresenceTouchAt.set(authedUserId, nowMs);
          void touchUserPresenceInDb(authedUserId).catch(() => {});
        }
        ws.send(JSON.stringify({ type: 'pong' }));
        return;
      }

      if (msg.type === 'typing:start' || msg.type === 'typing:stop') {
        const partnerId = typeof msg.partnerId === 'string' ? msg.partnerId.trim() : '';
        if (!SAFE_ID_PATTERN.test(partnerId)) return;
        const perm = await canUsersSendDmInDb(authedUserId, partnerId);
        if (!perm.ok) return;
        sendToUser(partnerId, {
          type: 'typing',
          partnerId: authedUserId,
          isTyping: msg.type === 'typing:start',
        });
        return;
      }

      if (msg.type === 'thread:read') {
        const partnerId = typeof msg.partnerId === 'string' ? msg.partnerId.trim() : '';
        if (!SAFE_ID_PATTERN.test(partnerId)) return;
        try {
          const res = await markDmThreadReadInDb(authedUserId, partnerId);
          if (res.messageIds.length > 0) {
            const event: OutboundWsEvent = {
              type: 'thread:read',
              threadId: res.threadId,
              partnerId: authedUserId,
              messageIds: res.messageIds,
              readAt: res.readAt,
            };
            sendToUser(partnerId, event);
            sendToUser(authedUserId, event);
          }
        } catch (err) {
          console.error('WS thread:read error:', err);
        }
      }
    });

    ws.on('close', () => {
      clearTimeout(authTimer);
      if (!authedUserId) return;
      const closingUserId = authedUserId;
      const set = userSockets.get(closingUserId);
      if (set) {
        set.delete(ws);
        if (set.size === 0) {
          userSockets.delete(closingUserId);
        }
      }
      if (!isUserOnline(closingUserId)) {
        void touchUserPresenceInDb(closingUserId)
          .then((lastActiveAt) => broadcastPresence(closingUserId, false, lastActiveAt))
          .catch(() => {});
      }
    });
  });

  // --- SAFE MEDIA SERVING ---
  app.get('/api/messages/media/:fileName', (req, res) => {
    const fileName = String(req.params.fileName || '').trim();
    if (!SAFE_MEDIA_FILENAME_PATTERN.test(fileName)) {
      res.status(400).json({ error: 'Invalid media identifier.' });
      return;
    }
    const resolvedPath = path.resolve(UPLOAD_DIR, fileName);
    if (!resolvedPath.startsWith(UPLOAD_DIR + path.sep)) {
      res.status(403).json({ error: 'Forbidden path.' });
      return;
    }
    if (!fs.existsSync(resolvedPath)) {
      res.status(404).json({ error: 'Media not found.' });
      return;
    }

    const ext = fileName.split('.').pop()?.toLowerCase() || '';
    const mime = MIME_BY_EXT[ext] || 'application/octet-stream';
    const isDocument = ALLOWED_EXTENSIONS_BY_KIND.document.has(ext);
    const stat = fs.statSync(resolvedPath);

    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Content-Type', mime);
    if (isDocument) {
      res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    }

    const range = req.headers.range;
    if (range && !isDocument) {
      const match = /^bytes=(\d+)-(\d*)$/.exec(range);
      if (match) {
        const start = Number(match[1]);
        const end = match[2] ? Math.min(Number(match[2]), stat.size - 1) : stat.size - 1;
        if (start >= 0 && start <= end && end < stat.size) {
          res.status(206);
          res.setHeader('Content-Range', `bytes ${start}-${end}/${stat.size}`);
          res.setHeader('Content-Length', String(end - start + 1));
          fs.createReadStream(resolvedPath, { start, end }).pipe(res);
          return;
        }
      }
    }

    res.setHeader('Content-Length', String(stat.size));
    fs.createReadStream(resolvedPath).pipe(res);
  });

  // --- UPLOAD HANDLER ---
  const handleMediaUpload = async (actorId: string, req: express.Request, res: express.Response) => {
    try {
      const kindHeader = String(req.header('x-media-kind') || '').trim();
      if (
        kindHeader !== 'image' &&
        kindHeader !== 'video' &&
        kindHeader !== 'document' &&
        kindHeader !== 'audio'
      ) {
        res.status(400).json({ error: 'Invalid media kind.', errorKey: 'unsupportedFileType' });
        return;
      }

      const rawName = String(req.header('x-file-name') || 'upload');
      let decodedName = rawName;
      try {
        decodedName = decodeURIComponent(rawName);
      } catch {
        decodedName = rawName;
      }
      const cleanName = path.basename(decodedName).slice(0, 140) || 'fichier';
      const declaredMime = String(
        req.header('x-mime-type') || req.header('content-type') || ''
      ).trim();

      const buf = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
      const check = validateAttachmentUploadMeta({
        kind: kindHeader,
        mimeType: declaredMime === 'application/octet-stream' ? '' : declaredMime,
        fileName: cleanName,
        sizeBytes: buf.length,
      });
      if (!check.ok) {
        res.status(400).json({ error: check.errorKey, errorKey: check.errorKey });
        return;
      }

      const ext = resolveUploadExtension(
        kindHeader,
        cleanName,
        declaredMime === 'application/octet-stream' ? '' : declaredMime
      );
      if (!ext || !matchesMagicBytes(kindHeader, ext, buf)) {
        res.status(400).json({ error: 'unsupportedFileType', errorKey: 'unsupportedFileType' });
        return;
      }

      const safeFileName = `${crypto.randomUUID()}.${ext}`;
      const targetPath = path.resolve(UPLOAD_DIR, safeFileName);
      if (!targetPath.startsWith(UPLOAD_DIR + path.sep)) {
        res.status(403).json({ error: 'Forbidden path.' });
        return;
      }

      await fs.promises.writeFile(targetPath, buf);
      void touchUserPresenceInDb(actorId).catch(() => {});

      res.status(201).json({
        url: `/api/messages/media/${safeFileName}`,
        fileName: cleanName,
        extension: ext.toUpperCase(),
        mimeType: MIME_BY_EXT[ext] || declaredMime || 'application/octet-stream',
        sizeBytes: buf.length,
      });
    } catch (error: unknown) {
      console.error('DM media upload error:', error);
      res.status(500).json({ error: 'Unable to store uploaded media.' });
    }
  };

  const rawUploadParser = express.raw({ type: '*/*', limit: '26mb' });

  app.post('/api/messages/me/upload', requireAuth, rawUploadParser, async (req: AuthRequest, res) => {
    await handleMediaUpload(req.user!.uid, req, res);
  });

  app.post('/api/messages/demo/:profileId/upload', rawUploadParser, async (req, res) => {
    const profileId = String(req.params.profileId || '');
    if (!ALLOWED_DEMO_PROFILE_IDS.has(profileId)) {
      res.status(403).json({ error: 'Forbidden demo profile ID.' });
      return;
    }
    await handleMediaUpload(profileId, req, res);
  });

  // --- SHARED ROUTE HANDLERS ---
  const handleGetSnapshot = async (actorId: string, res: express.Response) => {
    try {
      await touchUserPresenceInDb(actorId).catch(() => {});
      const snapshot = await getMessagesSnapshotInDb(actorId, getOnlineUserIds());
      res.json({ snapshot });
    } catch (error: unknown) {
      console.error('GET messages snapshot error:', error);
      res.status(500).json({ error: 'Unable to load messages.' });
    }
  };

  const handleSendMessage = async (
    actorId: string,
    bodyPayload: unknown,
    res: express.Response
  ) => {
    const raw = (bodyPayload && typeof bodyPayload === 'object' ? bodyPayload : {}) as Record<
      string,
      unknown
    >;
    const recipientId = typeof raw.recipientId === 'string' ? raw.recipientId.trim() : '';
    if (!SAFE_ID_PATTERN.test(recipientId)) {
      res.status(400).json({ error: 'Invalid recipient.', errorKey: 'dmNotAllowed' });
      return;
    }
    try {
      const result = await sendDirectMessageInDb({
        id: typeof raw.id === 'string' ? raw.id : undefined,
        actorId,
        recipientId,
        body: typeof raw.body === 'string' ? raw.body : '',
        attachment: raw.attachment as DirectMessageAttachment | undefined,
        replyToId: typeof raw.replyToId === 'string' ? raw.replyToId : undefined,
        forwardedFromMessageId:
          typeof raw.forwardedFromMessageId === 'string' ? raw.forwardedFromMessageId : undefined,
        recipientOnline: isUserOnline(recipientId),
      });
      if (!result.ok) {
        res.status(result.statusCode).json({ error: result.error, errorKey: result.errorKey });
        return;
      }
      const event: OutboundWsEvent = { type: 'message:new', message: result.message };
      sendToUser(actorId, event);
      sendToUser(recipientId, event);
      res.status(201).json({ message: result.message });
    } catch (error: unknown) {
      console.error('POST send message error:', error);
      res.status(500).json({ error: 'Unable to send direct message.' });
    }
  };

  const handleEditMessage = async (
    actorId: string,
    messageId: string,
    bodyPayload: unknown,
    res: express.Response
  ) => {
    if (!SAFE_ID_PATTERN.test(messageId)) {
      res.status(400).json({ error: 'Invalid message ID.' });
      return;
    }
    const raw = (bodyPayload && typeof bodyPayload === 'object' ? bodyPayload : {}) as Record<
      string,
      unknown
    >;
    try {
      const result = await editDirectMessageInDb(
        actorId,
        messageId,
        typeof raw.body === 'string' ? raw.body : ''
      );
      if (!result.ok) {
        res.status(result.statusCode).json({ error: result.error, errorKey: result.errorKey });
        return;
      }
      const event: OutboundWsEvent = { type: 'message:edited', message: result.message };
      sendToUser(result.message.senderId, event);
      sendToUser(result.message.recipientId, event);
      res.json({ message: result.message });
    } catch (error: unknown) {
      console.error('PATCH edit message error:', error);
      res.status(500).json({ error: 'Unable to edit message.' });
    }
  };

  const handleDeleteMessage = async (
    actorId: string,
    messageId: string,
    res: express.Response
  ) => {
    if (!SAFE_ID_PATTERN.test(messageId)) {
      res.status(400).json({ error: 'Invalid message ID.' });
      return;
    }
    try {
      const result = await deleteDirectMessageInDb(actorId, messageId);
      if (!result.ok) {
        res.status(result.statusCode).json({ error: result.error, errorKey: result.errorKey });
        return;
      }
      const event: OutboundWsEvent = { type: 'message:deleted', message: result.message };
      sendToUser(result.message.senderId, event);
      sendToUser(result.message.recipientId, event);
      res.json({ message: result.message });
    } catch (error: unknown) {
      console.error('DELETE message error:', error);
      res.status(500).json({ error: 'Unable to delete message.' });
    }
  };

  const handleReactMessage = async (
    actorId: string,
    messageId: string,
    bodyPayload: unknown,
    res: express.Response
  ) => {
    if (!SAFE_ID_PATTERN.test(messageId)) {
      res.status(400).json({ error: 'Invalid message ID.' });
      return;
    }
    const raw = (bodyPayload && typeof bodyPayload === 'object' ? bodyPayload : {}) as Record<
      string,
      unknown
    >;
    try {
      const result = await toggleDirectMessageReactionInDb(
        actorId,
        messageId,
        typeof raw.emoji === 'string' ? raw.emoji : ''
      );
      if (!result.ok) {
        res.status(result.statusCode).json({ error: result.error, errorKey: result.errorKey });
        return;
      }
      const event: OutboundWsEvent = { type: 'message:reaction', message: result.message };
      sendToUser(result.message.senderId, event);
      sendToUser(result.message.recipientId, event);
      res.json({ message: result.message });
    } catch (error: unknown) {
      console.error('POST reaction message error:', error);
      res.status(500).json({ error: 'Unable to update message reaction.' });
    }
  };

  const handlePinMessage = async (
    actorId: string,
    messageId: string,
    res: express.Response
  ) => {
    if (!SAFE_ID_PATTERN.test(messageId)) {
      res.status(400).json({ error: 'Invalid message ID.' });
      return;
    }
    try {
      const result = await togglePinDirectMessageInDb(actorId, messageId);
      if (!result.ok) {
        res.status(result.statusCode).json({ error: result.error, errorKey: result.errorKey });
        return;
      }
      const event: OutboundWsEvent = { type: 'message:pinned', message: result.message };
      sendToUser(result.message.senderId, event);
      sendToUser(result.message.recipientId, event);
      res.json({ message: result.message });
    } catch (error: unknown) {
      console.error('POST pin message error:', error);
      res.status(500).json({ error: 'Unable to pin message.' });
    }
  };

  const handleMarkThreadRead = async (
    actorId: string,
    partnerId: string,
    res: express.Response
  ) => {
    if (!SAFE_ID_PATTERN.test(partnerId)) {
      res.status(400).json({ error: 'Invalid partner ID.' });
      return;
    }
    try {
      const result = await markDmThreadReadInDb(actorId, partnerId);
      if (result.messageIds.length > 0) {
        const event: OutboundWsEvent = {
          type: 'thread:read',
          threadId: result.threadId,
          partnerId: actorId,
          messageIds: result.messageIds,
          readAt: result.readAt,
        };
        sendToUser(partnerId, event);
        sendToUser(actorId, event);
      }
      res.json(result);
    } catch (error: unknown) {
      console.error('POST thread read error:', error);
      res.status(500).json({ error: 'Unable to mark thread as read.' });
    }
  };

  const handleUpdateThreadSettings = async (
    actorId: string,
    partnerId: string,
    bodyPayload: unknown,
    res: express.Response
  ) => {
    if (!SAFE_ID_PATTERN.test(partnerId)) {
      res.status(400).json({ error: 'Invalid partner ID.' });
      return;
    }
    const raw = (bodyPayload && typeof bodyPayload === 'object' ? bodyPayload : {}) as Record<
      string,
      unknown
    >;
    try {
      const threadState = await updateDmThreadSettingsInDb(actorId, partnerId, {
        ...(typeof raw.isPinned === 'boolean' ? { isPinned: raw.isPinned } : {}),
        ...(typeof raw.isMuted === 'boolean' ? { isMuted: raw.isMuted } : {}),
        ...(typeof raw.isArchived === 'boolean' ? { isArchived: raw.isArchived } : {}),
      });
      sendToUser(actorId, { type: 'thread:state', threadState });
      res.json({ threadState });
    } catch (error: unknown) {
      console.error('PUT thread settings error:', error);
      res.status(500).json({ error: 'Unable to update conversation settings.' });
    }
  };

  // Authenticated /me routes
  app.get('/api/messages/me/snapshot', requireAuth, async (req: AuthRequest, res) => {
    await handleGetSnapshot(req.user!.uid, res);
  });
  app.post('/api/messages/me/messages', requireAuth, async (req: AuthRequest, res) => {
    await handleSendMessage(req.user!.uid, req.body, res);
  });
  app.patch('/api/messages/me/messages/:messageId', requireAuth, async (req: AuthRequest, res) => {
    await handleEditMessage(req.user!.uid, String(req.params.messageId || ''), req.body, res);
  });
  app.delete('/api/messages/me/messages/:messageId', requireAuth, async (req: AuthRequest, res) => {
    await handleDeleteMessage(req.user!.uid, String(req.params.messageId || ''), res);
  });
  app.post(
    '/api/messages/me/messages/:messageId/reactions',
    requireAuth,
    async (req: AuthRequest, res) => {
      await handleReactMessage(req.user!.uid, String(req.params.messageId || ''), req.body, res);
    }
  );
  app.post('/api/messages/me/messages/:messageId/pin', requireAuth, async (req: AuthRequest, res) => {
    await handlePinMessage(req.user!.uid, String(req.params.messageId || ''), res);
  });
  app.post('/api/messages/me/threads/:partnerId/read', requireAuth, async (req: AuthRequest, res) => {
    await handleMarkThreadRead(req.user!.uid, String(req.params.partnerId || ''), res);
  });
  app.put(
    '/api/messages/me/threads/:partnerId/settings',
    requireAuth,
    async (req: AuthRequest, res) => {
      await handleUpdateThreadSettings(
        req.user!.uid,
        String(req.params.partnerId || ''),
        req.body,
        res
      );
    }
  );

  // Allowlisted demo routes
  app.get('/api/messages/demo/:profileId/snapshot', async (req, res) => {
    const profileId = String(req.params.profileId || '');
    if (!ALLOWED_DEMO_PROFILE_IDS.has(profileId)) {
      res.status(403).json({ error: 'Forbidden demo profile ID.' });
      return;
    }
    await handleGetSnapshot(profileId, res);
  });
  app.post('/api/messages/demo/:profileId/messages', async (req, res) => {
    const profileId = String(req.params.profileId || '');
    if (!ALLOWED_DEMO_PROFILE_IDS.has(profileId)) {
      res.status(403).json({ error: 'Forbidden demo profile ID.' });
      return;
    }
    await handleSendMessage(profileId, req.body, res);
  });
  app.patch('/api/messages/demo/:profileId/messages/:messageId', async (req, res) => {
    const profileId = String(req.params.profileId || '');
    if (!ALLOWED_DEMO_PROFILE_IDS.has(profileId)) {
      res.status(403).json({ error: 'Forbidden demo profile ID.' });
      return;
    }
    await handleEditMessage(profileId, String(req.params.messageId || ''), req.body, res);
  });
  app.delete('/api/messages/demo/:profileId/messages/:messageId', async (req, res) => {
    const profileId = String(req.params.profileId || '');
    if (!ALLOWED_DEMO_PROFILE_IDS.has(profileId)) {
      res.status(403).json({ error: 'Forbidden demo profile ID.' });
      return;
    }
    await handleDeleteMessage(profileId, String(req.params.messageId || ''), res);
  });
  app.post('/api/messages/demo/:profileId/messages/:messageId/reactions', async (req, res) => {
    const profileId = String(req.params.profileId || '');
    if (!ALLOWED_DEMO_PROFILE_IDS.has(profileId)) {
      res.status(403).json({ error: 'Forbidden demo profile ID.' });
      return;
    }
    await handleReactMessage(profileId, String(req.params.messageId || ''), req.body, res);
  });
  app.post('/api/messages/demo/:profileId/messages/:messageId/pin', async (req, res) => {
    const profileId = String(req.params.profileId || '');
    if (!ALLOWED_DEMO_PROFILE_IDS.has(profileId)) {
      res.status(403).json({ error: 'Forbidden demo profile ID.' });
      return;
    }
    await handlePinMessage(profileId, String(req.params.messageId || ''), res);
  });
  app.post('/api/messages/demo/:profileId/threads/:partnerId/read', async (req, res) => {
    const profileId = String(req.params.profileId || '');
    if (!ALLOWED_DEMO_PROFILE_IDS.has(profileId)) {
      res.status(403).json({ error: 'Forbidden demo profile ID.' });
      return;
    }
    await handleMarkThreadRead(profileId, String(req.params.partnerId || ''), res);
  });
  app.put('/api/messages/demo/:profileId/threads/:partnerId/settings', async (req, res) => {
    const profileId = String(req.params.profileId || '');
    if (!ALLOWED_DEMO_PROFILE_IDS.has(profileId)) {
      res.status(403).json({ error: 'Forbidden demo profile ID.' });
      return;
    }
    await handleUpdateThreadSettings(
      profileId,
      String(req.params.partnerId || ''),
      req.body,
      res
    );
  });
}
