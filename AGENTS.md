<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

# Project rules

- Attributes and their sub-skills are defined in `src/lib/skills.ts` (ATTRIBUTES); each attribute is a numeric column on `characters`, so adding one means a migration plus a config entry. Why: one source of truth for skill names, descriptions and roll math.
- Sub-skill extra points live one row per skill in `character_skills` (upserted on `character_id,skill_key`); base = attribute value, computed in code, never stored. Why: each skill saves individually and bases follow the attribute automatically.
- The table is open-access (no login): RLS policies allow anon read/write on all RPG tables by user choice. Why: shared tabletop link; revisit if accounts are added.
- Sheet data is read through react-query `sheetQuery` and written via `useSheetMutations` with optimistic cache patches. Why: steppers feel instant while still persisting.
- Client UI libraries used by the app are listed in `optimizeDeps.include` in `vite.config.ts`; add new runtime UI deps there. Why: mid-session dependency re-optimization in dev loads two React copies and blanks the preview.
- Database changes live in `drizzle/migrations/` and must be listed in `meta/_journal.json`; write them idempotent (IF NOT EXISTS, DROP POLICY IF EXISTS, guarded publication adds). Why: changes pushed from GitHub may be partly applied already, and the migration tool replays every unrecorded file.
- Live sync opens one realtime channel per table in `use-realtime-sync.ts`, and every table it listens to must be in the `supabase_realtime` publication (added via an idempotent migration). Why: a single unpublished table makes the server reject the whole channel, silently freezing live updates for everyone.
- Map chests are `battle_map_items` rows with `is_chest=true` and their contents in `chest_items` jsonb (catalog item refs); taking re-reads the row first, and catalog items are delivered via `giveCatalogItem` in `src/lib/give-item.ts`. Why: one delivery path for catalog, chests and master gifts, no double pickups.
- Passive skill rules (passive score, damage reduction, level damage bonus) live in `src/lib/passives.ts`. Why: one tested place for no-roll mechanics.
- The master-page backup (`src/components/rpg/BackupSection.tsx`) exports/restores every RPG table listed in its TABLES array, parents first; add new tables there. Why: a backup that misses a table silently loses that data.
- Map investigation points are stored in `battle_map.clue_points` (and in saved layouts); who noticed what is one row per character in `map_clue_finds`, written only through `recordFind` in `src/lib/clues.ts`. Why: the unique row stops two devices from delivering the same clue twice.
- Dilemmas are answered and closed only through the `answer_dilemma` / `close_dilemma` database functions; players must never load `dilemmas.outcomes` for display. Why: rewards are granted once, atomically, and hidden rewards and prices stay secret.
- Weapon traits live in the `traits` column (`weapons`, `catalog_items`) and are always read through `weaponTraits` in `src/lib/weapon-traits.ts`; attack maneuvers are defined in `src/lib/maneuvers.ts` and only change an `AttackOption`. Why: old weapons have no traits saved and must be inferred, and `resolveAttack` stays the single place that applies hits.
- Wounds per body part are defined in `src/lib/wounds.ts`: characters store them in `body_parts`, enemies in `combatants.wounds` (migration 0030). Pass `body` to `skillValueFor`, or a head wound is ignored, and never write `combatants.wounds` when the loaded row lacks the column. Why: the site can go live before the migration runs, and an unknown column would make the whole hit fail to save.
- Sanity (0–6) and the permanent scars live in `src/lib/sanity.ts`; every change goes through `changeSanity` in `src/lib/sanity-actions.ts`. A row whose `sanity_max` is not 6 counts as full. Pass `skillKey` to `logRolls` when a character tests a skill. Why: old sheets still hold unused 0–10 values, and a double 1 on a Psique test costs sanity in that single place.
- Mind against mind never uses Defense: Intimidar, Convencer and attacks resisted by Vontade roll against `RESIST_BASE` (7) + the target's mental; a monster's mental always comes from `monsterMental` in `src/lib/combat.ts` (higher of Intelecto and Psique, 1/1 means "not set" and counts as 3). Attacks roll 2 to 4 dice and keep the best 2 (`rollHit`). A dodge halves damage and blocks every effect; only a double 6 avoids it all (`dodgeOutcome`). Why: Defense is a target number, so adding it to dice made those actions fail about 90% of the time.
- The "Olho da Matriz" (0–6, `app_settings.eye_level`) is the shared price of failure: change it only through `moveEye` in `src/lib/eye-actions.ts`; `eyeOf` returns null before migration 0032 and every feature using it must then stay hidden. In `map_clue_finds`, `<clue>:extra` marks the bonus detail and `<clue>:push` the spent second try. Why: two devices can advance it at once, and the site can go live before the migration.
- Companions (`characters.companion_id`, migration 0033) unlock at `COMPANION_LEVEL` (5); all limits on their strength live in `src/lib/companion.ts` and apply only through `companionOwner`. An ally lent by the master (`controller_id` without the bond) keeps full strength. The column is missing before the migration, and everything about companions must then stay hidden (`hasCompanions`). Why: a boss can become a companion without outshining the players.
- Players act through `src/components/rpg/ActPanel.tsx` (the "Agir" screen at `/combate`), which only shows what can be done right now; new player actions go there, not on the initiative cards, which are the master's controls. Why: most player actions must fit in three taps.
