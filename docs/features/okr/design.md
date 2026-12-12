<!-- Generated from the Altely OKR spec document; edit the document, not this file. -->

# OKR feature: design

Data model, calculations and business rules. Shared entities and tenancy rules are platform-wide.

The tables below are the OKR module as built, by their real names in `db/schema/`. Every table has `org_id` and is read through the `lib/db` helpers. Tracked tables write through `writeWithEvents`, which logs one event per changed field and gives Undo. Progress, status, scores and counts are always derived and never typed in. Shared platform tables (`orgs`, `people`, `units`, `members`, `events`, `notifications`, `comments`, `follows`) are listed where the module relies on them.

## Objects

| Table | Key fields | Relations and rules |
| --- | --- | --- |
| `periods` | id, name, type (annual, quarter, custom), start, end, planning opens, close date, state | The cycle. Has many objectives |
| `objectives` | id, period, unit, owner, title, description, type (committed, aspirational), visibility, approval state, weight, tags, origin objective, deleted at | Belongs to a period and one owning unit; has many key results |
| `objective_links` | objective, target type (objective, priority, must-win), target | Many-to-many "supports" |
| `key_results` | id, objective, owner, title, metric type, direction, start value (baseline), target, range low and high, unit, weight, due date, progress source (value, child key results, milestones, connector), cadence, deleted at | Current value, confidence and status are derived from the latest check-in; an override lives on the check-in |
| `kr_initiatives` | key result, initiative | Links key results to initiatives; a key result also links to priorities through `objective_links` of its objective. A task is never linked here: its one parent is on the task |
| `kr_contributors`, `kr_shares` | key result, person or unit, share % | Contributors and shared key results across teams |
| `check_ins` | id, key result, author, value, confidence, note, blocker, skipped reason, status override, override reason, week, effective on, source | Belongs to a key result. Undo rule below |
| `initiatives` | id, owning unit, owner, title, status, start, due, deleted at | Counts of open, done and blocked tasks are derived from `tasks`; the typed count columns are dropped |
| `initiative_teams` | initiative, unit, contact person, what they deliver | Contributing teams (F20). Added and removed by the initiative owner or the owning team's lead; tracked |
| `initiative_updates` | id, initiative, author, text, help needed, created at | Working out loud (F19). Edited or deleted by the author; tracked |
| `tasks` | id, initiative or key result (exactly one, enforced by a database check), title, owner, due date, status (To do, Doing, Blocked, Done), blocked reason, order | Tracked. Rights in F13 |
| `task_collaborators` | task, person | People who joined a task; tracked |
| `help_requests` | id, from person, to person or to unit (exactly one), about: key result, initiative or task (exactly one), text, due date, status (Open, Accepted, Done, Declined, Withdrawn), accepted by, decline reason | The one model for asking for help; replaces `follow_ups` asks and F5 dependencies. Follow-up actions become `tasks` |
| `change_requests` | key result, field, from, to, reason, requested by, state, decided by | Target, due date, owner and weight changes on committed OKRs |
| `suggestions` | object, field, proposed value, author, state | Suggested edits (F18) |
| `retros`, `published_reviews` | scope, period, kind (mid, close), text, scores, decisions | Reviews and retrospectives (F10) |
| `period_snapshots` | period, kind (start, close), data | Frozen copies for Compare and reports |
| `home_visits` | person, tab (company, team, me), last seen at | Start of What changed on Home (F21) |
| `templates` | id, level (objective, key result, initiative, task), name, function, priority type, description, fields (name, label, default, required), status (Draft, Published, Retired), owner, co-authors, source (company, Altely, person), created from (object type and id) | Company templates are published by admins (F17); a person's own drafts are theirs. Tracked |
| `template_items` | id, template, parent item, level, order, title, description, metric type, direction, unit, suggested target | The tree a template creates; titles and descriptions may hold \[field\] placeholders |
| `template_uses` | template, person, created object type and id, field values, used at | Times used, average final score and Recent templates in the New menu. objectives, key\_results, initiatives and tasks get template\_id |
| `events` | id, actor, occurred at, object type, object id, field, value before, value after, source, section | Append-only. A reason given by a person is stored on its own row (check-in, change request, override) and the event points to it |

## Progress formulas

Increase or decrease key results (clamped to 0–1):

```latex
p = \min\left(1, \max\left(0, \frac{v - b}{t - b}\right)\right)
```

where *v* is the current value, *b* the baseline and *t* the target; the same formula works for decrease because *t − b* is negative.

- **Stay above / stay below:** progress is 1 while the latest value is on the right side of the threshold, else 0; status follows the last 2 check-ins.
- **Within range:** 1 inside the range; outside it, progress falls off linearly to 0 at a distance equal to the range width.
- **Milestone:** 0 or 1.
- **Child key results:** weighted average of the children's progress.
- **Milestones source:** share of the key result's milestones done, weighted by milestone weight.
- **Tasks never move progress.** Task completion is shown beside the key result ("4 of 9 tasks done"), never in its progress.

Objective progress is the weighted average of its key results:

```latex
P = \frac{\sum_i w_i \, p_i}{\sum_i w_i}
```

## Expected progress and status

```latex
E(d) = \frac{d - d_{start}}{d_{due} - d_{start}}
```

| Status | Rule (gap = progress − expected, in points) |
| --- | --- |
| Not started | No check-in yet and the cycle is under 2 weeks old; after that, a key result with no check-in is calculated like any other |
| On track | gap ≥ −10 |
| At risk | −25 ≤ gap < −10, or latest confidence ≤ 4 |
| Off track | gap < −25 |
| Done | progress = 100% |
| Closed | the cycle is closed and the key result is graded |
| Stale (flag) | No check-in in 14 days |

- An owner override replaces the calculated status until the next check-in clears it; the owner renews it by setting it again on that check-in. The reason is required and stored on the check-in.
- Objective status = the worst status among its committed key results, unless overridden.
- Thresholds (10 and 25 points) and the confidence limit (4) are organisation settings.

## Scoring at close

- Default score = final progress, rounded to one decimal (0.0–1.0).
- Display bands: 0.0–0.3 red, 0.4–0.6 amber, 0.7–1.0 green. For aspirational OKRs 0.7 counts as success; for committed OKRs 1.0 is expected.
- **Confidence accuracy** per team = 1 minus the mean absolute difference between mid-cycle confidence / 10 and the final score.

## Business rules

1. A key result must link to at least one initiative or priority before its objective can leave Draft.
2. Team and department objectives must have a supports link (setting, on by default).
3. Baseline locks at the first check-in; target, due date, owner and weight changes after Active are logged with a reason; for committed OKRs they need approval.
4. Check-ins are append-only, with one exception: Undo in the toast (while it shows) removes the check-in and logs a "removed" event with source "undo". After that, a correction is a new check-in with the same effective date and source "correction".
5. Objectives, key results and initiatives go to Trash for 30 days when deleted, then a daily job purges them and logs it. Tasks, comments, updates and help requests are deleted for good after a confirm, with Undo in the toast. Every delete asks first.
6. Undo of an insert or a delete logs a "removed" or "added" event with source "undo", like any other change.
7. A closed cycle is read-only, except late grading of key results not yet graded (F1, AC13). Only admins can reopen it, and the reopening is logged.
8. Tasks never move key result progress.
9. OKR scores are never exported to compensation or performance-review modules.

## History queries the event log must answer

- What was the value, status and confidence of any KR on any date?
- What changed between date A and date B, and who changed it?
- Which targets were changed in the cycle, by how much, and why?
- How many check-ins were due vs entered, per team and week?
