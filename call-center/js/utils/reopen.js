/* «🔄 إعادة فتح الطلب» (49_reopen_order.sql) — a cancelled order comes back as «جديد».
   CONFIRMED: only an order cancelled BEFORE the driver left with it, and only on the same working
   day (2 AM → 2 AM) it was cancelled; the call center and the admin. Same number, same items. */
import { isSameWorkDay } from './format.js';

export const cancelledAtOf = (order) => [...(order.statusHistory || [])].reverse().find((h) => h.status === 'cancelled')?.at ?? null;

/* null = can be reopened; otherwise the reason it cannot, in words. */
export function reopenBlock(order, now = new Date()) {
  if (order.status !== 'cancelled') return 'الطلب مش ملغي';
  if (order.outAt || order.stage === 'out') return 'الطيار كان خرج بالطلب ده — اعمل طلب جديد';
  const at = cancelledAtOf(order);
  if (!at || !isSameWorkDay(at, now)) return 'عدّى يوم الشغل اللي اتلغى فيه — اعمل طلب جديد';
  return null;
}
