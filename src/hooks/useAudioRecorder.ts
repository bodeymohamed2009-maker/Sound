import { useCallback, useEffect, useRef, useState } from 'react';

export type RecordingTarget = 'host' | 'guest' | 'auto' | null;

interface UseAudioRecorderOptions {
  onAudioCaptured: (base64: string, mimeType: string, target: 'host' | 'guest' | 'auto') => void;
  onError: (message: string) => void;
}

const BAR_COUNT = 28;
const EMPTY_LEVELS = Array.from({ length: BAR_COUNT }, () => 0.08);

function pickSupportedMimeType(): string {
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ];
  for (const type of candidates) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(type)) {
      return type;
    }
  }
  return '';
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result as string;
      const commaIndex = result.indexOf(',');
      resolve(commaIndex >= 0 ? result.slice(commaIndex + 1) : result);
    };
    reader.onerror = () => reject(new Error('تعذر قراءة ملف الصوت المسجل.'));
    reader.readAsDataURL(blob);
  });
}

export function useAudioRecorder({ onAudioCaptured, onError }: UseAudioRecorderOptions) {
  const [activeTarget, setActiveTarget] = useState<RecordingTarget>(null);
  const [levels, setLevels] = useState<number[]>(EMPTY_LEVELS);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [vadSpeechDetected, setVadSpeechDetected] = useState(false);

  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rafRef = useRef<number | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const targetRef = useRef<RecordingTarget>(null);
  const startTimeRef = useRef<number>(0);
  const vadModeRef = useRef<boolean>(false);
  const vadPausedRef = useRef<boolean>(false);
  const hasSpokenInTurnRef = useRef<boolean>(false);
  const speechStartMsRef = useRef<number>(0);
  const lastSpeechMsRef = useRef<number>(0);
  const discardNextStopRef = useRef<boolean>(false);

  const onAudioCapturedRef = useRef(onAudioCaptured);
  onAudioCapturedRef.current = onAudioCaptured;

  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;

  const cleanupAudioGraph = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    analyserRef.current = null;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setLevels(EMPTY_LEVELS);
    setElapsedMs(0);
    setVadSpeechDetected(false);
  }, []);

  const stopRecording = useCallback((discard = false) => {
    vadModeRef.current = false;
    discardNextStopRef.current = discard;
    const rec = recorderRef.current;
    if (rec && rec.state !== 'inactive') {
      rec.stop();
    } else {
      cleanupAudioGraph();
      targetRef.current = null;
      setActiveTarget(null);
    }
  }, [cleanupAudioGraph]);

  const startInternalRecorder = useCallback(
    (stream: MediaStream, target: 'host' | 'guest' | 'auto', isVad: boolean) => {
      const mimeType = pickSupportedMimeType();
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      recorderRef.current = recorder;
      chunksRef.current = [];
      startTimeRef.current = Date.now();
      hasSpokenInTurnRef.current = false;
      speechStartMsRef.current = 0;
      lastSpeechMsRef.current = Date.now();
      discardNextStopRef.current = false;
      setVadSpeechDetected(false);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        const wasDiscarded = discardNextStopRef.current;
        const capturedChunks = chunksRef.current;
        const recMime = recorder.mimeType || mimeType || 'audio/webm';
        chunksRef.current = [];

        if (!wasDiscarded && capturedChunks.length > 0) {
          const blob = new Blob(capturedChunks, { type: recMime });
          if (blob.size > 600) {
            try {
              const base64 = await blobToBase64(blob);
              onAudioCapturedRef.current(base64, recMime, target);
            } catch (err) {
              onErrorRef.current(
                err instanceof Error ? err.message : 'تعذر تحويل التسجيل الصوتي.',
              );
            }
          }
        }

        // In hands-free VAD mode, we wait until resumeVadTurn() is called after translation/TTS finishes,
        // or immediately restart if this was just an idle buffer flush.
        if (isVad && vadModeRef.current && streamRef.current && !vadPausedRef.current && wasDiscarded) {
          startInternalRecorder(streamRef.current, 'auto', true);
          return;
        }

        if (!vadModeRef.current) {
          cleanupAudioGraph();
          targetRef.current = null;
          setActiveTarget(null);
        }
      };

      recorder.start(250);
    },
    [cleanupAudioGraph],
  );

  const startRecording = useCallback(
    async (target: 'host' | 'guest' | 'auto', options?: { vad?: boolean }) => {
      const isVad = Boolean(options?.vad);
      try {
        // Stop any existing session cleanly
        if (recorderRef.current && recorderRef.current.state !== 'inactive') {
          discardNextStopRef.current = true;
          recorderRef.current.stop();
        }
        cleanupAudioGraph();

        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
        streamRef.current = stream;
        targetRef.current = target;
        vadModeRef.current = isVad;
        vadPausedRef.current = false;
        setActiveTarget(target);

        const audioCtx = new AudioContext();
        audioCtxRef.current = audioCtx;
        const source = audioCtx.createMediaStreamSource(stream);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 128;
        analyser.smoothingTimeConstant = 0.72;
        source.connect(analyser);
        analyserRef.current = analyser;

        const freqData = new Uint8Array(analyser.frequencyBinCount);
        const timeData = new Uint8Array(analyser.fftSize);

        startInternalRecorder(stream, target, isVad);

        const tick = () => {
          if (!analyserRef.current) return;
          analyserRef.current.getByteFrequencyData(freqData);
          analyserRef.current.getByteTimeDomainData(timeData);

          // Sample bars across the voice frequency spectrum
          const nextLevels: number[] = [];
          const step = Math.max(1, Math.floor((freqData.length * 0.75) / BAR_COUNT));
          for (let i = 0; i < BAR_COUNT; i++) {
            const val = freqData[Math.min(freqData.length - 1, i * step)] / 255;
            nextLevels.push(Math.max(0.08, Math.min(1, val * 1.35)));
          }
          setLevels(nextLevels);
          setElapsedMs(Date.now() - startTimeRef.current);

          if (vadModeRef.current && !vadPausedRef.current) {
            // Compute RMS energy for Voice Activity Detection
            let sumSq = 0;
            for (let i = 0; i < timeData.length; i++) {
              const norm = (timeData[i] - 128) / 128;
              sumSq += norm * norm;
            }
            const rms = Math.sqrt(sumSq / timeData.length);
            const now = Date.now();

            if (rms > 0.025) {
              if (!speechStartMsRef.current) {
                speechStartMsRef.current = now;
              }
              if (now - speechStartMsRef.current > 140) {
                hasSpokenInTurnRef.current = true;
                setVadSpeechDetected(true);
              }
              lastSpeechMsRef.current = now;
            } else {
              speechStartMsRef.current = 0;
            }

            const rec = recorderRef.current;
            if (rec && rec.state === 'recording') {
              const silenceDuration = now - lastSpeechMsRef.current;
              const turnDuration = now - startTimeRef.current;

              if (hasSpokenInTurnRef.current && (silenceDuration > 1250 || turnDuration > 15000)) {
                vadPausedRef.current = true;
                discardNextStopRef.current = false;
                rec.stop();
              } else if (!hasSpokenInTurnRef.current && turnDuration > 7000) {
                // Flush stale silent pre-roll buffer
                discardNextStopRef.current = true;
                rec.stop();
              }
            }
          }

          rafRef.current = requestAnimationFrame(tick);
        };

        rafRef.current = requestAnimationFrame(tick);
      } catch (err) {
        cleanupAudioGraph();
        targetRef.current = null;
        setActiveTarget(null);
        const msg =
          err instanceof DOMException && err.name === 'NotAllowedError'
            ? 'يرجى السماح بالوصول إلى الميكروفون من إعدادات المتصفح لبدء الترجمة الصوتية.'
            : 'تعذر تشغيل الميكروفون. تأكد من توصيل ميكروفون صالح.';
        onErrorRef.current(msg);
      }
    },
    [cleanupAudioGraph, startInternalRecorder],
  );

  const pauseVad = useCallback(() => {
    vadPausedRef.current = true;
    setVadSpeechDetected(false);
    const rec = recorderRef.current;
    if (vadModeRef.current && rec && rec.state === 'recording') {
      discardNextStopRef.current = true;
      rec.stop();
    }
  }, []);

  const resumeVadTurn = useCallback(() => {
    if (!vadModeRef.current || !streamRef.current) return;
    vadPausedRef.current = false;
    const rec = recorderRef.current;
    if (!rec || rec.state === 'inactive') {
      startInternalRecorder(streamRef.current, 'auto', true);
    }
  }, [startInternalRecorder]);

  useEffect(() => {
    return () => {
      vadModeRef.current = false;
      discardNextStopRef.current = true;
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        recorderRef.current.stop();
      }
      cleanupAudioGraph();
    };
  }, [cleanupAudioGraph]);

  return {
    activeTarget,
    levels,
    elapsedMs,
    vadSpeechDetected,
    startRecording,
    stopRecording,
    pauseVad,
    resumeVadTurn,
  };
}
