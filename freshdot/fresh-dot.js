/**
 * <fresh-dot>: a small dot before a date that ages like a leaf.
 * https://eyalev.com/freshdot/ · Eyal Levin · MIT
 *
 *   <script type="module" src="https://eyalev.com/freshdot/fresh-dot.js"></script>
 *   <fresh-dot datetime="2026-09-12T08:00:00Z"></fresh-dot>      a dot and "3 months ago"
 *   <fresh-dot datetime="2026-09-12">12 Sep</fresh-dot>          a dot and your own words
 *
 * The dot's colour is the unit of the words: hours green, days lime, weeks yellow,
 * months orange, years brown. A unit starts with a share of the colour before it and
 * leans to the next one late, so nothing jumps. It fades slowly over three years.
 * Dark colours follow the system setting. If your site has its own dark switch, set the five colours there.
 *
 * Attributes
 *   datetime  required. An ISO date, or unix seconds as a bare number.
 *   static    not a tap target. Use it inside a row that is already a link.
 *   now       fix "now", for tests and demos.
 *
 * CSS custom properties
 *   --freshdot-size (6px), --freshdot-gap (6px), --freshdot-width (8.2em),
 *   --freshdot-rise (0.45cap, the dot's centre above the baseline: a little under half a capital.
 *     Labels start with a tall digit or capital, but most of what follows is lowercase, so the exact
 *     half looks high. For your own words in lowercase, try 0.5ex),
 *   --freshdot-nudge (0px, moves it down),
 *   --freshdot-faintest (0.4, the opacity at three years)
 *   --freshdot-hours, -days, -weeks, -months, -years
 */

export const UNITS = ['hours', 'days', 'weeks', 'months', 'years'];
const EDGES_D = [0, 1, 7, 30, 365, 1095];           // where each unit starts and ends, in days
const FADE_H = [1, 24, 168, 744, 8760, 26280];      // five equal steps of fading, log within each
const DAY = 86400000;

/** "Just now", "12 min ago", "3 hours ago", "Yesterday", "4 days ago", "2 weeks ago", "5 months ago", "1 year ago". */
export function relativeLabel(then, now = new Date()) {
  const mins = Math.floor((now - then) / 60000);
  const n = (k, unit) => `${k} ${unit}${k === 1 ? '' : 's'} ago`;
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return n(hours, 'hour');
  const day = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const days = Math.round((day(now) - day(then)) / DAY);
  if (days <= 1) return 'Yesterday';
  if (days < 7) return `${days} days ago`;
  if (days < 30) return n(Math.floor(days / 7), 'week');
  if (days < 365) return n(Math.max(1, Math.floor(days / 30.44)), 'month');
  return n(Math.max(1, Math.floor(days / 365.25)), 'year');
}

/**
 * How the dot looks: its unit, the neighbour it borrows from, how much (0..1),
 * and its strength (1 new, 0 at three years). The unit is read from the words,
 * so the colour always starts from the word, and only leans to a neighbour near the ends.
 */
export function dotFor(then, now = new Date()) {
  const words = relativeLabel(then, now);
  const i = /year/.test(words) ? 4 : /month/.test(words) ? 3 : /week/.test(words) ? 2 : /day/i.test(words) ? 1 : 0;
  const d = Math.max(0, now - then) / DAY;
  const r = Math.min(1, Math.max(0, (d - EDGES_D[i]) / (EDGES_D[i + 1] - EDGES_D[i])));
  let other = i, mix = 0;
  if (r < 0.4 && i > 0) { const x = r / 0.4; other = i - 1; mix = 0.35 * (1 - x * x * (3 - 2 * x)); }
  else if (r >= 0.4 && i < 4) { other = i + 1; mix = 0.65 * ((r - 0.4) / 0.6) ** 3; }
  const h = Math.min(FADE_H[5], Math.max(FADE_H[0], d * 24));
  let k = 0;
  while (k < 4 && h > FADE_H[k + 1]) k++;
  const strength = 1 - (k + Math.log(h / FADE_H[k]) / Math.log(FADE_H[k + 1] / FADE_H[k])) / 5;
  return { unit: UNITS[i], other: UNITS[other], mix: +mix.toFixed(3), strength: +strength.toFixed(3) };
}

export function parseWhen(v) {
  if (v == null || v === '') return null;
  const s = String(v).trim();
  const t = /^\d{6,}$/.test(s) ? Number(s) * 1000 : Date.parse(s);
  return Number.isNaN(t) ? null : new Date(t);
}

const CSS = `
/* The dot's height. Not align-items: center: that centres on the line's box, and where the letters
   sit inside that box differs from font to font. Everything stands on the baseline instead, and the
   dot is lifted by a little under half a capital: exact half is level with the digit and looks high
   beside the lowercase after it. The .32em is for browsers without the cap unit. */
:host { display: inline-flex; align-items: baseline; gap: var(--freshdot-gap, 6px); position: relative;
  min-width: var(--freshdot-width, 8.2em); font-variant-numeric: tabular-nums;
  --_hours: var(--freshdot-hours, #16a05a); --_days: var(--freshdot-days, #84cc16); --_weeks: var(--freshdot-weeks, #e0a800);
  --_months: var(--freshdot-months, #cc6a1b); --_years: var(--freshdot-years, #7a5a3c); }
@media (prefers-color-scheme: dark) { :host {
  --_hours: var(--freshdot-hours, #34c77b); --_days: var(--freshdot-days, #a6e04a); --_weeks: var(--freshdot-weeks, #f2c230);
  --_months: var(--freshdot-months, #e58a45); --_years: var(--freshdot-years, #a98566); } }
:host([hidden]) { display: none; }
[part=dot] { order: -1; flex: none; width: var(--freshdot-size, 6px); height: var(--freshdot-size, 6px); border-radius: 50%;
  position: relative;
  --_rise: .32em; top: calc(var(--freshdot-size, 6px) / 2 - var(--freshdot-rise, var(--_rise)) + var(--freshdot-nudge, 0px));
  opacity: calc(var(--freshdot-faintest, .4) + (1 - var(--freshdot-faintest, .4)) * var(--_g, 1)); }
@supports (width: 1cap) { [part=dot] { --_rise: .45cap; } }
[part=dot][hidden] { display: none; }
button { all: unset; cursor: help; }
.auto { white-space: nowrap; unicode-bidi: isolate; }
button:focus-visible { outline: 2px solid currentColor; outline-offset: 2px; }
.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
[part=tip] { position: absolute; left: 0; top: calc(100% + 6px); z-index: 10; white-space: nowrap; font-size: 13px; line-height: 1.4; padding: 4px 8px;
  color: var(--freshdot-tip-fg, Canvas); background: var(--freshdot-tip-bg, CanvasText); }
[part=tip][hidden] { display: none; }`;

const Base = globalThis.HTMLElement ?? class {};
const live = new Set();
let timer = 0;

export class FreshDot extends Base {
  static observedAttributes = ['datetime', 'now', 'static'];

  constructor() {
    super();
    const root = this.attachShadow({ mode: 'open' });
    root.innerHTML = `<style>${CSS}</style><button type="button" aria-expanded="false"><time part="label"><slot></slot><span class="auto" dir="ltr"></span><span class="sr"></span></time></button><i part="dot" aria-hidden="true"></i><span part="tip" hidden></span>`;
    const $ = (s) => root.querySelector(s);
    this._dot = $('[part=dot]'); this._btn = $('button'); this._time = $('time');
    this._slot = $('slot'); this._auto = $('.auto'); this._sr = $('.sr'); this._tip = $('[part=tip]');
    // A phone has no hover: a tap shows the exact date, another tap anywhere hides it.
    this._btn.addEventListener('click', () => this.toggleTip());
    this._close = (e) => { if (!e.composedPath().includes(this)) this.toggleTip(false); };
    this._btn.addEventListener('keydown', (e) => { if (e.key === 'Escape') this.toggleTip(false); });
    this._slot.addEventListener('slotchange', () => this.render());
  }

  connectedCallback() {
    live.add(this);
    timer ||= setInterval(() => live.forEach((el) => el.render()), 60_000);
    this.render();
  }

  disconnectedCallback() {
    document.removeEventListener('click', this._close);
    live.delete(this);
    if (!live.size) { clearInterval(timer); timer = 0; }
  }

  attributeChangedCallback() { if (this.isConnected) this.render(); }

  toggleTip(show = this._tip.hidden) {
    this._tip.hidden = !show;
    this._btn.setAttribute('aria-expanded', String(show));
    if (show) {
      this._tip.style.cssText = '';
      if (this._tip.getBoundingClientRect().right > document.documentElement.clientWidth - 8) this._tip.style.cssText = 'left:auto;right:0';
      document.addEventListener('click', this._close);
    } else document.removeEventListener('click', this._close);
  }

  render() {
    const then = parseWhen(this.getAttribute('datetime')), now = parseWhen(this.getAttribute('now')) || new Date();
    // Static, or no date: plain text, not a dead button.
    const plain = this.hasAttribute('static') || !then;
    if (plain && this._time.parentNode === this._btn) { this.toggleTip(false); this._btn.replaceWith(this._time); }
    else if (!plain && this._time.parentNode !== this._btn) { this._time.replaceWith(this._btn); this._btn.append(this._time); }
    const ahead = then && then - now > 60000;
    this._dot.hidden = !then || ahead;                // no date, or a future one: no dot
    if (!then) { this._auto.textContent = this._sr.textContent = ''; this._time.removeAttribute('datetime'); this.removeAttribute('title'); return; }
    const stamp = then.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
    const words = ahead ? stamp : relativeLabel(then, now);
    const own = this._slot.assignedNodes().some((n) => n.textContent.trim());
    this._auto.textContent = own ? '' : words;
    this._sr.textContent = [own && words, stamp].filter((s) => s && !(ahead && !own)).map((s) => `, ${s}`).join('');
    this._time.setAttribute('datetime', then.toISOString());
    this._tip.textContent = own ? `${stamp}, ${words}` : stamp;
    this.title = this._tip.textContent;
    const { unit, other, mix, strength } = dotFor(then, now);
    this._dot.style.background = `color-mix(in oklab, var(--_${other}) ${(mix * 100).toFixed(1)}%, var(--_${unit}))`;
    this._dot.style.setProperty('--_g', strength);
  }
}

if (globalThis.customElements && !customElements.get('fresh-dot')) customElements.define('fresh-dot', FreshDot);
