# Health updater

Body reads `assets/data/health.json`. The public snapshot contains approved daily measurements, never credentials, account identifiers, raw records, or exact sleep/workout timestamps. Missing values remain null. Previous snapshots remain in Git history.

Body opens with the Hevy training log from `assets/data/lifting.json`. Each square represents a day. Brown marks training days, gray marks short breaks and red marks gaps. The count includes each recorded training date once. The year-to-date average is seven times the number of distinct gym days divided by the number of known calendar days in the latest log year. It includes days off and ignores missing records.

The calendar extends back to the earliest post. Dates before the first Hevy entry follow an estimated pattern of two training days followed by one day off, counting backward from the first recorded pair of training days. Hover, tap or use the arrow keys to see a date’s status, including whether it is estimated. The count, yearly average, gaps, strength and Vitals use recorded data only.

Seven or more consecutive days with zero sessions form a gap. A workout, missing date or unknown session count interrupts the run. Hover, tap or use the arrow keys on a red day to see the date range, duration and any personal note. The strength charts shade the same dates. The notes in `GAP_NOTES` in `assets/js/hevy.js` apply only to gaps that overlap those dates. They stay separate from the automatically refreshed Hevy snapshot.

Stars link to the same Mind and Soul entries as the writing timelines. Hover or focus a star to preview the title, date and proximity to a gap within seven days. Click the star to open the post. On touchscreens, tap once to preview and then tap the title or the star to open it. If several posts share a date, choose one from the preview.

The strength sketches follow the most frequently logged variant in each requested family: incline dumbbell bench, barbell squat, pull-up, hammer curl, and single-arm cable row. The fixed exercise IDs stay pinned in the private cache so variants are never combined. Loaded exercises use the best eligible set on that exercise's local calendar date and [Hevy's documented estimated 1RM calculation](https://help.hevyapp.com/hc/en-us/articles/36954464726167-Understanding-Your-Estimated-One-Rep-Max-1RM-in-Hevy), with the contributing logged pounds and reps visible on inspection. Dumbbell weights stay as logged; they are not doubled. The user-identified incorrect bench observation on October 5, 2025 is excluded from strength history, including future refreshes; its workout totals and all squat observations stay intact. Pull-ups sum unweighted working-set reps within each workout. If multiple workouts occur on one date, that point shows the greatest complete workout total, not a sum across workouts. Missing eligible set data makes a workout total unknown. The strength chart has Week/Month/All controls and opens on All. The browser converts kilograms once using 1 lb = 0.45359237 kg. Rest days do not become zero-strength measurements. Lifting schema v2 publishes these approved daily exercise summaries, and the publisher can read older snapshots during migration without relabeling best-set data as workout totals.

The training log stays visible above a switch for Strength and Vitals. Body opens on Strength. Select a tab or use the left and right arrow keys to change views. The links `/#strength` and `/#vitals` open the respective tabs directly. Switching tabs keeps the selected lift and time ranges and pauses Vitals playback.

Strength opens with five illustrations. Select an illustration or its label to show that lift’s progress. Select it again or press Escape to collapse the chart. Swiping on mobile or using the arrow keys browses the lifts and updates the chart only when it is open.

Fine lines connect each illustrated lift to its recorded dates in the training log. Hover or focus a lift to trace its days, or inspect a day to highlight its lifts. On small screens the lines follow the visible dates and illustrations as you scroll or swipe. Estimated days have no lift details.

Strength plots a dot for each measured day. The five-session EMA weights the latest observation by one third and the previous average by two thirds. It uses the full history of that lift before applying the date filter. Rest days leave the average unchanged. A marked training gap, unknown date or missing measurement starts a new segment. Segments with two or more visible readings use monotone cubic interpolation between EMA values. The ring marks the most recent best value in the selected range. Reduced motion removes transitions.

Vitals shows WHOOP sleep score, recovery, strain, resting heart rate, workout time, and steps. Week/Month/All uses 7/30/all calendar days. Numbers show daily averages except resting heart rate, which shows the latest reading. Hover or select a date to inspect all six charts together. The dashed EMA spans are 3/7/14 days. Arrows indicate the direction of change and a lower resting heart rate is colored as improvement. Playback sweeps the dial and six charts together and pauses when the panel leaves view. The moving dots follow the plotted segments, and the numbers and heartbeat use the nearest calendar day. Pausing preserves the fractional position. Reduced motion advances in whole days. The heart uses the selected day's resting rate, or the latest reading in the overview. It pauses on missing readings and respects reduced motion.

The browser treats negative workout durations and daily WHOOP workout totals of 12 hours or more as missing before computing the chart, average and EMA. This excludes the 1,440-minute entry from November 6, 2026. Other metrics, including steps, and the source export stay intact.

On a selected date the figure scales with distinct training days in the preceding 14 calendar days, including the selected day. No visits gives 44% scale. Each additional gym day adds seven percentage points up to full height at eight days. The time beside the count is the sum of the Hevy session minutes for that window. The overview and incomplete windows use the original size. Month playback spends 550 ms per day and interpolates only the graphic between measurements.

## Automatic refresh

The macOS LaunchAgent `com.aliestaha.health-sync` checks each minute and refreshes hourly, after waking, or five minutes after a transient failure. It allows 30 seconds after waking for the network to settle. The Mac must be awake, online, and logged in. Closing Codex has no effect. The dashboard keeps the last good data and marks it stale after three hours. Rejected authorizations back off to hourly checks; replacing the saved credentials triggers a refresh on the next minute check. Credentials are detected by file modification time, without reading their contents into scheduler status.

The installed runtime is `~/.local/share/whoop-codex/health-sync/`. WHOOP credentials stay under `~/.whoop-mcp/`; the Hevy API key is in the private file `~/.config/hevy/api-key`. The read-only Hevy client is installed at `~/.local/share/hevy-codex/hevy_connector.py` and is registered as the `hevy` Codex MCP server. The checkout can move without stopping the service.

Install or update the service after changing its scripts:

```sh
~/.local/share/whoop-codex/.venv/bin/python scripts/install_health_agent.py --install
```

Manual refresh and publication:

```sh
~/.local/share/whoop-codex/.venv/bin/python scripts/refresh_health.py --publish
```

Omit `--publish` to validate without publishing. Use `--dataset health` or `--dataset lifting` for one source; the default refreshes both. The runner locks against overlap; the publisher validates each dataset against its own allowed fields and can update only `assets/data/health.json` or `assets/data/lifting.json`. Each source refreshes independently. Failed fetches or validation preserve that source's last public snapshot. A scheduled run records success only after Pages deployment and both live publication timestamps are verified.

## Troubleshooting

```sh
launchctl print gui/$(id -u)/com.aliestaha.health-sync
cat ~/.local/share/whoop-codex/health-cache/scheduled-status.json
```

Sanitized logs are in the same private cache directory. If status reports `whoop_auth_failed`, reconnect:

```sh
~/.local/share/whoop-codex/.venv/bin/python ~/.local/share/whoop-codex/health-sync/scripts/reconnect_whoop.py
```

Complete sign-in on WHOOP's browser page. This helper then refreshes and publishes the data and verifies the live site. If an updater is already running, the next minute check detects the new credentials. The first authorization failure also writes a reconnect instruction to the private `launchd-error.log`. No browser is opened automatically by background checks.

The connector already serializes rotating-token refreshes across processes and saves tokens atomically. Normal access-token expiration is handled automatically. A revoked or rejected refresh token still requires WHOOP sign-in; an awake laptop cannot override the provider's authorization decision. The October 27 repair confirmed an HTTP 400 on the previous refresh token and restored access with fresh authorization; the original reason WHOOP rejected that token was not established.

Scheduler regression checks: `python -m unittest discover -s scripts -p 'test_*.py'`.

For `hevy_auth_failed`, generate a replacement key at `https://hevy.com/settings?developer` and save it through the local form:

```sh
~/.local/share/whoop-codex/.venv/bin/python ~/.local/share/hevy-codex/connect.py
```

The helper prints a temporary localhost URL and verifies the key before saving it. Check the private connection without printing workouts or credentials:

```sh
~/.local/share/whoop-codex/.venv/bin/python ~/.local/share/hevy-codex/hevy_connector.py status
```

To stop the service:

```sh
launchctl disable gui/$(id -u)/com.aliestaha.health-sync
launchctl bootout gui/$(id -u)/com.aliestaha.health-sync
```

Run the installer to re-enable it. Revoke the integration in WHOOP to stop API access.
