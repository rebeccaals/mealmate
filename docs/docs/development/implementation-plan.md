---
sidebar_position: 4
---

# Implementation Plan

A thorough plan of everything that needs to be built, in order. Each step depends on the previous one being done first.

---

## Step 1 — Migrations & seeding ✅ Done

- EF Core migrations created and applied (all database tables exist)
- Two users seeded: Rebecca (rebecca_div@outlook.com) and Nicolay (nicolovli@gmail.com)
- Temporary password for both: `Mealmate1`

---

## Step 2 — Authentication ✅ Done

**Decisions made:**
- User object stored in localStorage alongside token (so display name survives page refresh)
- JWT expiry: 7 days
- All 401 responses → logout + redirect to `/login` (hook in RTK Query's `baseQuery` for future refresh token flow)

This is the login flow. Without it, nothing in the app is accessible.

### Backend: Login endpoint

Create `backend/Controllers/AuthController.cs` with a single endpoint:

- `POST /api/auth/login`
  - Accepts: `{ email, password }`
  - Validates using FluentValidation (email format, password not empty)
  - Uses ASP.NET Core Identity's `SignInManager` to verify credentials
  - If valid: generates a JWT token and returns `{ token, user: { id, email, displayName } }`
  - If invalid: returns `401 Unauthorized`

The JWT token is what the frontend stores and sends with every subsequent request to prove who you are.

### Frontend: Login page

Update `frontend/src/pages/LoginPage.tsx`:

- Form with email and password fields
- Uses React Hook Form + Zod validation (from `@mealmate/schemas`)
- On submit: calls the login endpoint via RTK Query
- On success: dispatches `setCredentials` to the Redux auth slice (stores token + user in state and localStorage)
- On failure: shows an error message ("Invalid email or password")
- After login: redirects to `/recipes`

### Frontend: Auth API slice

Create `frontend/src/features/auth/authApi.ts`:

- RTK Query endpoint for `POST /api/auth/login`
- Injected into the base API

### What "done" looks like

You can open the app, type your email and password, and land on the recipes page. Refreshing the page keeps you logged in (token persists in localStorage). Closing and reopening the browser keeps you logged in.

---

## Step 3 — Categories ✅ Done

**Decisions made:**
- DELETE blocked with 409 Conflict if any recipes use the category

Simple CRUD. Good warm-up before recipes (which are more complex).

### Backend

Create `backend/Controllers/CategoriesController.cs`:

- `GET /api/categories` — list all categories
- `POST /api/categories` — create a new category `{ name }`
- `PUT /api/categories/{id}` — rename a category
- `DELETE /api/categories/{id}` — delete a category (only if no recipes use it)

Add a FluentValidation validator for the create/update request.

### Frontend

No dedicated categories page — categories are managed inline when adding/editing a recipe. But we need the RTK Query endpoints wired up:

Create `frontend/src/features/categories/categoriesApi.ts`:

- `getCategories` query
- `createCategory` mutation
- `updateCategory` mutation
- `deleteCategory` mutation

### What "done" looks like

Categories can be created and listed via Swagger UI. The frontend has the API wired up ready for use in the recipe form.

---

## Step 4 — Recipes ✅ Done

**Decisions made:**
- Ingredients deleted and recreated on every PUT (no update-in-place)
- Recipe form is full-page routes (`/recipes/new`, `/recipes/:id/edit`), not a modal
- Inline category creation fires immediately (`POST /api/categories`) rather than deferring to recipe save

The core feature. More complex than categories because a recipe has ingredients (a list), steps (a list), and a many-to-many relationship with categories.

### Backend

Create `backend/Controllers/RecipesController.cs`:

- `GET /api/recipes` — list all recipes (title, description, categories — not full ingredient list)
- `GET /api/recipes/{id}` — get a single recipe with full details (ingredients, steps, categories)
- `POST /api/recipes` — create a recipe
- `PUT /api/recipes/{id}` — update a recipe (full replace)
- `DELETE /api/recipes/{id}` — delete a recipe

The create/update body:
```json
{
  "title": "Pasta carbonara",
  "description": "Classic Roman pasta",
  "servings": 2,
  "prepTimeMinutes": 10,
  "cookTimeMinutes": 20,
  "ingredients": [
    { "name": "Spaghetti", "amount": 200, "unit": "g" },
    { "name": "Egg yolks", "amount": 4, "unit": "pcs" }
  ],
  "steps": [
    "Boil salted water",
    "Cook pasta al dente",
    "Mix egg yolks with cheese"
  ],
  "categoryIds": ["uuid-of-category"]
}
```

Record `createdById` from the JWT token (the logged-in user).

Add DTOs (Data Transfer Objects — the shapes of data sent to/from the API) and FluentValidation validators.

### Frontend

Update `frontend/src/pages/RecipesPage.tsx`:

- List of all recipes as cards (title, description snippet, category tags)
- "Add recipe" button that opens a form

Create `frontend/src/pages/RecipeDetailPage.tsx`:

- Full recipe view: title, description, servings, times, ingredients, steps
- "Edit" and "Delete" buttons (with confirmation for delete)

Create `frontend/src/components/recipes/RecipeForm.tsx`:

- Used for both creating and editing
- Fields: title, description, servings, prep time, cook time
- Dynamic ingredient list (add/remove rows, each with name, amount, unit)
- Dynamic steps list (add/remove, reorder)
- Category selector (multi-select from existing categories, with option to create a new one inline)
- Uses React Hook Form + Zod (`RecipeSchema` from `@mealmate/schemas`)

Create `frontend/src/features/recipes/recipesApi.ts`:

- `getRecipes` query
- `getRecipe` query (single)
- `createRecipe` mutation
- `updateRecipe` mutation
- `deleteRecipe` mutation

### What "done" looks like

You can add a recipe with ingredients, steps, and categories. You can see all your recipes in a list, open one to read it, edit it, and delete it.

---

## Step 5 — Weekly menu ✅ Done

**Decisions made:**
- Assigning a recipe to a filled slot replaces the existing entry silently
- Non-Monday weekStart rejected with 400
- `WeeklyMenu` row created lazily on first POST (not on GET)
- All enums serialized as strings throughout (fixed pre-existing bug where MealType would have serialized as integers)

Plan meals for each day of the week. Depends on recipes being done first (you need recipes to plan with).

### Backend

Create `backend/Controllers/MenuController.cs`:

- `GET /api/menu?weekStart=2026-06-08` — get the menu for a given week (Monday's date)
- `POST /api/menu/{weekStart}/entries` — add a recipe to a slot `{ day, mealType, recipeId }`
- `DELETE /api/menu/{weekStart}/entries/{entryId}` — remove a recipe from a slot

If no menu exists for that week yet, `GET` returns an empty structure (7 days × 3 meal types, all empty).

### Frontend

Update `frontend/src/pages/MenuPage.tsx`:

- Week selector (previous/next week navigation, showing the week's Monday date)
- 7-column grid (Mon–Sun), 3 rows (Breakfast, Lunch, Dinner)
- Each cell shows the recipe assigned to it (or is empty)
- Tapping an empty cell opens a recipe picker (search/scroll through your recipes)
- Tapping a filled cell shows options: view recipe, remove from menu

### What "done" looks like

You can navigate to any week and plan which recipe you're having for each meal. The grid shows what's planned, with empty slots clearly visible.

---

> **Re-planned 2026-11-27** after a grilling session. Domain terms are defined in [CONTEXT.md](https://github.com/rebeccaals/mealmate/blob/main/CONTEXT.md); naming follows [ADR-005](../decisions/adr-005-norwegian-domain-terms.md). The original steps 6–8 (shopping list per week, polish, deploy last) are replaced by the steps below.

## Step 6 — Rename to Norwegian domain terms ✅ Done

**Decisions made:**
- Domain *properties* are Norwegian too, not just class names (`Tittel`, `Porsjoner`, `Steg`, `Ingredienser`, `OpprettetAv`, `KategoriIder`) — so JSON fields are Norwegian as well
- `ForberedelsestidMinutter` / `TilberedningstidMinutter` keep the unit in the name
- `Dag` still uses .NET's `DayOfWeek` (English names over the wire); the frontend maps them to Norwegian labels
- `ShoppingList`/`ShoppingItem` deleted rather than renamed — rebuilt from scratch in step 10
- `MenuEntry` renamed to `Måltid` (still one oppskrift per måltid until step 8); routes `/api/ukesmeny/{ukestart}/maltider`
- Migrations deleted and recreated as a single `InitialCreate`
- `Kvelds` deliberately left for step 8
- Backend applies pending migrations on startup (`MigrateAsync()` before seeding) — an empty database no longer crashes the seeder, and deploy doesn't need a separate migration step


Before deploy, while there is no real data. See ADR-005.

- `Recipe` → `Oppskrift`, `Ingredient` → `Ingrediens`, `Category` → `Kategori`, `WeeklyMenu` → `Ukesmeny`, `MealType` → `Måltidstype` (`Frokost`, `Lunsj`, `Middag`, `Kvelds`), etc.
- Controllers, DTOs, validators, Zod schemas, RTK Query endpoints and frontend types follow.
- Routes in ASCII: `/api/oppskrifter`, `/api/ukesmeny`, `/api/maltider`.
- Delete and recreate migrations (no data to keep).
- UI text in Norwegian.
- Update [data-model.md](../architecture/data-model.md) to the Norwegian names, and keep it current in steps 8–10 as the ukesmeny, butikkvare and handleliste models change.

**Done when:** the app works exactly as before, with Norwegian domain names everywhere.

## Step 7 — Deploy to Railway (+ PWA) ✅ Done

**Decisions made:**
- Only the frontend is public; nginx forwards `/api/*` to the backend over Railway's private network — one origin, no CORS needed in production
- nginx config is a template (`PORT`, `BACKEND_URL` from env) so the same image works in docker compose and on Railway
- No secrets in `appsettings.json`: JWT key, connection string and seed passwords live in `appsettings.Development.json` locally and env vars in production; backend refuses to start without `Jwt:Key`
- Seed passwords from config (`SeedPasswords__Rebecca` / `__Nicolay`) instead of hard-coded `Mealmate1` — so "change password" can stay in step 11
- nginx re-resolves the backend's private address every 10 s (`resolver` + variable in `proxy_pass`) — found in production: after a backend redeploy, the frontend kept the old IP and `/api` hung until the frontend was restarted
- Frontend stopped auto-deploying after step 7. First blamed on Watch Paths (removed from frontend), real cause: the Railway GitHub App wasn't installed — Settings showed "Auto deploy unavailable / Could not load branches". Fixed by reconnecting the repo and installing the app
- PWA without a service worker: manifest + apple-touch-icon is enough for "Legg til på Hjem-skjerm" on iOS
- Setup guide: [Deploy to Railway](deploy-railway.md) — rewritten step by step after the first real setup (service rename is done by clicking the name at the top of the panel)


Moved forward so the app can be used while the rest is built.

1. Railway project + PostgreSQL plugin, auto-deploy from `main`
2. Env vars: `Jwt__Key`, connection string
3. Dockerfiles, `frontend/nginx.conf` for production routing
4. ~~Run migrations on deploy (GitHub Actions)~~ — not needed: the backend migrates on startup (see step 6)
5. PWA manifest + icons so the app can be added to the iPhone home screen

From here on, every model change is a normal EF Core migration — never recreate migrations again.

**Done when:** both of you can open the app on your phones and add oppskrifter.

## Step 8 — New ukesmeny model ✅ Done

**Decisions made:**
- One upsert endpoint `PUT /api/ukesmeny/{ukestart}/maltider/{dag}/{maltidstype}` with the whole måltid (`porsjoner`, `notat`, `oppskriftIder`) instead of separate add/remove endpoints; an empty måltid is deleted (204)
- Migration hand-edited to keep production data: old `OppskriftId` copied into `MåltidOppskrift` before the column is dropped; existing måltider get 2 porsjoner
- Unique index on (ukesmeny, dag, måltidstype) enforces "one måltid per dag + måltidstype"
- Deleting an oppskrift removes it from måltider (no longer deletes the måltid); måltider left empty are cleaned up
- Panel saves every change immediately — no save button; notat saves on blur/Enter
- Porsjoner can only be changed once the måltid has an oppskrift or notat (an empty måltid isn't stored)
- Grid shows first oppskrift + "+N", porsjoner only when ≠ 2, notat in italics when there are no oppskrifter


- Add `Kvelds` to `Måltidstype`.
- `Måltid` = dag + måltidstype + `Porsjoner` (default 2) + 0..n oppskrifter (many-to-many, EF Core skip navigation) + optional `Notat`. One måltid per dag + måltidstype.
- Replaces `MenuEntry` (one recipe per slot, silently overwritten).
- UI: tap a måltid → add/remove oppskrifter, set porsjoner, write notat.

**Done when:** tirsdag middag can hold kyllinggryte + ris + salat for 4, and onsdag middag can be just "Rester".

## Step 9 — Butikkvarer, avdelinger and ingredient parsing ✅ Done

**Decisions made:**
- New term **Merknad**: text after the first comma ("1 løk, finhakket") — otherwise pasted recipes would create butikkvarer like "løk, finhakket". A comma between digits is a decimal comma
- The API takes the butikkvare by **name**, not id: existing ones are reused ignoring case, new ones are created on save with the avdeling picked on the line (default Annet) — no separate "create vare" call
- Mengde and enhet are both set or both null ("salt og pepper"); amount without enhet → stk; enhet without amount → 1; ranges ("2-3") use the upper value; "en/ei/et" = 1
- Ingredienser got a `Rekkefølge` column — before, their order wasn't stored at all
- Unique butikkvare names ignoring case via a `lower("Navn")` index (raw SQL in the migration)
- Migration keeps existing data: one butikkvare per distinct name (all in Annet), units translated, unknown units → stk with the original text as merknad. Tested up and down against a throwaway Postgres
- A butikkvare used in an oppskrift can't be deleted, only merged into another
- "Butikkvarer" page is reached from an icon in the header, not the bottom nav (rarely used)
- Parser + tests in `packages/schemas` (Vitest), run in CI
- Adding Vitest broke the frontend Docker build (unpinned pnpm in the image refused esbuild's install script) — fixed by pinning pnpm in the Dockerfile and allowing esbuild via `onlyBuiltDependencies`


- `Butikkvare` (name, `Avdeling`), shared by oppskrifter and handleliste. Fixed list of avdelinger.
- `Ingrediens` = butikkvare + amount + `Enhet` (fixed list: g, kg, ml, dl, l, ts, ss, stk, fedd, pakke, boks, klype).
- One free-text field per ingredient: `2 ss smør` → **2** · **ss** · **Smør ✓**. Handles `0,5`, `1/2`, `½`, unit synonyms (*spiseskje* → ss), missing unit → stk, missing amount → no amount. Unknown butikkvare → "Ny vare: Smør?" (asks for avdeling).
- Paste a whole ingredient list (one per line) and parse all at once.
- Parser is a pure TypeScript function in `packages/schemas` — unit test it thoroughly.
- "Butikkvarer" page: edit, set avdeling, merge duplicates, bulk add (one per line).

**Done when:** writing an oppskrift with 10 ingredients is one paste or ten quick lines, with no dropdowns.

## Step 10 — Handleliste ✅ Done

**Decisions made:**
- No `Handleliste` table — one list means it's just the `Vare` rows; one vare per butikkvare
- `Måltid.IHandlelisten` flag so a måltid isn't added twice, even after "fjern handlede varer" removed its kilder
- Avkrysset stores `KjøptMengde` as the displayed string ("500 g"); the warning compares it with the current sum. Kilder keep updating, the vare doesn't
- Kilder are summed per butikkvare + enhet on the server; converting g/kg, ml/dl/l and ts/ss happens when displaying (`summerMengder`), so the logic lives in one tested place
- Oppskrift added directly = one-off snapshot, not synced (as decided in the grilling)
- Every handleliste endpoint returns the whole list; the frontend writes it into the cache. Ticking is optimistic
- Polling 5 s on the handleliste page only, paused when the tab is hidden
- Days are selected by tapping the day headers in the ukesmeny; with none selected the button adds the whole week
- Avdeling order edited with up/down arrows on the handleliste page
- The sync logic was tested end-to-end (20 scenarios: doubling, scaling, avkrysset kept, oppskrift edit/delete, merge, fjern handlede, avdeling order) against a throwaway backend + Postgres


One shared, ongoing handleliste. See CONTEXT.md for vare, kilde, avkrysset.

- "Legg i handlelisten" from: the ukesmeny, selected days, a single måltid, an oppskrift (with porsjoner), or manually.
- Each `Vare` = butikkvare + list of `Kilde` (måltid / oppskrift / manual) with their amounts. The vare's amount is the sum.
- Summing: convert within the same kind (g/kg, ml/dl/l); different kinds shown side by side ("Smør 250 g + 2 ss"). Combining logic in a service with xUnit tests.
- **Automatic sync:** when a måltid changes (porsjoner, oppskrifter added/removed), its kilder are updated — but only on varer that are not avkrysset. A vare reaching 0 is removed. Avkryssede varer are never changed; a mismatch is shown instead.
- Adding a whole week twice doesn't double anything — a måltid is a kilde at most once.
- Ukesmeny shows per måltid: not on list / 🛒 on list / 🛒⚠ avkrysset vare no longer matches.
- Tap a vare to see its kilder ("til kyllinggryten tirsdag").
- Grouped by avdeling, in an adjustable order.
- Check off records who and when (ADR-004). "Fjern handlede varer" clears avkryssede.
- Polling every 5 s while the handleliste page is open (RTK Query `pollingInterval`). Real-time (SignalR) only if polling proves insufficient.

**Done when:** you plan the week, tap "Legg uken i handlelisten", and in the store you both see one list grouped by avdeling that stays in sync.

## Step 11 — Redesign: "Natt" ✅ Done

> **Planned 2026-11-30** after several rounds of clickable sketches on a Design canvas ([sketches](https://claude.ai/artifact/TVNXHYgCQqwFo3SzDLSJTs) — "C v2 · Natt" for mobile, "C v2 · Natt på PC" for desktop, and the "Natt-paletten" board). Before this, the frontend used shadcn's default grey theme with no visual identity.

**Design decisions:**
- One dark theme, **Natt**: navy gradient background (`#1B1E48` → `#4C7FB3`), light blue `#D3DCF5` with navy text for main buttons, active tab and checked boxes, translucent white cards, muted text `#B9C0E6`
- Fonts: Bricolage Grotesque for headings, DM Sans for everything else
- Layout: a navy top band on each page, rounded recipe cards with a colour block on top (stands in for photos), "Ny oppskrift" as a floating button bottom right. Bottom nav on mobile, sidebar on desktop
- Kategori colours from a fixed palette of eight pairs (grønn-teal, blå-teal, rosa, blå, smørgul, lilla, sjøglass, lavendel), one colour per kategori. Default: Hverdagsmiddag grønn-teal, Vegetar blå-teal, Rask rosa, Helg blå, Frokost smørgul
- Ukesmeny (mobile): Ma–Sø day picker; the chosen day's måltider are equal size in order Frokost, Lunsj, Middag, Kvelds; "+ Måltid" asks for måltidstype first. A colour strip at the top shows one bar per måltid in the oppskrift's kategori colour (notat and empty are faint); the legend sits behind an ⓘ speech bubble
- Ukesmeny (desktop): the whole week as seven columns, måltider open in a side panel
- Handleliste: square checkboxes, amount right-aligned in muted colour, kilde always written "Rett (dag)"
- Oppskrift: ingredients can be ticked off while cooking, porsjoner can be scaled, Slett moved behind a "⋯" menu
- Touch targets at least 44 px; all text/background pairs meet WCAG AA contrast

### 11a — Design tokens ✅ Done
- `index.css` holds the Natt palette, kategori colour pairs (`bg-kategori-gronnteal` + `text-kategori-gronnteal-foreground` etc.), fonts and radius; the unused light/dark theme split is gone and `dark:` variants always apply
- Fonts loaded from Google Fonts in `index.html`; theme colour in `index.html` and the PWA manifest is navy
- Fixed the missing `destructive-foreground` token (Slett buttons had invisible text on hover)

### 11b — Shared UI components ✅ Done

**Decisions made:**
- `components/ui/`: `Button`, `Input` / `Textarea` / `Select` / `SearchInput`, `Chip` + `Tag`, `Card`, `Checkbox`, `Sheet`, `Skeleton` / `SkeletonList`
- Class recipes (`buttonVariants`, `cardVariants`, `fieldClass`) in a separate `variants.ts`, so a `<Link>` can look like a button without a Slot/`asChild` dependency, and so the react-refresh lint rule stays happy (component files only export components)
- No `forwardRef`: React 19 passes `ref` as a normal prop, so react-hook-form's `register()` works on `Input` directly
- `Checkbox` is only the picture; the tappable row carries `role="checkbox"` / `aria-checked`
- One `Sheet` component is both the bottom sheet (phone) and the right-hand side panel (md and up) — called `Sheet`, not `BottomSheet`
- Kategori palette in `lib/kategoriFarger.ts` with full class names so Tailwind finds them
- The five "Laster…" texts are replaced by `SkeletonList`. The pages otherwise still use their old class strings; they move to the components in 11d

### 11c — New layout ✅ Done

**Decisions made:**
- Phone: navy top bar with "⋯" menu (a `Sheet`) + fixed bottom nav with a light blue pill on the active page. Wider screens (`md`, 768 px): a sticky sidebar replaces both
- Same order everywhere: Oppskrifter, Ukesmeny, Handleliste — listed once in `HOVEDSIDER`
- Butikkvarer and Logg ut moved into the "⋯" menu (phone) / bottom of the sidebar; Kategorier joins them in 11e
- `PageHeader` component for the navy band on top of each page; the pages start using it in 11d
- Content centred with `max-w-6xl` on wide screens
- `Sheet` keeps `onClose` in a ref, so a new function from the parent doesn't re-run its effect and steal focus from fields inside it
- `MåltidPanel` got a solid `bg-panel` background (it turned see-through when `bg-card` became translucent in 11a) and sits clear of the new bottom nav; it's replaced by `Sheet` in 11d

### 11d — Rebuild the pages ✅ Done

**Decisions made:**
- One commit per page: Oppskrifter, Oppskrift, Ukesmeny, Handleliste, Butikkvarer, Login — plus the oppskrift form (new/edit), which wasn't on the list but would have looked unfinished
- Kategori colours come from `useKategoriFarge`; until 11e they're handed out by position in the (alphabetical) kategori list, so adding a kategori can shift the others' colours
- Oppskrifter: search and kategori filter in the browser (was planned for step 12); a floating "Ny oppskrift" button on phones
- Oppskrift: the porsjoner stepper now also scales the ingrediens amounts on the page, not just what's added to the handleliste; Slett moved behind "⋯"
- Ukesmeny: phone shows one day at a time with a Ma–Sø picker and a colour strip (ⓘ for the legend); wide screens show the whole week. Picking several days for the handleliste is replaced by "Legg uken i handlelisten" + "Bare <dag>". The ukesmeny API only sends oppskrift id + tittel, so colours are looked up in the oppskrifter list
- Handleliste: kilde always written "Rett (dag)"; a måltid kilde without an oppskrift title falls back to the måltidstype ("Middag (tir)"). The avdeling order moved into a sheet
- The JS bundle is now just over Vite's 500 kB warning — consider code-splitting the pages later

### 11e — User-defined kategori colours ✅ Done

**Decisions made:**
- `Kategori.Farge` is an enum `KategoriFarge` (Grønnteal, Blåteal, Rosa, Blå, Smørgul, Lilla, Sjøglass, Lavendel) stored as text, like `Avdeling`. The colour values live only in the frontend
- Each colour belongs to at most one kategori — checked in the controller (409), not a database constraint, so old data with more than eight kategorier still migrates. This caps kategorier at eight
- A new kategori without a chosen colour gets the first free one; an update without a colour keeps it
- **Deleting a kategori in use is now allowed** (was 409): the oppskrifter just lose the label. The frontend confirms first and says how many oppskrifter are affected — `GET /api/kategorier` returns `antallOppskrifter` for that
- The migration gives Hverdagsmiddag, Vegetar, Rask, Helg and Frokost the colours chosen in the sketches; other kategorier get the remaining colours alphabetically. Tested up and down against a throwaway Postgres with ten kategorier
- Kategori changes invalidate the `Oppskrift` cache (names and colours show on oppskrifter), and oppskrift changes invalidate `Kategori` (the counts)
- Kategorier page in the "⋯" menu / sidebar: colour square opens the palette, name edited in place, delete with confirmation, "Ny kategori" with room for eight
- New app icon: the same steaming bowl in light blue on the Natt gradient, steam in rosa, smørgul and sjøglass

**Done when:** the app looks and works like the "C v2 · Natt" sketches on both phone and desktop, and kategorier with colours can be managed in the app.

## Step 12 — Polish & quality of life ✅ Done

**Decisions made:**
- Recipe search/filter and loading/empty states were already done in step 11 (11b skeletons, 11d search + kategori filter and empty messages)
- Change password: `POST /api/auth/change-password` (logged in) uses Identity's `ChangePasswordAsync`, so the current password and the password rules (min 8 characters) are checked in one place. A wrong current password gives 400 with a Norwegian message the frontend shows as-is
- Tokens already handed out stay valid after a password change (stateless JWT, 7 days) — acceptable for a household app; revisit if the app is shared with others
- New "Konto" page in the "⋯" menu / sidebar: name and e-post, the change-password form (type the new one twice), and Logg ut

## Step 13 — Feedback after the redesign ✅ Done

> Rebecca's wishes after using the redesigned app (2026-11-30).

**Decisions made:**
- **Max five kategorier** (`Kategori.MaksAntall` / `MAKS_KATEGORIER`), so the colours stay easy to tell apart. The backend returns 409 for a sixth; the Kategorier page and the oppskrift form say so. Existing data with more than five is left alone (you just can't add more); the test oppskrifter skip kategorier beyond five. The palette still has eight colours to choose from
- **Ukesmeny (wide screen):** "7 måltider planlagt" on its own line, the colour legend under it
- **"Legg uken i handlelisten" explained:** it only adds måltider with oppskrifter that aren't in the handleliste yet, so it was greyed out when everything was already added (or the week had only notater). Now it shows "Uken er i handlelisten" ✓, or "Ingen oppskrifter å legge til denne uken" under a disabled button
- **Handleliste and Butikkvarer on wide screens:** cards stack in CSS columns (newspaper style) instead of a grid with rows, so cards of different heights leave no gaps. The order reads down each column
- **Drag and drop avdelinger** on the Butikkvarer page with `@dnd-kit` (mouse, touch and keyboard, Norwegian screen reader texts). The order is the household's avdelingsrekkefølge — the same as the handleliste — so it's saved with the existing endpoint, optimistically (the box stays where it's dropped, and moves back if saving fails). The up/down arrows on the handleliste stay as a second way
- The JS bundle grew to ~565 kB with `@dnd-kit`; code-splitting is still a later improvement
- Follow-up from a screenshot: a long kilde line ("Lunsj (tir), Frokost (ons), …") pushed the amount out of its card and over the next one. The vare row couldn't shrink (a flex item's default `min-width: auto`); `min-w-0` lets the line be cut off with "…" instead
- Måltid kilder now name their oppskrift: a måltid kilde is summed over the whole måltid, so the API names the oppskrift(er) in the måltid that use the butikkvare ("Kyllinggryte (man)") instead of just "Middag (man)"
- "7 måltider planlagt" moved under the week: under the week grid on wide screens, under the colour strip (next to ⓘ) on phones
- Handleliste, Butikkvarer, Kategorier and Konto are centred on wide screens, each with its own width (Handleliste and Butikkvarer fit two columns)
- **"Legg til på nytt"** under "Uken er i handlelisten" ✓: deleting varer doesn't clear a måltid's `IHandlelisten` mark (on purpose, see ADR-006), so the week could not be added again. The new button marks the week's måltider as added and recalculates their kilder, so varer still in the list are not doubled. The normal button doesn't come back by itself when the list is empty, because after "Fjern handlede" that would invite buying the week twice
- On a wide screen "Legg til på nytt" sits on the legend's line (right), so the status keeps its place in the header
- **Ticked varer stay in their avdeling**, crossed out, instead of moving to a "Handlet" card; "Fjern handlede" moved to the header
- A ticked vare keeps its kilde line; who ticked it is shown as an initial ("R") in a small circle instead of replacing the line with "Handlet av Rebecca"
- **Backend tests:** the xUnit tests planned in Step 7 were never written (the sync was only tested once, by hand). Now `backend.Tests/` has 13 tests for `HandlelisteService` against a real Postgres started by Testcontainers, run in CI. Breaking "Legg til på nytt" on purpose made two of them fail, as it should

---

## Step 14 — Matlager

> **Planned 2026-12-02** in a grilling session. See CONTEXT.md for matlager, lagervare, oppbevaring and ikke funnet.

What the household has at home. Two parts: **har hjemme** on the handleliste, so the list is what you actually buy, and the **matlager**, so you can check what you have instead of opening the cupboards and the handleliste can suggest it. Later: oppskrifter from what you have (C) and "spis snart" (D) — the data for both is collected from the start.

**Decisions made:**
- **A lagervare is always a butikkvare** (same autocomplete as everywhere else), so the handleliste and oppskrifter can match it. Non-food butikkvarer (dopapir) are allowed even though the page is called Matlager
- **Four fixed oppbevaringer:** kjøleskap, fryser, bod, kjøkkenskap. Not editable (like avdelinger); can be made editable later if needed
- **Amount is optional** (mengde + enhet, the same enheter as ingredienser). The app only shows it and never calculates with it on the handleliste, because it's only as right as the household keeps it
- **Every time something is put in, it becomes a new lagervare** — even the same butikkvare in the same oppbevaring — so each keeps its own dates. Shown under each other, oldest first
- **Dates:** "lagt inn" is set automatically and shown ("i fryseren siden 3. okt."); "best før" is optional, typed in when adding or editing, left empty from the shopping flow
- **One shared matlager** for the household, like the handleliste
- **Har hjemme on the handleliste** (chosen from three clickable sketches: a separate "Ingrediensoversikt" page, adjusting the handleliste, or one list with "Sjekk hjemme" / "Handle" views — [sketches](https://claude.ai/artifact/6DqtQb22gSsk7SFHtJZFPL), alternative 2). Everything still lands on the one handleliste; before shopping you open a vare's details and choose "Har alt hjemme" or "Har noe" (− / + amount). The vare then shows what's left to buy ("300 g, har 500 g hjemme"); varer you have all of move to a "Har hjemme (n)" card at the bottom with "Trenger likevel". A separate ingrediensoversikt page was dropped: two lists that must be kept in step with each other, and manual varer (dopapir) don't belong in it
- **Har hjemme is stored on the vare** and subtracted every time the need is recalculated, so it survives a måltid changing (ADR-006 sync). "Har alt" is stored as the amount needed when it was marked: if the need grows, the vare comes back with the difference. Without an amount (salt) it stays "har alt"
- **Har hjemme lasts one shopping trip:** "Fjern handlede" also removes the varer in "Har hjemme", and clears "har noe" on varer that weren't bought — otherwise next week's ris would be hidden because of this week's
- **The matlager suggests, never decides:** a vare in the matlager shows "🏠 Har i fryser (2), kjøleskap". Opening its details pre-fills a suggestion — "Har noe" with the matlager's amount when the units are comparable, "Har alt hjemme" when the matlager has at least what's needed — but nothing is applied until you tap it. Unknown or incomparable amounts ("1 pakke" vs 800 g) only show the hint
- **Ikke funnet** is a second way to tick a vare (sold out / not stocked), so avkrysset keeps meaning bought. Set from the vare's details (next to "Fjern fra listen"), not with a long press (hard to discover, no mouse equivalent). Shown crossed out with a yellow "Ikke funnet" mark instead of the initial; counts towards "3 av 17 varer". On "Fjern handlede" it is not offered to the matlager and not removed — it becomes an ordinary vare again for the next trip
- **"Legg i matlageret?" after "Fjern handlede":** the bought varer, all ticked, each with a suggested oppbevaring — where that butikkvare was put last time, otherwise from the avdeling (Frys → fryser; Meieri, Kjøtt og fisk → kjøleskap; everything else → kjøkkenskap). Untick what isn't kept (bananas eaten right away); "Hopp over" is always an option
- **"Vi har laget dette"** on a måltid (ukesmeny) and on an oppskrift: lists only the ingredienser that are in the matlager, each "Brukt opp" or "Ligger igjen" (amount editable). Suggests "Brukt opp" when the oppskrift needs the whole amount or more and the units are comparable; otherwise "Ligger igjen", so nothing is removed that the household hasn't seen. With several lagervarer of the same butikkvare, the oldest is suggested as used up
- **Matlager is the fourth tab** on the phone (Oppskrifter · Ukesmeny · Handleliste · Matlager) and under Handleliste in the sidebar — the order follows use: plan, shop, put away
- No ADR: none of these are expensive to change, and they follow existing patterns (butikkvare as the shared key, ADR-006's "show a mismatch, don't change automatically")

### 14a — Har hjemme on the handleliste ✅ Done

**Decisions made:**
- Stored as a `HjemmeMengder` table (one row per amount) rather than on `Kilde`: kilder are the *reasons* a vare is on the list, and a negative "kilde" would have leaked into the kilde lines and the sync
- The backend only stores the amounts; what's left to buy, "all at home" and the − / + range are worked out in `@mealmate/schemas` (where the unit conversion already lives, tested with Vitest). So "Fjern handlede" gets the ids of the "Har hjemme" varer from the app instead of the backend converting units too
- "Har noe" is only offered when the need is one kind of enhet with room for a step below it (steps 50 g/ml, 100 from 1 kg/l, 1 otherwise); "Har alt hjemme" always works
- The "Har hjemme" card is open by default and can be folded; it doesn't count towards "3 av 17 varer handlet"
- Later changed: marking "Har alt hjemme" leaves the vare where it is, crossed out with a "Har hjemme" mark, and "Flytt det dere har hjemme nederst (n)" moves them to the card. Rebecca found the jump confusing while going through the list. Which ones are moved is page state, so on reload all har hjemme varer start in the card. The button sits next to the field (no icon — an arrow down read as "download")
- Also later: the kilde line ("Kyllinggryte (man)") was taken off the row and is only in the details, since the row had too much in too little room

- Har hjemme stored on the vare ("alt" as the amount needed at the time, or an amount) and subtracted when the need is recalculated; backend tests for growing need, måltid changes and "Fjern handlede"
- In the vare's details: "Har alt hjemme" / "Har noe" with − / +; the row shows what's left to buy and "har … hjemme"
- "Har hjemme (n)" card at the bottom with "Trenger likevel"; not counted in "3 av 17 varer handlet"
- "Fjern handlede" removes the har hjemme varer and clears "har noe" on the rest

### 14b — Matlager page ✅ Done

**Decisions made:**
- Putting something in uses the same one-line format as the handleliste ("2 pakker kjøttdeig"); the parsing and "Ny vare" UI were moved into a shared `VarelinjeTolkning` so the two can't drift apart
- The oppbevaring is suggested from the butikkvare's avdeling (the same rule 14e will use) until you pick one
- Best før is shown in amber once it has passed — a small taste of D, since the date is there anyway
- A butikkvare in the matlager can't be deleted (409), and merging butikkvarer moves the lagervarer, so nothing at home disappears silently
- Editing happens in a Sheet; the butikkvare itself can't be changed (put in the right one instead). Moving to another oppbevaring keeps "lagt inn"
- The bottom nav's tabs were narrowed (`min-w-20`) so four fit on a 375 px phone

- `Lagervare` model + migration: butikkvare, oppbevaring, optional mengde + enhet, lagt inn, optional best før
- API to list, add, edit and delete lagervarer; backend tests
- Page grouped by oppbevaring, oldest first within a butikkvare; add with butikkvare autocomplete, oppbevaring, mengde and best før; edit and delete
- Fourth tab in the bottom nav, and in the sidebar

### 14c — The matlager on the handleliste ✅ Done

**Decisions made:**
- The 🏠 line shows on varer that aren't ticked or marked yet; once you've decided (har hjemme or bought), it's no longer news
- The details list each lagervare with its amount, so you can judge yourself when the suggestion can't ("1 pakke" vs 800 g)
- The suggestion is a yellow "forslag" mark on the chip, shown only while nothing is chosen; "Har noe" starts at the matlager's amount (kept within the − / + range)
- The handleliste loads the matlager once (no polling); it's the same household changing both

- "🏠 Har i fryser (2), kjøleskap" on varer that are in the matlager
- Pre-filled suggestion in the vare's details (see decisions)

### 14d — Ikke funnet ✅ Done

**Decisions made:**
- A separate `IkkeFunnet` flag on the vare, never together with `Avkrysset`: marking it unticks the vare, and ticking it (found it after all — tap the row) clears the mark
- "Fjern handlede" keeps ikke funnet varer with their kilder and clears the flag; one is never removed as a "har hjemme" vare, even if the app sends it as one
- Ikke funnet varer hide the "Har dere … hjemme?" choices and the 🏠 line, and count as done in the progress bar (the text still says "varer handlet")

- New state on a vare, set and cleared from the vare's details; its own mark; counted as done in the progress bar
- "Fjern handlede" keeps ikke funnet varer and resets them to ordinary varer

### 14e — "Legg i matlageret?" after "Fjern handlede" ✅ Done

**Decisions made:**
- "Fjern handlede" opens the sheet *before* anything is removed: "Legg inn og fjern (n)" or "Bare fjern fra listen", and closing it (the ✕) cancels. (First built the other way round — removed, then offered — but Rebecca expected the ✕ to leave the list as it was.) With nothing bought it removes straight away
- The suggested oppbevaring is where the newest lagervare of that butikkvare is now; the matlager keeps no history, so something used up is suggested from its avdeling again
- The amount is what was left to buy when it was one kind of enhet; for several kinds ("250 g + 2 ss"), or if the need changed after it was bought, it goes in without an amount
- A separate endpoint takes several lagervarer by butikkvare id, since they're already known

- Sheet with the bought varer (not ikke funnet, not har hjemme), ticked, each with a suggested oppbevaring and the bought amount; "Legg inn" and "Hopp over"

### 14f — "Vi har laget dette" ✅ Done

**Decisions made:**
- On a måltid it replaces the panel's contents (with a back arrow) instead of opening a sheet on top of the måltid sheet; on an oppskrift it's a sheet, at the porsjoner chosen on the page
- The suggestion (`foreslåBruk`, in `@mealmate/schemas` with the other unit logic) goes per lagervare, oldest first: used up only when the dish needed all of it; otherwise "Ligger igjen" with what's left in the lagervare's own enhet ("1 kg" − 400 g → 0,6 kg). Lagervarer without an amount, or in an enhet that can't be compared, are left as they are
- One `POST /api/lagervarer/brukt` in a transaction rather than a delete/put per lagervare, so it can't half-succeed; only the amount changes, never the enhet
- The måltid's oppskrifter are fetched by a `queryFn` making one request each, rather than a new backend endpoint

- On a måltid in the ukesmeny and on an oppskrift; lists the matching lagervarer with "Brukt opp" / "Ligger igjen" and an editable amount

**Done when:** before shopping you mark what you already have so the handleliste is what you actually buy (helped by the matlager's suggestions), after shopping you put the varer in the matlager with a couple of taps, and after cooking you mark what was used up.

**Later (not in step 14):** C — oppskrifter you can make from what's in the matlager; D — "spis snart", using best før where it exists and "lenge i fryseren" from lagt inn otherwise.

---

## Step 15 — Måltidstyper, laget and bilder on oppskrifter

> **Planned 2026-12-05.** See CONTEXT.md for måltidstype, laget and bilde.

Three things for the oppskrift list: find oppskrifter by the kind of meal they suit, see which ones you've never made, and add photos.

**Decisions made:**
- **One list of måltidstyper for oppskrifter and the ukesmeny,** with **Snack** added: Frokost, Lunsj, Middag, Kvelds, Snack. The ukesmeny gets a fifth row for snack. One list means the ukesmeny can later suggest oppskrifter that suit the måltid. An oppskrift can suit several ("Havregrøt": frokost, lunsj, kvelds), or none
- Måltidstyper are a separate thing from kategorier, with their own filter row on the oppskrift list
- **Laget:** new oppskrifter are "aldri laget før". "Vi har laget dette" (step 14f) marks the oppskrift(er) as laget automatically, and it can also be set or unset by hand on the oppskrift. The list can be filtered on "Aldri laget før" / "Laget"
- **Bilder are stored in the database** (Postgres), made smaller in the browser before upload (a few hundred kB each). No new service to set up on Railway, and they're in the backup. Fine for two users and a few hundred oppskrifter
- **Several bilder per oppskrift,** in an order you choose; the first one replaces the colour block on the card and at the top of the oppskrift

### 15a — Måltidstyper ✅ Done

**Decisions made:**
- Snack goes last in the enum: `Måltid.Måltidstype` is stored as a number, so inserting it earlier would have shifted existing måltider. The oppskrift's list is stored by name (`text[]`) instead, so it doesn't have that problem
- "Kvelds" keeps its name (it's what the ukesmeny already says)
- The list filter is a second chip row above the kategorier, one choice per row ("Alle måltider" / "Alle kategorier"); the form calls it "Passer til"
- The ukesmeny doesn't use the oppskrift's måltidstyper yet (sorting suggestions in the måltid panel is a small later step)

- Snack added to `Måltidstype`, so the ukesmeny gets a fifth row
- Oppskrifter get a list of måltidstyper, chosen with chips in the form
- Filter row on the oppskrift list ("Alle", Frokost … Snack), combined with the kategori filter and search

### 15b — Laget / aldri laget før ✅ Done

**Decisions made:**
- One endpoint, `POST /api/oppskrifter/laget` with a list of ids, used both by hand (one oppskrift) and by "Vi har laget dette" (all the måltid's oppskrifter)
- "Vi har laget dette" always marks laget: the button became "Oppdater matlageret og merk som laget", and when nothing from the matlager was used it offers just "Merk som laget". The matlager is updated first, then laget
- Laget isn't shown anywhere — not on the cards, not on the oppskrift — only used by the filter. Set by hand with "Merk som laget" / "Merk som aldri laget før" in the oppskrift's "⋯" sheet. (First built as a pill in the hero and a mark on the cards; Rebecca found the filter enough)
- The filter is in the same row as the måltidstyper, after a divider; tapping the chosen one again clears it
- **Kategorier are no longer shown on the oppskrift list or the oppskrift** (and not filtered on): Rebecca will use them for how a måltid is prepared ("Mealprep", "Fra fryseren", "Ingredienser kuttet opp"), which belongs in the ukesmeny. They're still chosen in the form, with a line explaining that. The colour block on cards and the hero still uses the first kategori's colour until bilder (15c) replace it

- A flag on the oppskrift, set by "Vi har laget dette" and by hand on the oppskrift's page
- Filter on the oppskrift list

### 15c — Bilder ✅ Done

**Decisions made:**
- A separate `OppskriftBilder` table (bytea), and the oppskrift endpoints only return ids — the list never loads photos, it just gets the first id
- `GET /api/bilder/{id}` needs no login, because an `<img>` can't send the JWT; the random id keeps it private, and it's cached for a year since a stored photo never changes. Uploading, moving and deleting need a login
- Made smaller in the browser (1600 px, JPEG 0.82) before upload; the backend still refuses more than 5 MB, other types than JPEG/PNG/WebP, and more than 10 per oppskrift. nginx's upload limit raised to 6 MB
- Managed from the oppskrift's "⋯" menu, not the form: changes are saved straight away and a new oppskrift needs to exist first. The form is unchanged
- The first bilde fills the hero (darkened at the bottom for the title) and the card; with several, thumbnails under the hero open a full-screen view

- Upload several, change their order, delete; resized in the browser
- The first one on the card and at the top of the oppskrift; the rest in the oppskrift

### 15d — Kategorier on måltider instead of oppskrifter ✅ Done

Rebecca's wish after 15c: kategorier say how a måltid is made ("Mealprep", "Fra fryseren", "Ingredienser kuttet opp"), so she can see in the ukesmeny how the week is prepared. That belongs to the måltid (Havregrøt is mealprep one Monday, not every time), not the oppskrift.

**Decisions made:**
- `Måltid.Kategorier` (many-to-many, several allowed), and `Oppskrift.Kategorier` removed. The migration gives each måltid the kategorier its oppskrifter had before dropping the old table, so the ukesmeny keeps its colours; tested in `MigreringTests`
- A måltid's colour is its first kategori by name (not by the order they were picked, so it doesn't jump). A måltid without one is faint, also when it has oppskrifter
- Chosen with chips in the måltid panel; disabled until the måltid has an oppskrift or a notat (kategorier alone don't keep a måltid). `kategoriIder` left out of the save keeps them, so the other saves don't need to send them
- The måltid card shows the kategori names first ("Mealprep · 4 porsjoner")
- Oppskrift cards and the hero without a bilde are a plain grey block now — the kategori colours mean something in the ukesmeny and would mislead there
- While in the panel: oppskrifter that suit the måltidstype (15a) are listed first, with their bilde and måltidstyper instead of the kategori
- The test oppskrifter' old kategori names that are måltidstyper ("Middag") become måltidstyper

### 15e — Oppskrifter that make something other than porsjoner ✅ Done

Rebecca's question: how many porsjoner is a brød? With porsjoner = 1, a brød in a måltid for 2 was doubled on the handleliste.

**Decisions made:**
- `Oppskrift.Stykk` (optional, max 30, stored in lower case): "Gir 1 brød". Null means porsjoner, as before, so existing oppskrifter don't change
- In a måltid such an oppskrift doesn't follow the måltid's porsjoner: it has its own **antall** on the `MåltidOppskrift` link ("2 brød"), starting at the oppskrift's own number (null = that). Rebecca asked for the antall right after the first version. The same rule in `HandlelisteService` and `antallIMåltid` (schemas, for "Vi har laget dette"). Oppskrifter in porsjoner still all follow the måltid (per-oppskrift porsjoner is the Delmåltid idea below)
- `SaveMåltidRequest.antall` (oppskriftId → antall) left out keeps the antall, like `kategoriIder`; an oppskrift taken out and put back starts again from its own number. Tested in `UkesmenyTests`
- On the oppskrift the stepper is labelled with the stykk ("Brød") and still scales, so "2 brød" doubles what's added to the handleliste
- The måltid panel hides the porsjoner stepper when every oppskrift in it has a stykk, and gives such an oppskrift a − "2 brød" + on its row; the måltid card shows "2 brød" instead of "2 porsjoner"
- In the form: "Gir *" with the number, "porsjoner / noe annet …", and a text field for what it is. Steg and beskrivelse start one line high and grow with the text; ↑, ↓ and the bin sit side by side

---

## Step 16 — Rediger ukesmenyen ✅ Done

Rebecca's wish: a way to clear the week, or pick måltider to remove, instead of emptying them one by one.

**Decisions made:**
- One "Rediger" mode covers both: tap måltider to tick them, "Velg alle" for the whole week, then "Fjern (n)" (asks first). Not a separate "Tøm uken" button
- Ticks cover the whole week, also on a phone where one day is shown at a time; the bar says how many are ticked
- One request for all of them (`POST /api/ukesmeny/{ukestart}/maltider/fjern`), checked against the week. Like emptying one måltid, their varer leave the handleliste (cascade, then `RyddTommeVarerAsync`), and the confirm says so
- While editing, adding måltider and "Legg uken i handlelisten" are put away, so a tap can't do two things

---

## Future ideas (not planned yet)

- **Delmåltid** — per-oppskrift porsjoner within a måltid (e.g. tirsdag middag: kyllinggryte ×2, ris ×4, salat ×1). Today porsjoner live on the måltid; if that proves too coarse, introduce *Delmåltid* (måltid → delmåltider → oppskrift + porsjoner) and move porsjoner there.

- Server-sent events or WebSockets (SignalR) for real-time handleliste sync — polling (5 s) used until it proves insufficient
- SSR with Next.js
- Meal history / archive of past weeks
- Nutrition info (if you want to go there)
- Sharing recipes as a link
