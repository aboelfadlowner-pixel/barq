/* Preparation screen (branch, prep account): the orders sent by the call center in three
   columns — جديد / بيتجهز / على الكاشير — with ONE big button per order that moves it on:
   استلمت وبدأت التجهيز → وصل الكاشير → «اختيار الطيار» (can be changed until he leaves).
   «خرجت» and «رجعت الفرع» are the driver's own taps on his phone (18_driver_tracking.sql);
   a «الطيارين» bar on top shows each driver: out (how many orders) or «رجع الفرع» — with a ring when he is back.
   A wrong tap can be undone one step.
   The call center sees every change on its board. This screen does not print (the call
   center prints the ticket and hands it over). It checks for changes every few seconds and
   rings when a new order arrives. */
import * as ds from '../data/data-source.js';
import { keepColumnScroll } from '../components/pager.js';
import { STAGES, PREP_REFRESH_MS } from '../constants.js';
import { esc, on } from '../utils/dom.js';
import { formatRelative, formatTime, formatWeight, housingLabel, inWorkDay } from '../utils/format.js';
import { icon } from '../components/icons.js';
import { confirmDialog, openModal, showToast } from '../components/modal.js';
import { modifiersText, adjustLines } from '../utils/pricing.js';
import { getState } from '../store.js';
import { askRemove, askReplace, askWeight } from '../components/prep-adjust.js';

const SOUND_KEY = 'cc-prep-sound';
const stageOf = (id) => STAGES.find((s) => s.id === id) ?? STAGES[0];
const nextOf = (id) => STAGES[STAGES.findIndex((s) => s.id === id) + 1] ?? null;
const prevOf = (id) => STAGES[STAGES.findIndex((s) => s.id === id) - 1] ?? null;

/* Short two-tone ring (no sound file needed). Browsers allow sound only after a tap on the page. */
let audio = null;
function ring() {
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    [[880, 0], [1175, 0.18], [880, 0.5], [1175, 0.68]].forEach(([f, t]) => {
      const o = audio.createOscillator(); const g = audio.createGain();
      o.frequency.value = f; o.connect(g); g.connect(audio.destination);
      g.gain.setValueAtTime(0.0001, audio.currentTime + t);
      g.gain.exponentialRampToValueAtTime(0.35, audio.currentTime + t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + t + 0.16);
      o.start(audio.currentTime + t); o.stop(audio.currentTime + t + 0.18);
    });
  } catch { /* no sound available */ }
}
const soundOn = () => { try { return localStorage.getItem(SOUND_KEY) === '1'; } catch { return false; } };
const setSound = (v) => { try { localStorage.setItem(SOUND_KEY, v ? '1' : '0'); } catch { /* ignore */ } };

/* CONFIRMED: the person preparing ticks each item when it is ready — kept on THIS device only.
   The key holds the line's name and amount, so an item changed by an edit comes back unticked. */
const CHECKS_KEY = 'cc-prep-checks';
const readChecks = () => { try { return JSON.parse(localStorage.getItem(CHECKS_KEY) || '{}'); } catch { return {}; } };
const writeChecks = (c) => { try { localStorage.setItem(CHECKS_KEY, JSON.stringify(c)); } catch { /* ignore */ } };
const itemKey = (it, i) => `${i}|${it.name}|${it.unitType === 'weight' ? `${it.grams}g` : it.qty}`;
const checkedCount = (o, checks) => o.items.filter((it, i) => checks[o.id]?.[itemKey(it, i)]).length;

function itemLine(it, i, o, checks, canTick) {
  const amount = it.unitType === 'weight'
    ? `<strong class="num">${esc(formatWeight(it.grams))}</strong>`
    : `<strong class="num">${esc(String(it.qty))}</strong> ×`;
  const done = !!checks[o.id]?.[itemKey(it, i)];
  return `<li class="${done ? 'is-done' : ''} ${canTick ? 'can-tick' : ''}" ${canTick ? `data-tick="${esc(itemKey(it, i))}" role="checkbox" aria-checked="${done}" tabindex="0"` : ''}>
    ${canTick ? `<span class="pi-check" aria-hidden="true">${done ? icon('check') : ''}</span>` : ''}
    <span class="pi-amount">${amount}</span><span class="pi-name">${esc(it.name)}</span>
    ${it.modifiers?.length ? `<div class="pi-mods">+ ${esc(modifiersText(it.modifiers))}</div>` : ''}
    ${it.note ? `<div class="pi-note">${icon('note')}${esc(it.note)}</div>` : ''}
    ${canAdjust(o) ? `<div class="pi-adj">
      ${it.unitType === 'weight' ? `<button type="button" class="pi-adj-btn is-weight" data-adj="weight" data-line="${i + 1}">⚖️ الوزن الفعلي</button>` : ''}
      <button type="button" class="pi-adj-btn" data-adj="replace" data-line="${i + 1}">🔄 تبديل</button>
      <button type="button" class="pi-adj-btn is-remove" data-adj="remove" data-line="${i + 1}">❌ مش موجود</button></div>` : ''}</li>`;
}
/* 37_prep_adjust.sql: only while «قيد التجهيز», by the one preparing it (or the admin). At the cashier the
   buttons go — to correct something there, «رجوع لـ قيد التجهيز» first. */
const canAdjust = (o) => inPrep(o) && o.stage === 'preparing' && !takenByOther(o);

const amountText = (a) => (a?.grams ? formatWeight(a.grams) : a?.qty != null ? `${a.qty}` : '');
function changeLine(c) {
  switch (c.kind) {
    case 'added': return `<li><strong>أُضيف:</strong> ${esc(c.name)} <span class="num">${esc(amountText(c.to))}</span></li>`;
    case 'removed': return `<li class="chg-removed"><strong>حُذف:</strong> ${esc(c.name)}</li>`;
    case 'amount': return `<li><strong>${esc(c.name)}:</strong> كان <span class="num">${esc(amountText(c.from))}</span> ← أصبح <strong class="num">${esc(amountText(c.to))}</strong></li>`;
    case 'note': return `<li><strong>${esc(c.name)}:</strong> ملاحظة «${esc(c.to)}»</li>`;
    case 'modifiers': return `<li><strong>${esc(c.name)}:</strong> الإضافات أصبحت «${esc(c.to || 'بدون إضافات')}»</li>`;
    case 'address': return `<li><strong>تغيّر العنوان:</strong> ${esc(c.to?.area || '')} · ${esc(c.to?.street || '')}</li>`;
    case 'order_note': return `<li><strong>ملاحظات الطلب:</strong> ${esc(c.to || '—')}</li>`;
    default: return '';
  }
}
const editUnseen = (o) => o.editedAt && o.status !== 'cancelled' && (!o.editSeenAt || o.editSeenAt < o.editedAt);

const driverName = (label) => String(label || '').replace(/\s*\(.*\)$/, '');
/* «الطيارين»: each driver's last trip today — still out, or back at the branch. */
function driversBar(orders, dels) {
  const trips = new Map();   // driver → his latest trip's orders
  orders.filter((o) => o.stage === 'out' && o.status !== 'cancelled' && o.driver && o.outAt).forEach((o) => {
    const k = driverName(o.driver);
    const t = trips.get(k);
    if (!t || o.outAt > t.outAt) trips.set(k, { outAt: o.outAt, list: [o] });
    else if (o.outAt === t.outAt) t.list.push(o);
  });
  if (!trips.size) return '';
  const chips = [...trips].map(([name, t]) => {
    const back = t.list.map((o) => dels.get(o.id)?.returnedAt).filter(Boolean).sort().pop();
    const done = t.list.every((o) => dels.get(o.id)?.returnedAt);
    return done
      ? `<div class="pd-chip is-back">${icon('check')}<span><strong>${esc(name)}</strong> رجع الفرع <span class="num">${formatTime(back)}</span></span></div>`
      : `<div class="pd-chip is-out">${icon('clock')}<span><strong>${esc(name)}</strong> بره — <span class="num">${t.list.length}</span> ${t.list.length === 1 ? 'طلب' : 'طلبات'} · خرج <span class="num">${formatTime(t.outAt)}</span></span></div>`;
  }).sort((x, y) => (x.includes('is-out') ? 0 : 1) - (y.includes('is-out') ? 0 : 1));
  return `<div class="prep-drivers"><span class="pd-title">${icon('user')}الطيارين</span>${chips.join('')}</div>`;
}

/* «استلمت» (32_prep_claim.sql): the order is with one person; the other sees the name and «خده مني». */
const isAdmin = () => getState().user?.role === 'admin';
const PICKUP = 'استلام من الفرع';   // 36_pickup.sql: the order's driver text when the customer takes it from the branch
const isPickup = (o) => o.driver === PICKUP;
const inPrep = (o) => o.status !== 'cancelled' && ['preparing', 'at_cashier'].includes(o.stage);
const takenByOther = (o) => inPrep(o) && !!o.prepUserId && !o.prepMine && !isAdmin();
const whoLine = (o) => (inPrep(o) && o.prepName
  ? `<div class="po-who ${o.prepMine ? 'is-mine' : 'is-other'}">${icon('user')}<span>${o.prepMine ? 'معاك إنت' : `مع <strong>${esc(o.prepName)}</strong>`}</span></div>` : '');

function prepCard(o, busy, checks = {}) {
  const cancelled = o.status === 'cancelled';
  const taken = takenByOther(o);
  const next = cancelled || taken || nextOf(o.stage)?.id === 'out' ? null : nextOf(o.stage);   // «خرج»: the driver taps it
  const prev = cancelled || taken ? null : prevOf(o.stage);
  const since = { preparing: o.preparingAt, at_cashier: o.atCashierAt }[o.stage];
  const out = o.stage === 'out';
  const canTick = !cancelled && !out;   // an order that left is for reference only
  const a = o.address;
  return `
    <article class="p-order ${cancelled ? 'is-cancelled' : ''} ${editUnseen(o) ? 'is-edited' : ''} ${taken ? 'is-taken' : ''} ${inPrep(o) && o.prepMine ? 'is-mine' : ''}" data-oid="${esc(o.id)}">
      <header class="po-head">
        <strong class="po-no num">#${esc(o.number)}</strong>
        ${canTick && o.items.length ? `<span class="po-progress ${checkedCount(o, checks) === o.items.length ? 'is-full' : ''}">تم <span class="num">${checkedCount(o, checks)}</span> من <span class="num">${o.items.length}</span></span>` : ''}
        <span class="po-time">${icon('clock')}<span class="num">${formatTime(o.createdAt)}</span> · ${formatRelative(o.createdAt)}</span>
      </header>
      ${whoLine(o)}
      ${o.reopenedAt && !cancelled && o.stage !== 'out' ? `<div class="po-reopened"><span>🔄</span><div><strong>اتفتح تاني بعد الإلغاء</strong><div class="muted">${esc(o.reopenedBy || 'الكول سنتر')} · ${formatRelative(o.reopenedAt)} — ابدأ التجهيز من الأول</div></div></div>` : ''}
      ${cancelled ? `<div class="po-cancel">${icon('alert')}<div><strong>تم إلغاء هذا الطلب، يرجى إيقاف تجهيزه</strong>
        ${o.cancelReason ? `<div>السبب: ${esc(o.cancelReason)}</div>` : ''}</div></div>` : ''}
      ${editUnseen(o) ? `<div class="po-edited">
        <div class="po-edited-head">${icon('edit')}<strong>تم التعديل${o.editCount > 1 ? ` (${o.editCount})` : ''} — سيرسل الكول سنتر ورقة جديدة</strong></div>
        <ul>${(o.editChanges || []).map(changeLine).join('')}</ul>
        <button type="button" class="btn btn-soft po-ack" data-ack ${busy ? 'disabled' : ''}>${icon('check')}تم الاطلاع على التعديل</button>
      </div>` : ''}
      <ul class="po-items">${o.items.map((it, i) => itemLine(it, i, o, checks, canTick)).join('')}</ul>
      ${o.note ? `<div class="po-note">${icon('note')}<span>${esc(o.note)}</span></div>` : ''}
      ${adjustLines(o).map((x) => `<div class="po-adjust po-adjust-${x.kind}"><span class="po-adj-ico">${x.kind === 'fee' ? '🚚' : '💸'}</span><div><strong>${esc(x.text)}</strong></div></div>`).join('')}
      ${a.areaName === PICKUP && a.street === PICKUP ? `<div class="po-addr">${icon('home')}<div><strong>العميل هيستلم من الفرع</strong></div></div>` : `
      <div class="po-addr">${icon('pin')}<div><strong>${esc(a.areaName)}</strong> · ${esc(a.street)}
        ${housingLabel(a.housingType) ? ` · ${esc(housingLabel(a.housingType))}` : ''}${a.notes ? `<div class="muted">${esc(a.notes)}</div>` : ''}</div></div>`}
      <div class="po-cust">${icon('user')}<span>${esc(o.customer.name)}</span>
        <span class="ltr-inline num">${esc(o.customer.phone)}</span></div>
      ${since ? `<div class="po-since muted">${stageOf(o.stage).label} ${formatRelative(since)}</div>` : ''}
      ${o.stage === 'at_cashier' && !cancelled && isPickup(o) ? `
        <div class="po-pickup">${icon('home')}<span><strong>العميل هيستلم من الفرع</strong> — مستني العميل</span></div>
        <button type="button" class="btn btn-primary po-next tone-btn-out" data-pickup-done ${busy ? 'disabled' : ''}>${icon('check')}العميل استلم</button>
        ${o.address.areaName === PICKUP ? '<div class="muted po-pk-note">اتعمل «استلام من الفرع» من الكول سنتر — لو العميل عايزه توصيل، الكول سنتر يغيّره</div>'
          : `<button type="button" class="link-btn po-back" data-pick-driver ${busy ? 'disabled' : ''}>تغيير — هيتوصل مع طيار</button>`}`
      : o.stage === 'at_cashier' && !cancelled ? (o.driver
        ? `<div class="po-wait">${icon('clock')}<span>مع <strong>${esc(o.driver)}</strong> — مستني يدوس «خرجت»</span></div>
           <button type="button" class="link-btn po-back" data-pick-driver ${busy ? 'disabled' : ''}>تغيير الطيار</button>`
        : `<button type="button" class="btn btn-primary po-next tone-btn-out" data-pick-driver ${busy ? 'disabled' : ''}>${icon('user')}اختيار الطيار</button>`) : ''}
      ${out && isPickup(o) ? `<div class="po-out">${icon('check')}<span>العميل استلم من الفرع <span class="num">${o.outAt ? formatTime(o.outAt) : ''}</span></span></div>` : ''}
      ${out && !isPickup(o) ? `<div class="po-out">${icon('check')}<span>خرج <span class="num">${o.outAt ? formatTime(o.outAt) : ''}</span>${o.driver ? ` مع <strong>${esc(o.driver)}</strong>` : ''}</span></div>` : ''}
      ${next ? `<button type="button" class="btn btn-primary po-next tone-btn-${next.id}" data-next="${next.id}" ${busy ? 'disabled' : ''}>
        ${icon(next.id === 'out' ? 'check' : 'chevronLeft')}${o.stage === 'new' ? 'استلمت — ابدأ التجهيز' : esc(stageOf(o.stage).next)}</button>` : ''}
      ${taken ? `<button type="button" class="btn btn-secondary po-take" data-takeover ${busy ? 'disabled' : ''}>${icon('repeat')}خده مني — هكمّله أنا</button>` : ''}
      ${prev ? `<button type="button" class="link-btn po-back" data-back="${prev.id}" ${busy ? 'disabled' : ''}>رجوع لـ «${esc(prev.label)}»</button>` : ''}
    </article>`;
}

function column(stage, list, busyId) {
  const st = stageOf(stage);
  return `
    <section class="p-col">
      <header class="b-col-head p-col-head tone-head-${st.id}"><h2>${st.label}</h2><span class="b-count num">${list.length}</span></header>
      <div class="p-col-body">${list.length ? list.map((o) => prepCard(o, o.id === busyId, readChecks())).join('') : '<div class="b-empty">لا توجد طلبات</div>'}</div>
    </section>`;
}

export function mountPrep(view) {
  view.innerHTML = `
    <div class="page prep-page"><div class="page-inner">
      <div class="page-head">
        <div>
          <h1 class="title-icon">${icon('clipboard')}شاشة التجهيز</h1>
          <div class="page-sub"><span class="muted" data-updated></span>
            <span class="demo-pill">${icon('info')}بيانات تجريبية</span></div>
        </div>
        <div class="board-actions">
          <div class="seg" role="tablist" aria-label="عرض الطلبات">
            <button type="button" data-mine-filter="all">الكل</button>
            <button type="button" data-mine-filter="mine">طلباتي</button>
          </div>
          <button type="button" class="btn btn-secondary" data-sound></button>
          <button type="button" class="btn btn-secondary" data-refresh>${icon('repeat')}تحديث</button>
        </div>
      </div>
      <div data-drivers></div>
      <div class="prep-cols" data-cols><p class="muted">جارٍ التحميل…</p></div>
    </div></div>`;

  const cols = view.querySelector('[data-cols]');
  const driversEl = view.querySelector('[data-drivers]');
  const soundBtn = view.querySelector('[data-sound]');
  let orders = [];
  let dels = new Map();      // order id → { deliveredAt, returnedAt } (orders that left)
  let backSeen = null;       // orders already shown as back (null until the first load: no ring on open)
  let known = null;          // order ids seen so far (null until the first load: no ring on open)
  const editsSeen = new Map(); // order id → last edit time already announced
  let busyId = null;
  let timer = null;
  let stopped = false;

  const paintSound = () => {
    soundBtn.innerHTML = soundOn() ? `${icon('check')}صوت التنبيه مفعّل` : `${icon('alert')}تفعيل صوت التنبيه`;
    soundBtn.classList.toggle('needs-value', !soundOn());
  };
  paintSound();

  // «طلباتي»: the orders in preparation that are mine (and the new ones nobody took yet) — kept on this device.
  let onlyMine = (() => { try { return localStorage.getItem('cc-prep-mine') === '1'; } catch { return false; } })();
  const paintFilter = () => view.querySelectorAll('[data-mine-filter]').forEach((b) => {
    const on_ = (b.dataset.mineFilter === 'mine') === onlyMine;
    b.classList.toggle('active', on_); b.setAttribute('aria-selected', String(on_));
  });
  paintFilter();
  const shown = (o) => !onlyMine || !inPrep(o) || o.prepMine || !o.prepUserId;

  const render = () => {
    // CONFIRMED: a cancelled order leaves the prep screen at once (the one preparing it gets one alert — see load).
    // CONFIRMED: the newest order is on top in every column.
    const by = (stage) => orders.filter((o) => (o.stage || 'new') === stage && stage !== 'out'
      && o.status !== 'cancelled' && shown(o))
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
    // CONFIRMED: the orders that left with the driver (this working day) stay in their own column, newest first,
    // so the branch knows what went out and can go back to an order.
    const out = orders.filter((o) => o.stage === 'out' && o.status !== 'cancelled')
      .sort((a, b) => String(b.outAt).localeCompare(String(a.outAt)));
    keepColumnScroll(cols, '.p-col-body', () => { cols.innerHTML = column('new', by('new'), busyId) + column('preparing', by('preparing'), busyId)
      + column('at_cashier', by('at_cashier'), busyId) + column('out', out, busyId); });
    driversEl.innerHTML = driversBar(orders, dels);
  };

  let liveStage = new Map();   // order id → stage, of the orders not cancelled at the last check
  const load = async () => {
    try {
      // CONFIRMED: only this working day's orders (it ends at 2 AM) — the screen starts empty after 2 AM,
      // older orders are not shown even if nobody moved them on.
      const [all, d] = await Promise.all([ds.listPrepOrders(), ds.prepDeliveries().catch(() => dels)]);
      const list = all.filter((o) => inWorkDay(o.createdAt));
      if (stopped) return;
      const fresh = list.filter((o) => o.status !== 'cancelled' && o.stage === 'new' && known && !known.has(o.id));
      const edited = list.filter((o) => editUnseen(o) && known && editsSeen.get(o.id) !== o.editedAt);
      // cancelled while it was being prepared / at the cashier: one ring and a message, then it is gone
      const stopped_ = list.filter((o) => o.status === 'cancelled' && liveStage.has(o.id) && ['preparing', 'at_cashier'].includes(liveStage.get(o.id)));
      liveStage = new Map(list.filter((o) => o.status !== 'cancelled').map((o) => [o.id, o.stage]));
      known = new Set(list.map((o) => o.id));
      // Forget the ticks of orders that are no longer on this screen.
      const checks = readChecks();
      if (Object.keys(checks).some((id) => !known.has(id))) {
        writeChecks(Object.fromEntries(Object.entries(checks).filter(([id]) => known.has(id))));
      }
      list.forEach((o) => editsSeen.set(o.id, o.editedAt || null));
      // «رجع الفرع»: the drivers who came back since the last check (one name per trip)
      const backNow = list.filter((o) => o.stage === 'out' && d.get(o.id)?.returnedAt);
      const cameBack = backSeen ? [...new Set(backNow.filter((o) => !backSeen.has(o.id)).map((o) => driverName(o.driver)).filter(Boolean))] : [];
      backSeen = new Set(backNow.map((o) => o.id));
      dels = d;
      orders = list;
      render();
      view.querySelector('[data-updated]').textContent = `آخر تحديث ${formatTime(new Date().toISOString())}`;
      if (stopped_.length) { if (soundOn()) ring(); showToast(`❌ اتلغى ${stopped_.map((o) => `#${o.number}`).join('، ')} — وقّف تجهيزه`); }
      else if (fresh.length || edited.length || cameBack.length) {
        if (soundOn()) ring();
        showToast([fresh.length ? (fresh.length === 1 ? `طلب جديد #${fresh[0].number}` : `${fresh.length} طلبات جديدة`) : '',
          edited.length ? `تم التعديل: ${edited.map((o) => `#${o.number}`).join('، ')}` : '',
          cameBack.length ? `${cameBack.join(' و')} رجع الفرع` : ''].filter(Boolean).join(' · '));
      }
    } catch (err) {
      if (stopped) return;
      view.querySelector('[data-updated]').textContent = 'تعذر التحديث — جارٍ المحاولة مرة أخرى';
      if (!known) cols.innerHTML = `<div class="card card-pad center-note">${icon('alert')}<h3>${esc(err.message)}</h3></div>`;
    }
  };
  const schedule = () => {
    clearTimeout(timer);
    timer = setTimeout(async () => { if (!document.hidden) await load(); if (!stopped) schedule(); }, PREP_REFRESH_MS);
  };

  const move = async (orderId, stage) => {
    busyId = orderId; render();
    try {
      await ds.setStage(orderId, stage);
      const o = orders.find((x) => x.id === orderId);
      if (o) { o.stage = stage; }
    } catch (err) {
      showToast(err.message);
    }
    busyId = null;
    await load();
  };

  const toggleTick = (li) => {
    const id = li.closest('[data-oid]').dataset.oid;
    const checks = readChecks();
    const mine = checks[id] ?? (checks[id] = {});
    if (mine[li.dataset.tick]) delete mine[li.dataset.tick]; else mine[li.dataset.tick] = true;
    writeChecks(checks);
    render();
  };

  const offs = [
    on(view, 'click', '[data-next]', async (e, btn) => {
      const id = btn.closest('[data-oid]').dataset.oid;
      const o = orders.find((x) => x.id === id);
      // Before «وصل الكاشير»: a reminder if some items are not ticked (a reminder only, not a block).
      const left = o ? o.items.length - checkedCount(o, readChecks()) : 0;
      if (btn.dataset.next === 'at_cashier' && left > 0 && !(await confirmDialog({
        title: 'توجد أصناف لم يتم تعليمها',
        message: `${left === 1 ? 'صنف واحد' : `${left} أصناف`} لم يتم تعليمه بعد. هل أنت متأكد من تجهيز الطلب بالكامل؟`,
        confirmLabel: 'نعم، وصل إلى الكاشير', cancelLabel: 'رجوع',
      }))) return;
      move(id, btn.dataset.next);
    }),
    on(view, 'click', '[data-tick]', (e, li) => { if (!e.target.closest('[data-adj]')) toggleTick(li); }),
    on(view, 'click', '[data-adj]', async (e, b) => {
      const o = orders.find((x) => x.id === b.closest('[data-oid]').dataset.oid);
      const line = Number(b.dataset.line);
      const it = o?.items[line - 1];
      if (!it) return;
      const ask = { weight: askWeight, replace: askReplace, remove: askRemove }[b.dataset.adj];
      if (await ask(o, it, line)) await load();
    }),
    on(view, 'keydown', '[data-tick]', (e, li) => { if (e.target.closest('[data-adj]')) return; if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); toggleTick(li); } }),
    on(view, 'click', '[data-back]', async (e, btn) => {
      const st = stageOf(btn.dataset.back);
      if (!(await confirmDialog({ title: 'رجوع خطوة', message: `سيعود الطلب إلى «${st.label}». استخدم هذا فقط عند الضغط بالخطأ.`, confirmLabel: 'إرجاع' }))) return;
      move(btn.closest('[data-oid]').dataset.oid, btn.dataset.back);
    }),
    on(view, 'click', '[data-refresh]', () => load()),
    on(view, 'click', '[data-pick-driver]', async (e, btn) => {
      const id = btn.closest('[data-oid]').dataset.oid;
      const o = orders.find((x) => x.id === id);
      const drivers = await ds.listDrivers().catch(() => []);
      // no drivers yet: «العميل هيستلم من الفرع» is still offered
      const m = openModal({
        title: `${icon('user')} اختيار الطيار — طلب <span class="ltr-inline">#${esc(o?.number ?? '')}</span>`,
        size: 'sm',
        body: `<p class="muted">الطلب هيظهر على موبايل الطيار، وهو يدوس «خرجت» لما ياخده.</p>
          <button type="button" class="result-card pk-card ${isPickup(o ?? {}) ? 'is-current' : ''}" data-set-pickup>
            ${icon('home')}<div class="grow cust-name">العميل هيستلم من الفرع</div>${isPickup(o ?? {}) ? '<span class="tag tag-green">الحالي</span>' : ''}</button>
          <div class="returned-list">${drivers.map((d) => `
            <button type="button" class="result-card ${o?.driver === d.label ? 'is-current' : ''}" data-set-driver="${esc(d.userId)}">
              <div class="grow cust-name">${esc(d.label)}</div>${o?.driver === d.label ? '<span class="tag tag-green">الحالي</span>' : ''}</button>`).join('')}</div>
          ${o?.driver ? '<button type="button" class="link-btn" data-set-driver="">شيل الطيار من الطلب</button>' : ''}`,
        footer: '<button type="button" class="btn btn-secondary" data-close>إلغاء</button>',
      });
      m.body.addEventListener('click', async (ev) => {
        const pk = ev.target.closest('[data-set-pickup]');
        if (pk) {
          pk.disabled = true;
          try { await ds.setPickup(id); m.close(); showToast('العميل هيستلم من الفرع — رسوم التوصيل اتشالت من الإجمالي'); load(); }
          catch (err) { pk.disabled = false; showToast(err.message); }
          return;
        }
        const b = ev.target.closest('[data-set-driver]');
        if (!b) return;
        b.disabled = true;
        try {
          const label = await ds.assignDriver(id, b.dataset.setDriver || null);
          m.close();
          showToast(label ? `الطلب مع ${label}` : 'اتشال الطيار من الطلب');
          load();
        } catch (err) { b.disabled = false; showToast(err.message); }
      });
    }),
    on(view, 'click', '[data-pickup-done]', async (e, btn) => {
      const id = btn.closest('[data-oid]').dataset.oid;
      busyId = id; render();
      try { await ds.pickupDone(id); showToast('تم — العميل استلم الطلب ✓'); } catch (err) { showToast(err.message); }
      busyId = null;
      await load();
    }),
    on(view, 'click', '[data-ack]', async (e, btn) => {
      const id = btn.closest('[data-oid]').dataset.oid;
      busyId = id; render();
      try { await ds.ackEdit(id); } catch (err) { showToast(err.message); }
      busyId = null;
      await load();
    }),
    on(view, 'click', '[data-mine-filter]', (e, b) => {
      onlyMine = b.dataset.mineFilter === 'mine';
      try { localStorage.setItem('cc-prep-mine', onlyMine ? '1' : '0'); } catch { /* ignore */ }
      paintFilter(); render();
    }),
    on(view, 'click', '[data-takeover]', async (e, btn) => {
      const id = btn.closest('[data-oid]').dataset.oid;
      const o = orders.find((x) => x.id === id);
      if (!(await confirmDialog({ title: 'خده مني', message: `الطلب #${o?.number ?? ''} مع ${o?.prepName || 'زميلك'}. هتكمّله إنت؟ هيتكتب باسمك وهو مش هيقدر يحرّكه.`, confirmLabel: 'أيوه، هكمّله أنا' }))) return;
      busyId = id; render();
      try { await ds.prepClaim(id); showToast(`الطلب #${o?.number ?? ''} بقى معاك`); } catch (err) { showToast(err.message); }
      busyId = null;
      await load();
    }),
    on(view, 'click', '[data-sound]', () => { setSound(!soundOn()); paintSound(); if (soundOn()) ring(); }),
  ];
  const onVisible = () => { if (!document.hidden) load(); };
  document.addEventListener('visibilitychange', onVisible);

  load().then(schedule);
  return () => {
    stopped = true;
    clearTimeout(timer);
    document.removeEventListener('visibilitychange', onVisible);
    offs.forEach((f) => f());
  };
}
