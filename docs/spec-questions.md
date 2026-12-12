# Spec questions

Where the spec was unclear or contradicted itself, we built the reading closest to the spec and the layout files and logged it here. Each entry quotes the lines, says what we built, and names the slice.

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
