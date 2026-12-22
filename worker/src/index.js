// Pronunciation scoring for Letter Lab Class.
// POST /assess?w=<word>  body: 16 kHz 16-bit mono WAV (max ~6 s)
//  -> { status, heard, acc, phonemes: [{ p, acc, top: [[phoneme, score], ...] }] }
// The recording is sent to Azure for scoring and is not stored anywhere.
import { WORDS } from './words.js';

const ALLOWED_ORIGINS = ['https://lukelin7429.github.io'];
const MAX_BYTES = 200_000;

const cors = (origin) => ({
  'Access-Control-Allow-Origin': origin,
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  Vary: 'Origin',
});
const allowed = (origin) => ALLOWED_ORIGINS.includes(origin) || /^http:\/\/localhost(:\d+)?$/.test(origin || '');
const json = (obj, status, origin) => new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json', ...cors(origin) } });

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get('Origin') || '';
    if (request.method === 'OPTIONS') return new Response(null, { status: allowed(origin) ? 204 : 403, headers: allowed(origin) ? cors(origin) : {} });
    if (!allowed(origin)) return new Response('Forbidden', { status: 403 });
    if (url.pathname !== '/assess' || request.method !== 'POST') return new Response('Not found', { status: 404, headers: cors(origin) });

    const word = (url.searchParams.get('w') || '').toLowerCase();
    if (!WORDS.has(word)) return json({ error: 'Unknown word' }, 400, origin);
    const len = +request.headers.get('Content-Length') || 0;
    if (len > MAX_BYTES) return json({ error: 'Too long' }, 413, origin);
    const audio = await request.arrayBuffer();
    if (audio.byteLength < 1000 || audio.byteLength > MAX_BYTES) return json({ error: 'Bad audio' }, 400, origin);

    const pa = btoa(JSON.stringify({
      ReferenceText: word, GradingSystem: 'HundredMark', Granularity: 'Phoneme', Dimension: 'Comprehensive',
      PhonemeAlphabet: 'IPA', EnableMiscue: true, NBestPhonemeCount: 3,
    }));
    const az = await fetch(`https://${env.AZURE_SPEECH_REGION}.stt.speech.microsoft.com/speech/recognition/conversation/cognitiveservices/v1?language=en-US&format=detailed`, {
      method: 'POST',
      headers: {
        'Ocp-Apim-Subscription-Key': env.AZURE_SPEECH_KEY,
        'Content-Type': 'audio/wav; codecs=audio/pcm; samplerate=16000',
        'Pronunciation-Assessment': pa,
        Accept: 'application/json',
      },
      body: audio,
    });
    if (!az.ok) return json({ error: 'Scoring service error', code: az.status }, 502, origin);
    const d = await az.json();
    if (d.RecognitionStatus !== 'Success' || !d.NBest || !d.NBest.length) return json({ status: d.RecognitionStatus || 'NoMatch' }, 200, origin);
    const n = d.NBest[0];
    const w = (n.Words || []).find((x) => x.Word && x.Word.toLowerCase() === word) || (n.Words || [])[0] || {};
    return json({
      status: 'Success',
      heard: n.Lexical,
      acc: n.AccuracyScore,
      error: w.ErrorType || 'None',
      phonemes: (w.Phonemes || []).map((p) => ({ p: p.Phoneme, acc: p.AccuracyScore, top: (p.NBestPhonemes || []).map((c) => [c.Phoneme, c.Score]) })),
    }, 200, origin);
  },
};
