import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Square } from 'lucide-react';

export default function CommunicationRecorder({
  transcript,
  onTranscriptChange,
  onStopAndSubmit,
  disabled,
  submitting,
}) {
  const SpeechRecognition =
    typeof window !== 'undefined'
      ? window.SpeechRecognition || window.webkitSpeechRecognition
      : null;

  const [recording, setRecording] = useState(false);
  const [speechNotice, setSpeechNotice] = useState(
    SpeechRecognition ? '' : 'Web Speech API is not supported in this browser. You can type your response below.'
  );
  const recognitionRef = useRef(null);
  const baseTextRef = useRef('');

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore cleanup errors
      }
    };
  }, []);

  const startRecording = () => {
    if (!SpeechRecognition) return;
    setSpeechNotice('');
    baseTextRef.current = transcript ? `${transcript.trim()} ` : '';

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'en-US';

    recognition.onresult = (event) => {
      let combined = '';
      for (let i = 0; i < event.results.length; i += 1) {
        combined += event.results[i][0].transcript;
      }
      onTranscriptChange(`${baseTextRef.current}${combined}`.trim());
    };

    recognition.onerror = (event) => {
      setRecording(false);
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        setSpeechNotice('Microphone permission was denied. Please type your response below.');
      } else {
        setSpeechNotice(`Speech recognition error (${event.error}). You can type your response below.`);
      }
    };

    recognition.onend = () => {
      setRecording(false);
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
      setRecording(true);
    } catch {
      setSpeechNotice('Could not start microphone recording. You can type your response below.');
    }
  };

  const handleStopAndSubmit = () => {
    if (recording) {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
      setRecording(false);
    }
    onStopAndSubmit();
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        {SpeechRecognition && !recording && (
          <button
            type="button"
            disabled={disabled || submitting}
            onClick={startRecording}
            className="inline-flex items-center gap-2 rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
          >
            <Mic className="h-4 w-4" />
            Start Recording
          </button>
        )}

        {recording && (
          <button
            type="button"
            disabled={submitting}
            onClick={handleStopAndSubmit}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <Square className="h-3.5 w-3.5 fill-current" />
            Stop &amp; Submit
          </button>
        )}

        {recording && (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-600">
            <span className="h-2 w-2 animate-pulse rounded-full bg-rose-600" />
            Listening...
          </span>
        )}
      </div>

      {speechNotice && (
        <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
          <MicOff className="h-4 w-4 shrink-0" />
          <span>{speechNotice}</span>
        </div>
      )}

      <div>
        <label className="block text-xs font-medium text-slate-600">
          Transcript (live speech or typed fallback)
        </label>
        <textarea
          rows={5}
          disabled={disabled}
          value={transcript}
          onChange={(e) => onTranscriptChange(e.target.value)}
          placeholder="Click 'Start Recording' to speak, or type your response here..."
          className="mt-1 w-full rounded-xl border border-slate-300 p-3 text-sm focus:border-brand-500 focus:outline-none"
        />
      </div>
    </div>
  );
}
