# RepMetrics design system

The interface uses a restrained dark palette, a fully supported light theme, and dense, readable training views. Training actions are prominent and chart detail remains available through legends, tooltips, and accessible summaries. The design is original to RepMetrics.

## Tokens

| Role | Dark | Light |
| --- | --- | --- |
| Page | `#09090B` | `#F4F5F7` |
| Surface | `#111113` | `#FFFFFF` |
| Card | `#18181B` | `#FFFFFF` |
| Decorative border | `#27272A` | `#D4D4D8` |
| Essential control boundary | `#71717A` | `#71717A` |
| Text | `#FAFAFA` | `#18181B` |
| Muted text | `#A1A1AA` | `#52525B` |
| Primary action and focus | `#A3E635` | `#365F13` |
| Text on accent | `#111113` | `#FFFFFF` |
| Error text | `#FDA4AF` | `#9F1239` |
| Chart series | `#A3E635`, `#7DD3FC`, `#C4B5FD`, `#FBBF24` | `#365F13`, `#0369A1`, `#6D28D9`, `#92400E` |

Use CSS custom properties with Tailwind color mappings and shadcn/ui component tokens. Focus rings need an offset that contrasts against both button fill and adjacent surface. Chart series also use line styles, patterns, point markers, legends, or labels. Keep positive, negative, and warning states explicit in text.

- Typography starts with the system sans stack. Body is 14–16 px, labels 12–14 px, and page headings 24–32 px. Use tabular figures for sets, timers, and metrics. Use clear unit suffixes on inputs and charts.
- Spacing uses 4, 8, 12, 16, 24, 32, and 48 px. Controls use 6 px radius and panels 10 px. Use simple borders and distinct surface levels for hierarchy. Motion is brief and disabled for nonessential transitions when reduced motion is requested.
- Buttons have primary, secondary, quiet, and destructive variants. Dialogs require clear names, return focus, and use confirm wording for destructive actions. Forms preserve entered values on request failure and associate inline validation with each field. Lists have visible keyboard focus and use native table semantics where applicable.

### Phase 0 contrast check

Calculated from the token hex values with WCAG relative luminance. Ratios are rounded to two decimals.

| Pair | Dark | Light |
| --- | ---: | ---: |
| Body text on page | 19.06 | 16.24 |
| Muted text on page | 7.76 | 7.09 |
| Body text on card | 16.97 | 17.72 |
| Muted text on card | 6.91 | 7.73 |
| Text on accent | 12.51 | 7.49 |
| Essential control boundary against card | 3.67 | 4.83 |
| Focus color against card | 11.75 | 7.49 |
| Error text on card | 9.37 | 8.02 |
| Lowest proposed chart-series contrast against card | 9.60 | 5.93 |

These sampled pairs meet the 4.5:1 normal-text and 3:1 essential non-text contrast thresholds as applicable. Verify real rendered states during implementation, including hover, accent focus offsets, tooltips, heatmap cells, charts, and both themes. Test full WCAG 2.2 AA behavior on the rendered UI.

## Layout and navigation

- Desktop uses a collapsible sidebar with Dashboard, Workouts, Exercises, Analytics, Calendar, Records, Templates, and Goals. A header holds breadcrumbs, page actions, and the account menu. Global search, if surfaced, queries the implemented exercise and workout search endpoints and supports keyboard navigation.
- Mobile uses a compact navigation bar and overflow menu. An active workout is reachable from every authenticated screen. Workout logging uses full-width exercise sections, explicit set controls, appropriate mobile keyboards, and sticky actions that preserve focus visibility. Keep touch targets at least 44 CSS px where practical and verify page reflow at 320 CSS px.
- The dashboard prioritizes a compact KPI band, a primary volume and frequency panel, a secondary strength or muscle panel, a calendar heatmap, goal progress, and recent workouts. Use trend and period information on demand. Data controls expose their range and units in the page context.

## Route inventory

Phase 3 serves the public landing at `/` and system health at `/status`. Signed-in users enter at `/app`, complete `/app/onboarding` once, and use `/app/dashboard`, `/app/settings`, and `/app/profile`. The table includes future phase routes.

| Routes | Screens and behavior |
| --- | --- |
| `/`, `/login`, `/register`, `/forgot-password`, `/reset-password` | Public landing, authentication, recovery request, and recovery completion. Recovery copy reflects verified availability. |
| `/app/onboarding`, `/app/dashboard` | Unit and timezone setup, then overview with relative dates, goals, and dashboard metrics. |
| `/app/workouts/start`, `/app/workouts/active`, `/app/workouts`, `/app/workouts/:workoutId` | Start or resume, set logger and timer, searchable history, and details with edit, duplicate, and delete. |
| `/app/exercises`, `/app/exercises/:exerciseId` | Catalog filters, details, instructions, performance, and custom exercise management. |
| `/app/analytics`, `/app/analytics/strength`, `/app/analytics/muscles`, `/app/calendar` | Overview and comparisons, exercise strength trends, muscle distribution and balance, calendar and heatmap. |
| `/app/records`, `/app/templates`, `/app/goals` | Record timeline, template management and starters, goal progress and achievements. |
| `/app/profile`, `/app/settings`, `*` | Profile, settings including exports and deletion, and a useful not-found screen. Error boundaries offer context-specific recovery. |

Route links appear with implemented destinations. Async views distinguish loading, an empty history, and a data-fetch error with retry. Forms disable duplicate submissions and announce result states. Rest timer progress is available on demand to assistive technology. Completion feedback is announced once.

## Phase 3 components

- Local shadcn/ui-style components use Radix for slot composition, dialog focus management, and dropdown keyboard controls. Use the shared button, field, card, and table components across routes. Lucide supplies the icons.
- Use the system sans stack and tighter display tracking on the landing hero. The hero uses an original ImageGen photograph stored locally as WebP. The workspace uses semantic page, surface, card, accent, selected, border, and control colors.
- Use the desktop sidebar collapse button or the mobile navigation dialog. The account menu exposes profile, preferences, and sign-out. The appearance menu applies and saves theme changes. Empty activity uses explanatory text, with no sample workout counts or graphs.
- Include the visible initials in the account menu button's accessible name. The browser journey checks that Enter opens mobile navigation and Escape closes it and returns focus. It also scans representative public and private screens with axe.

## Phase 4 exercise library

The library uses a text-led card grid with primary muscle, equipment, difficulty, and measurement. Search and filters stay in the URL. The detail view separates original exercise cues from the metadata table. Custom forms show the primary muscle and optional secondary muscle choices separately, and archive uses a keyboard-accessible confirmation dialog.

Starter routines pair a descriptive heading with a visible **Copy starter** action. Keep that action text in the accessible name and append the routine name so users can distinguish each button.

## Phase 5 workout tracking

The Workouts page links to a new session or the active draft and lists completed sessions with title, date, and duration. Search matches the workout title and the saved exercise names. Search, the inclusive start and exclusive end dates, and sort order stay in the URL. Workspace navigation exposes **Resume workout** when a draft exists.

The editor uses a search sheet for exercise selection and labeled fieldsets for sets. Inputs show the exercise's measurement and active unit. Checking a valid set can start its configured rest timer. The timer has its own start and stop controls and announces completion. Save status and conflict actions appear near the title, with save and finish controls at the bottom. History detail shows completed and incomplete sets, notes, and edit and duplicate actions. Deleting a workout or discarding a draft requires confirmation.

## Phase 7 dashboard and analytics

The training overview opens with a workout action, a reporting period, and six numeric KPIs. Volume and frequency sit above strength, muscle distribution, activity, and comparisons. Recent workouts link directly to their details. Narrow layouts move the charts into a single column. Analytics, Calendar, and Records have separate sidebar entries.

Date presets use 7, 30, 90, or 365 days. Custom date fields include both selected days, and the period shows the account time zone. The calendar grid uses keyboard-operable date radios with names that include the date and workout count. The selected date exposes elapsed time, volume, and a link to its sessions.

Charts use the light and dark workspace palettes and tooltips. A dashed line and distinct point style distinguish estimated strength and rolling volume. Tables offer the underlying values and links to source workouts when their disclosures open. Chart drawing uses a dedicated responsive canvas region without animation. [Chart.js responsive canvases](https://www.chartjs.org/docs/latest/configuration/responsive.html) · [Chart.js tree shaking](https://react-chartjs-2.js.org/docs/migration-to-v4/)

## Phase 8 templates and goals

The template library supports name and folder filters and separate starter cards. The editor uses keyboard-operable up and down controls to change exercise order and labeled fields for set defaults. Unavailable exercises retain their names and block draft creation.

The goals dashboard shows active goal progress. Goal pages include a native progress bar, observed and target values, status, and the deadline in the captured time zone. Achievement history groups records, streaks, and completed goals under a type filter and links each award to its source workout.

## Phase 9 account settings

Profile shows the login address and join date with a separate display-name form. Preferences retains the training controls and includes password change, downloads, and account deletion. The destructive action uses a dialog with a password field and a cancel button. Credential changes return to sign-in with an outcome message. Recovery uses labeled public forms and reports service availability.

## Chart mapping

| View | Presentation |
| --- | --- |
| Strength | Chart.js line for max weight and labeled estimated 1RM, with gaps for missing observations. Show date, unit, exercise, and value. |
| Frequency and duration | Bar chart for session counts and a separate duration series or view. |
| Volume and comparisons | Area-style line chart for volume progression and grouped bars for current versus prior period. Explain the units and null percent changes. |
| Muscle distribution | Weekly stacked bars for allocated volume and a doughnut for total distribution. A frequency view explains that one workout can involve multiple muscles. |
| Activity | Custom calendar heatmap with an activity key, explicit dates and counts, and a keyboard-operable date detail or equivalent list. |

Near each chart, provide a text summary and accessible data-table disclosure. Use responsive legends, reasonable tick density, explicit units, and date filters. Zero activity is displayed where meaningful and missing measurements retain gaps. Verify keyboard-only workflows, mobile zoom, reduced motion, screen-reader names and announcements, and focus after dialog actions.

[WCAG 2.2 recommendation](https://www.w3.org/TR/WCAG22/) · [shadcn/ui Vite setup](https://ui.shadcn.com/docs/installation/vite)
