-- نجم أبو الفضل — دور «HR»: بيشوف تاب «أيام للمراجعة» (والبحث والتصدير) بس، ومن غير أي نجوم أو تقييمات
alter table public.najm_users drop constraint if exists najm_users_role_check;
alter table public.najm_users add constraint najm_users_role_check check (role in ('ops','branch','shift','fresh','hygiene','cameras','headcashier','hr'));
-- «نسي يبصم»: الـ HR بتراجع الكاميرات وتدخل ساعة الدخول (والخروج لو عايزة) ← السيستم بيحسب الحالة
alter table public.najm_day_reviews drop constraint if exists najm_day_reviews_kind_check;
alter table public.najm_day_reviews add constraint najm_day_reviews_kind_check check (kind in ('off', 'leave', 'abs', 'forgot'));
alter table public.najm_day_reviews add column if not exists t_in text;
alter table public.najm_day_reviews add column if not exists t_out text;
