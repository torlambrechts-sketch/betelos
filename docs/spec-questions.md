# Spec questions

Where the spec was unclear or contradicted itself, we built the reading closest to the spec and the layout files and logged it here. Each entry quotes the lines, says what we built, and names the slice.

> **Resolved in spec v30 (12 Dec 2026):** Tor confirmed every answer below as built (slice 63 questions 1–5, slice 66 questions 1–5). The spec now says the same; nothing needs changing in the code.

## Slice 63

1. **Who hears about an initiative update.**
   - F12 trigger: "Contributing team added or removed; initiative update posted; initiative status changed → Contributing team's contact; followers of the initiative | In-app; in the weekly digest".
   - The data model has no "followers of an initiative" (follows are on objectives) and no "contributing team's contact" yet (`initiative_teams` comes in slice 66).
   - **Built:** the initiative's owner and the owning team's lead get an in-app notification; the weekly digest lists last week's updates for everyone in the initiative's team. Slice 66 adds the contributing team's contact.

2. **Offer help.**
   - F19 / screens.md (w-team-help): "anyone can offer help"; "Offer help sends the asker an offer to accept".
   - Nothing says where the offer is stored, or whether several people can offer at once.
   - **Built:** one open offer per request (`help_requests.offered_by_id`; a later offer replaces it). The asker sees "Accept offer from …"; accepting sets accepted by to the offerer and joins them to the task if the request is about one. Undo works for both steps.

3. **Remind on Help wanted › From us.**
   - screens.md (w-team-help): "From us: Open, Accepted and Done, with Withdraw, Remind and Mark done". Who may remind is not stated.
   - **Built:** the asker or a lead of the asking team may remind an open request; it notifies the person asked, or the asked team's members and lead. A reminder only sends notifications, so like Nudge it has no Undo.

4. **Follow-up "Show".**
   - screens.md (w-follow-me, w-follow-all): "Show (default Tasks; help requests are always listed beside them)".
   - With help requests always listed, a Show switch has only one useful other value.
   - **Built:** a Show filter whose default is "Tasks and help requests"; the other value is "Help requests only".

5. **Help wanted on a team: which requests are "to us" and "from us".**
   - screens.md: "Two groups. To us … From us …". The spec does not say whether a request to one person in the team counts as "to us", or how "from us" is decided.
   - **Built:** to us = addressed to the team, a unit under it, or one of their people; from us = about a key result, initiative or task that belongs to the team (or a unit under it). To us hides Done requests; From us shows Open, Accepted and Done.

## Slice 66

1. **Who adds and removes contributing teams.**
   - OKR-AC-74: "an initiative's owner or the owning team's lead adds a contributing team".
   - F13: "Edit, close or delete initiative; add or remove contributing teams | Yes | Yes | Owning unit | Initiative owner" (admins and the CEO too).
   - **Built:** as F13: admins, the CEO, the owning team's lead and the initiative owner.

2. **Which team a task "belongs to" for the Work tab.**
   - F20 Data: "A task's doing team is its owner's home unit". But OKR-AC-73 and the slice 65 Work tab list a team's work through all of its members.
   - **Built:** the Work tab shows an initiative as Contributing for a named contributing team and for any team with a member doing one of its tasks (as in slice 65). The "tasks done / open" per contributing team in the side window counts by the task owner's home team.

3. **"Complete a task: complete if owner or collaborator".**
   - F13 names "complete"; it says nothing about the other statuses (Doing, Blocked).
   - **Built:** any status change follows the "complete" rule: the task's owner or creator, the parent's managers, or someone in the owning or a contributing team who collaborates on the task.

4. **"The server refuses those actions with a message naming who can" (OKR-AC-93).**
   - The UI hides the actions people may not take, so a refusal is only seen when rights change while the page is open.
   - **Built:** the server refuses add, take, status changes and update posts with "Only people in <owning team, contributing teams> can … here. You can join a task and comment." For edit and delete it says "Only the task's owner, its creator, the initiative owner or the lead of <owning team> can change or delete this task." The task list shows the same team names in place of the add field.

5. **Who hears about a contributing team.**
   - F12: "Contributing team added or removed; initiative update posted; initiative status changed → Contributing team's contact; followers of the initiative".
   - The contact is optional in the form.
   - **Built:** the contact, or the team's lead when no contact is set, for add and remove. Update posts and status changes notify the contacts that are set. Initiatives have no followers (follows are on objectives). This also closes slice 63 question 1.
