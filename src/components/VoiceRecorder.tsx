import { useEffect, useRef, useState } from 'react';
import { Mic, Square, Upload, Trash2 } from 'lucide-react';

export interface CapturedAudioMeta {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  durationSec?: number;
  dataUrlPreview?: string;
}

interface VoiceRecorderProps {
  value: CapturedAudioMeta | null;
  onChange: (audio: CapturedAudioMeta | null) => void;
}

const ALLOWED_TYPES = new Set([
  'audio/webm',
  'audio/wav',
  'audio/mpeg',
  'audio/mp4',
  'audio/ogg',
  'audio/flac',
  'audio/x-m4a',
]);

const MAX_BYTES = 25 * 1024 * 1024; // 25 MB

export function VoiceRecorder({ value, onChange }: VoiceRecorderProps) {
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const startRecording = async () => {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError('In-browser recording is unavailable on this device. Please upload an audio file instead.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : 'audio/mp4';
      const recorder = new MediaRecorder(stream, { mimeType });
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: mimeType });
        if (blob.size > MAX_BYTES) {
          setError('Recording exceeds the 25 MB upload limit. Please record a shorter clip.');
          return;
        }
        const reader = new FileReader();
        reader.onloadend = () => {
          onChange({
            fileName: `voice_clip_${Date.now()}.${mimeType.includes('webm') ? 'webm' : 'm4a'}`,
            mimeType,
            sizeBytes: blob.size,
            durationSec: seconds,
            dataUrlPreview: typeof reader.result === 'string' && blob.size <= 4 * 1024 * 1024 ? reader.result : undefined,
          });
        };
        reader.readAsDataURL(blob);
        stream.getTracks().forEach((t) => t.stop());
      };
      recorderRef.current = recorder;
      recorder.start();
      setSeconds(0);
      setRecording(true);
      timerRef.current = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    } catch {
      setError('Microphone permission was denied. Enable microphone access or upload a recorded file.');
    }
  };

  const stopRecording = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setRecording(false);
    recorderRef.current?.stop();
  };

  const handleFileUpload = (file: File | undefined) => {
    setError(null);
    if (!file) return;
    if (!ALLOWED_TYPES.has(file.type)) {
      setError('Unsupported audio format. Accepted: WAV, MP3, M4A, WebM, OGG, or FLAC.');
      return;
    }
    if (file.size <= 0 || file.size > MAX_BYTES) {
      setError('File must be greater than 0 bytes and under 25 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => {
      onChange({
        fileName: file.name,
        mimeType: file.type,
        sizeBytes: file.size,
        dataUrlPreview: typeof reader.result === 'string' && file.size <= 4 * 1024 * 1024 ? reader.result : undefined,
      });
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-3 border border-slate-200 rounded-lg p-4 bg-slate-50/70">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-slate-900">Voice recording or audio upload</p>
          <p className="text-xs text-slate-500">Accepted: WAV, MP3, M4A, WebM, OGG, FLAC · Max 25 MB</p>
        </div>

        <div className="flex items-center gap-2">
          {!recording ? (
            <button
              type="button"
              onClick={startRecording}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 transition-colors min-h-[40px]"
            >
              <Mic className="h-4 w-4" aria-hidden="true" />
              Record Audio
            </button>
          ) : (
            <button
              type="button"
              onClick={stopRecording}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-white bg-red-600 rounded-md hover:bg-red-700 transition-colors min-h-[40px]"
            >
              <Square className="h-3.5 w-3.5" aria-hidden="true" />
              Stop ({seconds}s)
            </button>
          )}

          <label className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors cursor-pointer min-h-[40px]">
            <Upload className="h-4 w-4" aria-hidden="true" />
            Upload File
            <input
              type="file"
              accept="audio/wav,audio/mpeg,audio/mp4,audio/webm,audio/ogg,audio/flac,audio/x-m4a"
              className="sr-only"
              onChange={(e) => handleFileUpload(e.target.files?.[0])}
            />
          </label>
        </div>
      </div>

      {error && (
        <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-md px-3 py-2" role="alert">
          {error}
        </p>
      )}

      {value && (
        <div className="space-y-2 pt-2 border-t border-slate-200">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-mono text-slate-800 truncate">{value.fileName}</span>
            <div className="flex items-center gap-3 shrink-0 text-slate-500 tabular-nums">
              <span>{(value.sizeBytes / 1024).toFixed(0)} KB</span>
              <button
                type="button"
                onClick={() => onChange(null)}
                className="text-red-600 hover:text-red-800 inline-flex items-center gap-1"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Remove
              </button>
            </div>
          </div>
          {value.dataUrlPreview && (
            <audio controls src={value.dataUrlPreview} className="w-full h-9" />
          )}
        </div>
      )}
    </div>
  );
}
