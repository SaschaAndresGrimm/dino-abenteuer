'use strict';
// Setup: constants, canvas scaling, shared state and the save game. Classic script: all js/ files share one global scope; load order is set in index.html.
// =====================================================================
// Setup
// =====================================================================
const W = 960, H = 540; // logical size; the canvas is scaled to fit the screen (letterboxed)
const TILE = 48;
const FONT = '"Trebuchet MS","Segoe UI",system-ui,sans-serif';
const BUILD = 'dino-abenteuer-build'; // stamped by the deploy job; keep this literal
const canvas = document.getElementById('game');
let ctx = canvas.getContext('2d');
const mainCtx = ctx;
let DPR = 1, SC = 1, OX = 0, OY = 0, T = 0, DT = 1 / 60;
let scene = 'map', G = null; // G = play state of the current level

function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  const vw = window.innerWidth, vh = window.innerHeight;
  SC = Math.min(vw / W, vh / H); OX = (vw - W * SC) / 2; OY = (vh - H * SC) / 2;
  canvas.width = Math.round(vw * DPR); canvas.height = Math.round(vh * DPR);
  canvas.style.width = vw + 'px'; canvas.style.height = vh + 'px';
}
window.addEventListener('resize', resize); resize();

// =====================================================================
// Save game
// =====================================================================
// Never rename or remove fields: add new ones with a default in buildSave and a type in SAVE_TYPES.
const SAVE_KEY = 'dinoAbenteuer.v1';
const SAVE_TYPES = { amber: 'number', done: 'object', best: 'object', rexName: 'string', oliName: 'string', fabioName: 'string', equip: 'object', volMusic: 'number', volSfx: 'number', at: 'number', sparks: 'object', story: 'object', secret: 'object', medals: 'object' };
function buildSave(raw) {
  const s = { amber: 0, done: {}, best: {}, rexName: 'Rexi', oliName: 'Oli', fabioName: 'Fabio', equip: { jacket: 0, fabioJacket: 1, fire: 0, chili: 0 }, volMusic: 4, volSfx: 4, at: 0, sparks: {}, story: {}, secret: {}, medals: {} };
  if (raw && typeof raw === 'object') for (const k in SAVE_TYPES) if (typeof raw[k] === SAVE_TYPES[k] && raw[k] !== null) s[k] = raw[k];
  s.equip = Object.assign({ jacket: 0, fabioJacket: 1, fire: 0, chili: 0 }, s.equip);
  s.story = Object.assign({}, s.story); // story beats seen: intro, thaw
  if (s.done['0'] && !s.done.uebung) { s.done.uebung = true; s.best.uebung = s.best['0'] || 0; } // before level ids the Übungs-Pfad was saved as '0'
  return s;
}
let save = buildSave((() => { try { return JSON.parse(localStorage.getItem(SAVE_KEY)); } catch (e) { return null; } })());
function writeSave() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* private mode: play on without saving */ } }
