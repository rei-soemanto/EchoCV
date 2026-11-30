insert into public.retention_settings (key, value, note) values
  ('answer_media_days', 7, 'Analysed answer audio and video stay this many days after upload so the owner can play them back, then they are deleted automatically. Audio the user agreed to keep for training or HR raters stays longer (BR-05).');

update public.retention_settings
  set note = 'Answer audio or video that was never analysed is deleted automatically this many hours after upload (BR-05).'
  where key = 'leftover_media_hours';
