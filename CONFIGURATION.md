# Configuration

This project keeps environment-specific credentials out of Git.

The application loads configuration through `includes/config_loader.php`.
That loader supports two modes:

1. Environment variables, preferred for production when the host supports them.
2. The ignored `includes/config.php` fallback, useful for local XAMPP and simple shared-hosting deployments.

## Local setup

Create this file by copying the matching example:

- `includes/config.example.php` -> `includes/config.php`

Then fill in the local database and mail values.

## Production setup

Preferred production setup is environment variables:

- `IKAMY_DB_SERVER`
- `IKAMY_DB_USER`
- `IKAMY_DB_PASS`
- `IKAMY_DB_NAME`
- `IKAMY_DB_NAME_API`
- `IKAMY_EMAIL_USERNAME`
- `IKAMY_EMAIL_PASSWORD`
- `IKAMY_MAIL_HOST`
- `IKAMY_SECRET_KEY`
- `IKAMY_BOOKING_MYEXPENSE_TOKEN`
- `IKAMY_MEDICAL_CERTIFICATE_REMINDER_TOKEN`
- `IKAMY_CONTRIBUTION_ASSISTANCE_REMINDER_TOKEN`
- `IKAMY_PAPA_EVENT_REMINDER_TOKEN`
- `IKAMY_DAILY_PSALM_TOKEN`

Optional values:

- `IKAMY_LOCALHOST_FOLDER`
- `IKAMY_DISPLAY_ERRORS` (`On` or `Off`)

`IKAMY_BOOKING_MYEXPENSE_TOKEN` protects the JSON booking endpoint at
`public/admin/booking_myexpense.php`. Use a long random value and rotate the old
literal token that used to be embedded in source code.

The reminder tokens protect public cron/email endpoints. Update any external
cron URLs after setting these values because the old literal passwords have been
removed from source code.

Cron/email scripts are now gathered under `public/email_script/`:

- `medical_certificate.php` from `public/_f/kamy/recurring_medical_certificate.php`
- `contribution_assistance.php` from `public/_f/kamy/recurring_contribution_assistance.php`
- `papa_event_reminder.php` from `Inspinia/papa/email/papa_yartzeit_hag.php`
- `daily_psalm.php` from `Inspinia/papa/email/daily_psalm.php`

The old paths are compatibility wrappers during the cron migration.

If the production host cannot provide environment variables cleanly, keep an
untracked `includes/config.php` on production with production values. Do not
commit or upload that file from Git because it contains database, mail, and
secret-key credentials.

If any `IKAMY_*` config variable is present, the loader assumes environment mode
and requires all mandatory `IKAMY_*` values listed above. This avoids mixing
partial environment config with stale file config.

## Saved links themes

Apply the [saved links themes migration](sql/2026_11_25_saved_link_themes.sql)
after the saved links tables are installed. Existing links start without a
theme. Chrome imports continue to use the same API.

## Game profiles and leaderboards

Apply [the game profiles migration](sql/2026_12_02_game_players.sql), then
[the player suspension migration](sql/2026_12_03_game_player_suspension.sql) and
[the score origin migration](sql/2026_12_03_game_score_origin.sql) to the main site database.
Then apply [the groups, resets and remembered login migration](sql/2026_12_03_game_groups_and_sessions.sql).
The games remain playable as guests before the migration. After signing in with the
site's admin or Kamy account, open **Jeux → Joueurs et classements → Gérer les profils**.
Create a nickname and give the player the single-use invitation link. The same
panel can generate a replacement link, suspend or reactivate a profile, or delete
the profile and its scores and preferences. Suspended profiles keep their data and
rankings while player sign-in and invitation activation are paused. Sign-in ignores nickname case.
The same site accounts can choose a player on a shared computer with **Qui joue ?**.
The score belongs to the selected player. The host name is kept with that result
and follows it if it becomes the player's best score.
Signed-in players can open **Profils joueurs** to compare their records and ranks
with another profile on the same challenge. Only ranked results appear in this shared view.
Remembered game logins last up to 90 days and are invalidated by suspension or password reset.
Game language selection (including Brazilian Portuguese) uses a cookie limited to the games.
Use **Groupes de jeux** to create a private group and issue one-use invitations. Games opened
from a group's leaderboard send scores to that group; only members and site administrators
can view them. The site administrators can reset scores and settings per player and game.

Play results and game preferences are tied to the game profile. Rankings use the
results reported by the browser games and are intended for friendly competition.
For microphone testing on Laragon, open the games on `http://ikamy.localhost`
in the browser and sign in to the same game profile there. Production uses HTTPS.

## Website language

The menu stores the French or English preference in the browser. French is the
default. Language links retain the current route and its query parameters.
Interface translations live in `includes/ui_language/catalogue.php`. Use
`ikamy_te()` for HTML text and attributes and `ikamy_tj()` for JavaScript strings
embedded in PHP templates. Saved links, notes, records and their titles keep
the text entered by their authors.

## Calendar database migration

Apply the [calendar recurrence migration](sql/2026_11_19_calendar_recurrence.sql)
and then the [daily recurrence migration](sql/2026_11_19_calendar_recurrence_daily.sql)
followed by the [weekly days migration](sql/2026_11_19_calendar_recurrence_weekdays.sql)
and the [annual recurrence cutoff migration](sql/2026_11_19_calendar_recurrence_yearly_end.sql)
to the application database before deploying the calendar changes. Existing
weekly series retain their start weekday, and existing birthday flags are
used as yearly rules. Calendar access requires a signed-in Kamy or
administrator account.

## Jewish calendar

Enable the PHP Calendar extension to show diaspora holidays and Papa’s yahrzeit
in the calendar grid. The family observance uses 24 Chevat 5785 as its reference
date. Hebrew dates use Latin script. The Windows feed schedules a banner at
20:00 Geneva time on the evening each observance begins. The existing family
e-mail script has its own schedule.

## Calendar e-mail reminders

Apply the [reminder migration](sql/2026_11_19_calendar_reminders.sql) after the
recurrence migrations, followed by the [additional lead-time migration](sql/2026_11_19_calendar_reminders_additional_lead.sql).
The reminders use the same SMTP configuration and Kamy account e-mail address
as the hourly agenda. Timed appointments with default settings use 20:00
Geneva time the day before, two elapsed hours before the start, and one elapsed
hour before the start. Existing custom settings retain their chosen times.
Birthdays use an opt-in reminder the day before.

Create a separate scheduled task targeting the production HTTPS URL
`/public/email_script/calendar_reminders.php`. Configure
`IKAMY_CALENDAR_REMINDERS_TOKEN` on the server (or `CALENDAR_REMINDERS_TOKEN`
in its private PHP config) with a random secret of at least 32 characters.
The app can also read `.ikamy-calendar-reminders.token` one directory above
the site root, with access restricted to the hosting account.
Use HTTP Basic authentication with username `calendar-reminders` and the
secret as the password. The task also accepts an HTTPS POST with an
`Authorization: Bearer` header. Keep the secret out of URLs and source control.

Run the task every minute when available. A 15-minute interval also works,
with up to 15 minutes of scheduling delay in normal operation. The task
catches up over the previous 30 minutes while the appointment is still in the
future. Appending `?dry_run=1` reports the number of due times without sending
or recording deliveries. Local hosts always simulate. SMTP failures return
HTTP 502 and are recorded in `calendar_reminder_delivery`. An attempt whose
delivery could be uncertain is recorded without an automatic resend.

Keep the hourly agenda task on its own schedule. A pre-existing
`/public/calendar.php?code=…` URL continues to send only the agenda if
its original `CODE_CALENDAR` or `IKAMY_CODE_CALENDAR` is still configured.
The URL returns no appointment data.

## Windows calendar reminders

Build the application with
`windows/Ikamy.Reminders/Build.ps1 -Output '<path>/Rappels iKamy.exe'`.
It uses the Windows .NET Framework compiler and the read-only endpoint
`/public/calendar_desktop_reminders.php`. Timed appointments follow the e-mail
reminder schedule. Birthday banners appear the day before at 20:00 by default
or at the chosen time, and again at noon on the birthday (Geneva time).
The noon banner replaces the previous day's banner for that birthday if it is
still open. Calendar exceptions and the “No reminders” setting apply to Windows.
The endpoint uses a separate user API token for
the Kamy account with ability `calendar:reminders:read`.

The application reads the token encrypted for the Windows user under
`%LOCALAPPDATA%/iKamy/Rappels/token.dat`. The device token can be revoked from
the iKamy saved-links API-token management area. Dismissals are kept locally,
and the e-mail delivery records are independent. Use `--background` to start in
the notification area, or `--demo` to test the display without connecting.

## Environment detection

The application treats these server names as local by default:

- `localhost`
- `127.0.0.1`
- `::1`
- `ikamy.local`
- `ikamy.localhost`

In Laragon, point both iKamy virtual hosts to the project root. Restrict
`ikamy.localhost` to local requests and reload Apache after adding the host.

Production is any other host name, such as `ikamy.ch`.
