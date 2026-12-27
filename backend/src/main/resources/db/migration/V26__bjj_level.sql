-- Jiu-jitsu gets its own level, apart from the gym (strength and other sessions stay on xp_training).
alter table gamification_profile add column xp_bjj bigint not null default 0;

-- XP already earned on the mat moves over: rewarded BJJ sessions (8 XP each), and the jiu-jitsu
-- achievements and daily closings, whose events also change module.
with moved as (
    select p.user_id,
           coalesce((select 8 * count(*) from training_reward r
                     join training_sessions s on r.key = 'session:' || s.id::text
                     where r.user_id = p.user_id and s.kind = 'BJJ'), 0)
         + coalesce((select sum(e.xp) from gamification_events e
                     where e.user_id = p.user_id and e.module = 'TRAINING'
                       and (e.reason like 'achievement:BJJ:%' or e.reason like 'achievement:MAT_WEEKS:%'
                            or e.reason like 'achievement:BELT:%' or e.reason = 'closing:BJJ')), 0) as xp
    from gamification_profile p
)
update gamification_profile p
   set xp_bjj = least(m.xp, p.xp_training),
       xp_training = p.xp_training - least(m.xp, p.xp_training)
  from moved m
 where m.user_id = p.user_id and m.xp > 0;

update gamification_events set module = 'BJJ'
 where module = 'TRAINING'
   and (reason like 'achievement:BJJ:%' or reason like 'achievement:MAT_WEEKS:%'
        or reason like 'achievement:BELT:%' or reason = 'closing:BJJ');
