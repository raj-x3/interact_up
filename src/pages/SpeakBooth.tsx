import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import { useApi } from '../services/opportunities';
import { useUserData } from '../services/userData';
import { analyzeTranscript } from '../utils/speakMetrics';
import './matches.css';

type FeedbackResult = {
  automated: true;
  disclaimer: string;
  totalScore: number;
  maxScore: number;
  criteria: { key: string; label: string; score: number; maxPoints: number; evidence: string }[];
  summary: string;
  improvements: string[];
};

const PROMPTS = [
  'A small habit that changed your week.',
  'Explain your favourite subject to a ten-year-old.',
  'Should teamwork be graded? Take a side.',
  'Pitch an idea that would improve your campus.',
  'A time you changed your mind.',
  'What makes someone a good listener?',
];
const LIMIT = 30;
type Stage = 'ready' | 'asking' | 'countdown' | 'recording' | 'paused' | 'done';
type SpeechRecognitionLike = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((e: any) => void) | null;
  onerror: ((e: any) => void) | null;
  start: () => void;
  stop: () => void;
};
type SavedSession = { id: number; prompt: string; duration_seconds: number; transcript: string; created_at: string; metrics: { wpm?: number; fillerCount?: number; pace?: string } };

function getSpeechCtor(): (new () => SpeechRecognitionLike) | null {
  const w = window as any;
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function SpeakBoothPage() {
  const [, , { user }] = useUserData();
  const statusRes = useApi<{ aiFeedbackConfigured: boolean; note: string } | null>('/speak/status', null);
  const sessionsRes = useApi<SavedSession[]>('/speak/sessions', []);

  const [prompt, setPrompt] = useState(0);
  const [stage, setStage] = useState<Stage>('ready');
  const [count, setCount] = useState(3);
  const [left, setLeft] = useState(LIMIT);
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  const [transcript, setTranscript] = useState('');
  const [speechError, setSpeechError] = useState('');
  const [speechSupported] = useState(() => (typeof window !== 'undefined' ? Boolean(getSpeechCtor()) : false));
  const [consent, setConsent] = useState(false);
  const [saveNote, setSaveNote] = useState('');
  const [aiNote, setAiNote] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [feedback, setFeedback] = useState<FeedbackResult | null>(null);

  const canvas = useRef<HTMLCanvasElement>(null);
  const live = useRef<{
    stream?: MediaStream;
    audio?: AudioContext;
    rec?: MediaRecorder;
    speech?: SpeechRecognitionLike;
    frame?: number;
    finalText: string;
    token: number;
  }>({ token: 0, finalText: '' });

  const elapsed = LIMIT - left;
  const metrics = useMemo(
    () => analyzeTranscript(transcript, Math.max(1, elapsed), PROMPTS[prompt]),
    [transcript, elapsed, prompt],
  );

  const release = () => {
    const l = live.current;
    try { l.speech?.stop(); } catch { /* ignore */ }
    l.stream?.getTracks().forEach((t) => t.stop());
    if (l.frame) cancelAnimationFrame(l.frame);
    if (l.audio && l.audio.state !== 'closed') void l.audio.close();
  };

  // Leaving the page must turn the microphone off.
  useEffect(() => () => {
    live.current.token++;
    const r = live.current.rec;
    if (r) r.onstop = null;
    if (r && r.state !== 'inactive') r.stop();
    release();
  }, []);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  // Draw a subtle idle baseline so the canvas is never an empty blank gap.
  useEffect(() => {
    if (stage !== 'ready') return;
    const c = canvas.current, ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.beginPath();
    ctx.moveTo(0, c.height / 2);
    ctx.lineTo(c.width, c.height / 2);
    ctx.strokeStyle = 'rgba(11, 22, 44, 0.16)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }, [stage]);

  const draw = (analyser: AnalyserNode) => {
    const data = new Uint8Array(analyser.fftSize);
    const tick = () => {
      const c = canvas.current, ctx = c?.getContext('2d');
      if (c && ctx) {
        analyser.getByteTimeDomainData(data);
        ctx.clearRect(0, 0, c.width, c.height);
        ctx.beginPath();
        data.forEach((v, i) => ctx.lineTo((i / (data.length - 1)) * c.width, (v / 255) * c.height));
        ctx.strokeStyle = '#315fc4';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      live.current.frame = requestAnimationFrame(tick);
    };
    tick();
  };

  const start = async () => {
    setError('');
    setSpeechError('');
    setSaveNote('');
    setAiNote('');
    setFeedback(null);
    setTranscript('');
    live.current.finalText = '';
    setUrl('');
    setLeft(LIMIT);
    setStage('asking');
    const token = ++live.current.token;
    try {
      if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) throw new Error('unsupported');
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (token !== live.current.token) { stream.getTracks().forEach((t) => t.stop()); return; }
      live.current.stream = stream;
      setCount(3);
      setStage('countdown');
    } catch (e) {
      const name = (e as Error).name;
      setError(
        name === 'NotAllowedError'
          ? 'Microphone access was blocked. Allow it in your browser settings and try again.'
          : name === 'NotFoundError'
            ? 'No microphone was found.'
            : 'Recording is not available in this browser. Use HTTPS or localhost.',
      );
      setStage('ready');
    }
  };

  const record = () => {
    const stream = live.current.stream!;
    const rec = new MediaRecorder(stream);
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => chunks.push(e.data);
    rec.onstop = () => {
      setUrl(URL.createObjectURL(new Blob(chunks, { type: rec.mimeType })));
      setStage('done');
      release();
    };
    rec.onerror = () => {
      setError('Recording failed unexpectedly. Please try again.');
      setStage('ready');
      release();
    };

    const audio = new AudioContext();
    const analyser = audio.createAnalyser();
    audio.createMediaStreamSource(stream).connect(analyser);

    const SpeechCtor = getSpeechCtor();
    if (SpeechCtor) {
      try {
        const speech = new SpeechCtor();
        speech.continuous = true;
        speech.interimResults = true;
        speech.lang = 'en-US';
        speech.onresult = (event: any) => {
          let interim = '';
          for (let i = event.resultIndex; i < event.results.length; i++) {
            const part = event.results[i][0]?.transcript ?? '';
            if (event.results[i].isFinal) live.current.finalText += `${part} `;
            else interim += part;
          }
          setTranscript(`${live.current.finalText}${interim}`.trim());
        };
        speech.onerror = (ev: any) => {
          if (ev?.error && ev.error !== 'aborted' && ev.error !== 'no-speech') {
            setSpeechError(`Browser transcription stopped (${ev.error}). Your audio recording is unaffected.`);
          }
        };
        speech.start();
        live.current.speech = speech;
      } catch {
        setSpeechError('Live browser transcription could not start. Audio recording continues normally.');
      }
    }

    Object.assign(live.current, { rec, audio });
    rec.start();
    draw(analyser);
    setStage('recording');
  };

  const stop = () => {
    if (live.current.rec?.state !== 'inactive') live.current.rec?.stop();
  };

  useEffect(() => {
    if (stage === 'countdown') {
      const t = setTimeout(() => (count > 1 ? setCount(count - 1) : record()), 1000);
      return () => clearTimeout(t);
    }
    if (stage === 'recording') {
      if (left <= 0) { stop(); return; }
      const t = setTimeout(() => setLeft(left - 1), 1000);
      return () => clearTimeout(t);
    }
  }, [stage, count, left]);

  const saveSession = async () => {
    setSaveNote('');
    if (!consent) {
      setSaveNote('Please tick the consent box before saving.');
      return;
    }
    try {
      await api('POST', '/speak/sessions', {
        prompt: PROMPTS[prompt],
        duration_seconds: Math.max(1, elapsed),
        transcript,
        metrics,
        consent: true,
      });
      setSaveNote('Session saved to your account.');
      void sessionsRes.reload();
    } catch (e) {
      setSaveNote((e as Error).message);
    }
  };

  const requestAiFeedback = async () => {
    setAiNote('');
    setFeedback(null);
    if (!consent) {
      setAiNote('Please tick the consent box before sending your transcript for automated feedback.');
      return;
    }
    setAiBusy(true);
    try {
      const res = await api<FeedbackResult>('POST', '/speak/analyze', {
        prompt: PROMPTS[prompt],
        transcript,
        duration_seconds: Math.max(1, elapsed),
        filler_count: metrics.fillerCount,
        consent: true,
      });
      setFeedback(res);
    } catch (e) {
      setAiNote((e as Error).message);
    } finally {
      setAiBusy(false);
    }
  };

  const busy = stage === 'recording' || stage === 'paused';

  return (
    <div className="mx" style={{ maxWidth: 760 }} data-no-motion>
      <p className="text-xs uppercase tracking-[0.14em] text-[#5C6677]">Communication Practice</p>
      <h1 className="font-display">Speak Booth</h1>
      <p className="mt-2 text-[#334155]">
        30 seconds, one prompt, no script. Audio stays in this browser tab unless you download it. Transcripts and metrics are generated only from real speech — never invented.
      </p>

      <h2 className="text-2xl font-bold mt-6">{PROMPTS[prompt]}</h2>
      <p className="text-5xl font-black my-4" aria-hidden="true">
        {stage === 'countdown' ? count : `0:${String(left).padStart(2, '0')}`}
      </p>
      <p role="status">
        {error || {
          ready: 'Ready when you are.',
          asking: 'Waiting for microphone permission…',
          countdown: 'Get ready…',
          recording: 'Recording.',
          paused: 'Paused.',
          done: 'Done. Listen back, review your real metrics, or try again.',
        }[stage]}
      </p>
      <canvas ref={canvas} width={520} height={72} className="w-full h-[72px] my-3 rounded-xl bg-white/60 border border-[#0B162C]/8" aria-hidden="true" />

      <div className="mx-actions">
        {(stage === 'ready' || stage === 'done') && (
          <>
            <button type="button" className="mx-btn mx-go" onClick={start}>{stage === 'done' ? 'Try again' : 'Start'}</button>
            <button type="button" className="mx-btn" onClick={() => {
              setPrompt((prompt + 1) % PROMPTS.length);
              setUrl('');
              setTranscript('');
              setLeft(LIMIT);
              setStage('ready');
            }}>
              New prompt
            </button>
          </>
        )}
        {busy && (
          <>
            <button type="button" className="mx-btn" onClick={() => {
              const r = live.current.rec!;
              if (stage === 'recording') { r.pause(); setStage('paused'); } else { r.resume(); setStage('recording'); }
            }}>
              {stage === 'paused' ? 'Resume' : 'Pause'}
            </button>
            <button type="button" className="mx-btn mx-go" onClick={stop}>Stop</button>
          </>
        )}
      </div>

      {url && (
        <div className="mt-6 rounded-2xl border border-[#0B162C]/12 bg-white/80 p-5">
          <audio controls src={url} className="w-full" />
          <a className="underline inline-block mt-2 text-sm" href={url} download="speak-booth-recording">Download recording</a>
        </div>
      )}

      <section className="mt-8 rounded-2xl border border-[#0B162C]/12 bg-white/80 p-5 space-y-3">
        <h3 className="font-bold text-lg">Live Transcript & Deterministic Metrics</h3>
        {!speechSupported && (
          <p className="text-sm text-[#5C6677]">
            This browser does not support Web Speech API transcription. Recording and playback still work, and no fake transcript will be displayed.
          </p>
        )}
        {speechError && <p role="alert" className="text-sm text-amber-800">{speechError}</p>}
        <p className="text-sm text-[#0B162C] whitespace-pre-wrap rounded-xl bg-[#FAF8F4] p-3 min-h-[56px]">
          {transcript || (stage === 'recording' ? 'Listening for speech…' : 'No transcript captured yet.')}
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            ['Words / min', metrics.wordCount ? metrics.wpm : '—'],
            ['Pace', metrics.pace === 'insufficient_data' ? '—' : metrics.pace],
            ['Fillers', `${metrics.fillerCount} (${metrics.fillerRatio}%)`],
            ['Topic overlap', metrics.topicOverlapPercent !== null ? `${metrics.topicOverlapPercent}%` : '—'],
          ].map(([label, val]) => (
            <div key={String(label)} className="rounded-xl border border-[#0B162C]/10 p-3">
              <span className="block text-xs text-[#5C6677]">{label}</span>
              <strong className="text-lg capitalize">{val}</strong>
            </div>
          ))}
        </div>
        {Object.keys(metrics.fillers).length > 0 && (
          <p className="text-xs text-[#5C6677]">
            Detected fillers: {Object.entries(metrics.fillers).map(([w, c]) => `${w} (${c})`).join(', ')}
          </p>
        )}
        {statusRes.data && (
          <p className="text-xs text-[#5C6677] border-t border-[#0B162C]/10 pt-3">
            {statusRes.data.note}
          </p>
        )}
      </section>

      {stage === 'done' && (
        <section className="mt-6 rounded-2xl border border-[#0B162C]/12 bg-white/80 p-5 space-y-3">
          <h3 className="font-bold text-lg">Save or Analyse</h3>
          {!user ? (
            <p className="text-sm"><Link className="underline" to="/account">Log in</Link> to save session transcripts and metrics to your account.</p>
          ) : (
            <>
              <label className="mx-check text-sm">
                <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
                I consent to storing this session prompt, transcript, and computed metrics in my account. I can delete it anytime.
              </label>
              <div className="mx-actions justify-start">
                <button type="button" className="mx-btn mx-go" onClick={saveSession}>Save session</button>
                <button type="button" className="mx-btn" disabled={aiBusy} onClick={requestAiFeedback}>
                  {aiBusy ? 'Analysing…' : 'Request automated rubric feedback'}
                </button>
              </div>
              <p role="status" className="text-sm">{saveNote || aiNote}</p>
              {feedback && (
                <div className="mt-4 rounded-xl border border-[#0B162C]/12 bg-[#FAF8F4] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <strong className="text-xl">Automated Score: {feedback.totalScore} / {feedback.maxScore}</strong>
                    <span className="text-xs uppercase tracking-[0.08em] font-semibold text-[#5C6677]">Automated feedback</span>
                  </div>
                  <p className="text-xs text-[#5C6677]">{feedback.disclaimer}</p>
                  <p className="text-sm text-[#0B162C]">{feedback.summary}</p>
                  <ul className="space-y-2 text-sm">
                    {feedback.criteria.map((c) => (
                      <li key={c.key} className="border-t border-[#0B162C]/8 pt-2">
                        <div className="flex justify-between font-medium">
                          <span>{c.label}</span>
                          <span>{c.score} / {c.maxPoints}</span>
                        </div>
                        <p className="text-xs text-[#5C6677] mt-0.5">{c.evidence}</p>
                      </li>
                    ))}
                  </ul>
                  <div className="border-t border-[#0B162C]/10 pt-2">
                    <strong className="text-xs uppercase tracking-[0.08em]">Actionable improvements</strong>
                    <ul className="list-disc pl-5 text-sm mt-1 space-y-1">
                      {feedback.improvements.map((imp, i) => <li key={i}>{imp}</li>)}
                    </ul>
                  </div>
                </div>
              )}
            </>
          )}
        </section>
      )}

      {user && (
        <section className="mt-8">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-bold text-lg">Your Saved Sessions ({sessionsRes.data.length})</h3>
            {sessionsRes.data.length > 0 && (
              <button
                type="button"
                className="text-xs underline text-[#5C6677]"
                onClick={() => api('DELETE', '/speak/sessions').then(() => sessionsRes.reload())}
              >
                Delete all
              </button>
            )}
          </div>
          <ul className="mx-list mt-2">
            {!sessionsRes.data.length && <li>No saved sessions yet.</li>}
            {sessionsRes.data.map((s) => (
              <li key={s.id}>
                <small>{s.created_at.slice(0, 16)} · {s.duration_seconds}s · {s.metrics?.wpm ?? 0} WPM</small>
                <strong>{s.prompt}</strong>
                {s.transcript && <span className="text-sm">{s.transcript}</span>}
                <button
                  type="button"
                  className="text-xs underline text-red-700"
                  onClick={() => api('DELETE', `/speak/sessions/${s.id}`).then(() => sessionsRes.reload())}
                >
                  Delete
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
