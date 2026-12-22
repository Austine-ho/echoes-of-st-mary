// 極簡 HUD：準星互動提示、目標、字幕、Body-Cam 疊層、病歷檢視、手機按鈕、暫停、畫質切換、結局
import { QUALITY_KEYS } from '../core/Quality.js';

const ICONS = {
  door: '<path d="M6 3h10v18H6z M13 12h1"/>', crouch: '<path d="M4 18h16 M8 18v-4l4-3 4 3v4 M12 7a2 2 0 1 0 0.1 0"/>',
  climb: '<path d="M7 3v18 M17 3v18 M7 7h10 M7 11h10 M7 15h10 M7 19h10"/>', eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z M12 9a3 3 0 1 0 0.1 0"/>',
  hand: '<path d="M8 13V5a1.5 1.5 0 0 1 3 0v6 M11 11V4a1.5 1.5 0 0 1 3 0v7 M14 11V6a1.5 1.5 0 0 1 3 0v8c0 4-3 7-6 7s-5-2-6-5l-2-4a1.5 1.5 0 0 1 2.6-1.5L8 13"/>',
  phone: '<path d="M5 4h4l2 5-3 2a11 11 0 0 0 5 5l2-3 5 2v4a2 2 0 0 1-2 2A17 17 0 0 1 3 6a2 2 0 0 1 2-2"/>',
};
const $ = (id) => document.getElementById(id);

export class MinimalHUD {
  constructor(isMobile, site = {}) {
    this.isMobile = isMobile; this.site = site;
    document.body.classList.toggle('mobile', isMobile);
    this.recStart = performance.now();
    const sel = $('quality');
    QUALITY_KEYS.forEach((q) => { const o = document.createElement('option'); o.value = q.key; o.textContent = q.name; sel.appendChild(o); });
    const psel = $('p-quality'); QUALITY_KEYS.forEach((q) => { const o = document.createElement('option'); o.value = q.key; o.textContent = q.name; psel.appendChild(o); });
    setInterval(() => this.tickRec(), 1000);
  }
  progress(v, text) { $('load-bar').style.width = Math.round(v * 100) + '%'; if (text) $('load-text').textContent = text; }
  ready() { $('load').classList.add('done'); $('start').disabled = false; $('start').textContent = this.site.enter || '進入醫院'; }
  showGame() { $('title').classList.add('hidden'); $('hud').classList.remove('hidden'); }
  setPrompt(label, icon) {
    const p = $('prompt'), ch = $('crosshair'), be = $('btn-e');
    if (label) {
      $('prompt-text').textContent = this.isMobile ? '' : 'E'; // 只留圖示（桌機加一個 E 鍵標示）
      $('prompt-icon').innerHTML = ICONS[icon] || ICONS.hand;
      p.classList.add('on'); ch.classList.add('active'); be.classList.add('on');
      $('btn-e-label').textContent = ''; $('btn-e-icon').innerHTML = ICONS[icon] || ICONS.hand;
    } else { p.classList.remove('on'); ch.classList.remove('active'); be.classList.remove('on'); }
  }
  // 遊戲中不顯示任何文字提醒：該交代的都在開場畫面說完
  objective() {}
  _objectiveUnused(text) {
    if (!text) return;
    const o = $('objective'); o.textContent = text; o.classList.remove('flash'); void o.offsetWidth; o.classList.add('flash');
  }
  subtitle() {}
  _subtitleUnused(text, sec = 3) {
    const now = performance.now(); this._seen = this._seen || {};
    if (this._seen[text] && now - this._seen[text] < 25000) return; // 同一句不重複洗版
    this._seen[text] = now;
    const s = $('subtitle'); s.textContent = text; s.classList.add('on');
    clearTimeout(this._st); this._st = setTimeout(() => s.classList.remove('on'), sec * 1000);
  }
  floorLabel(f) { $('cam-floor').textContent = (this.site.floors || ['B1 地下停車場', '1F 門診大廳', '2F 住院病房', '3F 手術部', '4F 加護病房', '5F 員工區', '6F 精神科', 'RF 頂樓'])[f] || ''; }
  battery(on) { $('btn-f').classList.toggle('off', !on); }
  tickRec() {
    const s = Math.floor((performance.now() - this.recStart) / 1000);
    const [Y, M, D, h, m] = this.site.camDate || [1987, 10, 13, 2, 47], d = new Date(Y, M, D, h, m, s);
    $('cam-time').textContent = `${Y}-${String(M + 1).padStart(2, '0')}-${String(D).padStart(2, '0')}  ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
  }
  showNote(note, found, total) {
    $('note-title').textContent = note.title; $('note-body').textContent = note.body;
    $('note').classList.toggle('story', !!note.img); if (note.img) $('note-img').src = note.img;
    $('note-count').textContent = found !== undefined ? `${this.site.docCount || '病歷碎片'} ${found} / ${total}` : '';
    $('note').classList.add('on'); this.noteOpen = true;
  }
  hideNote() { $('note').classList.remove('on'); this.noteOpen = false; }
  fade(on) { $('fade').classList.toggle('on', on); }
  ending(stats) {
    $('end-time').textContent = stats.time; $('end-notes').textContent = `${stats.notes} / ${stats.notesTotal}`;
    $('end-events').textContent = `${stats.events.length} / ${stats.allEvents.length}`;
    $('end-list').innerHTML = stats.allEvents.map((n, i) => `<li class="${stats.events.includes(i) ? 'seen' : ''}">${stats.events.includes(i) ? '●' : '○'} ${n}</li>`).join('');
    $('ending').classList.add('on'); $('hud').classList.add('hidden');
  }
  pause(on) { $('pause').classList.toggle('on', on); }
}
