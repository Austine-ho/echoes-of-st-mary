// 景點設定：同一套引擎（手電筒、追逐、任務、靈異事件），換建築、劇情與介面文字
// 選擇景點：標題畫面上方的按鈕（記在 localStorage），或網址 ?site=hotel／?site=hospital
import { HospitalBuilder } from './world/HospitalBuilder.js';
import { GrandHotelBuilder } from './world/GrandHotel.js';
import * as HospitalStory from './world/Story.js';
import * as HotelStory from './world/HotelStory.js';

export const SITES = {
  hospital: {
    id: 'hospital', name: '聖瑪麗醫院', year: '1987',
    Builder: HospitalBuilder, story: HospitalStory, bake: true,
    title: { doc: '幽影迴廊：廢棄聖瑪麗醫院', en: 'ECHOES OF ST. MARY', brief: null },
    hud: { enter: '進入醫院', docCount: '病歷碎片', camDate: [1987, 10, 13, 2, 47] },
    files: '病歷夾', docs: '病歷碎片',
    ending: null,
  },
  hotel: {
    id: 'hotel', name: '金悅大飯店', year: '1992',
    Builder: GrandHotelBuilder, story: HotelStory, bake: false,
    taskText: HotelStory.TASK_TEXT, storyPages: HotelStory.STORY,
    title: {
      doc: '幽影迴廊：廢棄金悅大飯店', en: 'ECHOES OF THE GRAND GOLDEN HOTEL',
      brief: `<p>1992 年 12 月 24 日平安夜，金悅大飯店二樓的金鳳廳正在辦婚宴。午夜前，六樓起火，新娘沈婉清從此「下落不明」。飯店隔年歇業，再也沒有人住進去。</p>
    <ul>
      <li>飯店是「口」字形，中間是露天中庭。正門的旋轉門被木板封死：繞到飯店後面，從車道隧道的鐵門底下鑽進去。</li>
      <li>每層走廊都繞中庭一圈，但到處坍塌、上鍊；走不通就換一邊繞，或穿過相連的客房。每層往上的路都不一樣：大廳的大樓梯、東西兩座樓梯、卡住的電梯井、中庭的逃生梯。</li>
      <li>2F 起每層樓有一件事要做（畫面上方會寫），道具每次出現在不同地方；做完會揭開那一夜的一段真相，留下一份新線索，往上的路也會打開。</li>
      <li>讀完那份線索，穿紅色禮服的她就會從背後追過來：快往上逃。被抓到會回到這層的入口。</li>
      <li>6F 要找到新郎留下的 2 頁筆記和行政辦公室的鑰匙，往頂樓的門才會打開；走到頂樓的招牌下面，一切就會結束。沿途 14 份遺物拼出真相，暫停畫面的「遺物夾」可以隨時重讀。</li>
      <li>準星變成圖示時可以互動：門、蹲下鑽過、攀爬、檢視。</li>
    </ul>
    <p class="dim">除了畫面上方的任務，不會再有其他文字提示。</p>`,
    },
    hud: {
      enter: '進入飯店', docCount: '遺物碎片', camDate: [1992, 11, 24, 23, 12],
      floors: ['B1 洗衣房・鍋爐室', '1F 大廳・中庭', '2F 金鳳廳', '3F 客房', '4F 客房', '5F 員工區', '6F 套房', 'RF 頂樓'],
    },
    files: '遺物夾', docs: '遺物碎片',
    // 鬼換成穿紅色禮服的新娘（public/haunts/bride_*）
    light: { hemi: 0.42, env: 0.42 }, // 室內底光（看得出深色木家具的輪廓，仍要靠手電筒）
    haunts: {
      alias: { 'figure_stand.png': 'bride_figure_stand.png', 'figure_walk.png': 'bride_figure_walk.png', 'figure_blur.png': 'bride_figure_blur.png',
        'apparition_a.png': 'bride_a.png', 'apparition_b.png': 'bride_b.png', 'crawler.png': 'bride_crawler.png', 'fabric_gown.jpg': 'fabric_red.jpg', 'memorial_photo.jpg': 'wedding_photo.jpg' },
      style: { cloth: 'fabric_red.jpg', clothColor: 0xd8b0a8, rim: [0.85, 0.32, 0.28], reliefColor: 0xb4aaa6, reliefEmissive: 0x2a1c1c, reliefRim: [0.7, 0.36, 0.34], despill: true, farGlow: 5 },
    },
    ending: { h2: '你離開了金悅大飯店', epi: '頂樓的招牌只剩「金」字還亮著。<br>十二點整，遠方的煙火升起來，<br>那個紅色的身影再也沒有出現。<br>錄影帶在 00:03 停止。' },
    posters: {
      footer: '金悅大飯店  GRAND GOLDEN HOTEL', cross: false,
      list: [
        ['住客須知', ['退房時間 中午 12:00', '貴重物品請寄存櫃台', '房內請勿吸菸', '夜間請勿喧嘩'], '#6b4a1e'],
        ['緊急逃生路線', ['火警時請勿搭乘電梯', '請由東、西兩側樓梯疏散', '逃生門請保持暢通', '金悅大飯店 安全室'], '#7a2d2d'],
        ['平安夜婚宴', ['周府　沈府　聯姻', '1992.12.24　星期四', '二樓　金鳳廳', '敬備喜筵　恭候光臨'], '#8a1f2a'],
      ],
    },
  },
};

const q = new URLSearchParams(location.search).get('site');
if (q && SITES[q]) try { localStorage.setItem('fq_site', q); } catch { /* 無痕模式 */ }
let saved = null; try { saved = localStorage.getItem('fq_site'); } catch { /* */ }
export const SITE = SITES[q] || SITES[saved] || SITES.hospital;

/** 標題、結局與暫停畫面的文字換成目前景點；上方按鈕切換景點（重新載入） */
export function applySiteText() {
  const $ = (id) => document.getElementById(id), S = SITE;
  document.title = S.title.doc;
  $('t-en').textContent = S.title.en;
  if (S.title.brief) $('t-brief').innerHTML = S.title.brief;
  if (S.ending) { $('end-h2').textContent = S.ending.h2; $('end-epi').innerHTML = S.ending.epi; }
  $('end-docs').textContent = S.docs; $('files-btn').textContent = S.files;
  const box = $('sites'); box.innerHTML = '';
  for (const s of Object.values(SITES)) {
    const b = document.createElement('button'); b.className = s === S ? 'on' : '';
    b.innerHTML = `${s.name}<small>${s.year}</small>`;
    b.onclick = () => { if (s === S) return; try { localStorage.setItem('fq_site', s.id); } catch { /* */ } const u = new URL(location.href); u.searchParams.set('site', s.id); location.href = u.toString(); };
    box.appendChild(b);
  }
}
