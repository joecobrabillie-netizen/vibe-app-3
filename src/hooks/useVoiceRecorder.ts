import { useCallback, useEffect, useRef, useState } from 'react';
import {
  detectSupportedAudioMimeType,
  generateSimulatedWaveform,
  normalizeWaveform,
} from '../logic/chatMedia';

export interface RecordedVoiceNote {
  url: string;
  blob: Blob;
  durationSec: number;
  waveform: number[];
  mimeType?: string;
}

const LIVE_BAR_COUNT = 18;
const INITIAL_BARS = Array.from({ length: LIVE_BAR_COUNT }, () => 0.22);

export function useVoiceRecorder() {
  const [isRecording, setIsRecording] = useState(false);
  const [micBlocked, setMicBlocked] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [liveBars, setLiveBars] = useState<number[]>(INITIAL_BARS);
  const [previewNote, setPreviewNote] = useState<RecordedVoiceNote | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const detectedMimeRef = useRef<string | undefined>(undefined);
  const chunksRef = useRef<Blob[]>([]);
  const samplesRef = useRef<number[]>([]);
  const startTimeRef = useRef<number>(0);
  const timerRef = useRef<number | null>(null);
  const waveIntervalRef = useRef<number | null>(null);
  const previewUrlRef = useRef<string | null>(null);

  const stopTracksAndTimers = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (waveIntervalRef.current !== null) {
      window.clearInterval(waveIntervalRef.current);
      waveIntervalRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => undefined);
      audioCtxRef.current = null;
    }
    analyserRef.current = null;
    mediaRecorderRef.current = null;
    detectedMimeRef.current = undefined;
  }, []);

  const discardPreview = useCallback(() => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setPreviewNote(null);
  }, []);

  useEffect(() => {
    return () => {
      const recorder = mediaRecorderRef.current;
      if (recorder && recorder.state !== 'inactive') {
        recorder.onstop = null;
        try {
          recorder.stop();
        } catch {
          // Ignore unmount stop error
        }
      }
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
        previewUrlRef.current = null;
      }
      stopTracksAndTimers();
    };
  }, [stopTracksAndTimers]);

  const startLiveMeters = useCallback(() => {
    startTimeRef.current = Date.now();
    setElapsedSec(0);
    setLiveBars(INITIAL_BARS);

    timerRef.current = window.setInterval(() => {
      const secs = Math.floor((Date.now() - startTimeRef.current) / 1000);
      setElapsedSec(secs);
    }, 200);

    waveIntervalRef.current = window.setInterval(() => {
      let amplitude = 0.22;
      const analyser = analyserRef.current;

      if (analyser) {
        const data = new Uint8Array(analyser.frequencyBinCount);
        analyser.getByteTimeDomainData(data);
        let sumSq = 0;
        for (let i = 0; i < data.length; i++) {
          const centered = (data[i] - 128) / 128;
          sumSq += centered * centered;
        }
        const rms = Math.sqrt(sumSq / data.length);
        amplitude = Math.max(0.2, Math.min(1, rms * 4.2 + 0.18));
      } else {
        const t = (Date.now() - startTimeRef.current) / 180;
        amplitude = Math.max(0.2, Math.min(0.85, 0.36 + 0.24 * Math.sin(t)));
      }

      samplesRef.current.push(amplitude);
      setLiveBars((prev) => [...prev.slice(1), Number(amplitude.toFixed(2))]);
    }, 120);
  }, []);

  const clearMicBlocked = useCallback(() => {
    setMicBlocked(false);
  }, []);

  const startRecording = useCallback(async () => {
    discardPreview();
    stopTracksAndTimers();
    chunksRef.current = [];
    samplesRef.current = [];
    setMicBlocked(false);

    const hasMediaRecorder =
      typeof navigator !== 'undefined' &&
      Boolean(navigator.mediaDevices?.getUserMedia) &&
      typeof MediaRecorder !== 'undefined';

    if (!hasMediaRecorder) {
      setMicBlocked(true);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          if (ctx.state === 'suspended') {
            void ctx.resume().catch(() => undefined);
          }
          const source = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 256;
          source.connect(analyser);
          audioCtxRef.current = ctx;
          analyserRef.current = analyser;
        }
      } catch {
        // Live visual analyser is optional; audio capture continues normally
      }

      const detectedMime = detectSupportedAudioMimeType();
      detectedMimeRef.current = detectedMime;

      const recorder = detectedMime
        ? new MediaRecorder(stream, { mimeType: detectedMime })
        : new MediaRecorder(stream);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start(200);
      setIsRecording(true);
      startLiveMeters();
    } catch {
      stopTracksAndTimers();
      setIsRecording(false);
      setMicBlocked(true);
    }
  }, [discardPreview, startLiveMeters, stopTracksAndTimers]);

  const cancelRecording = useCallback(() => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      recorder.onstop = null;
      try {
        recorder.stop();
      } catch {
        // Ignore stop race
      }
    }
    stopTracksAndTimers();
    discardPreview();
    chunksRef.current = [];
    samplesRef.current = [];
    setIsRecording(false);
    setElapsedSec(0);
    setLiveBars(INITIAL_BARS);
  }, [discardPreview, stopTracksAndTimers]);

  const stopAndExport = useCallback(async (): Promise<RecordedVoiceNote | null> => {
    const recorder = mediaRecorderRef.current;
    if (!isRecording || !recorder) return null;

    const durationSec = Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000));
    const collectedSamples = [...samplesRef.current];
    const detectedMime = detectedMimeRef.current;

    const audioBlob = await new Promise<Blob | null>((resolve) => {
      const finalizeBlob = () => {
        const mimeType = detectedMime || recorder.mimeType || undefined;
        if (chunksRef.current.length === 0) {
          resolve(null);
          return;
        }
        const blob = mimeType
          ? new Blob(chunksRef.current, { type: mimeType })
          : new Blob(chunksRef.current);
        resolve(blob.size > 0 ? blob : null);
      };

      if (recorder.state === 'inactive') {
        finalizeBlob();
        return;
      }

      recorder.onstop = finalizeBlob;
      recorder.onerror = () => resolve(null);

      try {
        if (typeof recorder.requestData === 'function') {
          try {
            recorder.requestData();
          } catch {
            // Optional flush before stop
          }
        }
        recorder.stop();
      } catch {
        resolve(null);
      }
    });

    stopTracksAndTimers();
    chunksRef.current = [];
    samplesRef.current = [];
    setIsRecording(false);
    setElapsedSec(0);
    setLiveBars(INITIAL_BARS);

    if (!audioBlob || audioBlob.size === 0) {
      return null;
    }

    const audioUrl = URL.createObjectURL(audioBlob);
    const waveform =
      collectedSamples.length >= 4
        ? normalizeWaveform(collectedSamples, 26)
        : generateSimulatedWaveform(Date.now(), 26);

    return {
      url: audioUrl,
      blob: audioBlob,
      durationSec,
      waveform,
      mimeType: audioBlob.type || detectedMime,
    };
  }, [isRecording, stopTracksAndTimers]);

  const stopToPreview = useCallback(async (): Promise<RecordedVoiceNote | null> => {
    const note = await stopAndExport();
    if (!note) return null;
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
    }
    previewUrlRef.current = note.url;
    setPreviewNote(note);
    return note;
  }, [stopAndExport]);

  return {
    isRecording,
    micBlocked,
    elapsedSec,
    liveBars,
    previewNote,
    startRecording,
    cancelRecording,
    stopAndExport,
    stopToPreview,
    discardPreview,
    clearMicBlocked,
  };
}
