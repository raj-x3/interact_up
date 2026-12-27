const FILLER_PHRASES = ['you know', 'i mean', 'sort of', 'kind of'];
const FILLER_WORDS = ['um', 'uh', 'er', 'ah', 'like', 'basically', 'actually', 'literally', 'so', 'right'];
const STOP_WORDS = new Set([
  'the', 'and', 'for', 'that', 'this', 'with', 'from', 'your', 'about', 'would', 'should', 'could',
  'have', 'has', 'had', 'are', 'was', 'were', 'been', 'being', 'will', 'what', 'when', 'where', 'who',
  'how', 'why', 'not', 'but', 'into', 'over', 'some', 'more', 'most', 'very', 'just', 'than', 'then',
]);

export interface SpeakingMetrics {
  wordCount: number;
  durationSeconds: number;
  wpm: number;
  pace: 'slow' | 'steady' | 'fast' | 'insufficient_data';
  fillerCount: number;
  fillerRatio: number;
  fillers: Record<string, number>;
  avgWordsPerSentence: number;
  topicOverlapPercent: number | null;
  matchedTopicWords: string[];
}

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9'\s-]/g, ' ')
    .split(/\s+/)
    .map((w) => w.replace(/^['-]+|['-]+$/g, ''))
    .filter(Boolean);
}

/**
 * Deterministic metrics computed strictly from real transcript text and elapsed duration.
 * Never fabricates scores when transcript or duration is missing.
 */
export function analyzeTranscript(transcript: string, durationSeconds: number, prompt = ''): SpeakingMetrics {
  const safeDuration = Math.max(0, Number.isFinite(durationSeconds) ? durationSeconds : 0);
  const words = tokenize(transcript);
  const wordCount = words.length;
  const wpm = wordCount > 0 && safeDuration > 0 ? Math.round((wordCount / safeDuration) * 60) : 0;

  let pace: SpeakingMetrics['pace'] = 'insufficient_data';
  if (wordCount >= 5 && safeDuration >= 5) {
    if (wpm < 110) pace = 'slow';
    else if (wpm <= 160) pace = 'steady';
    else pace = 'fast';
  }

  const lower = transcript.toLowerCase();
  const fillers: Record<string, number> = {};
  let fillerCount = 0;

  for (const phrase of FILLER_PHRASES) {
    const matches = lower.match(new RegExp(`\\b${phrase}\\b`, 'g'));
    if (matches?.length) {
      fillers[phrase] = matches.length;
      fillerCount += matches.length;
    }
  }
  for (const word of FILLER_WORDS) {
    const matches = lower.match(new RegExp(`\\b${word}\\b`, 'g'));
    if (matches?.length) {
      fillers[word] = matches.length;
      fillerCount += matches.length;
    }
  }

  const sentences = transcript
    .split(/[.!?]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const avgWordsPerSentence = wordCount > 0 ? Math.round((wordCount / Math.max(1, sentences.length)) * 10) / 10 : 0;
  const fillerRatio = wordCount > 0 ? Math.round((fillerCount / wordCount) * 1000) / 10 : 0;

  const promptKeywords = Array.from(new Set(tokenize(prompt).filter((w) => w.length >= 4 && !STOP_WORDS.has(w))));
  const transcriptSet = new Set(words);
  const matchedTopicWords = promptKeywords.filter((kw) => transcriptSet.has(kw));
  const topicOverlapPercent = promptKeywords.length > 0 && wordCount > 0
    ? Math.round((matchedTopicWords.length / promptKeywords.length) * 100)
    : null;

  return {
    wordCount,
    durationSeconds: Math.round(safeDuration),
    wpm,
    pace,
    fillerCount,
    fillerRatio,
    fillers,
    avgWordsPerSentence,
    topicOverlapPercent,
    matchedTopicWords,
  };
}
