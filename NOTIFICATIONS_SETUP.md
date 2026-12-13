# Notification setup (one-time)
1. Apply `supabase/migrations/202612130001_targeted_push_notifications.sql` in the Supabase SQL Editor.
2. Deploy the Edge Function:
   `supabase functions deploy send-gift-notification`
3. Set Edge Function secrets:
   - `VAPID_PUBLIC_KEY`: `BEBGyp71oiuOu6ik2sU4rXuJjqB9_OBz_YuSd0jUaTLh7QeEyuGecZ_E9ppl8H_VpRdYJNn5EI3539RZJgQV-jI`
   - `VAPID_PRIVATE_KEY`: use the private key provided separately to the project owner. Keep it only in Supabase secrets; never commit it to GitHub.
   - `VAPID_SUBJECT`: `https://sura040800-arch.github.io/workshop-gift-log/`
   The function also uses the standard Supabase `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` environment variables.
4. On each iPhone, add the app to the Home Screen, open it from the Home Screen, sign in, and enable notifications. iOS 16.4+ is required.
5. In Staff Management, the administrator checks only the staff who should receive new-gift notifications.

The push message intentionally contains only the gift item and received date, not customer name, address, or phone number, to reduce lock-screen exposure of personal information.

The sender verifies that the authenticated staff member created the record and sends at most one successful notification per gift record. Existing historical gifts are not eligible.
