# petras-school: instructions for AI coding tools

<!-- BEGIN:petras-hub-protocol -->
## Shared rules for every AI tool (Claude, Codex, Gemini)

Dennis works on this repo from several PCs with Claude, Codex and Gemini. `STATUS.md` is how one tool hands off to the next, and it feeds the cross-project list in `petrasfamilydental/Petras-Coding` (`MASTER.md`). Don't edit the hub from here.

1. **Start:** run `git pull`, then read `STATUS.md` before changing anything.
2. **Finish:** before your last commit, update `STATUS.md` and include it in that same commit. Never push a commit that only changes `STATUS.md`: services deployed from this repo redeploy on every push.
   - `Last updated:` today's date, your tool (Claude, Codex or Gemini) and this PC's name (run `hostname`).
   - `## Current state`: 3–5 lines on what works now.
   - `## Needs Dennis`: only things a person must do (sign in, buy, decide, test on real hardware).
   - `## Open items`: checkboxes like `- [ ] [P1] ...` (P1 broken or urgent, P2 next up, P3 someday). Tick or remove items you finished.
   - `## Recent sessions`: add one line at the top (`YYYY-MM-DD Tool @ PC: what changed`) and keep only the newest 5.
3. Keep those headings exactly as written: a script reads them.
4. Record only what you actually saw or did. Don't invent items, and don't remove items you didn't resolve.
5. Working on a branch? Update `STATUS.md` on that branch so it lands with the merge.
<!-- END:petras-hub-protocol -->
