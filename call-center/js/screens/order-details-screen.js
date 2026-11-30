/* Read-only order details + "repeat order" and "copy summary". */
import * as ds from '../data/data-source.js';
import { requireAgent } from '../components/agent-select.js';
import { catalog } from '../catalog.js';
import { getState, loadDraftFromOrder, loadDraftForEdit } from '../store.js';
import { esc, on, copyText } from '../utils/dom.js';
import { formatAddress, formatDateTime, formatTime, dayLabel, isSameWorkDay } from '../utils/format.js';
import { totalsOf, discountLabel, lineTotal, quantityLabel, perUnitLabel, modifiersText, modifiersTotal } from '../utils/pricing.js';
import { buildOrderSummary } from '../utils/order-summary.js';
import { icon } from '../components/icons.js';
import { money, statusChip, orderStateChip, totalsRows, estimateNote } from '../components/chips.js';
import { STAGES } from '../constants.js';
import { confirmDialog, openModal, showToast } from '../components/modal.js';
import { can } from '../permissions.js';
import { openPrintPreview, unmarkPrinted } from '../components/print-ticket.js';
import { reopenBlock } from '../utils/reopen.js';
import { openWhatsAppDialog } from '../components/whatsapp-dialog.js';
import { PAYMENT_METHOD } from '../constants.js';
import { adjustText } from '../components/prep-adjust.js';

/* Created / cancelled (call center) and the preparation stages (branch), in time order. */
function timeline(order) {
  const stages = [['preparing', order.preparingAt], ['at_cashier', order.atCashierAt], ['out', order.outAt]]
    .filter(([, at]) => at).map(([id, at]) => ({ stage: STAGES.find((s) => s.id === id), at,
      by: id === 'out' && order.driver ? `الطيار: ${order.driver}` : 'الفرع' }));
  return [...order.statusHistory, ...stages].sort((a, b) => String(a.at).localeCompare(String(b.at)));
}

export function mountOrderDetails(view, orderId) {
  view.innerHTML = '<div class="page"><div class="page-inner"><p class="muted">جارٍ التحميل…</p></div></div>';
  let offs = [];
  let alive = true;

  ds.getOrder(orderId).then((order) => {
    if (!alive) return;
    if (!order) {
      view.innerHTML = `
        <div class="page"><div class="page-inner">
          <a href="#/orders" class="back-link">${icon('arrowRight')}العودة إلى الطلبات</a>
          <div class="card card-pad"><h2>الطلب غير موجود</h2>
            <p class="muted demo-only">الطلبات التجريبية الجديدة تُحذف عند تحديث الصفحة.</p></div>
        </div></div>`;
      return;
    }
    const t = totalsOf(order);
    const a = order.address;

    view.innerHTML = `
      <div class="page"><div class="page-inner">
        <a href="#/orders" class="back-link">${icon('arrowRight')}العودة إلى الطلبات</a>
        <div class="page-head">
          <div>
            <h1>طلب <span class="ltr-inline">${esc(order.number)}</span></h1>
            <div class="meta-row">
              ${orderStateChip(order)}
              <span>${icon('clock')} ${formatDateTime(order.createdAt)}</span>
              <span>${icon('headset')} سجّل الطلب: <strong>${esc(order.employee)}</strong></span>
              ${order.prepName ? `<span>${icon('clipboard')} ${order.stage === 'preparing' ? 'بيجهزه' : 'جهّزه'}: <strong>${esc(order.prepName)}</strong></span>` : ''}
              <span class="tag tag-green">${PAYMENT_METHOD.label}</span>
              ${order.isDemo ? '<span class="demo-pill">طلب تجريبي</span>' : ''}
              ${order.editCount ? `<span class="tag tag-amber">${icon('edit')}تم التعديل${order.editCount > 1 ? ` ${order.editCount} مرات` : ''}${order.editedBy ? ` — آخر تعديل: ${esc(order.editedBy)}` : ''}</span>` : ''}
            </div>
          </div>
          <div class="page-actions">
            <button type="button" class="btn btn-primary" data-print>${icon('note')}طباعة</button>
            ${order.status !== 'cancelled' ? `<button type="button" class="btn btn-whatsapp" data-wa>${icon('whatsapp')}واتساب للعميل</button>` : ''}
            ${order.status !== 'cancelled' && can(getState().user, 'createOrder')
              ? (['new', 'preparing'].includes(order.stage || 'new')
                ? `<button type="button" class="btn btn-soft" data-edit-order>${icon('edit')}تعديل الطلب</button>`
                : `<span class="muted edit-locked" title="تم إصدار الفاتورة على فوديكس">${icon('info')}وصل إلى الكاشير — التعديل بالتليفون مع الفرع</span>`)
              : ''}
            ${order.status === 'cancelled' && can(getState().user, 'createOrder') ? (reopenBlock(order) ? `<span class="muted edit-locked">${icon('info')}${esc(reopenBlock(order))}</span>` : `<button type="button" class="btn btn-primary" data-reopen>🔄 إعادة فتح الطلب</button>`) : ''}
            <button type="button" class="btn btn-soft" data-repeat>${icon('repeat')}تكرار الطلب</button>
            <button type="button" class="btn btn-secondary" data-copy>${icon('copy')}نسخ الملخص</button>
            ${order.status !== 'cancelled' && can(getState().user, 'cancelOrder')
              ? `<button type="button" class="btn btn-danger-ghost" data-cancel>${icon('x')}إلغاء الطلب</button>` : ''}
          </div>
        </div>

        ${order.status === 'cancelled' ? `
          <div class="alert alert-danger" style="margin-bottom:14px">${icon('alert')}
            <span>هذا الطلب ملغي. السبب: ${esc(order.cancelReason || '—')}</span></div>` : ''}
        <div class="details-grid">
          <div class="card">
            <div class="table-wrap">
              <table class="table">
                <thead><tr><th>الكمية / الوزن</th><th>الصنف</th><th>سعر الوحدة</th><th>الإجمالي</th></tr></thead>
                <tbody>
                  ${order.items.map((l) => `
                    <tr>
                      <td class="nowrap"><strong class="num">${esc(quantityLabel(l))}</strong></td>
                      <td><strong>${esc(l.name)}</strong>${l.modifiers?.length ? `<div class="item-mods">+ ${esc(modifiersText(l.modifiers))} <span class="num">(${money(modifiersTotal(l))}${l.unitType === 'weight' ? '' : ' للقطعة'})</span></div>` : ''}${l.note ? `<div class="item-note">${icon('note')} ${esc(l.note)}</div>` : ''}</td>
                      <td class="nowrap">${money(l.price)} / ${perUnitLabel(l.unitType)}</td>
                      <td class="nowrap"><strong>${money(lineTotal(l))}</strong>${l.unitType === 'weight' ? ' <span class="est">تقريبي</span>' : ''}</td>
                    </tr>`).join('')}
                </tbody>
              </table>
            </div>
            <div class="details-totals">
              <div class="totals-box">${totalsRows(t, { detailed: true })}${t.estimated ? estimateNote() : ''}</div>
              ${(order.feeRemoved > 0 || t.discount > 0) ? `<div class="adj-info"><span>💸</span><div><strong>${[order.feeRemoved > 0 ? 'رسوم التوصيل متشالة' : '', t.discount > 0 ? discountLabel(t.discountSpec) : ''].filter(Boolean).join(' + ')}</strong><div class="muted">${order.adjustBy ? `${esc(order.adjustBy)}` : ''}${order.adjustAt ? ` · ${esc(formatDateTime(order.adjustAt))}` : ''}</div></div></div>` : ''}
            </div>
          </div>

          <div class="side-stack">
            <div class="card card-pad">
              <h4 class="block-title" style="margin:0 0 6px">${icon('user')}العميل</h4>
              <div class="big">${esc(order.customer.name)}</div>
              <div class="big-phone ltr-inline">${esc(order.customer.phone)}</div>
            </div>
            <div class="card card-pad">
              <h4 class="block-title" style="margin:0 0 8px">${icon('pin')}عنوان التوصيل</h4>
              <div class="addr-area"><span>${esc(a.areaName)}</span><span class="fee-chip">${money(order.deliveryFee)}</span></div>
              <div class="addr-text">${esc(formatAddress(a))}</div>
              ${a.landmark ? `<div class="addr-extra">علامة مميزة: ${esc(a.landmark)}</div>` : ''}
              ${a.notes ? `<div class="addr-extra">${esc(a.notes)}</div>` : ''}
            </div>
            ${order.note ? `
              <div class="card card-pad">
                <h4 class="block-title" style="margin:0 0 6px">${icon('note')}ملاحظات الطلب</h4>
                <p>${esc(order.note)}</p>
              </div>` : ''}
            <div class="card card-pad" data-adjusts hidden></div>
            <div class="card card-pad" data-delivery hidden></div>
            <div class="card card-pad">
              <h4 class="block-title" style="margin:0 0 10px">${icon('clock')}سجل الحالة</h4>
              <ul class="timeline">
                ${timeline(order).map((h) => `
                  <li>
                    <div>${h.stage ? `<span class="status tone-${h.stage.tone}">${h.stage.label}</span>` : h.reopened ? '<span class="status tone-blue">🔄 اتفتح تاني</span>' : statusChip(h.status)}
                      ${h.reason ? `<div class="addr-extra">السبب: ${esc(h.reason)}</div>` : ''}</div>
                    <span class="muted num">${h.by ? `${esc(h.by)} · ` : ''}${dayLabel(h.at)} · ${formatTime(h.at)}</span>
                  </li>`).join('')}
              </ul>
            </div>
          </div>
        </div>
      </div></div>`;

    const isAdmin = getState().user?.role === 'admin';
    // The branch's corrections while preparing (37_prep_adjust.sql): what, who, when, total before → after.
    if (['admin', 'call_center'].includes(getState().user?.role)) ds.prepAdjustments(order.id).then((list) => {
      const el = view.querySelector('[data-adjusts]');
      if (!alive || !el || !list.length) return;
      el.hidden = false;
      el.innerHTML = `<h4 class="block-title" style="margin:0 0 10px">${icon('edit')}تعديلات التجهيز</h4>
        <ul class="timeline">${list.map((a) => `<li><div><strong>${esc(adjustText(a.change))}</strong>
          <div class="muted">الإجمالي ${money(a.oldTotal)} ← <strong>${money(a.newTotal)}</strong>${a.by ? ` · ${esc(a.by)}` : ''}</div></div>
          <span class="muted num">${dayLabel(a.at)} · ${formatTime(a.at)}</span></li>`).join('')}</ul>`;
    }).catch(() => {});
    const box = view.querySelector('[data-delivery]');
    const paintDelivery = () => ds.getOrderDelivery(order.id).then(async (d) => {
      if (!alive || !d || order.status === 'cancelled') return;
      if (!order.outAt && !(isAdmin && order.stage === 'at_cashier')) return;
      const mins = (a, b) => (a && b ? `${Math.max(0, Math.round((new Date(b) - new Date(a)) / 60000))} دقيقة` : '—');
      const row = (label, at, extra = '', flag = false) => `
        <li><div><strong>${label}</strong>${flag ? ' <span class="tag tag-amber">اتسجلت من الأدمن</span>' : ''}${extra ? `<div class="muted">${extra}</div>` : ''}</div>
          <span class="muted num">${at ? `${dayLabel(at)} · ${formatTime(at)}` : '—'}</span></li>`;
      let photo = '';
      if (isAdmin && d.photoPath) {
        const url = await ds.photoUrl(d.photoPath).catch(() => null);
        photo = url ? `<button type="button" class="dl-photo" data-photo="${esc(url)}"><img src="${esc(url)}" alt="صورة التسليم"></button>`
          : '<p class="muted">الصورة اتمسحت (بتتشال بعد 30 يوم)</p>';
      }
      const changes = await ds.driverChanges(order.id).catch(() => []);   // 46
      // 46: the admin changes a wrong driver — on the cashier, or out (also delivered) the same work day
      const canChange = isAdmin && order.driver && order.driver !== 'استلام من الفرع'
        && (order.stage === 'at_cashier' || (order.stage === 'out' && isSameWorkDay(order.outAt, new Date())));
      const changeRows = changes.map((c) => `<li class="dl-changed"><div><strong>${icon('edit')}اتغيّر الطيار</strong>
          <div class="muted">من ${esc(c.from || '—')} ← <strong>${esc(c.to)}</strong>${c.by ? ` · ${esc(c.by)}` : ''}</div></div>
          <span class="muted num">${dayLabel(c.at)} · ${formatTime(c.at)}</span></li>`).join('');
      if (!alive) return;
      box.hidden = false;
      box.innerHTML = `
        <h4 class="block-title" style="margin:0 0 10px">${icon('package')}التوصيل</h4>
        ${order.outAt ? `<ul class="timeline">
          ${d.assignedAt ? row('اتحدد الطيار', d.assignedAt, d.assignedAt && order.outAt ? `خرج بعدها بـ ${mins(d.assignedAt, order.outAt)}` : '') : ''}
          ${row('خرج', order.outAt, `${esc(order.driver || '')}${d.tripSize > 1 ? ` · طلب ${d.tripSeq} من ${d.tripSize} في المشوار` : ''}`, d.outByAdmin)}
          ${changeRows}
          ${d.refusedAt ? `<li class="dl-refused"><div><strong>${icon('x')}متسلّمش</strong><div class="muted">${esc(d.refusedReason)}</div></div><span class="muted num">${dayLabel(d.refusedAt)} · ${formatTime(d.refusedAt)}</span></li>` : ''}
          ${row('اتسلّم للعميل', d.deliveredAt, d.deliveredAt ? `بعد ${mins(order.outAt, d.deliveredAt)} من الخروج` : 'لسه', d.deliveredAdmin)}
          ${row('رجع الفرع', d.returnedAt, d.returnedAt && d.deliveredAt ? `بعد ${mins(d.deliveredAt, d.returnedAt)} من التسليم` : '', d.returnedAdmin)}
          ${isAdmin && d.returnedFar ? `<li><span class="tag tag-far">${icon('alert')}بعيد عن الفرع${d.returnedDistance != null ? ` — حوالي ${d.returnedDistance >= 1000 ? `${(d.returnedDistance / 1000).toFixed(1)} كم` : `${d.returnedDistance} متر`}` : ''}</span></li>` : ''}
        </ul>` : `<p class="muted">الطلب على الكاشير — ${order.driver ? `الطيار: <strong>${esc(order.driver)}</strong>` : 'مستني الطيار'}</p>${changeRows ? `<ul class="timeline">${changeRows}</ul>` : ''}`}
        ${photo}
        ${isAdmin && d.lat != null ? `<a class="link-btn" href="https://www.google.com/maps?q=${d.lat},${d.lng}" target="_blank" rel="noopener">${icon('pin')}مكان الطيار وقت التسليم على الخريطة</a>` : ''}
        ${isAdmin && d.deliveredAt && d.lat == null && !d.deliveredAdmin ? `<p class="muted">${icon('alert')}اتسلّم من غير مكان</p>` : ''}
        ${isAdmin && d.refusedLat != null ? `<a class="link-btn" href="https://www.google.com/maps?q=${d.refusedLat},${d.refusedLng}" target="_blank" rel="noopener">${icon('pin')}مكانه لما داس «متسلّمش»</a>` : ''}
        ${isAdmin && d.returnedLat != null ? `<a class="link-btn" href="https://www.google.com/maps?q=${d.returnedLat},${d.returnedLng}" target="_blank" rel="noopener">${icon('pin')}مكانه لما داس «رجعت الفرع»</a>` : ''}
        ${isAdmin && d.returnedAt && d.returnedLat == null && !d.returnedAdmin ? `<p class="muted">${icon('alert')}رجوع من غير مكان</p>` : ''}
        ${isAdmin ? `<div class="dl-admin">
          ${canChange ? `<button type="button" class="btn btn-soft btn-sm" data-change-driver>🔄 تغيير الطيار</button>` : ''}
          ${order.stage === 'at_cashier' ? `<button type="button" class="btn btn-soft btn-sm" data-admin-out>تسجيل «خرج» لطيار</button>` : ''}
          ${order.outAt && !d.deliveredAt ? `<button type="button" class="btn btn-soft btn-sm" data-admin="delivered">تسجيل «اتسلّم» (الطيار نسي)</button>` : ''}
          ${order.outAt && !d.returnedAt ? `<button type="button" class="btn btn-soft btn-sm" data-admin="returned">تسجيل «رجع الفرع»</button>` : ''}
        </div>` : ''}`;
    }).catch(() => {});
    paintDelivery();

    offs = [
      on(view, 'click', '[data-photo]', (e, b) => openModal({
        title: `${icon('package')} صورة التسليم — <span class="ltr-inline">${esc(order.number)}</span>`,
        size: 'md', body: `<img class="dl-photo-big" src="${esc(b.dataset.photo)}" alt="صورة التسليم">`,
        footer: '<button type="button" class="btn btn-secondary" data-close>إغلاق</button>',
      })),
      on(view, 'click', '[data-admin]', async (e, b) => {
        const what = b.dataset.admin;
        if (!(await confirmDialog({ title: what === 'delivered' ? 'تسجيل التسليم' : 'تسجيل الرجوع',
          message: 'هيتسجل بالوقت الحالي، ومكتوب جنبه «اتسجلت من الأدمن».', confirmLabel: 'تسجيل' }))) return;
        try { await ds.adminDelivery(order.id, what); showToast('اتسجل'); window.dispatchEvent(new HashChangeEvent('hashchange')); }
        catch (err) { showToast(err.message); }
      }),
      on(view, 'click', '[data-change-driver]', async () => {
        const drivers = (await ds.listDrivers().catch(() => [])).filter((d) => d.label !== order.driver);
        if (!drivers.length) { showToast('مفيش طيار تاني'); return; }
        const m = openModal({
          title: `${icon('package')} تغيير الطيار — <span class="ltr-inline">${esc(order.number)}</span>`,
          size: 'sm',
          body: `<p class="muted">الطيار دلوقتي: <strong>${esc(order.driver)}</strong>. اختار الطيار الصح —
            ${order.stage === 'out' ? 'الطلب هيتشال من عند الطيار ده ويروح للطيار الصح.' : 'الطيار الصح هو اللي يدوس «استلمت».'}</p>
            <div class="returned-list">${drivers.map((d) => `<button type="button" class="result-card" data-pick-driver="${esc(d.userId)}"><div class="grow cust-name">${esc(d.label)}</div></button>`).join('')}</div>`,
          footer: '<button type="button" class="btn btn-secondary" data-close>إلغاء</button>',
        });
        m.body.addEventListener('click', async (ev) => {
          const pick = ev.target.closest('[data-pick-driver]');
          if (!pick || pick.disabled) return;
          pick.disabled = true;
          try { const label = await ds.changeDriver(order.id, pick.dataset.pickDriver); m.close(); showToast(`الطيار بقى: ${label}`); window.dispatchEvent(new HashChangeEvent('hashchange')); }
          catch (err) { pick.disabled = false; showToast(err.message); }
        });
      }),
      on(view, 'click', '[data-admin-out]', async () => {
        const drivers = await ds.listDrivers();
        if (!drivers.length) { showToast('مفيش طيارين — اعمل أكونت بصلاحية «طيار» الأول'); return; }
        const m = openModal({
          title: `${icon('package')} تسجيل «خرج» لطيار`,
          size: 'sm',
          body: `<p class="muted">لو الطيار نسي يدوس «خرجت». هيتسجل بالوقت الحالي، ومكتوب جنبه «اتسجلت من الأدمن».</p>
            <div class="returned-list">${drivers.map((d) => `<button type="button" class="result-card" data-pick-driver="${esc(d.userId)}"><div class="grow cust-name">${esc(d.label)}</div></button>`).join('')}</div>`,
          footer: '<button type="button" class="btn btn-secondary" data-close>إلغاء</button>',
        });
        m.body.addEventListener('click', async (ev) => {
          const pick = ev.target.closest('[data-pick-driver]');
          if (!pick) return;
          try { await ds.adminDelivery(order.id, 'out', pick.dataset.pickDriver); m.close(); showToast('اتسجل'); window.dispatchEvent(new HashChangeEvent('hashchange')); }
          catch (err) { showToast(err.message); }
        });
      }),
      on(view, 'click', '[data-print]', () => openPrintPreview(order)),
      on(view, 'click', '[data-wa]', () => openWhatsAppDialog(order)),
      on(view, 'click', '[data-cancel]', () => openCancelDialog(order)),
      on(view, 'click', '[data-reopen]', async (e, b) => {
        if (!requireAgent()) return;
        if (!(await confirmDialog({ title: 'إعادة فتح الطلب', confirmLabel: 'إعادة الفتح',
          message: `الطلب ${order.number} هيرجع «جديد» بنفس أصنافه وعنوانه، ويظهر للتجهيز يبدأ منه من الأول. ورقة التجهيز لازم تتطبع تاني.` }))) return;
        b.disabled = true;
        try {
          await ds.reopenOrder(order.id, getState().agent);
          unmarkPrinted(order.id);
          showToast('الطلب رجع «جديد» وبقى قدام التجهيز ✓');
          window.dispatchEvent(new HashChangeEvent('hashchange'));
        } catch (err) { b.disabled = false; showToast(err.message); }
      }),
      on(view, 'click', '[data-copy]', async () => {
        showToast((await copyText(buildOrderSummary(order))) ? 'تم نسخ ملخص الطلب' : 'تعذر النسخ');
      }),
      on(view, 'click', '[data-edit-order]', async () => {
        const s = getState();
        if ((s.cart.length || s.customer) && !s.editing && !(await confirmDialog({
          title: 'تعديل الطلب',
          message: 'يوجد طلب قيد الإنشاء — سيُزال من الشاشة لتعديل هذا الطلب.',
          confirmLabel: 'متابعة التعديل',
        }))) return;
        loadDraftForEdit(order);
        location.hash = '#/pos';
        showToast(`جارٍ تعديل الطلب ${order.number} — غيّر ما تريد ثم اضغط «حفظ التعديل»`);
      }),
      on(view, 'click', '[data-repeat]', async () => {
        const s = getState();
        if ((s.cart.length || s.customer) && !(await confirmDialog({
          title: 'تكرار الطلب',
          message: 'يوجد طلب قيد الإنشاء. سيتم استبدال السلة والعميل الحاليين بأصناف وبيانات هذا الطلب.',
          confirmLabel: 'استبدال وتكرار',
        }))) return;
        const today = await ds.findTodayOrdersByPhone(order.customer.phone);
        const { skipped } = loadDraftFromOrder(order, today);
        location.hash = '#/pos';
        showToast(skipped.length
          ? `تم نسخ الأصناف — ${skipped.length} صنف غير متاح حالياً`
          : 'تم نسخ الأصناف بالأسعار الحالية — اختر مصدر الطلب وراجع قبل التأكيد');
      }),
    ];
  });

  return () => { alive = false; offs.forEach((f) => f()); };
}

/* Supervisor only: cancel with a required reason. */
function openCancelDialog(order) {
  const m = openModal({
    title: `${icon('alert')} إلغاء الطلب <span class="ltr-inline">${esc(order.number)}</span>`,
    size: 'sm',
    body: `
      <div class="field">
        <label for="cancelReason">سبب الإلغاء<span class="req">*</span></label>
        <textarea id="cancelReason" class="textarea" maxlength="200" placeholder="مثال: العميل ألغى الطلب"></textarea>
        <div class="field-error" data-err="reason"></div>
      </div>
      <p class="hint">الإلغاء نهائي، وسيبقى الطلب ظاهرًا في القائمة بحالة «ملغي».</p>`,
    footer: `
      <button type="button" class="btn btn-danger btn-lg" data-ok>${icon('x')}إلغاء الطلب</button>
      <button type="button" class="btn btn-secondary btn-lg" data-close>رجوع</button>`,
  });
  const ta = m.body.querySelector('#cancelReason');
  ta.focus();
  m.foot.querySelector('[data-ok]').addEventListener('click', async (e) => {
    const reason = ta.value.trim();
    if (!requireAgent()) return;
    if (!reason) { m.body.querySelector('[data-err="reason"]').textContent = 'أدخل سبب الإلغاء'; ta.focus(); return; }
    e.currentTarget.disabled = true;
    try {
      await ds.cancelOrder(order.id, reason, getState().agent);
      m.close();
      showToast(`تم إلغاء الطلب ${order.number}`);
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    } catch (err) {
      e.currentTarget.disabled = false;
      showToast(err.message);
    }
  });
}
