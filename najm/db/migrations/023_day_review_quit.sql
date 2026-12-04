-- قرار «صفّى» (ساب الشغل) في أيام للمراجعة: بيوقّف الموظف (active=false) ويقفل كل أيامه الفاضية
alter table public.najm_day_reviews drop constraint if exists najm_day_reviews_kind_check;
alter table public.najm_day_reviews add constraint najm_day_reviews_kind_check check (kind in ('off', 'leave', 'abs', 'forgot', 'worked', 'swap', 'quit'));
