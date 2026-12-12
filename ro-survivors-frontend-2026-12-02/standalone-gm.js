// GM panel （皮皮版內掛）: edits the standalone localStorage save directly.
// The bundled game exposes no live state, so changes apply after reload.
// Best used at character select / in town, then press 重新整理套用.
const CHAR_KEY = "ro-survivors.characters.v1";
const ACCT_KEY = "ro-survivors.account.v1";
const BACKUP_PREFIX = "ro-survivors.gm-backup.";
const STAGES = ["prontera","sewer","sunken","byalan","payon","payon_cave","orc_village","pyramid","prt_castle","glast_heim","labyrinth","louyang","geffen","goblin_camp","goblin_throne"];
const STAGE_NAMES = {prontera:"普隆德拉原野",sewer:"普隆德拉地下水道",sunken:"沉船",byalan:"柏伊亞嵐島",payon:"斐揚森林",payon_cave:"斐揚洞穴",orc_village:"獸人村",pyramid:"夢羅克金字塔",prt_castle:"普隆德拉城",glast_heim:"古城",labyrinth:"迷宮森林",louyang:"龍之城",geffen:"吉芬",goblin_camp:"哥布林營地",goblin_throne:"哥布林王座"};
const MVPS = ["poring_king","golden_thief_bug","drake","krakens","moonlight","orc_hero","osiris","baphomet","dark_lord","eddga","mistress","phreeoni","maya","stormy_knight","turtle_general","doppelganger","garm","lord_of_death","white_lady"];
let ITEM_IDS = [], CARD_IDS = [];
try { const d = await (await fetch(new URL("./standalone-gm-data.json", import.meta.url))).json(); ITEM_IDS = d.items; CARD_IDS = d.cards; } catch {}

const read = (k, fb) => { try { return JSON.parse(localStorage.getItem(k)) ?? fb; } catch { return fb; } };
const write = (k, v) => localStorage.setItem(k, JSON.stringify(v));
function backupOnce() {
  for (const k of [CHAR_KEY, ACCT_KEY]) {
    if (localStorage.getItem(BACKUP_PREFIX + k) === null && localStorage.getItem(k) !== null)
      localStorage.setItem(BACKUP_PREFIX + k, localStorage.getItem(k));
  }
}
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const num = (id, fb=0) => { const v = parseInt(document.getElementById(id)?.value, 10); return Number.isSafeInteger(v) ? v : fb; };

const style = document.createElement("style");
style.textContent = `
#gm-btn{position:fixed;left:10px;bottom:10px;z-index:99999;background:#1b2a4a;color:#ffd76a;border:1px solid #ffd76a;border-radius:8px;padding:8px 14px;font-weight:700;cursor:pointer}
#gm-panel{position:fixed;left:10px;bottom:56px;z-index:99999;width:min(560px,94vw);max-height:82vh;overflow:auto;background:rgba(10,16,32,.97);color:#e8ecf5;border:1px solid #ffd76a;border-radius:12px;padding:12px;font:14px/1.5 system-ui,sans-serif}
#gm-panel h2{margin:0 0 4px;color:#ffd76a;font-size:18px}
#gm-panel .tabs button{margin:2px;padding:5px 10px;border-radius:6px;border:1px solid #445;background:#223;color:#e8ecf5;cursor:pointer}
#gm-panel .tabs button.on{background:#ffd76a;color:#111;font-weight:700}
#gm-panel input,#gm-panel select{background:#111a30;color:#fff;border:1px solid #445;border-radius:6px;padding:5px;margin:2px}
#gm-panel button.act{background:#2e7d32;color:#fff;border:0;border-radius:6px;padding:6px 12px;margin:3px;cursor:pointer;font-weight:700}
#gm-panel button.warn{background:#8e2424}
#gm-panel .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(74px,1fr));gap:6px;margin-top:8px}
#gm-panel .cell{background:#16223f;border:1px solid #334;border-radius:8px;padding:6px;text-align:center;cursor:pointer}
#gm-panel .cell:hover{border-color:#ffd76a}
#gm-panel .cell img{width:36px;height:36px;image-rendering:pixelated}
#gm-panel .msg{color:#9fe89f;min-height:1.4em}
#gm-panel label{display:inline-block;margin:3px 6px 3px 0}
/* UI 下移（皮皮版）：避開畫面上方覆蓋物，天賦/技能選擇與對話框往下約 48px */
#picker{padding-top:calc(env(safe-area-inset-top) + 48px)}
#picker .pk-inner{max-height:min(100%,calc((100dvh - 48px) / var(--ui,1)))}
.overlay:not(#loading){padding-top:calc(max(8px,env(safe-area-inset-top)) + 48px)}
.overlay:not(#loading)>.ro-window{max-height:calc((100dvh - 64px) / var(--ui,1))}
#announce{top:calc(30% + 48px)}
.story-box{bottom:max(8px,calc(9vh - 34px))}
@media (max-height:640px){
#picker{padding-top:calc(env(safe-area-inset-top) + 28px)}
#picker .pk-inner{max-height:min(100%,calc((100dvh - 28px) / var(--ui,1)))}
.overlay:not(#loading){padding-top:calc(max(8px,env(safe-area-inset-top)) + 28px)}
.overlay:not(#loading)>.ro-window{max-height:calc((100dvh - 44px) / var(--ui,1))}
#announce{top:calc(28% + 28px)}
}`;
document.head.appendChild(style);

const btn = document.createElement("button");
btn.id = "gm-btn"; btn.textContent = "GM 面板 (F9)";
const panel = document.createElement("div");
panel.id = "gm-panel"; panel.hidden = true;
document.body.append(btn, panel);

let tab = "char", charIdx = 0, query = "";
function chars() { return read(CHAR_KEY, []); }
function acct() { return read(ACCT_KEY, {inventory:[],cards:{},materials:{},jewels:{},kafra:0,dust:0,unlocks:[]}); }
function saveChars(c) { backupOnce(); write(CHAR_KEY, c); }
function saveAcct(a) { backupOnce(); write(ACCT_KEY, a); }
function msg(t) { const el = panel.querySelector(".msg"); if (el) el.textContent = t; }

function render() {
  const cs = chars(), a = acct(), c = cs[charIdx];
  const tabs = [["char","角色"],["money","貨幣材料"],["gear","裝備"],["card","卡片"],["talent","技能天賦"],["stage","關卡/MVP"],["backup","備份"]];
  let h = `<h2>GM 面板（皮皮版）</h2><div>改完按「重新整理套用」生效。建議在選角/主城使用，戰鬥中改可能被遊戲存檔蓋掉。</div>
  <div class="tabs">${tabs.map(([id,n])=>`<button data-tab="${id}" class="${tab===id?"on":""}">${n}</button>`).join("")}</div>
  <label>角色 <select id="gm-char">${cs.map((x,i)=>`<option value="${i}" ${i===charIdx?"selected":""}>${esc(x.name)}（${esc(x.job)} Lv${x.level??1}）</option>`).join("") || '<option>尚無角色，先進遊戲創角</option>'}</select></label>
  <div class="msg"></div>`;
  if (tab === "char" && c) {
    const st = c.stats ?? {};
    h += ["level:等級","exp:經驗值","jobLevel:職業等級","jobExp:職業經驗"].map(s=>{const [k,n]=s.split(":");return `<label>${n} <input id="gm-${k}" type="number" value="${c[k]??0}" style="width:90px"></label>`}).join("")
      + "<br>" + ["str:STR","agi:AGI","vit:VIT","int:INT","dex:DEX","luk:LUK"].map(s=>{const [k,n]=s.split(":");return `<label>${n} <input id="gm-st-${k}" type="number" value="${st[k]??0}" style="width:60px"></label>`}).join("")
      + `<br><button class="act" id="gm-save-char">儲存角色數值</button>
         <button class="act" id="gm-max">一鍵滿級（Lv99 / Job70）</button>`;
  } else if (tab === "money") {
    h += `<label>卡普拉點數 <input id="gm-kafra" type="number" value="${a.kafra??0}"></label>
      <label>粉塵 dust <input id="gm-dust" type="number" value="${a.dust??0}"></label>
      <button class="act" id="gm-save-money">儲存貨幣</button><hr>
      <div>材料/寶石（現有鍵值，可改數量；也可自訂 ID 新增）</div>
      ${["materials","jewels"].map(kind=>`<div><b>${kind==="materials"?"材料":"寶石"}</b> ` +
        Object.entries(a[kind]??{}).map(([k,v])=>`<label>${esc(k)} <input data-map="${kind}" data-key="${esc(k)}" type="number" value="${v}" style="width:80px"></label>`).join("") +
        `<br><input id="gm-new-${kind}-id" placeholder="自訂ID" style="width:110px"><input id="gm-new-${kind}-n" type="number" value="999" style="width:80px"><button class="act" data-addmap="${kind}">新增</button></div>`).join("")}
      <button class="act" id="gm-save-maps">儲存材料/寶石數量</button>`;
  } else if (tab === "gear" || tab === "card") {
    const ids = (tab === "gear" ? ITEM_IDS : CARD_IDS).filter(id => String(id).includes(query));
    h += `<input id="gm-q" placeholder="搜尋 ID" value="${esc(query)}">
      ${tab==="gear" ? `<label>品質 <input id="gm-quality" type="number" value="3" style="width:50px"></label><label>階級 <input id="gm-tier" type="number" value="1" style="width:50px"></label><label>精煉 <input id="gm-refine" type="number" value="10" style="width:50px"></label><label>數量 <input id="gm-qty" type="number" value="1" style="width:50px"></label>`
                     : `<label>數量 <input id="gm-qty" type="number" value="1" style="width:60px"></label>`}
      <div>點圖示即創建到倉庫/卡冊（共 ${ids.length} 種）</div>
      <div class="grid">${ids.slice(0,300).map(id=>`<div class="cell" data-create="${id}"><img src="./assets/${tab==="gear"?"items":"cards"}/${id}.png" loading="lazy" onerror="this.remove()"><div>${id}</div></div>`).join("")}</div>
      ${ids.length>300?"<div>只顯示前 300 個，用搜尋縮小範圍</div>":""}`;
  } else if (tab === "talent" && c) {
    const t = c.talents ?? {};
    h += `<div>現有天賦/技能（改階級，0=移除）</div>` +
      Object.entries(t).map(([k,v])=>`<label>${esc(k)} <input data-talent="${esc(k)}" type="number" value="${v}" style="width:55px"></label>`).join("") +
      `<br><input id="gm-new-talent" placeholder="天賦/技能 ID" style="width:180px"><input id="gm-new-talent-r" type="number" value="5" style="width:55px">
       <button class="act" id="gm-add-talent">新增/設定</button>
       <button class="act" id="gm-save-talents">儲存現有階級</button>
       <div>註：天賦點由職業等級決定，先把 Job 等級調高再點天賦最穩；亂填不存在的 ID 可能被遊戲忽略。</div>`;
  } else if (tab === "stage" && c) {
    const cleared = new Set(c.stagesCleared ?? []), mvps = new Set(c.mvpsDefeated ?? []);
    h += `<div><b>關卡通關/解鎖</b></div>` + STAGES.map(s=>`<label><input type="checkbox" data-stage="${s}" ${cleared.has(s)?"checked":""}> ${STAGE_NAMES[s]}（${s}）</label>`).join("")
      + `<br><button class="act" id="gm-all-stages">全部通關</button><button class="act" id="gm-save-stages">儲存關卡</button><hr>
         <div><b>MVP 擊殺紀錄</b>（戰鬥中即時召喚怪物遊戲未開放接口，此處改擊殺紀錄/解鎖）</div>`
      + MVPS.map(m=>`<label><input type="checkbox" data-mvp="${m}" ${mvps.has(m)?"checked":""}> ${m}</label>`).join("")
      + `<br><input id="gm-new-mvp" placeholder="自訂 MVP ID"><button class="act" id="gm-save-mvps">儲存 MVP</button>`;
  } else if (tab === "backup") {
    h += `<div>第一次修改前已自動備份原存檔到瀏覽器。</div>
      <button class="act warn" id="gm-restore">還原 GM 修改前備份</button>
      <button class="act" id="gm-export">匯出目前存檔 JSON</button>`;
  }
  h += `<hr><button class="act" id="gm-reload">重新整理套用</button> <button class="act warn" id="gm-close">關閉面板</button>`;
  panel.innerHTML = h;
  panel.querySelectorAll("[data-tab]").forEach(b => b.onclick = () => { tab = b.dataset.tab; render(); });
  panel.querySelector("#gm-char").onchange = e => { charIdx = +e.target.value; render(); };
  panel.querySelector("#gm-reload").onclick = () => location.reload();
  panel.querySelector("#gm-close").onclick = () => panel.hidden = true;
  const on = (id, fn) => { const el = panel.querySelector(id); if (el) el.onclick = fn; };
  on("#gm-save-char", () => { const cs2 = chars(), c2 = cs2[charIdx]; if (!c2) return;
    for (const k of ["level","exp","jobLevel","jobExp"]) c2[k] = Math.max(0, num("gm-"+k));
    c2.stats = c2.stats ?? {}; for (const k of ["str","agi","vit","int","dex","luk"]) c2.stats[k] = Math.max(0, num("gm-st-"+k));
    saveChars(cs2); msg("角色數值已寫入，重新整理套用。"); });
  on("#gm-max", () => { const cs2 = chars(), c2 = cs2[charIdx]; if (!c2) return;
    c2.level = 99; c2.jobLevel = Math.max(c2.jobLevel ?? 0, 70); c2.exp = 0; c2.jobExp = 0;
    saveChars(cs2); render(); msg("已滿級，重新整理套用。"); });
  on("#gm-save-money", () => { const a2 = acct(); a2.kafra = Math.max(0,num("gm-kafra")); a2.dust = Math.max(0,num("gm-dust")); saveAcct(a2); msg("貨幣已寫入，重新整理套用。"); });
  on("#gm-save-maps", () => { const a2 = acct();
    panel.querySelectorAll("[data-map]").forEach(i => { a2[i.dataset.map] = a2[i.dataset.map] ?? {}; a2[i.dataset.map][i.dataset.key] = Math.max(0, parseInt(i.value)||0); });
    saveAcct(a2); msg("材料/寶石已寫入，重新整理套用。"); });
  panel.querySelectorAll("[data-addmap]").forEach(b => b.onclick = () => { const kind = b.dataset.addmap;
    const id = document.getElementById(`gm-new-${kind}-id`).value.trim(); if (!id) return;
    const a2 = acct(); a2[kind] = a2[kind] ?? {}; a2[kind][id] = Math.max(0, num(`gm-new-${kind}-n`, 999));
    saveAcct(a2); render(); msg(`已新增 ${kind} ${id}，重新整理套用。`); });
  const q = panel.querySelector("#gm-q");
  if (q) q.oninput = () => { query = q.value.trim(); const pos = q.selectionStart; render();
    const nq = panel.querySelector("#gm-q"); nq.focus(); nq.setSelectionRange(pos, pos); };
  panel.querySelectorAll("[data-create]").forEach(cell => cell.onclick = () => {
    const id = +cell.dataset.create, qty = Math.max(1, num("gm-qty", 1)), a2 = acct();
    if (tab === "gear") { a2.inventory = a2.inventory ?? [];
      for (let i = 0; i < qty; i++) a2.inventory.push({ uid: "gm-" + Date.now() + "-" + i + "-" + Math.random().toString(36).slice(2,8),
        itemId: id, quality: num("gm-quality",3), tier: Math.max(1,num("gm-tier",1)), refine: num("gm-refine",0),
        affixes: [], cards: [], isNew: true, owner: chars()[charIdx]?.id });
      saveAcct(a2); msg(`裝備 ${id} x${qty} 已創建到倉庫，重新整理套用。`);
    } else { a2.cards = a2.cards ?? {}; a2.cards[id] = (a2.cards[id] ?? 0) + qty;
      saveAcct(a2); msg(`卡片 ${id} x${qty} 已創建，重新整理套用。`); } });
  on("#gm-save-talents", () => { const cs2 = chars(), c2 = cs2[charIdx]; if (!c2) return; c2.talents = c2.talents ?? {};
    panel.querySelectorAll("[data-talent]").forEach(i => { const v = parseInt(i.value)||0;
      if (v > 0) c2.talents[i.dataset.talent] = v; else delete c2.talents[i.dataset.talent]; });
    saveChars(cs2); msg("天賦已寫入，重新整理套用。"); });
  on("#gm-add-talent", () => { const id = document.getElementById("gm-new-talent").value.trim(); if (!id) return;
    const cs2 = chars(), c2 = cs2[charIdx]; if (!c2) return; c2.talents = c2.talents ?? {};
    c2.talents[id] = Math.max(1, num("gm-new-talent-r", 5)); saveChars(cs2); render(); msg(`天賦 ${id} 已設定，重新整理套用。`); });
  const saveStages = all => { const cs2 = chars(), c2 = cs2[charIdx]; if (!c2) return;
    c2.stagesCleared = all ? [...STAGES] : [...panel.querySelectorAll("[data-stage]:checked")].map(i => i.dataset.stage);
    saveChars(cs2); render(); msg("關卡已寫入，重新整理套用。"); };
  on("#gm-save-stages", () => saveStages(false));
  on("#gm-all-stages", () => saveStages(true));
  on("#gm-save-mvps", () => { const cs2 = chars(), c2 = cs2[charIdx]; if (!c2) return;
    const set = new Set([...panel.querySelectorAll("[data-mvp]:checked")].map(i => i.dataset.mvp));
    const extra = document.getElementById("gm-new-mvp").value.trim(); if (extra) set.add(extra);
    c2.mvpsDefeated = [...set]; saveChars(cs2); render(); msg("MVP 紀錄已寫入，重新整理套用。"); });
  on("#gm-restore", () => { let n = 0;
    for (const k of [CHAR_KEY, ACCT_KEY]) { const b = localStorage.getItem(BACKUP_PREFIX + k);
      if (b !== null) { localStorage.setItem(k, b); n++; } }
    msg(n ? "已還原備份，重新整理套用。" : "沒有找到備份。"); });
  on("#gm-export", () => { const blob = new Blob([JSON.stringify({characters: chars(), account: acct()}, null, 2)], {type:"application/json"});
    const aEl = document.createElement("a"); aEl.href = URL.createObjectURL(blob);
    aEl.download = "ro-survivors-gm-save.json"; aEl.click(); URL.revokeObjectURL(aEl.href); });
}
function toggle() { panel.hidden = !panel.hidden; if (!panel.hidden) render(); }
btn.onclick = toggle;
addEventListener("keydown", e => {
  if (e.key === "F9" || e.key === "`") { e.preventDefault(); toggle(); }
});

// ── 中文翻譯覆寫（皮皮版）────────────────────────────────────────────
// 遊戲部分名稱（寵物/MVP/魔物）只有英文，這裡用 MutationObserver 做
// 保守的文字節點替換：只換字典裡的已知名稱，跳過聊天、輸入框與 GM 面板，
// 不動遊戲邏輯與存檔。台灣 RO 譯名為主。
const GM_I18N = {
  // 寵物（assets/sprites/*_pet）
  "Picky":"小雞","Poring":"波利","Drops":"土波利","Poporing":"毒波利","Lunatic":"瘋兔",
  "Rocker":"蝗蟲","Spore":"孢子","Poison Spore":"毒孢子","Smokie":"浣熊","Willow":"樹精",
  "Familiar":"蝙蝠","Savage Babe":"小野豬","Baby Desert Wolf":"小沙漠之狼","Dokebi":"鬼怪",
  "Munak":"士兵骷髏","Bon Gun":"殭屍","Bongun":"殭屍","Sohee":"妖仙女","Nine Tail":"九尾狐",
  "Cat o' Nine Tail":"貓又","Hyegun":"惠根","Angeling":"天使波利","Mastering":"大波利",
  "Moonlight":"月夜貓","Petite":"飛龍","Whisper":"幽靈","Goblin Leader":"哥布林首領",
  "Dark Snake Lord":"黑蛇王",
  // MVP / 首領
  "Poring King":"波利之王","Golden Thief Bug":"黃金蟲","Drake":"海盜之王","Kraken":"魔鬼大烏賊",
  "Orc Hero":"獸人英雄","Orc Lord":"獸人酋長","Osiris":"俄塞里斯","Baphomet":"巴風特",
  "Dark Lord":"黑暗之王","Eddga":"虎王","Mistress":"蜂后","Phreeoni":"皮里恩","Maya":"蟻后",
  "Stormy Knight":"風暴騎士","Turtle General":"烏龜將軍","Doppelganger":"達克萊",
  "Lord of Death":"死靈騎士","Bacsojin":"白素貞","White Lady":"白素貞","Deviling":"惡魔波利",
  "Ghostring":"鬼波利","Bloody Knight":"血腥騎士","Dark Illusion":"黑暗幻影",
  // 常見魔物
  "Chonchon":"綠棉蟲","Pupa":"蟲蛹","Fabre":"綠棉蟲幼蟲","Pecopeco":"大嘴鳥","Pecopeco Egg":"大嘴鳥蛋",
  "Condor":"禿鷹","Creamy":"克瑞米","Yoyo":"猴子","Orc Warrior":"獸人戰士","Orc Lady":"獸人女戰士",
  "Orc Archer":"獸人弓箭手","Orc Skeleton":"獸人骷髏","Orc Zombie":"獸人殭屍","Skeleton":"骷髏",
  "Zombie":"殭屍","Ghoul":"食屍鬼","Mummy":"木乃伊","Isis":"伊絲絲","Anubis":"阿努比斯",
  "Pasana":"帕莎納","Minorous":"牛頭怪","Marduk":"馬杜克","Ancient Mummy":"遠古木乃伊",
  "Argos":"阿爾戈斯","Argiope":"阿吉歐佩","Bigfoot":"大腳熊","Cornutus":"獨角蟲","Cramp":"克藍普",
  "Dokebi":"鬼怪","Deviace":"惡魔魚","Alice":"愛麗絲","Deviruchi":"小惡魔","Dullahan":"無顱武士",
  "Shinobi":"忍者","Marionette":"瑪莉安","Medusa":"梅杜莎","Succubus":"魅魔","Incubus":"夢魔",
  "Nightmare Terror":"夢魘","Teddy Bear":"泰迪熊","Imp":"小惡魔","Leaf Cat":"葉貓",
  "Loli Ruri":"蘿莉女僕","Zealotus":"齊羅特斯","Diabolic":"迪亞波羅","Stone Shooter":"石頭射手",
  "Wicked Nymph":"妖精","Miyabi Ningyo":"雅人偶","Dancing Dragon":"舞龍","Chung E":"嫦娥",
  "Evil Druid":"邪惡德魯伊","Wraith":"怨靈","Wraith Dead":"死亡怨靈","Abysmal Knight":"深淵騎士",
  "Khalitzburg":"卡利斯伯格","Raydric":"雷迪克","Raydric Archer":"雷迪克弓箭手","Joker":"小丑",
  "Mimic":"寶箱怪","Penomena":"佩諾米娜","Plankton":"浮游生物","Marin":"馬林","Vadon":"螃蟹",
  "Cornutus":"獨角蟲","Thara Frog":"青蛙","Roda Frog":"羅達蛙","Hydra":"九頭蛇","Kukre":"庫克雷",
  "Pirate Skel":"海盜骷髏","Marc":"海馬","Obeaune":"人魚","Swordfish":"劍魚","Phen":"水母",
  "Strouf":"斯特勞夫","Sage Worm":"賢者之蟲","Merman":"魚人","Dragon Fly":"蜻蜓",
  "Goblin":"哥布林","Kobold":"狗頭人","Mantis":"螳螂","Horn":"獨角仙","Thief Bug":"盜蟲",
  "Andre":"螞蟻","Deniro":"紅螞蟻","Piere":"綠螞蟻","Vitata":"維塔塔","Giearth":"吉爾特",
  "Wormtail":"蟲尾","Steel Chonchon":"鋼鐵綠棉蟲","Hunter Fly":"獵蠅","Mist Case":"霧箱",
  "Desert Wolf":"沙漠之狼","Desert Wolf Baby":"小沙漠之狼","Frilldora":"蜥蜴","Hode":"蚯蚓",
  "Magnolia":"平底鍋","Scorpion":"蠍子","Side Winder":"響尾蛇","Muka":"仙人掌","Metaller":"金屬蝗蟲",
  "Sandman":"睡魔","Anacondaq":"蟒蛇","Stem Worm":"莖蟲","Dryad":"樹妖","Wootan Fighter":"烏坦戰士",
  "Wootan Shooter":"烏坦射手","Parasite":"寄生蟲","Stone Shooter":"石頭射手","Wood Goblin":"木哥布林",
  "Les":"萊斯","Mavka":"瑪芙卡","Uzhas":"烏札斯","Baba Yaga":"芭芭雅嘎","Enchanted Peach Tree":"桃樹精",
  // 常見英文 UI（精確詞彙）
  "Inventory":"背包","Equipment":"裝備","Character":"角色","Skill":"技能","Skills":"技能",
  "Quest":"任務","Shop":"商店","Storage":"倉庫","Party":"隊伍","Guild":"公會","Settings":"設定",
  "Start Game":"開始遊戲","Loading":"載入中","Level":"等級","Experience":"經驗值","Health":"生命值",
  "Attack":"攻擊","Defense":"防禦","Critical":"暴擊","Dodge":"閃避","Accuracy":"命中",
};
const GM_I18N_KEYS = Object.keys(GM_I18N).sort((a, b) => b.length - a.length);
const GM_I18N_RE = new RegExp(
  "(?<![A-Za-z])(?:" +
  GM_I18N_KEYS.map(k => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|") +
  ")(?![A-Za-z])", "g");
const GM_SKIP_SEL = "#gm-panel,#gm-btn,#chat-log,#lobby-chat,#chat-form,#tr-log,#chr-log," +
  "input,textarea,select,[contenteditable='true'],script,style,canvas";
function gmTranslateText(s) {
  return s.replace(GM_I18N_RE, m => GM_I18N[m] ?? m);
}
function gmTranslateNode(root) {
  if (!root || root.nodeType !== 1) return;
  if (root.closest?.(GM_SKIP_SEL)) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: n => {
      const p = n.parentElement;
      if (!p || p.closest(GM_SKIP_SEL)) return NodeFilter.FILTER_REJECT;
      return /[A-Za-z]/.test(n.nodeValue) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
    },
  });
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  for (const n of nodes) {
    const t = gmTranslateText(n.nodeValue);
    if (t !== n.nodeValue) n.nodeValue = t;
  }
  for (const el of root.querySelectorAll?.("[title],[placeholder]") ?? []) {
    if (el.closest(GM_SKIP_SEL)) continue;
    for (const attr of ["title", "placeholder"]) {
      const v = el.getAttribute(attr);
      if (v && GM_I18N[v.trim()]) el.setAttribute(attr, GM_I18N[v.trim()]);
    }
  }
}
let gmI18nQueued = false;
const gmI18nObserver = new MutationObserver(muts => {
  if (gmI18nQueued) return;
  gmI18nQueued = true;
  requestAnimationFrame(() => {
    gmI18nQueued = false;
    for (const m of muts) {
      if (m.type === "characterData") gmTranslateNode(m.target.parentElement);
      for (const n of m.addedNodes) if (n.nodeType === 1) gmTranslateNode(n);
    }
  });
});
gmTranslateNode(document.body);
gmI18nObserver.observe(document.body, { childList: true, subtree: true, characterData: true });
