/*
 * Rook injectable WebMCP package for the CHIMERA website (chimera-vocal-synth).
 * Package contract: this file is the body of an async function whose only
 * parameter is `signal`. Every tool is registered under that signal, the script
 * resolves once the tools are registered and throws if it cannot, and tool
 * names carry the `chimera_` prefix so they cannot collide with the site's own.
 * Derived from sites/chimera-webmcp/tools.js in rook-capabilities (unchanged there).
 *
 * Native CHIMERA UI adapter. JSON boundary adapted from jamesondh/chimera-vocal-synth.
 * MIT License — Copyright (c) 2026 Jameson Hodge
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */
'use strict';
if (location.origin !== 'https://chimera-vocal-synth.vercel.app') throw new Error('Inject on the CHIMERA website.');
if (!document.modelContext?.registerTool) throw new Error('Enable native WebMCP in Chrome, relaunch and reinject.');
const lifetime = new AbortController();
// Aborting the injected signal (a failed attempt, or Rook withdrawing the package) tears everything down.
// An attempt that failed early has nothing to undo, so a dispose that cannot run is harmless.
signal.addEventListener('abort', () => { dispose().catch(() => {}); }, { once: true });
const initialUrl = location.href;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const error = (message, code = 'INVALID_INPUT') => { throw Object.assign(new Error(message), { code }); };
function check(signal) {
  if (signal?.aborted || lifetime.signal.aborted) error('Operation canceled.', 'CANCELED');
  if (location.href !== initialUrl) error('Page changed; reinject tools.', 'STALE_PAGE');
}
async function until(predicate, signal, timeout = 5000) {
  const end = performance.now() + timeout;
  while (performance.now() < end) { check(signal); const result = predicate(); if (result) return result; await sleep(15); }
  error('The native UI did not reach the expected state.', 'UI_NOT_READY');
}
function fields(value, allowed) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) error('Input must be an object.');
  if (Object.keys(value).some(k => !allowed.includes(k))) error('Unknown input field.');
}
function number(value, min, max, name) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) error(`${name} must be between ${min} and ${max}.`);
  return value;
}
function text(value, name) {
  if (typeof value !== 'string' || !value.trim()) error(`${name} must be a nonempty string.`);
  return value;
}

// Zustand useStore keeps its actual store API in useCallback dependencies.
// Inspect live React objects, never fetch/parse bundled application JavaScript.
function fiberFor(element) {
  const key = element && Object.keys(element).find(k => k.startsWith('__reactFiber$'));
  return key ? element[key] : null;
}
function walkFibers(visit) {
  const anchor = document.querySelector('main') ?? document.querySelector('button');
  let root = fiberFor(anchor);
  if (!root) error('React adapter unavailable. No fallback independent engine is used.', 'APP_BRIDGE_UNAVAILABLE');
  while (root.return) root = root.return;
  root = root.stateNode?.current ?? root;
  const pending = [root]; let count = 0;
  while (pending.length && count++ < 30000) {
    const fiber = pending.pop();
    const result = visit(fiber);
    if (result) return result;
    if (fiber.sibling) pending.push(fiber.sibling);
    if (fiber.child) pending.push(fiber.child);
  }
  return null;
}
function findStore(predicate) {
  return walkFibers(fiber => {
    let hook = fiber.memoizedState; let count = 0;
    while (hook && count++ < 100) {
      const value = hook.memoizedState;
      if (Array.isArray(value) && Array.isArray(value[1])) {
        for (const dep of value[1]) {
          if (dep && typeof dep.getState === 'function' && typeof dep.setState === 'function' && typeof dep.subscribe === 'function' && predicate(dep.getState())) return dep;
        }
      }
      hook = hook.next;
    }
    return null;
  });
}
const app = findStore(s => typeof s.setMode === 'function' && typeof s.noteOn === 'function' && typeof s.setBody === 'function');
if (!app) error('The native voice store could not be found. Adapter update required.', 'APP_BRIDGE_UNAVAILABLE');
let singing = findStore(s => typeof s.setLyrics === 'function' && Array.isArray(s.syllables));
function props(element) {
  const key = element && Object.keys(element).find(k => k.startsWith('__reactProps$'));
  if (!key) error('Native control adapter unavailable.', 'APP_BRIDGE_UNAVAILABLE');
  return element[key];
}
function componentControl(label) {
  return walkFibers(f => f.memoizedProps?.label === label && typeof f.memoizedProps.onChange === 'function' ? f.memoizedProps : null);
}
function spokenPlan() {
  const canvas = document.querySelector('canvas.score-canvas');
  let fiber = fiberFor(canvas);
  while (fiber) {
    let hook = fiber.memoizedState; let count = 0;
    while (hook && count++ < 100) {
      const value = hook.memoizedState?.current;
      if (value?.plan?.gestures && typeof value.id === 'number') return value;
      hook = hook.next;
    }
    fiber = fiber.return;
  }
  return null;
}
async function showMode(mode, signal) {
  app.getState().setMode(mode);
  await until(() => app.getState().mode === mode && (mode === 'sing'
    ? document.querySelector('textarea[aria-label="Lyrics to sing"]')
    : document.querySelector('.s-say textarea')), signal);
  if (mode === 'sing') {
    singing = findStore(s => typeof s.setLyrics === 'function' && Array.isArray(s.syllables));
    if (!singing) error('Native singing store unavailable.', 'APP_BRIDGE_UNAVAILABLE');
  }
}

// A planning-only WASM instance supplies the site's own tokenizer. It never renders audio.
let wasmUrl;
await until(() => {
  wasmUrl = performance.getEntriesByType('resource').map(e => e.name).find(u => new URL(u).origin === location.origin && /\/chimera-[^/]+\.wasm(?:\?|$)/.test(u));
  return wasmUrl;
}, lifetime.signal, 20000);
const response = await fetch(wasmUrl, { signal: AbortSignal.any([lifetime.signal, AbortSignal.timeout(20000)]) });
if (!response.ok) error(`Tokenizer download failed (${response.status}).`, 'ENGINE_UNAVAILABLE');
const wasm = (await WebAssembly.instantiate(await response.arrayBuffer(), {})).instance.exports;
const encoder = new TextEncoder(); const decoder = new TextDecoder();
function call(fn, args = {}) {
  const bytes = encoder.encode(JSON.stringify({ fn, ...args }));
  const pointer = wasm.chimera_alloc(bytes.length); let status;
  try { new Uint8Array(wasm.memory.buffer,pointer,bytes.length).set(bytes); status = wasm.chimera_call(pointer,bytes.length); }
  finally { wasm.chimera_free(pointer,bytes.length); }
  const result = JSON.parse(decoder.decode(new Uint8Array(wasm.memory.buffer,wasm.chimera_result_ptr(),wasm.chimera_result_len())));
  if (status) error(result.error, 'ENGINE_ERROR');
  return result;
}
const catalog = call('catalog');
const vowels = 'iyɨʉɯuɪʏʊeøɘɵɤoəɛœɜɞʌɔæɐaɶɑɒɝɚ';
const allowed = new Set((vowels + catalog.consonantSymbols.join('') + 'ɡʧʤˈˌːˑ̥̯͜͡').split(''));
const isVowel = value => ['aɪ','aʊ','ɔɪ','eɪ','oʊ'].includes(value) || (value.length === 1 && vowels.includes(value));
function tokenize(value, label) {
  text(value,label);
  for (const ch of value.normalize('NFC')) if (!allowed.has(ch) && !/[\s.,!?|\-]/u.test(ch)) error(`${label}: unsupported IPA symbol ${JSON.stringify(ch)}.`, 'UNSUPPORTED_IPA');
  const segments = call('tokenizeIpa', { text:value });
  if (!segments.length) error(`${label}: no supported phonemes.`, 'UNSUPPORTED_IPA');
  return segments;
}
function midi(value) {
  const m = typeof value === 'string' && /^([A-G])([#b]?)(-?\d+)$/.exec(value);
  if (!m) error('Use C4, F#4, Bb3, or rest for pitch.');
  return number((+m[3]+1)*12 + {C:0,D:2,E:4,F:5,G:7,A:9,B:11}[m[1]] + (m[2]==='#'?1:m[2]==='b'?-1:0),0,127,'Pitch');
}
const bodies = { male:{female:0,child:0}, female:{female:1,child:0}, child:{female:0,child:1} };
function bodyName(body) { return body.child === 1 ? 'child' : body.child === 0 && body.female === 0 ? 'male' : body.child === 0 && body.female === 1 ? 'female' : 'blend'; }
let generation = 0; let serial = 0; let playback = null; let lock = null; let disposed = false;
const ownHeld = new Set();
const background = new Set();
function state() {
  const s = app.getState();
  return { scope:'site',mode:s.mode,voice:{body:bodyName(s.body),pitch_hz:s.source.f0,breathiness:s.source.breathiness,brightness:s.source.brightness,volume:s.volume},
    audio:{ready:s.started,starting:s.starting,error:s.startError},
    held_notes:[...s.heldNotes],playback:playback ? {...playback} : null,
    singing:singing ? {syllable_count:singing.getState().syllables.length,cursor:singing.getState().cursor,vibrato_cents:singing.getState().vibrato} : null };
}
function releaseOwn() { for (const pitch of ownHeld) app.getState().noteOff(pitch); ownHeld.clear(); }
function invalidate(status = 'stopped') {
  generation++;
  for (const item of background) if (typeof item === 'number') { clearTimeout(item); background.delete(item); }
  releaseOwn();
  if (playback && ['playing','preparing'].includes(playback.status)) playback.status = status;
}
function stopNative() {
  invalidate();
  const s = app.getState();
  if (!['play','speak','sing'].includes(s.mode)) return {status:'stopped',scope:'site',note:'No human voice is active; creature/beatbox modes are outside this toolset.'};
  // This native setter invokes stopSpeaking/stopSinging and rebuilds the actual voice.
  // Restore the complete source so stopping does not change its configured pitch/character.
  for (const pitch of [...s.heldNotes]) s.noteOff(pitch);
  s.setHold(false);
  s.setBody({...s.body});
  app.getState().setSource({...s.source});
  return {status:'stopped',scope:'site'};
}
const audioRequired = () => ({status:'requires_user_action',code:'AUDIO_ACTIVATION_REQUIRED',action:'Click the website’s START AUDIO button, then retry. No separate panel or audio instance is used; nothing is queued.'});
const appUnsubscribe = app.subscribe((next,previous) => {
  if (!playback || !['playing','preparing'].includes(playback.status)) return;
  if (next.mode !== previous.mode || next.body.female !== previous.body.female || next.body.child !== previous.body.child) invalidate('interrupted');
});
// Prevent the application's late dictionary refresh from replacing precise IPA syllables.
let singingUnsubscribe = null;
function watchSinging() {
  singingUnsubscribe?.();
  let correcting = false;
  singingUnsubscribe = singing.subscribe(s => {
    if (!lock || correcting) return;
    if (s.lyrics !== lock.lyrics || s.demo) { lock = null; invalidate('interrupted'); return; }
    if (s.syllables !== lock.syllables) {
      correcting = true;
      singing.setState({syllables:lock.syllables,cursor:lock.cursor});
      correcting = false;
    } else lock.cursor = s.cursor;
  });
}
function onInput(event) {
  if (event.target?.matches('textarea[aria-label="Lyrics to sing"]')) { lock = null; invalidate('interrupted'); }
}
document.addEventListener('input',onInput,true);
function onNativeStop(event) {
  if (event.target?.closest('.s-say .say-actions button.ghost')) invalidate();
}
document.addEventListener('click',onNativeStop,true);

async function configure(input,signal) {
  fields(input,['body','pitch_hz','breathiness','brightness','volume']);
  if (input.body !== undefined && !Object.hasOwn(bodies,input.body)) error('Choose male, female or child.');
  for (const k of ['breathiness','brightness','volume']) if (input[k] !== undefined) number(input[k],0,1,k);
  if (input.pitch_hz !== undefined) number(input.pitch_hz,40,1200,'pitch_hz');
  check(signal);
  const interrupted = input.body !== undefined && (playback?.status === 'playing' || app.getState().heldNotes.length > 0);
  if (input.body !== undefined) { invalidate(); app.getState().setBody(bodies[input.body]); }
  const patch = {};
  if (input.pitch_hz !== undefined) patch.f0 = input.pitch_hz;
  for (const k of ['breathiness','brightness']) if (input[k] !== undefined) patch[k] = input[k];
  if (Object.keys(patch).length) app.getState().setSource(patch);
  if (input.volume !== undefined) app.getState().setVolume(input.volume);
  await sleep(0); check(signal);
  return {voice:state().voice,interrupted_playback:!!interrupted,scope:'site'};
}
async function speak(input,signal,token) {
  fields(input,['text','input_format','rate']);
  text(input.text,'text');
  const format = input.input_format ?? 'text';
  if (!['text','ipa'].includes(format)) error('input_format must be text or ipa.');
  const rate = number(input.rate ?? 1,0.5,1.8,'rate');
  if (format === 'ipa') tokenize(input.text,'text');
  if (!app.getState().started) return audioRequired();
  stopNative(); token = generation;
  await showMode('speak',signal);
  const toggle = componentControl('Text is IPA');
  const slider = componentControl('Rate');
  if (!toggle || !slider) error('Native speech controls changed.', 'APP_BRIDGE_UNAVAILABLE');
  toggle.onChange(format === 'ipa'); slider.onChange(rate);
  await until(() => document.querySelector(`textarea[aria-label="${format === 'ipa' ? 'IPA' : 'Text'} to speak"]`),signal);
  const field = document.querySelector('.s-say textarea');
  props(field).onChange({target:{value:input.text}});
  await until(() => props(field).value === input.text,signal);
  const before = spokenPlan()?.id;
  const button = document.querySelector('.s-say .say-actions button.primary');
  if (!button || button.disabled) error('Speech is already preparing. Wait for the site, then retry.', 'APP_BUSY');
  if (token !== generation) error('Playback canceled before starting.', 'CANCELED');
  playback = {id:++serial,kind:'speak',status:'preparing',duration_seconds:null};
  props(button).onClick();
  // Execute the site's real speech action, then observe its real score reference.
  const plan = await until(() => { const p = spokenPlan(); return p && p.id !== before && p; }, undefined,20000);
  if (signal?.aborted || token !== generation) { stopNative(); error('Speech canceled.', 'CANCELED'); }
  const id = playback.id;
  playback = {id,kind:'speak',status:'playing',duration_seconds:plan.plan.end};
  const finish = setTimeout(() => { background.delete(finish); if (playback?.id === id && playback.status === 'playing') playback.status = 'finished'; },Math.min(2147483647,plan.plan.end * 1000 + 150));
  background.add(finish);
  return {status:'started',scope:'site',playback_id:id,duration_seconds:plan.plan.end,transcription:plan.transcription};
}
function prepareSong(input) {
  fields(input,['bpm','notes','vibrato_cents']);
  const bpm = input.bpm ?? 120;
  if (typeof bpm !== 'number' || !Number.isFinite(bpm) || bpm <= 0) error('bpm must be finite and positive.');
  const vibrato = number(input.vibrato_cents ?? 35,0,80,'vibrato_cents');
  if (!Array.isArray(input.notes) || !input.notes.length) error('Provide sung notes.');
  const notes = []; const syllables = []; let previous = null; let duration = 0;
  input.notes.forEach((n,index) => {
    fields(n,['pitch','beats','ipa','text','word_end']);
    const beats = n.beats ?? 1;
    if (typeof beats !== 'number' || !Number.isFinite(beats) || beats <= 0) error(`Note ${index+1}: beats must be finite and positive.`);
    const seconds = beats * 60 / bpm;
    if (!Number.isFinite(seconds) || !Number.isFinite(duration + seconds)) error('Duration overflows the clock.');
    if (n.pitch === 'rest') {
      if (n.ipa !== undefined || n.text !== undefined || n.word_end !== undefined) error('Rests have only pitch and beats.');
      notes.push({rest:true,seconds}); duration += seconds; previous = null; return;
    }
    if (n.text !== undefined && typeof n.text !== 'string') error('Display text must be a string.');
    if (n.word_end !== undefined && typeof n.word_end !== 'boolean') error('word_end must be boolean.');
    const pitch = midi(n.pitch); let syl;
    if (n.ipa === '-') {
      if (!previous) error('A held vowel needs a preceding sung note, not a rest.');
      syl = {...previous,text:'-',onset:[],melisma:true,wordEnd:n.word_end ?? previous.wordEnd};
    } else {
      const segments = tokenize(n.ipa,`Note ${index+1}`);
      const nuclei = segments.map((s,i) => isVowel(s.ipa) ? i : -1).filter(i => i >= 0);
      if (nuclei.length !== 1) error(`Note ${index+1}: expected one vowel nucleus, found ${nuclei.length}. Split syllables into separate notes.`, 'SYLLABLE_ALIGNMENT');
      const at = nuclei[0];
      syl = {text:n.text ?? n.ipa,onset:segments.slice(0,at),nucleus:segments[at],coda:segments.slice(at+1),wordEnd:n.word_end ?? true,phraseEnd:false};
    }
    previous = syl; const cursor = syllables.length; syllables.push(syl);
    notes.push({pitch,seconds,cursor,carry:n.ipa === '-'}); duration += seconds;
  });
  if (!syllables.length) error('Include at least one sung note.');
  const lyrics = syllables.map(s => s.text + (s.wordEnd ? ' ' : '-')).join('').trim();
  return {notes,syllables,lyrics,duration,vibrato};
}
async function sing(input,signal,token) {
  const song = prepareSong(input);
  if (!app.getState().started) return audioRequired();
  stopNative(); token = generation;
  await showMode('sing',signal);
  check(signal);
  if (token !== generation) error('Playback canceled.', 'CANCELED');
  lock = null; singingUnsubscribe?.();
  singing.getState().setLyrics(song.lyrics);
  singing.setState({lyrics:song.lyrics,syllables:song.syllables,cursor:0,demo:null,demoAt:-1,vibrato:song.vibrato});
  lock = {lyrics:song.lyrics,syllables:song.syllables,cursor:0}; watchSinging();
  await until(() => document.querySelector('.syllables button.syl')?.textContent === song.syllables[0].text,signal);
  const id = ++serial;
  playback = {id,kind:'sing',status:'playing',duration_seconds:song.duration};
  const active = () => token === generation && !lifetime.signal.aborted;
  // Use the actual instrument's noteOn/noteOff: native head, keyboard and piano roll update.
  const run = (async () => {
    let deadline = performance.now(); let held = null;
    for (let i=0;i<song.notes.length && active();i++) {
      const n = song.notes[i];
      if (!n.rest) {
        singing.getState().setCursor(n.cursor);
        const previousPitch = held;
        if (previousPitch === n.pitch && !n.carry) { app.getState().noteOff(previousPitch); ownHeld.delete(previousPitch); }
        app.getState().noteOn(n.pitch,96); ownHeld.add(n.pitch); held = n.pitch;
        // Commit the new key before releasing the old one, preserving native legato/melisma.
        await sleep(0);
        if (previousPitch !== null && previousPitch !== n.pitch) { app.getState().noteOff(previousPitch); ownHeld.delete(previousPitch); }
      } else if (held !== null) { app.getState().noteOff(held); ownHeld.delete(held); held = null; }
      deadline += n.seconds * 1000;
      while (active() && performance.now() < deadline) await sleep(Math.min(50,Math.max(0,deadline-performance.now())));
    }
    if (active()) {
      releaseOwn();
      if (playback?.id === id) playback.status = 'finished';
    }
  })().catch(e => { invalidate('failed'); console.error('CHIMERA song stopped:',e); });
  background.add(run); run.finally(() => background.delete(run));
  await sleep(0);
  return {status:'started',scope:'site',playback_id:id,duration_seconds:song.duration,note_count:song.syllables.length};
}

const overview = {
  scope:'These tools control the website’s existing voice, controls and audio engine. No companion panel or second audio instance. Read this guide before first use.',
  workflow:['Click the site’s START AUDIO button once if playback requests activation.','Configure the voice, then speak or sing. Valid new playback replaces current human-voice playback.','chimera_stop_audio stops the real human voice. Manual mode/body/lyrics changes interrupt scheduled tool singing.'],
  voice:'Omitted settings persist. Selecting a body resets baseline pitch (male 110, female 205, child 260 Hz); pitch_hz in the same call wins. Singing uses absolute note names. Other settings use 0–1.',
  speaking:'English text (default) or IPA, rate 0.5–1.8 default 1. Uses the existing Speak page and its native action; pronunciation, pitch contour and timing are automatic. Text, format, rate, transcription, score and head update on screen.',
  singing:'Sequential notes with pitch such as C4, beats default 1, and one explicit IPA syllable. A diphthong counts as one nucleus. Optional text is display-only; word_end defaults true. ipa:"-" carries a vowel, pitch:"rest" is silence. bpm defaults 120 and vibrato_cents defaults 35. Native lyrics/syllables, keyboard, piano roll and head all use the same store and sound.',
  examples:{fire:{bpm:110,notes:[{pitch:'C4',ipa:'ˈfaɪ',word_end:false},{pitch:'D4',ipa:'ɚ'}]}},
  limitations:['Uses an undocumented React/Zustand bridge; fails explicitly if the site changes. No bundled-code scraping.','Song note events use browser timers like live keyboard input, not sample-accurate offline scheduling. Background tab throttling can affect rhythm. No arbitrary duration cap.','No beatbox, creatures, raw anatomy, low-level planning tools or exports. IPA is limited to the engine inventory.','Speech preparation is native and may load a dictionary. A preparation timeout is an uncertain outcome: inspect the Speak page before retrying.','Playback status describes tool performances; manual user playback is not fully tracked. A small native note-release tail may follow song completion.']
};
const empty = {type:'object',properties:{},additionalProperties:false};
const tools = [
  {name:'chimera_get_overview',description:'Explain this voice instrument and how to use its tools. Read this first for workflow, notation, defaults and limitations.',inputSchema:empty,annotations:{readOnlyHint:true},run:() => overview},
  {name:'chimera_get_voice_state',description:'Read the website’s actual voice settings and tool playback status. Read chimera_get_overview first; use to preserve settings or diagnose readiness.',inputSchema:empty,annotations:{readOnlyHint:true},run:state},
  {name:'chimera_configure_voice',description:'Configure the website’s existing voice and controls. Read chimera_get_overview first; use to choose a body or adjust vocal character.',inputSchema:{type:'object',additionalProperties:false,properties:{body:{type:'string',enum:['male','female','child'],description:'Body preset; resets pitch unless pitch_hz is also supplied.'},pitch_hz:{type:'number',minimum:40,maximum:1200,description:'Speaking baseline in Hz; singing follows explicit notes.'},breathiness:{type:'number',minimum:0,maximum:1},brightness:{type:'number',minimum:0,maximum:1},volume:{type:'number',minimum:0,maximum:1}}},run:configure,mutating:true},
  {name:'chimera_speak',description:'Speak through the existing Speak page with generated prosody. Read chimera_get_overview first; use for spoken delivery rather than a melody.',inputSchema:{type:'object',additionalProperties:false,required:['text'],properties:{text:{type:'string',minLength:1},input_format:{type:'string',enum:['text','ipa'],default:'text'},rate:{type:'number',minimum:0.5,maximum:1.8,default:1}}},annotations:{untrustedContentHint:true},run:speak,mutating:true,performance:true},
  {name:'chimera_sing',description:'Sing explicit IPA syllables through the website’s existing voice, head and piano roll. Read chimera_get_overview first; use for exact notes and pronunciation.',inputSchema:{type:'object',additionalProperties:false,required:['notes'],properties:{bpm:{type:'number',exclusiveMinimum:0,default:120},vibrato_cents:{type:'number',minimum:0,maximum:80,default:35},notes:{type:'array',minItems:1,items:{type:'object',additionalProperties:false,required:['pitch'],properties:{pitch:{type:'string',description:'C4, F#4, Bb3, or rest.'},beats:{type:'number',exclusiveMinimum:0,default:1},ipa:{type:'string',description:'One IPA syllable or - for a held vowel; omit on rests.'},text:{type:'string',description:'Display text only, not pronunciation input.'},word_end:{type:'boolean',default:true}}}}}},run:sing,mutating:true,performance:true},
  {name:'chimera_stop_audio',description:'Stop the website’s current human speech, singing and held notes. Use immediately when asked to stop; no overview detour is needed.',inputSchema:empty,run:stopNative}
];
let queue = Promise.resolve();
async function dispose() {
  if (disposed) return;
  disposed = true;
  if (playback && ['playing','preparing'].includes(playback.status)) stopNative(); else invalidate();
  lock = null; lifetime.abort(); appUnsubscribe(); singingUnsubscribe?.();
  document.removeEventListener('input',onInput,true);
  document.removeEventListener('click',onNativeStop,true);
  window.removeEventListener('pagehide',onPageHide);
  for (const item of background) if (typeof item === 'number') clearTimeout(item);
  if (window.chimeraWebMCP?.dispose === dispose) delete window.chimeraWebMCP;
}
const onPageHide = () => { void dispose(); };
window.addEventListener('pagehide',onPageHide,{once:true});
try {
  for (const definition of tools) {
    const {run,mutating,performance:performanceTool,...manifest} = definition;
    await document.modelContext.registerTool({...manifest,async execute(input = {},execution = {}) {
      const signal = execution.signal; let cancel;
      try {
        check(signal);
        const token = generation;
        if (performanceTool) { cancel = () => stopNative(); signal?.addEventListener('abort',cancel,{once:true}); }
        const action = async () => { check(signal); if (performanceTool && token !== generation) error('Playback canceled before starting.', 'CANCELED'); if (manifest.inputSchema === empty) fields(input,[]); return run(input,signal,token); };
        if (mutating) { const task = queue.then(action); queue = task.catch(() => {}); return await task; }
        return await action();
      } catch(e) {
        if (definition.name === 'chimera_speak' && e.code === 'UI_NOT_READY' && playback?.status === 'preparing') return {error:'Native speech preparation has not completed. Inspect the Speak page before retrying; audio may still start.',code:'OUTCOME_UNKNOWN',retryable:false};
        return {error:e.message,code:e.code ?? 'OPERATION_FAILED',retryable:false};
      } finally { signal?.removeEventListener('abort',cancel); }
    }},{signal:AbortSignal.any([signal,lifetime.signal])});
  }
} catch(e) { await dispose(); throw e; }
window.chimeraWebMCP = {version:'2.0.0',scope:'site',dispose};
return {status:'installed',scope:'site',tools:tools.map(t => t.name),ui:'Original website; no added panel.'};
