-- نجم أبو الفضل — ساعات الدخول والخروج الفعلية (من شيت البصمة أو من «نسي يبصم»): للـ HR ومدير التشغيل بس
-- مفيش RLS policy: الجدول مقفول، والقراءة من najm_hr_month بس (للـ HR والتشغيل)
create table if not exists public.najm_att_times (
  code text not null,
  day date not null,
  t_in text,
  t_out text,
  primary key (code, day)
);
alter table public.najm_att_times enable row level security;
