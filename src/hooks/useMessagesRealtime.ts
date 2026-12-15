import { useCallback, useEffect, useRef, useState } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import type { DirectMessage, DmPresenceInfo, DmThreadState } from '../types/vibe';
import { WS_BASE } from '../services/apiBase';

export type DmRealtimeStatus = 'connected' | 'connecting' | 'reconnecting' | 'offline';

export type InboundWsEvent =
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

const DEMO_PROFILE_IDS = new Set(['user_maya', 'user_leo', 'user_sora']);

interface UseMessagesRealtimeOptions {
  enabled: boolean;
  firebaseUser: FirebaseUser | null;
  profileId: string;
  onAuthenticated: () => void;
  onPresenceUpdate: (userId: string, info: DmPresenceInfo) => void;
  onTypingChange: (partnerId: string, isTyping: boolean) => void;
  onMessageEvent: (eventType: 'new' | 'edited' | 'deleted' | 'reaction' | 'pinned', message: DirectMessage) => void;
  onThreadRead: (payload: { threadId: string; partnerId: string; messageIds: string[]; readAt: string }) => void;
  onThreadDelivered: (payload: { threadId: string; messageIds: string[]; deliveredAt: string }) => void;
  onThreadStateUpdate: (threadState: DmThreadState) => void;
}

export function useMessagesRealtime({
  enabled,
  firebaseUser,
  profileId,
  onAuthenticated,
  onPresenceUpdate,
  onTypingChange,
  onMessageEvent,
  onThreadRead,
  onThreadDelivered,
  onThreadStateUpdate,
}: UseMessagesRealtimeOptions) {
  const [status, setStatus] = useState<DmRealtimeStatus>('offline');
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const pingTimerRef = useRef<number | null>(null);
  const attemptsRef = useRef(0);
  const hasConnectedOnceRef = useRef(false);

  const callbacksRef = useRef({
    onAuthenticated,
    onPresenceUpdate,
    onTypingChange,
    onMessageEvent,
    onThreadRead,
    onThreadDelivered,
    onThreadStateUpdate,
  });
  callbacksRef.current = {
    onAuthenticated,
    onPresenceUpdate,
    onTypingChange,
    onMessageEvent,
    onThreadRead,
    onThreadDelivered,
    onThreadStateUpdate,
  };

  useEffect(() => {
    const canConnect =
      enabled &&
      typeof window !== 'undefined' &&
      (Boolean(firebaseUser) || DEMO_PROFILE_IDS.has(profileId));

    if (!canConnect) {
      setStatus('offline');
      return;
    }

    let disposed = false;

    const clearTimers = () => {
      if (reconnectTimerRef.current !== null) {
        window.clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      if (pingTimerRef.current !== null) {
        window.clearInterval(pingTimerRef.current);
        pingTimerRef.current = null;
      }
    };

    const connect = async () => {
      if (disposed) return;
      clearTimers();
      setStatus(hasConnectedOnceRef.current ? 'reconnecting' : 'connecting');

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = WS_BASE
        ? `${WS_BASE}/ws/messages`
        : `${protocol}//${window.location.host}/ws/messages`;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = async () => {
        if (disposed) {
          ws.close();
          return;
        }
        try {
          if (firebaseUser) {
            const token = await firebaseUser.getIdToken();
            ws.send(JSON.stringify({ type: 'auth', token }));
          } else {
            ws.send(JSON.stringify({ type: 'auth', demoProfileId: profileId }));
          }
        } catch {
          ws.close();
        }
      };

      ws.onmessage = (event) => {
        if (disposed) return;
        let data: InboundWsEvent;
        try {
          data = JSON.parse(String(event.data)) as InboundWsEvent;
        } catch {
          return;
        }

        switch (data.type) {
          case 'auth:ok':
            attemptsRef.current = 0;
            hasConnectedOnceRef.current = true;
            setStatus('connected');
            callbacksRef.current.onAuthenticated();
            pingTimerRef.current = window.setInterval(() => {
              if (ws.readyState === WebSocket.OPEN) {
                ws.send(JSON.stringify({ type: 'ping' }));
              }
            }, 25_000);
            break;
          case 'presence:update':
            callbacksRef.current.onPresenceUpdate(data.userId, {
              userId: data.userId,
              isOnline: data.online,
              lastActiveAt: data.lastActiveAt ?? null,
              canSeeLastActive: Boolean(data.lastActiveAt),
            });
            break;
          case 'typing':
            callbacksRef.current.onTypingChange(data.partnerId, data.isTyping);
            break;
          case 'message:new':
            callbacksRef.current.onMessageEvent('new', data.message);
            break;
          case 'message:edited':
            callbacksRef.current.onMessageEvent('edited', data.message);
            break;
          case 'message:deleted':
            callbacksRef.current.onMessageEvent('deleted', data.message);
            break;
          case 'message:reaction':
            callbacksRef.current.onMessageEvent('reaction', data.message);
            break;
          case 'message:pinned':
            callbacksRef.current.onMessageEvent('pinned', data.message);
            break;
          case 'thread:read':
            callbacksRef.current.onThreadRead(data);
            break;
          case 'thread:delivered':
            callbacksRef.current.onThreadDelivered(data);
            break;
          case 'thread:state':
            callbacksRef.current.onThreadStateUpdate(data.threadState);
            break;
          default:
            break;
        }
      };

      ws.onclose = () => {
        if (wsRef.current === ws) {
          wsRef.current = null;
        }
        clearTimers();
        if (disposed) return;
        const delayMs = Math.min(15_000, 1000 * Math.pow(2, attemptsRef.current));
        attemptsRef.current += 1;
        setStatus(hasConnectedOnceRef.current ? 'reconnecting' : 'offline');
        reconnectTimerRef.current = window.setTimeout(() => {
          void connect();
        }, delayMs);
      };

      ws.onerror = () => {
        // Closed via onclose
      };
    };

    void connect();

    return () => {
      disposed = true;
      clearTimers();
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      hasConnectedOnceRef.current = false;
    };
  }, [enabled, firebaseUser, profileId]);

  const sendTyping = useCallback((partnerId: string, isTyping: boolean) => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    ws.send(JSON.stringify({ type: isTyping ? 'typing:start' : 'typing:stop', partnerId }));
  }, []);

  const sendReadReceipt = useCallback((partnerId: string) => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    ws.send(JSON.stringify({ type: 'thread:read', partnerId }));
  }, []);

  return {
    status,
    sendTyping,
    sendReadReceipt,
  };
}
