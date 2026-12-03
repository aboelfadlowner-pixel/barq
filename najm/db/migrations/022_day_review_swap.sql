-- نجم أبو الفضل — موظف بصم في يوم راحته المكتوبة في شيت الإجازات: بيظهر للمراجعة، والـ HR/التشغيل تختار «بدّل راحته» (يوم تاني) أو «اشتغل عادي»
alter table public.najm_day_reviews drop constraint if exists najm_day_reviews_kind_check;
alter table public.najm_day_reviews add constraint najm_day_reviews_kind_check check (kind in ('off', 'leave', 'abs', 'forgot', 'worked', 'swap'));
alter table public.najm_day_reviews add column if not exists swap_day date;
alter table public.najm_day_reviews add column if not exists plan_n smallint;
