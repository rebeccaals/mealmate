---
sidebar_position: 5
---

# Codebase Guide

What each file does, in plain language. Updated as new files are added.

> Domain terms (Oppskrift, Måltid, Ukesmeny …) are Norwegian in code — see [ADR-005](../decisions/adr-005-norwegian-domain-terms.md) and `CONTEXT.md` at the repo root for what each term means.

---

## Backend (`backend/`)

The backend is organized so each file has one clear responsibility: controllers handle HTTP logic, DTOs describe data shapes, validators enforce input rules, and models represent database entities. This mirrors the structure you'd typically see in a professional .NET codebase.

### `Program.cs`

The entry point and bootstrap file for the entire backend. This is where the app is configured before it starts.

It does four things in order:

1. **Registers services** — tells ASP.NET what's available for injection. This includes the database (`AppDbContext`), Identity (user/password management), JWT authentication, FluentValidation, Swagger, and CORS (which allows the frontend on port 3000 to talk to the backend on port 5001).
2. **Builds the app** — once all services are registered, `builder.Build()` locks them in.
3. **Migrates and seeds the database** — applies any pending EF Core migrations (`db.Database.MigrateAsync()`), so a fresh or empty database gets its tables automatically, then runs `DataSeeder`, creating Rebecca and Nicolay's accounts if they don't exist yet. Started with `--seed-testoppskrifter` (Development only), it adds `Testoppskrifter` and exits instead of starting the API.
4. **Configures the middleware pipeline** — the order here matters. Every HTTP request passes through: CORS → Authentication → Authorization → Controllers.

You rarely need to touch this file except when adding a new service or changing the pipeline.

---

### `Controllers/UkesmenyController.cs`

Manages the weekly meal plan (ukesmeny):
- `GET /api/ukesmeny?ukestart=YYYY-MM-DD` — returns the ukesmeny for a given week; `ukestart` must be a Monday or returns 400. Each måltid comes with its porsjoner, notat and oppskrifter (id + tittel). Returns an empty list if nothing is planned yet (no DB row created).
- `PUT /api/ukesmeny/{ukestart}/maltider/{dag}/{maltidstype}` — **upsert**: sets the whole måltid for one dag + måltidstype (`{ porsjoner, notat, oppskriftIder }`). Creates the `Ukesmeny` row lazily if needed. If the måltid ends up with no oppskrifter and no notat, it's deleted and the endpoint returns 204. Returns 400 if any oppskriftId doesn't exist.
- `POST /api/ukesmeny/{ukestart}/maltider/fjern` `{ måltidIder }` — "Rediger" → "Fjern": removes several måltider in that week at once (ids from another week or that don't exist are ignored). Their kilder in the handleliste go with them, and varer left with nothing are removed. Returns 204.

There's no separate "add"/"remove" endpoint: the frontend always sends the complete måltid, which keeps the API to one endpoint and makes every save idempotent. Routes use ASCII (`maltider`, `maltidstype`) so URLs aren't percent-encoded (ADR-005).

---

### `Controllers/OppskrifterController.cs`

Full CRUD for oppskrifter, all endpoints requiring a valid JWT:
- `GET /api/oppskrifter` (`GetOppskrifter`) — list all oppskrifter (tittel, beskrivelse, porsjoner/time info, måltidstyper, laget, first bilde — no ingredienser)
- `GET /api/oppskrifter/{id}` (`GetOppskrift`) — full oppskrift including ingredienser and steg
- `POST /api/oppskrifter` (`CreateOppskrift`) — creates an oppskrift; records `OpprettetAvId` from the JWT. Each ingrediens' butikkvare is looked up by name (ignoring case) and created if it doesn't exist (`ToIngredienser`)
- `PUT /api/oppskrifter/{id}` (`UpdateOppskrift`) — full replace; old ingredienser are deleted and recreated from the request
- `POST /api/oppskrifter/laget` `{ oppskriftIder, laget }` (`SettLaget`) — laget / aldri laget før for one or several (a måltid's oppskrifter on "Vi har laget dette"); unknown ids are ignored
- `DELETE /api/oppskrifter/{id}` (`DeleteOppskrift`) — deletes the oppskrift and cascades to its ingredienser. It's also removed from any måltider; måltider left with no oppskrifter and no notat are deleted

The data shapes (DTOs) live in `DTOs/OppskriftDtos.cs`.

---

### `Validators/LoginRequestValidator.cs`

Validates the login request — email must be a valid format, password must not be empty. Also holds `ChangePasswordRequestValidator`: the current password must not be empty, and the new one must have at least 8 characters and differ from the current one.

---

### `Validators/KategoriRequestValidator.cs`

Validates kategori create/update requests — `Navn` must not be empty and must be under 100 characters, and `Farge` (optional) must be one of the palette colours.

---

### `Validators/OppskriftRequestValidator.cs`

Validates oppskrift create/update requests — tittel not empty, porsjoner positive, at least one ingrediens (each with a butikkvare name; mengde > 0 if given; mengde and enhet either both set or both missing; merknad max 200), at least one steg.

FluentValidation validators registered in `Program.cs` via `AddValidatorsFromAssemblyContaining<Program>()` — they run automatically before the controller method is called, returning a 400 if validation fails.

---

### `Validators/SaveMåltidRequestValidator.cs`

Validates a måltid save — porsjoner between 1 and 50, notat at most 200 characters, `OppskriftIder` present (may be empty), each antall between 1 and 50.

### `Validators/FjernMåltiderRequestValidator.cs`

Validates "Fjern" in the ukesmeny: at least one måltid id, and at most 35 (a full week).

---

### `Validators/ButikkvareRequestValidators.cs`

Two small validators for the butikkvarer API: bulk create (at least one name, each max 100 characters, valid avdeling) and update (name not empty, valid avdeling).

---

### `DTOs/UkesmenyDtos.cs`

Data shapes for the ukesmeny API: `UkesmenyDto` (the full week with its måltider), `MåltidDto` (dag, måltidstype, porsjoner, notat and its oppskrifter), `MåltidOppskriftDto` (id, tittel, the oppskrift's porsjoner and stykk, and `Antall`: how many of its stykk the måltid gets, null for one in porsjoner), and `SaveMåltidRequest` (what the frontend sends to save a måltid; `Antall` per oppskrift left out keeps it).

---

### `DTOs/KategoriDtos.cs`

Data shapes for the kategorier API:
- `KategoriDto` — id, navn and farge; used inside måltider (by `UkesmenyController`).
- `KategoriListeDto` — the same plus `AntallMåltider`; returned by `GET /api/kategorier`, so the frontend can say how many måltider lose the label if a kategori is deleted.
- `KategoriRequest` — what the API accepts: `Navn` and an optional `Farge`. Leaving `Farge` out means "pick the first free colour" when creating and "keep the colour" when updating.

---

### `DTOs/OppskriftDtos.cs`

Data shapes for the oppskrifter API: `OppskriftListDto`, `OppskriftDetailDto`, `IngrediensDto`, `OppskriftRequest`, and `IngrediensRequestItem`. The list and detail DTOs are different shapes — the list omits ingredienser to keep the response light. Both carry `Måltidstyper` and `Laget`; `LagetRequest` sets laget for several oppskrifter at once. `Måltidstyper` in the request it's optional (missing = none), and the controller stores each once in the fixed order.

`IngrediensRequestItem` names the butikkvare by **name** (`ButikkvareNavn`) rather than id, plus an `Avdeling` that's only used if that butikkvare has to be created. `IngrediensDto` returns the butikkvare's name and avdeling alongside mengde, enhet and merknad.

---

### `DTOs/ButikkvareDtos.cs`

Data shapes for the butikkvarer API: `ButikkvareDto` (incl. `AntallOppskrifter` — how many oppskrifter use it), `CreateButikkvarerRequest` (several names + one avdeling), `UpdateButikkvareRequest` and `SlåSammenRequest` (which butikkvare to merge into).

---

### `Controllers/KategorierController.cs`

Full CRUD for kategorier, all endpoints requiring a valid JWT:
- `GET /api/kategorier` — all kategorier sorted alphabetically, with farge and how many måltider use each
- `POST /api/kategorier` — creates a kategori. Without a `Farge` it gets the first colour no other kategori uses; returns 409 Conflict if there are already five kategorier or the chosen colour is taken
- `PUT /api/kategorier/{id}` — renames and/or changes colour; 409 if the new colour belongs to another kategori, 404 if not found
- `DELETE /api/kategorier/{id}` — deletes a kategori. If måltider use it, they just lose the label (the måltider themselves are kept); the frontend asks for confirmation first

---

### `Controllers/ButikkvarerController.cs`

The butikkvare register:
- `GET /api/butikkvarer` — all butikkvarer, alphabetically, with how many oppskrifter use each
- `POST /api/butikkvarer` — bulk create from a list of names; names that already exist (ignoring case) are skipped
- `PUT /api/butikkvarer/{id}` — rename and/or change avdeling; 409 if another butikkvare already has the name
- `DELETE /api/butikkvarer/{id}` — 409 if any oppskrift uses it, or it's in the matlager
- `POST /api/butikkvarer/{id}/sla-sammen` — merge a duplicate into another: moves every ingrediens and lagervare over, then deletes the duplicate

---

### `Controllers/HandlelisteController.cs`

The one shared handleliste (ADR-006). Every endpoint returns the **whole list**, so the frontend just replaces its copy:
- `GET /api/handleliste` — all varer with their kilder (described ready to show: dag, måltidstype, ukestart, oppskrift tittel, who added it) and the avdeling order
- `POST /api/handleliste/maltider` `{ måltidIder }` — add måltider (whole week / chosen days / one måltid); ones already added are skipped
- `DELETE /api/handleliste/maltider/{id}` — take a måltid out of the list
- `POST /api/handleliste/oppskrift` `{ oppskriftId, porsjoner }` — one-off top-up from an oppskrift
- `POST /api/handleliste/varer` — add a vare by hand (butikkvare by name, created if new)
- `PATCH /api/handleliste/varer/{id}` `{ avkrysset, kjøptMengde }` — check/uncheck; records who and when. Ticking clears ikke funnet
- `PUT /api/handleliste/varer/{id}/ikke-funnet` `{ ikkeFunnet }` — the other way to tick a vare (sold out, not stocked); marking it unticks it
- `DELETE /api/handleliste/varer/{id}` — remove a vare
- `PUT /api/handleliste/varer/{id}/har-hjemme` `{ mengder }` — what the household has at home of the vare (empty list = "Trenger likevel")
- `POST /api/handleliste/fjern-avkryssede` `{ hjemmeIder }` — "Fjern handlede": the avkryssede varer and the ones the app shows in "Har hjemme", and clears har hjemme on the rest
- `PUT /api/handleliste/avdelingsrekkefolge` — the order of avdelinger (set by dragging on the Butikkvarer page or with the arrows on the handleliste)

A måltid kilde is summed over the whole måltid, so it has no oppskrift of its own. `OppskrifterIMåltidet` fills in the oppskrift tittel anyway: the oppskrift(er) in that måltid that use the vare's butikkvare, e.g. "Kyllinggryte" or "Kyllinggryte, Ris".

---

### `Controllers/BilderController.cs`

Bilder on oppskrifter, stored in the database (`OppskriftBilde`):
- `GET /api/bilder/{id}` — the photo itself. **No login** (`[AllowAnonymous]`): an `<img>` can't send the JWT, so the random id is what keeps it private. A stored photo never changes, so it's cached for a year
- `POST /api/oppskrifter/{id}/bilder` (multipart, field `fil`) — adds one at the end. JPEG, PNG or WebP, at most 5 MB and 10 per oppskrift (the app makes them much smaller first)
- `DELETE /api/oppskrifter/{id}/bilder/{bildeId}`
- `PUT /api/oppskrifter/{id}/bilder/rekkefolge` `{ bildeIder }` — the new order (first = on the card)

All but `GET` return the oppskrift's bilde ids in order. The oppskrift endpoints never load the photos themselves: the list gives `Forsidebilde` (the first id) and the detail `Bilder` (all ids).

### `Controllers/LagervarerController.cs`

The household's one shared matlager. Like the handleliste, every endpoint returns the **whole list** (sorted by name, the same butikkvare's lagervarer oldest first):
- `GET /api/lagervarer`
- `POST /api/lagervarer` `{ butikkvareNavn, avdeling, oppbevaring, mengde, enhet, bestFør }` — put something in. The butikkvare is found by name or created in `avdeling`, like on the handleliste. Always a new lagervare, even if the same butikkvare is already in the same oppbevaring
- `POST /api/lagervarer/fra-handlelisten` `{ lagervarer: [{ butikkvareId, oppbevaring, mengde, enhet }] }` — "Legg i matlageret?" after shopping; butikkvarer deleted meanwhile are skipped
- `PUT /api/lagervarer/{id}` `{ oppbevaring, mengde, enhet, bestFør }` — move it or change amount/best før; `LagtInn` is kept
- `POST /api/lagervarer/brukt` `{ bruktOpp: [id], igjen: [{ id, mengde }] }` — "Vi har laget dette": removes what was used up and sets what's left of the rest (in the lagervare's own enhet; lagervarer without an enhet keep their amount), in one transaction
- `DELETE /api/lagervarer/{id}` — "Brukt opp"

### `DTOs/LagervareDtos.cs` and `Validators/LagervareRequestValidators.cs`

`LagervareDto` (with the butikkvare's name and avdeling), `LeggInnLagervareRequest`, `EndreLagervareRequest` and `BrukLagervarerRequest`. The validators check that a lagervare isn't both used up and left, and check the name, a valid oppbevaring, and that mengde and enhet are either both set or both missing.

---

### `Services/HandlelisteService.cs`

The logic that keeps the handleliste in step with the ukesmeny. `SynkMåltiderAsync` recalculates a måltid's kilder from its oppskrifter scaled to its porsjoner (an oppskrift with a `Stykk` at the måltid's antall of it instead, "2 brød") — it's called whenever a måltid is saved and whenever an oppskrift used in a måltid is edited or deleted. Also: add/remove måltider, add an oppskrift or a manual vare, `SettHarHjemmeAsync`, `SettIkkeFunnetAsync` and `FjernHandledeAsync` (har hjemme lasts one shopping trip; ikke funnet varer stay and become ordinary again), and `RyddTommeVarerAsync`, which removes varer nothing needs any more (except avkryssede ones — those were bought). Registered in `Program.cs` with `AddScoped`, so it shares the request's `AppDbContext`.

---

### `Services/ButikkvareNavn.cs`

The name rules for butikkvarer, shared by both controllers: `Pent` ("  smør  usaltet " → "Smør usaltet", how names are stored) and `Normalisert` (lowercase, what names are compared by). They mirror `normaliserNavn` / `storForbokstav` in `packages/schemas/src/ingrediens.ts`, so the frontend and backend agree on when two names are "the same".

---

### `Controllers/AuthController.cs`

Handles logging in and changing password. Contains:

- **`LoginRequest`** — a simple record with `Email` and `Password`. This is the shape of the JSON the frontend sends.
- **`LoginRequestValidator`** — runs automatically before the login method. Checks that the email is valid format and the password isn't empty. If validation fails, ASP.NET returns a 400 automatically — the controller method never even runs.
- **`AuthController`** with a `POST /api/auth/login` endpoint that:
  1. Looks up the user by email
  2. Checks the password against the stored hash (ASP.NET Identity does this securely)
  3. On failure: returns 401 (deliberately doesn't say *why* — email wrong vs password wrong)
  4. On success: generates a JWT token (7-day expiry) and returns `{ token, user: { id, email, displayName } }`

- **`POST /api/auth/change-password`** (requires login) — takes `{ currentPassword, newPassword }`. Finds the logged-in user from the token and lets ASP.NET Identity's `ChangePasswordAsync` check the current password and the password rules (at least 8 characters). Returns 204 on success, or 400 with a Norwegian message the frontend shows as-is ("Nåværende passord er feil."). Tokens already handed out stay valid until they expire — fine for a household app.

The `GenerateToken` method builds the JWT — it packages the user's identity into a signed blob that the frontend stores and sends with every future request.

---

### `Models/AppUser.cs`

The user model. Extends ASP.NET Core Identity's `IdentityUser`, which already provides `Id`, `Email`, `UserName`, and password hashing. The only addition is `DisplayName` — the friendly name shown in the UI ("Rebecca", "Nicolay").

---

### `Models/Oppskrift.cs`

The core domain model. An oppskrift has:
- Basic info: `Tittel`, `Beskrivelse`, `Porsjoner` (how many it makes), `Stykk` (what it makes when not porsjoner: "brød"; null = porsjoner), `ForberedelsestidMinutter`, `TilberedningstidMinutter`
- A list of `Steg` (stored as `List<string>` — ordered text)
- A list of `Ingredienser` (separate rows in the database, each with navn/mengde/enhet)
- `Bilder` — `OppskriftBilde` rows (rekkefølge, content type and the bytes), deleted with the oppskrift
- `Måltidstyper` — the kinds of meal it suits (several, or none), stored by name in a `text[]` column
- `Laget` — made at least once (false = "aldri laget før")
- `OpprettetAvId` pointing to the `AppUser` who added it (for attribution, not access control), and `Opprettet` (when)

---

### `Models/Ingrediens.cs`

One line in an oppskrift: a `Butikkvare` plus `Mengde`, `Enhet` and `Merknad` (e.g. "2 ss smør, myk"). `Mengde`/`Enhet` are both null for things like "salt og pepper". `Rekkefølge` keeps the order the lines were written in. Always belongs to exactly one oppskrift.

Also defines the `Enhet` enum (g, kg, ml, dl, l, ts, ss, stk, fedd, pakke, boks, klype). `[JsonStringEnumMemberName("ss")]` makes the API send lowercase ("ss") while C# uses `Ss`; the database stores the C# name.

---

### `Models/Butikkvare.cs`

Something you buy, without an amount: `Navn` (unique ignoring case) and `Avdeling` — where in the store it is. Shared by all oppskrifter, and later the handleliste. Also defines the `Avdeling` enum; stored as text in the database.

---

### `Models/Handleliste.cs`

There's no `Handleliste` table — there's only one list, so it *is* all the `Vare` rows:
- **`Vare`** — a butikkvare on the list (at most one per butikkvare). Its amount isn't stored; it's the sum of its kilder. `Avkrysset`, `KjøptMengde` (the amount as shown when checked, e.g. "500 g"), `AvkryssetAv` and `AvkryssetTidspunkt`. `IkkeFunnet` — done with in the store without getting it; never together with `Avkrysset`.
- **`Kilde`** — why the vare is there and how much this reason needs: `Type` (Måltid, Oppskrift or Manuell), the `MåltidId`/`OppskriftId` it came from, `Mengde`/`Enhet`, and who added it. Måltid kilder are deleted with their måltid; oppskrift kilder survive the oppskrift being deleted.
- **`HjemmeMengde`** — har hjemme: an amount of the vare the household already has (`Vare.HarHjemme`, empty = not marked). "Har alt" is stored as the amount needed at the time, one per kind of enhet, so a need that grows comes back with the difference; `Mengde`/`Enhet` both null = "har alt" for kilder without an amount. Not touched when kilder are recalculated. The backend only stores it — what's left to buy is worked out in `packages/schemas/src/handleliste.ts`.
- **`AvdelingPosisjon`** — the household's order of avdelinger.

`Måltid.IHandlelisten` (in `Ukesmeny.cs`) marks a måltid as added; it stays set after "fjern handlede varer" so the same måltid isn't added twice.

---

### `Models/Lagervare.cs`

- **`Lagervare`** — one butikkvare put in one oppbevaring at one time: `Oppbevaring`, optional `Mengde`/`Enhet` (only shown, never calculated with), `LagtInn` (set when it's put in, kept when it's moved) and optional `BestFør` (`DateOnly`). A butikkvare in the matlager can't be deleted (`Restrict`), so nothing at home disappears silently.
- **`Oppbevaring`** — the four fixed places: Kjøleskap, Fryser, Kjøkkenskap, Bod. Stored as text.

---

### `Models/Kategori.cs`

A label on a måltid in the ukesmeny saying how it's made (e.g. "Mealprep", "Fra fryseren", "Ingredienser kuttet opp"). Has a `Navn` and a `Farge`. Måltider and kategorier have a many-to-many relationship. (Until step 15d kategorier were on oppskrifter; the `KategorierPåMåltider` migration gave each måltid the kategorier its oppskrifter had.)

`Farge` is one of eight fixed palette colours (the `KategoriFarge` enum: Grønnteal, Blåteal, Rosa, Blå, Smørgul, Lilla, Sjøglass, Lavendel), stored as text. Each colour belongs to at most one kategori. A household can have at most five kategorier (`Kategori.MaksAntall`), so the colours stay easy to tell apart. The real colour values live in the frontend; the backend only knows the names. `KategoriFarger.FørsteLedige` finds the first unused colour for a new kategori.

---

### `Models/Ukesmeny.cs`

Contains two classes and an enum:

- **`Ukesmeny`** — a week's plan, identified by `Ukestart` (always a Monday). Has a list of `Måltider`.
- **`Måltid`** — one dag + måltidstype, e.g. "tirsdag middag". Has `Porsjoner` (default 2, `StandardPorsjoner`), an optional `Notat` ("Rester", "Spiser ute") and zero or more `Oppskrifter` (many-to-many — tirsdag middag can be kyllinggryte + ris + salat). All its oppskrifter are scaled to the måltid's porsjoner. `Dag` uses .NET's built-in `DayOfWeek`, which is why it's serialized as English day names ("Tuesday").
- **`Måltidstype`** — `Frokost`, `Lunsj`, `Middag`, `Kvelds`, `Snack`. Used by måltider and by oppskrifter. Stored as a number on `Måltid`, so new values must go last.

`AppDbContext` makes dag + måltidstype unique per ukesmeny and names the join table `MåltidOppskrift(MåltidId, OppskriftId, Antall)`. The join is a class (`MåltidOppskrift`), reached both through `Måltid.Oppskrifter` (skip navigation) and `Måltid.MåltidOppskrifter` (for the antall). When saving a måltid, the controller sets `Oppskrifter`, lets EF make the links (`DetectChanges`), then sets the antall on them.

---

### `Data/AppDbContext.cs`

The database context — Entity Framework Core's representation of the database. Every table in the database has a corresponding `DbSet<T>` property here. EF Core uses this to generate SQL queries when your code does things like `db.Oppskrifter.ToListAsync()`.

The `OnModelCreating` method configures the many-to-many join table between måltider and kategorier (`KategoriMåltid`) (EF Core needs to know about this explicitly).

---

### `Data/DataSeeder.cs`

Runs once on startup. Creates Rebecca and Nicolay's accounts if they don't already exist. Safe to run repeatedly — it checks first.

This is how both users got into the database without a registration flow. The passwords come from configuration (`SeedPasswords:Rebecca` / `SeedPasswords:Nicolay`): `Mealmate1` locally via `appsettings.Development.json`, and real passwords from Railway env vars in production. If a password is missing or rejected by Identity's rules, startup fails with a clear error instead of silently skipping the user.

---

### `Data/Testoppskrifter.cs`

Nine realistic test oppskrifter (frokost, lunsj, middag, kvelds) for **local development only**. They're added by a one-off command, not on startup:

```
docker compose run --rm backend --seed-testoppskrifter    # with Docker (build the backend image first)
dotnet run -- --seed-testoppskrifter                      # without Docker, from backend/
```

`Program.cs` sees the flag, runs migrations and user seeding as usual, adds the oppskrifter, prints which ones, and exits instead of starting the API. It refuses to run unless `ASPNETCORE_ENVIRONMENT=Development`. Only oppskrifter whose tittel doesn't exist yet are added, so running it twice does no harm and it never touches your own oppskrifter. Butikkvarer are reused by name. The test data's old kategori names that are måltidstyper ("Middag") become the oppskrift's måltidstyper.

The set is chosen to exercise the handleliste: butikkvarer shared between oppskrifter (løk, hvitløk, kjøttdeig, smør, melk, egg), units that convert (g/kg, dl/ml) and ones that don't (fedd, boks, pakke), ingredienser without an amount, merknader, and most avdelinger.

---

### `appsettings.json` / `appsettings.Development.json`

Configuration files. `appsettings.json` holds only settings that are safe everywhere (JWT issuer/audience, logging). Secrets and local-only values — the local connection string, a dev JWT key, and the dev seed passwords — live in `appsettings.Development.json`, which is only loaded when `ASPNETCORE_ENVIRONMENT=Development`. In production these come from environment variables (e.g. `Jwt__Key`; the double underscore means "nested key", so it maps to `Jwt:Key`). If `Jwt:Key` is missing, the backend refuses to start rather than falling back to a known key.

---

### `Dockerfile` (backend)

Builds the backend in two stages: the .NET SDK image compiles and publishes the app, then only the published output is copied into the much smaller ASP.NET runtime image. Sets `ASPNETCORE_URLS=http://+:5001` so it listens on port 5001 on all network interfaces (including IPv6, which Railway's private network uses).

---

### `Migrations/`

Auto-generated files created by the `dotnet ef migrations add` command. You never edit these by hand. Each migration file describes exactly what SQL to run to update the database schema.

Usually you never edit these by hand — but a generated migration can lose data when it restructures tables. `MaltidMedFlereOppskrifter` was edited on purpose: it copies each måltid's old single `OppskriftId` into the new `MåltidOppskrift` table *before* dropping the column, and gives existing måltider 2 porsjoner instead of 0. `Butikkvarer` was edited the same way: it creates one butikkvare per distinct ingredient name, links every ingrediens to it, translates free-text units ("gram", "båter") to the fixed enheter (unknown ones become stk with the original text as merknad), and adds a case-insensitive unique index with raw SQL. `KategoriFarge` adds the `Farge` column and gives existing kategorier a colour with SQL: Hverdagsmiddag, Vegetar, Rask, Helg and Frokost get the colours chosen in the redesign, others get the remaining colours alphabetically (and Grønnteal once all eight are used). `HarHjemme` only adds the `HjemmeMengder` table, and `Matlager` the `Lagervarer` table. Always read the generated migration when EF warns "may result in the loss of data".

`AppDbContextModelSnapshot.cs` is a snapshot of the current schema — EF Core uses it to figure out what's changed since the last migration.

---

## Backend tests (`backend.Tests/`)

xUnit tests, run with `dotnet test backend.Tests/` (and in CI). They live next to `backend/` rather than inside it, because the API project compiles every `.cs` file under its own folder.

### `PostgresFixture.cs`

Starts one real Postgres 17 in Docker with [Testcontainers](https://dotnet.testcontainers.org/) for the whole run and applies the app's migrations, so the tests run against the same database and schema as the app (an in-memory database wouldn't support `ExecuteDeleteAsync` or the Postgres column types). `TømAsync` empties every table before each test. `NyDb()` gives a fresh `AppDbContext`, so each step in a test behaves like a separate request.

### `HandlelisteServiceTests.cs`

How the handleliste follows the ukesmeny (ADR-006): amounts scaled to the måltid's porsjoner, the same vare + enhet summed into one kilde, different enheter kept apart, adding a måltid twice doesn't double, changed porsjoner update the amount, avkryssede varer keep their state and `KjøptMengde`, removing a måltid keeps avkryssede and manual ones, the week isn't added again after "Fjern handlede", "Legg til på nytt" brings deleted varer back without doubling the rest, har hjemme is replaced on a new marking and survives a måltid changing, and "Fjern handlede" removes avkryssede and har hjemme varer and clears har hjemme on the rest. "Kryss av" and "Fjern handlede" are done straight on the database, the way the controller does them.

### `LagervarerTests.cs`

The matlager, calling `LagervarerController` directly: a new butikkvare is created in the chosen avdeling, an existing one is reused whatever the case, the same vare in the same oppbevaring becomes two lagervarer (oldest first), editing keeps `LagtInn`, "Brukt opp" removes it, a butikkvare in the matlager can't be deleted, merging butikkvarer moves its lagervarer, adding several from the handleliste skips butikkvarer that no longer exist, and "Vi har laget dette" removes what was used up and sets what's left (leaving lagervarer without an enhet alone).


### `BilderTests.cs`

Bilder on oppskrifter: uploads keep their order and the first is the list's `Forsidebilde`, a new order changes it, fetching returns the bytes and type, deleting one and deleting the oppskrift remove them, and other file types are refused.

### `MigreringTests.cs`

Migrations that move data, run on a database of their own (`pg.NyDb(navn)`): migrate to just before, put data in the old way with SQL, migrate on and check. Covers `KategorierPåMåltider` (each måltid gets the kategorier its oppskrifter had).

### `OppskrifterTests.cs`

Laget on oppskrifter: a new oppskrift is "aldri laget før", and `SettLaget` marks several at once, unmarks one again, and ignores ids that don't exist.

### `UkesmenyTests.cs`

Antall per oppskrift in a måltid, through `UkesmenyController.SaveMåltid`: an oppskrift that makes "brød" starts at its own number, takes a new antall, keeps it when a save leaves it out, and starts over when taken out and put back; one in porsjoner never gets an antall. On the handleliste, 2 brød × 500 g plus the taco at the måltid's porsjoner. Also `FjernMåltider`: removes the chosen måltider (ignoring an unknown id), removes nothing when the ukestart is another week, and the handleliste keeps only the varer the remaining måltid needs.
---

## Frontend (`frontend/src/`)

### `main.tsx`

The true entry point of the React app. It finds the `<div id="root">` in `index.html` and mounts the app into it. It wraps everything in three providers:
- `<StrictMode>` — React development helper that surfaces subtle bugs
- `<Provider store={store}>` — makes Redux state available everywhere
- `<BrowserRouter>` — enables URL-based routing

---

### `App.tsx`

Defines the app's route structure. Two key things:

- **`ProtectedRoute`** — a wrapper that checks if a token exists in Redux state. If not, redirects to `/login`. Every authenticated page is wrapped in this.
- **Routes** — `/login` is public. Everything under `/` requires authentication and renders inside `Layout`. The root `/` redirects straight to `/oppskrifter`. Routes are Norwegian: `/oppskrifter`, `/oppskrifter/ny`, `/oppskrifter/:id`, `/oppskrifter/:id/rediger`, `/ukesmeny`, `/handleliste`.

---

### `index.css`

Global styles and the app's **design tokens** — the one place colours, fonts and corner radius are defined. Components use the tokens through Tailwind classes (`bg-primary`, `text-muted-foreground`, …), so changing a colour here changes it everywhere.

The app has a single dark theme called **Natt**:
- **Background:** a navy gradient (`--natt-gradient`, from `#1B1E48` to `#4C7FB3`) set on `body`. `bg-toppfelt` is the solid navy used for the top band on each page, `bg-panel` for sheets and side panels.
- **Primary (`bg-primary`):** light blue `#D3DCF5` with navy text — used for main buttons, the active tab and checked boxes.
- **Cards and inputs:** translucent white (`bg-card`, `border-border`), so the gradient shows through.
- **Muted text (`text-muted-foreground`):** `#B9C0E6`.
- **Kategori colours:** eight fixed pairs (`bg-kategori-gronnteal` + `text-kategori-gronnteal-foreground`, and likewise `blateal`, `rosa`, `bla`, `gul`, `lilla`, `sjoglass`, `lavendel`). A kategori picks one of them. Every pair has readable contrast.
- **Fonts:** `font-sans` is DM Sans, `font-display` is Bricolage Grotesque (used automatically for `h1`–`h3`). Both are loaded from Google Fonts in `index.html`.

Because there is only a dark theme, `dark:` variants always apply. The `safe-area-bottom` utility keeps the bottom nav above the iPhone home indicator.

---

### `app/store.ts`

Configures the Redux store — the single place where all shared state lives. Currently registers two slices:
- `auth` — authentication state (from `authSlice`)
- `api` — RTK Query's cache (from `baseApi`)

Also exports `RootState` and `AppDispatch` types, used throughout the app to keep TypeScript happy.

---

### `app/hooks.ts`

Two typed wrappers around Redux's `useSelector` and `useDispatch`. Using `useAppSelector` and `useAppDispatch` instead of the raw versions gives you autocomplete and type safety throughout the app without having to specify types at every call site.

---

### `features/api/baseApi.ts`

The foundation for all API calls in the app. Creates an RTK Query API with:
- `baseUrl: '/api'` — all requests go to `/api/...`, which Vite proxies to the backend in development
- `prepareHeaders` — attaches the JWT token to every request automatically if one exists in state
- `tagTypes` — the list of cache tags RTK Query uses to know when to refetch data (e.g. when you add an oppskrift, the `Oppskrift` tag is invalidated and the list refetches). Tags: `Oppskrift`, `Kategori`, `Ukesmeny`, `Butikkvare`, `Handleliste`
- `baseQueryWithReauth` — a wrapper around the base query that catches 401 responses, dispatches `logout()`, and redirects to `/login`. This is also where a refresh-token flow would plug in later.

Individual feature APIs (like `authApi`, `oppskrifterApi`) are injected into this base.

---

### `features/auth/authSlice.ts`

Manages authentication state in Redux. Stores the JWT token and the current user object (`id`, `email`, `displayName`).

- On page load, reads both the token and user from `localStorage` so you stay logged in after a refresh
- `setCredentials` — called after a successful login; saves both token and user to state and `localStorage`
- `logout` — clears both from state and `localStorage`

---

### `components/ui/` — shared building blocks

Small components that every page builds on, so a button or text field looks the same everywhere and a style change happens in one place. They take the normal HTML props (`onClick`, `disabled`, `aria-label`, react-hook-form's `register()` …) plus a few of their own, and `className` to add extra classes for one spot.

- **`variants.ts`** — the class recipes, made with `class-variance-authority`: `buttonVariants`, `cardVariants` and `fieldClass`. They live in their own file so other elements can borrow the look, e.g. a react-router `<Link className={buttonVariants({ variant: 'primary' })}>` that looks like a button.
- **`Button.tsx`** — `variant`: `primary` (light blue, the main action on a page), `secondary` (default), `ghost` (no background until hovered) and `destructive` (soft pink text for delete). `size`: `md`, `lg` and `icon` (square; always give it an `aria-label`). Every size is at least 44 px tall so it's easy to hit with a thumb. Defaults to `type="button"` so it never submits a form by accident.
- **`Input.tsx`** — `Input`, `Textarea` and `Select` with the same rounded, translucent look, and `SearchInput` with a magnifying glass in front.
- **`Chip.tsx`** — `Chip` is a round filter button (`selected` makes it light blue and sets `aria-pressed`). `Tag` is a small label that can't be clicked, optionally in a kategori colour (`farge="rosa"`).
- **`Card.tsx`** — a translucent box. For a clickable card, put `cardVariants({ interactive: true })` on the link or button instead.
- **`Checkbox.tsx`** — the square tick box in handleliste and ingredient rows. It's only the picture: the whole row is what you tap, so the row gets `role="checkbox"` and `aria-checked`.
- **`Input.tsx`** — `Select` has its own arrow (the `select-pil` utility in `index.css`) with as much room on the right as the text has on the left; the browser's own arrow sat tight against the edge. Make one narrower with `pl-3 pr-9`, not `px-…`. `Textarea voks` starts one line high (as tall as an `Input`, with corners as round: 24 px) and grows with the text instead of scrolling — also when the form fills it in, since it measures after every render.
- **`Sheet.tsx`** — a panel over the page: slides up from the bottom on a phone, sits on the right on a wider screen. Closes on ✕, on a tap on the dark backdrop, or on Escape, and stops the page behind from scrolling while open. The bottom padding is `max(1.75rem, safe area)` (the `safe-area-bottom` utility used to replace it with 0 on a computer, leaving buttons against the edge). With `midtstilt` it's a dialog in the middle of the screen on a wide screen instead, with a light border, a shadow and a darker backdrop so its edge stands out (used for "Vi har laget dette" and "Legg i matlageret?"); on a phone it's still a bottom sheet.
- **`Skeleton.tsx`** — pulsing grey placeholders shown while data loads. `SkeletonList` is a column of them and tells screen readers "Laster". Replaces the old "Laster…" text.

---

### `components/layout/Layout.tsx`

The app shell that wraps all authenticated pages. It looks different on a phone and on a wider screen (Tailwind's `md` breakpoint, 768 px):

**Phone**
- A navy **top bar** with the "mealmate" wordmark and a **"⋯" button**. The button opens a menu (a `Sheet`) with Kategorier, Butikkvarer, Konto and Logg ut — the things you rarely need (listed once in `INNSTILLINGER`).
- A **`<main>`** area where the current page renders (via `<Outlet />`). It has extra padding at the bottom so nothing hides behind the bottom nav.
- A **bottom nav** fixed to the bottom of the screen with Oppskrifter, Ukesmeny, Handleliste and Matlager. The active page gets a light blue pill behind its icon. `safe-area-bottom` keeps it above the iPhone home indicator.

**Wider screens**
- A **sidebar** on the left instead of the top bar and bottom nav: the wordmark, the four main pages, and Kategorier, Butikkvarer, Konto + Logg ut at the bottom. It stays put while the page scrolls.
- The page content is centred with a maximum width (`max-w-6xl`) so lines don't get too long on a big screen. Narrower pages (handleliste, matlager, kategorier …) set their own `md:max-w-…` but keep to its left edge (no `mx-auto`), so every page starts the same distance from the sidebar as Oppskrifter and Ukesmeny, which fill it.

The four main pages are listed once in `HOVEDSIDER` and used by both navs, so adding a page is a one-line change.

---

### `components/layout/PageHeader.tsx`

The top of a page: a big title, optional buttons on the right (`actions`) and optional content underneath (`children`, e.g. a search field). On a phone it's a navy band with rounded bottom corners that continues seamlessly from the top bar — it uses negative margins to cancel `<main>`'s padding so it reaches the screen edges. On wider screens it's just the title on the gradient, because the sidebar already frames the page.

---

### `features/handleliste/handlelisteApi.ts`

RTK Query endpoints for the handleliste. Since every mutation returns the whole list, `oppdaterCache` writes the answer straight into the `getHandleliste` cache instead of refetching. Checking a vare is *optimistic*: the tick appears immediately and is rolled back if the request fails. Adding/removing måltider also invalidates `Ukesmeny` (their 🛒 mark changes); saving a måltid, editing an oppskrift and changing butikkvarer invalidate `Handleliste`.

---

### `features/ukesmeny/ukesmenyApi.ts`

RTK Query endpoints for the ukesmeny: `useGetUkesmenyQuery` (fetch a week's måltider) `useSaveMåltidMutation` (save a whole måltid — porsjoner, notat and oppskrifter; returns `null` if the måltid became empty and was removed) and `useFjernMåltiderMutation` (remove several at once; also refreshes the handleliste and kategorier). All use the `Ukesmeny` cache tag, so the grid refetches after every save.

---

### `pages/UkesmenyPage.tsx`

The weekly meal planner. It shows the week differently on a phone and on a wide screen; both share the same data and the same two sheets.

**Top (`PageHeader`):** "Ukesmeny" with prev/next week buttons. On a phone it holds the `Fargestripe` (the week at a glance); on a wide screen the week label, "Legg uken i handlelisten" and the colour legend. The count ("7 måltider planlagt") sits under the week grid.

**Phone — one day at a time**
- A row of seven day buttons (Ma 23 … Sø 29). The chosen day is light blue, today has a light blue outline. It opens on today.
- The chosen day's planned måltider as `MåltidKort`s, always in the order Frokost, Lunsj, Middag, Kvelds, Snack (`MÅLTIDSTYPER`), all the same size. Empty måltider aren't shown; a day with nothing says "Ingenting planlagt ennå".
- **"+ Måltid"** first opens a sheet asking which måltidstype (each showing what's planned already), then the måltid sheet.
- **"Legg uken i handlelisten"**, plus "Bare tirsdag" when the chosen day has måltider that aren't added yet.

**Wide screen — the whole week:** seven columns, each with all five måltider. Filled ones are compact `MåltidKort`s; empty ones are dashed buttons with the måltidstype and "+ Legg til" at the top. Today's column is highlighted. The grid scrolls sideways if the window is too narrow.

**Rediger:** a "Rediger" button in the header (greyed out when the week is empty) turns tapping a måltid into ticking it: each card gets a round tick box in the corner and a light blue outline when ticked. A bar under the header says how many are ticked in the week (also on days not shown on a phone), with "Velg alle" / "Fjern markeringen" and "Fjern (n)", which asks first and then removes them, their varer in the handleliste too. While editing, "+ Måltid", the empty slots and "Legg uken i handlelisten" are put away; "Ferdig" ends it. Changing week clears the ticks.

**Colours:** a måltid gets the colour of its first kategori (the API sends them sorted by name). A måltid without a kategori is faint.

"Legg uken i handlelisten" (`LeggUkenKnapp`) adds the måltider that have oppskrifter and aren't added yet. When there's nothing to add it says why instead of just greying out: "Uken er i handlelisten" with a tick when everything is already added (plus "Legg til på nytt" — under the status on a phone, on the legend's line on a wide screen — which puts the week back after the varer were deleted by hand — `POST api/handleliste/maltider/pa-nytt` recalculates the måltider's kilder, so nothing still in the list is doubled), or a disabled button with "Ingen oppskrifter å legge til denne uken" when the week only has notater or nothing. The API sends days as English `DayOfWeek` names; `DAGNAVN` maps them to Norwegian. Week and day state is local — navigating away and back resets to this week and today.

---

### `components/ukesmeny/Fargestripe.tsx`

The week at a glance on a phone, inside the page header: for each day a little column of five bars (Frokost at the top, Snack at the bottom). A planned måltid's bar has its first kategori's colour; an empty måltid or one without a kategori is a faint bar. Above it the week ("23.–29. november"); under it "9 måltider planlagt" with an **ⓘ** button that opens a speech bubble listing what each colour means (just the kategorier).

---

### `components/ukesmeny/MåltidKort.tsx`

One planned måltid as a tappable card: a square in the first kategori's colour with the first letter, then one line each: the måltidstype with a cart icon next to it when it's in the handleliste (and an amber warning sign if something already bought no longer matches), the first oppskrift (or the notat in italics), the kategorier as labels in their own colours (`Tag`), "+1 oppskrift", and "4 porsjoner" (or "2 brød" when its only oppskrift makes that, nothing when several do). `kompakt` is a smaller, stacked version for the desktop week grid. `valgt` (only while editing the ukesmeny) adds a round tick box in the corner, filled and with a light blue outline when ticked.

---

### `components/ukesmeny/MåltidPanel.tsx`

The contents of the sheet for editing one måltid (the page wraps it in a `Sheet`, which gives the "Lørdag · Middag" title and the close button — a bottom sheet on a phone, a side panel on a wide screen). There is no save button — every change is saved immediately:
- the chosen oppskrifter in the måltid's colour (its first kategori), each with ✕ to remove and a tap to open the oppskrift
- a − / + stepper for porsjoner, hidden when every oppskrift makes a stykk; such an oppskrift has its own small − "2 brød" + on its row instead (sent as `antall`)
- **Kategori** — a chip per kategori (with its colour) to say how the måltid is made; several can be chosen, the first by name colours it. Disabled until the måltid has an oppskrift or a notat. Links to the Kategorier page when there are none
- a notat field, saved when you leave it or press Enter
- a search field to add oppskrifter (already chosen ones are hidden). Oppskrifter that suit this måltidstype come first; each shows its first bilde (or letter) and its måltidstyper
- "Legg i handlelisten" / "I handlelisten · Fjern fra handlelisten"
- **"Vi har laget dette"** — replaces the panel's contents with `ViHarLagetMåltid` (with a back arrow) instead of opening a sheet on top of the sheet
- "Tøm måltid" to clear everything

Every action sends the whole måltid to `PUT …/maltider/{dag}/{maltidstype}` (built by the `lagre` helper from the current state plus the change). The page gives it a `key` per måltid so its local state (search text, notat being typed) resets when you tap a different måltid.

---

### `features/oppskrifter/oppskrifterApi.ts`

RTK Query endpoints for oppskrifter. Provides hooks for every operation:
- `useGetOppskrifterQuery` — fetches the list (used on OppskrifterPage and UkesmenyPage)
- `useGetOppskriftQuery` — fetches a single oppskrift by ID (used on OppskriftDetailPage and OppskriftForm in edit mode)
- `useSettLagetMutation` — laget / aldri laget før for one or several oppskrifter (`POST /api/oppskrifter/laget`)
- `useLastOppBildeMutation`, `useSlettBildeMutation`, `useEndreBilderekkefølgeMutation` — bilder (the upload sends `FormData`); each refetches the oppskrift and the list
- `useGetOppskrifterMedIderQuery` — several oppskrifter at once (a `queryFn` making one request each), for "Vi har laget dette" on a måltid
- `useCreateOppskriftMutation` — creates an oppskrift
- `useUpdateOppskriftMutation` — updates an oppskrift (full replace)
- `useDeleteOppskriftMutation` — deletes an oppskrift

---

### `features/kategorier/kategorierApi.ts`

RTK Query endpoints for kategorier. Provides four hooks (used by the Kategorier page, the måltid panel and the ukesmeny):
- `useGetKategorierQuery` — fetches all kategorier, sorted alphabetically
- `useCreateKategoriMutation` — creates a new kategori
- `useUpdateKategoriMutation` — renames a kategori and/or changes its colour
- `useDeleteKategoriMutation` — deletes a kategori (måltider that used it just lose the label)

All mutations invalidate the `Kategori` cache tag, so any component using `useGetKategorierQuery` automatically refetches after a change. Renaming, recolouring and deleting also invalidate `Ukesmeny`, since måltider show the kategori's name and colour; saving a måltid invalidates `Kategori` (the counts).

---

### `features/kategorier/useKategoriFarge.ts`

A hook that answers "which colour does this kategori have?". It returns a function: give it a kategori id and you get the palette colour and the Tailwind classes for it (`bg-kategori-… text-kategori-…-foreground`); give it nothing (a måltid with no kategori) and you get a neutral grey.

It looks the colour up in the list of kategorier (each kategori stores its own `farge`), so a colour changed on the Kategorier page shows everywhere at once.

---

### `pages/OppskrifterPage.tsx`

The oppskrift list.
- **Top:** `PageHeader` with the title and a search field ("Hva har du lyst på?") that filters on tittel as you type.
- **Filters:** one row of `FilterKnapp`s (rounded rectangles with a small checkbox that gets a ✓ — they read as tick-as-many-as-you-like, unlike round chips) — one per måltidstype, several at once (none chosen = all; an oppskrift shows if it suits any of the chosen), then after a thin divider "Aldri laget før" and "Laget" (tap the chosen one again to clear). They keep their width whether chosen or not. "Aldri laget før" / "Laget" (only one can be on) have a radio circle with a dot instead of a checkbox (`rund`). They combine with the search. Kategorier belong to måltider (step 15d), so they aren't here. On a phone the row scrolls sideways; on a wide screen it wraps.
- **Cards:** two columns on a phone, as many as fit on a wide screen. Each card shows its first bilde (`forsidebilde`), or else a plain block with the tittel's first letter in big type. Laget isn't shown on the card, then the tittel and "45 min · 4 porsjoner" (or "1 brød", `formatUtbytte`).
- **"Ny oppskrift":** a floating light blue button bottom right on a phone (above the bottom nav), and a normal button next to the title on a wide screen. Both go to `/oppskrifter/ny`.
- Skeleton cards while loading, and separate messages for "no oppskrifter yet" and "nothing matches the search".

Filtering happens in the browser on the list that's already loaded — fine for a household-sized recipe book.

---

### `pages/OppskriftDetailPage.tsx`

Full oppskrift view, built to be used while cooking.
- **Hero:** a plain block (edge to edge on a phone), or the first bilde with a back button, **Rediger** (goes to `/oppskrifter/:id/rediger`), a **"⋯"** button (also holds "Merk som laget"), tittel and beskrivelse. Slett lives behind "⋯" (in a `Sheet`, with a confirmation dialog) so it isn't pressed by accident.
- **Tid and Porsjoner:** two cards (the second labelled with the stykk, "Brød", when the oppskrift makes that), with the labels the same distance from the top and the value in a row of the same height, so "20 min" and the porsjoner number line up (the − / + are 32 px to fit). The porsjoner stepper **scales the ingrediens amounts on the page** and sets how many porsjoner **"Legg i handlelisten"** adds (a one-off top-up, not kept in sync afterwards).
- **Ingredienser:** each row can be ticked off while cooking (crossed out; only remembered while the page is open). The amount sits on the right in muted text — decimal comma via `formatMengde`, "stk" left out, merknad in grey.
- **"Vi har laget dette"** under the ingredienser (with some space above) opens `ViHarLagetOppskrift` in a `Sheet` — in the middle of the screen on a wide screen (`midtstilt`) — at the porsjoner chosen above.
- **Bilder:** the first fills the hero, darkened at the bottom so the white title can be read (without one, the hero is a plain block). With more than one, a row of thumbnails under the hero; tapping one opens `Bildevisning`. Added, moved and deleted in `BilderEditor`, from "⋯".
- **Laget:** not shown on the page; "Merk som laget" / "Merk som aldri laget før" is in the "⋯" sheet (`useSettLagetMutation`). It's only used by the filter on the oppskrift list.
- **Slik gjør du:** numbered steg with light blue number circles.
- On a wide screen, ingredienser and steg sit side by side.

---

### `components/oppskrifter/BilderEditor.tsx`

The oppskrift's bilder in a `Sheet` (from "⋯" → "Legg til bilder" / "Bilder (n)" on the oppskrift): thumbnails two by two, the first marked "På kortet", each with ← / → to move it and a bin to delete it, and "Legg til bilder" (several at once). Each photo is made smaller with `forminsk` and uploaded one at a time ("Laster opp 2 av 3 …"), so they keep the order they were picked in. Every change is saved straight away. Also used in the form when editing (`visHjelpetekst={false}`, three across on a wide screen).

### `components/oppskrifter/NyeBilder.tsx`

Bilder for a new oppskrift in the form, before it exists: the same thumbnails, ← / →, bin and "Legg til bilder" as `BilderEditor`, but the picked files are only kept in the form (previews via object URLs). The form uploads them, made smaller and in order, once the oppskrift is created.

### `components/oppskrifter/Bildevisning.tsx`

One bilde over the whole screen with arrows to the others; closes on ✕, a tap outside it or Escape, and the arrow keys move.

### `components/oppskrifter/OppskriftForm.tsx`

Used for both creating (`/oppskrifter/ny`) and editing (`/oppskrifter/:id/rediger`). Detects its mode from the URL — if there's an `:id` param, it fetches the oppskrift and pre-fills the form.

Key parts:
- Basic fields (tittel, beskrivelse, forberedelse/tilberedning in minutes). Beskrivelse and the steg use `Textarea voks`: one line high, growing with the text
- **Gir** — the number, then "porsjoner" or "noe annet …", which shows a text field for the stykk ("brød"). A hint under it says how a måltid will use it
- **Bilder** — when editing, `BilderEditor` (saved straight away); when creating, `NyeBilder`, uploaded after the oppskrift is saved (the button shows "Laster opp bilde 1 av 3 …"). If an upload fails the oppskrift is still saved and the rest can be added from "⋯".
- **Ingredienser** — one free-text line each (`{ tekst, avdeling }`), rendered by `IngrediensLinje`. Enter inserts a new line below; pasting several lines splits them into rows. When editing, existing ingredienser are turned back into text with `formatIngrediens`. On submit, `tilIngrediensRequest` parses each line and sends the butikkvare by name (the exact stored name if it matched, otherwise capitalised with the chosen avdeling). Blank lines are ignored; a line with only an amount gets an error.
- **Steg** — dynamic list with up/down reorder buttons and remove; stored internally as `{ value }` objects (React Hook Form requires objects for field arrays), transformed to plain strings on submit
- **Passer til** — a chip per måltidstype; pick as many as fit (kept in the fixed order)

Look: a `PageHeader` with "Ny oppskrift" / "Rediger oppskrift" and an "Avbryt" button. Labels wrap their fields (so tapping the label focuses the field). Ingredienser and steg each sit in a `Card`; every steg has a light blue number circle, the text, and to the right ↑, ↓ and the bin side by side, so every steg is the same height with the same gaps. Måltidstyper are `Chip`s, and the big light blue button at the bottom saves. On a wide screen the form is limited to a comfortable reading width.

---

### `components/oppskrifter/IngrediensLinje.tsx`

One ingredient line in the form. You type "2 ss smør, myk" and right below it the app shows what it understood as small `Tag`s: **2** · **ss** · **Smør ✓** (light blue when it's a known butikkvare) · *myk*. If the name doesn't match a butikkvare exactly, it shows "Ny vare: «…»" with an avdeling picker, and "Mente du:" buttons for close matches — tapping one swaps the name but keeps amount, enhet and merknad. Every piece in that row (amount, enhet, vare, the avdeling picker, suggestions) is 36 px high with the same padding (`DEL`), and `Varelinje` on the handleliste and in the matlager does the same. Handles Enter (new line) and multi-line paste (handed back to the form to split into rows).

---

### `pages/KontoPage.tsx`

The logged-in user's page, reached from the "⋯" menu (phone) or the bottom of the sidebar (wide screen). The header shows your name and e-post. Under it, **Endre passord**: current password, new password and the new one again, validated with `ChangePasswordSchema` before anything is sent. It calls `changePassword` from `authApi`; on success the form empties and "Passordet er endret" appears, and a wrong current password shows the backend's message. A "Logg ut" button sits at the bottom.

---

### `pages/KategorierPage.tsx`

Where you set up your own kategorier, reached from the "⋯" menu (phone) or the bottom of the sidebar (wide screen). Each kategori is a card with:
- a **colour square** — tap it to open the eight palette colours; colours another kategori uses are faded and can't be picked
- the **name**, edited in place and saved when you leave the field or press Enter
- a **delete** button. If måltider use the kategori, the confirmation says how many will lose the label; the måltider themselves are kept
- "Brukes av 3 oppskrifter" underneath

At the bottom, "Ny kategori" + "Legg til" creates one with the first free colour (the backend picks it). There can be at most five kategorier (`MAKS_KATEGORIER`); the text under the field says "3 av maks 5 kategorier", and the field is disabled when there are five. Error messages from the backend (409, e.g. "the colour is taken") are shown under the card.

---

### `pages/ButikkvarerPage.tsx`

The butikkvare register, reached from the "⋯" menu (phone) or the bottom of the sidebar (wide screen). The search field sits in the `PageHeader`. Under it, a card with a textarea adds many butikkvarer at once — one per line, all in the chosen avdeling. Then one card per avdeling, in the household's avdeling order — the same order as the handleliste. On a wide screen the cards stack in columns, newspaper style, so there are no gaps.

**Moving avdelinger (drag and drop, with `@dnd-kit`):** each card has a ⋮⋮ handle (`FlyttbarAvdeling`). Drag it onto another card and it takes that card's place; the card you're over gets a light blue outline, and a small copy of the card follows the pointer (`DragOverlay`). The other cards don't shuffle while you drag — the order changes when you drop. Works with mouse, finger (the handle has `touch-none` so the page doesn't scroll instead) and keyboard (Space, arrow keys, Space), with Norwegian screen reader announcements. Dropping saves the new full order with `setAvdelingsrekkefølge` — avdelinger without butikkvarer, which aren't shown, keep their place.

On each row the avdeling can be changed directly (the common job after the migration put everything in "Annet"); the arrow opens rename, "Slå sammen med…" and delete (only when no oppskrift uses it).

---

### `features/butikkvarer/butikkvarerApi.ts`

RTK Query endpoints for butikkvarer: `useGetButikkvarerQuery`, `useCreateButikkvarerMutation` (bulk), `useUpdateButikkvareMutation`, `useDeleteButikkvareMutation`, `useSlåSammenButikkvarerMutation`. Renames and merges also invalidate `Oppskrift`, since butikkvare names are shown inside oppskrifter; saving an oppskrift invalidates `Butikkvare`, since it may have created new ones.

---

### `pages/LoginPage.tsx`

The login form. Uses React Hook Form with Zod validation — the validation rules come from `LoginSchema`, which lives in `packages/schemas/src/auth.ts` and is imported as `@mealmate/schemas` (a local package, not something downloaded from the internet). This means the email and password are validated client-side before anything is sent to the backend.

On submit it calls the `login` mutation from `authApi`. On success it dispatches `setCredentials` (saving token + user to Redux and localStorage) and navigates to `/oppskrifter`. On failure it shows "Feil e-post eller passord" — deliberately vague so you can't tell whether the email or password was wrong.

It sits outside `Layout` (no menus): a big "mealmate" wordmark centred on the gradient, and the form in a `Card` with the shared `Input` and a light blue `Button`. React Hook Form's `register()` can be spread straight onto `Input`, since React 19 passes `ref` through as a normal prop.

---

### `pages/HandlelistePage.tsx`

The handleliste.
- **Top (`PageHeader`):** title, "3 av 17 varer handlet" with a light blue progress bar, "Fjern handlede" (when something is ticked), a button that opens or closes the details of every vare at once (closes them all if any are open, otherwise opens all — which rows are open is kept on the page, not in `VareRad`), and a list icon that opens a `Sheet` for the avdeling order (up/down arrows — set it the way your store is laid out).
- **`LeggTilVare`** under the header, and next to it (under it on a phone) **"Flytt det dere har hjemme nederst (n)"** while there are varer marked "Har alt hjemme" that are still in their avdeling.
- **One card per avdeling** with all its varer (sorted by name), in the household's order, with "3 varer" in the corner. On a wide screen the cards stack in columns, newspaper style (`columns-[20rem]` + `break-inside-avoid`): reading down each column, and cards of different heights leave no gaps.
- A ticked vare stays where it was in its avdeling, crossed out — it doesn't move to a separate card.
- **"Fjern handlede"**: if anything was bought, it first opens **"Legg i matlageret?"** (`LeggIMatlageret` in a `Sheet`, in the middle of the screen on a wide screen, amounts from `kjøptSomMengde`, places from `foreslåOppbevaringFor`) — nothing is removed until you choose there, and closing it cancels. With nothing bought (only har hjemme / ikke funnet varer) it removes straight away.
- **"Har hjemme (n)"** card last (dashed, foldable) with the varer the household has all of at home (`erHeltHjemme`), each with "Trenger likevel". Only the ones that were at home when the page was opened, and the ones moved down with the button, are here (`nederst`, kept in the page's state): a vare marked "Har alt hjemme" now stays where it is, crossed out, so the list doesn't jump while you go through it. They don't count in "3 av 17 varer handlet" (ikke funnet varer do, as done); "Fjern handlede" also shows when there are some, and removes them.

Also loads the matlager once and hands each `VareRad` the lagervarer of its butikkvare. Polls every 5 seconds while open (`pollingInterval`, paused when the tab isn't visible), so you see each other's ticks in the store.

---

### `components/handleliste/VareRad.tsx`

One vare as a row: a square `Checkbox`, the name, and the amount on the right in muted text. Tap anywhere except the arrow to tick it (the current amount is saved as `kjøptMengde`).
- Where it comes from is **not** on the row, to keep it tidy — it's in the details (the arrow). A long 🏠 line is cut off with "…" — the row has `min-w-0` so it can shrink, otherwise the text pushes the amount out of the card.
- **Ikke funnet** varer are faded and crossed out too, with a yellow "Ikke funnet" mark where the initial would be; tapping the row ticks it as bought after all.
- Avkryssede varer are faded and crossed out and show what was bought. Who ticked it is shown as their initial in a small light blue circle before the amount ("Handlet av Rebecca" on hover and for screen readers). If the need has changed since, an amber warning says "Trenger nå …" or "Trengs ikke lenger".
- **Har alt hjemme** varer that haven't been moved down yet are faded and crossed out too, with a light blue "🏠 Har hjemme" mark and the whole need on the right; the details still offer "Har alt hjemme" so it can be undone.
- When some of it is at home ("Har noe"), the amount on the right is what's left to buy; how much is at home is only in the details.
- When the matlager has it (and it isn't ticked or marked yet), a 🏠 line says where: "Har i fryser (2), kjøleskap" (`matlagerHint`).
- The arrow opens the details: **"Har dere … hjemme?"** (`HarHjemmeValg`, not on avkryssede or ikke funnet varer) — first what's in the matlager ("I matlageret: Fryser · 400 g"), then "🏠 Har alt hjemme" and "Har noe". The one the matlager points to gets a yellow "forslag" mark (`matlagerForslag`), and "Har noe" then starts at the matlager's amount; nothing is applied until you tap — the latter with − / + and "→ kjøp 300 g", only when the need is one kind of enhet (`harNoeSkala`); tapping the chosen one again clears it. Then each kilde in full ("Kyllinggryte · Mandag middag (uke 48) — 300 g", `beskrivKilde`), and "Ikke funnet" (or "Angre «ikke funnet»") next to "Fjern fra listen".

---

### `components/handleliste/LeggTilVare.tsx`

The input at the top of the handleliste, with a light blue + button. Same one-line format as ingredienser ("melk", "2 l melk"). Under it, small tags show how the line was read: the amount, a known vare with ✓, or "Ny vare: «…»" with an avdeling dropdown and suggestions of existing varer that start the same way — `VarelinjeTolkning`, shared with the matlager.

---

### `features/butikkvarer/useVarelinje.ts` and `components/butikkvarer/Varelinje.tsx`

One line in the ingrediens format, shared by the handleliste and the matlager so they read lines the same way. `useVarelinje(tekst)` gives the parsed line, the butikkvare it matches (`treff`) and up to four suggestions for a new one. `VarelinjeTolkning` shows that under the field: the amount, the known butikkvare ✓, or "Ny vare" with an avdeling picker and the suggestions to tap. (The hook is in its own file because a component file may only export components, for hot reload.)

---

### `features/matlager/matlagerApi.ts`

RTK Query endpoints for the matlager: `useGetLagervarerQuery`, `useLeggInnLagervareMutation`, `useLeggInnFraHandlelistenMutation`, `useEndreLagervareMutation`, `useFjernLagervareMutation`, `useBrukLagervarerMutation` ("Vi har laget dette"). Like the handleliste, every change writes the returned list straight into the cache. Putting something in invalidates `Butikkvare` (it may have created one); butikkvare renames, merges and deletes invalidate `Lagervare`.

---

### `pages/MatlagerPage.tsx`

What the household has at home: search (once there's anything), `LeggInnLagervare` in a card, then one card per oppbevaring (Kjøleskap, Fryser, Kjøkkenskap, Bod — only those with something in them) in the same newspaper columns as the handleliste. Tapping a lagervare opens `EndreLagervare` in a `Sheet`.

### `components/matlager/LeggInnLagervare.tsx`

One line like on the handleliste ("2 pakker kjøttdeig", "ris") with `VarelinjeTolkning`, then — once something is typed — the oppbevaring as chips and an optional best før date. The oppbevaring is suggested from the butikkvare's avdeling (`foreslåOppbevaring`: frys → fryser, meieri and kjøtt og fisk → kjøleskap, else kjøkkenskap) until you pick one.

### `components/matlager/LeggIMatlageret.tsx`

"Legg i matlageret?" after "Fjern handlede": the bought varer (not ikke funnet, not har hjemme), all ticked, each with its amount and a suggested oppbevaring in a dropdown. Untick what isn't kept; "Legg inn og fjern (n)" puts them in and then removes the handlede varer, "Bare fjern fra listen" only removes, and closing the Sheet cancels — the handleliste is left as it was. The matlager goes first, so if that fails nothing has been removed.

### `components/matlager/LagervareRad.tsx`

One lagervare: name, amount on the right, and under the name how long it's been there ("lagt inn i dag", "siden 3. okt.") and best før — in amber once it has passed.

### `components/matlager/EndreLagervare.tsx`

In the Sheet: move it (oppbevaring chips), amount + enhet, best før, "Lagre" and "Brukt opp" (deletes it). The butikkvare itself can't be changed.

### `components/matlager/ViHarLagetDette.tsx`

"Vi har laget dette" after cooking. `ViHarLagetDette` takes what the dish needed (`Behov`) and lists the lagervarer of those butikkvarer — nothing else from the matlager — each with "Brukt opp" / "Ligger igjen" and, for one left with an enhet, how much is left. It starts from `foreslåBruk` (used up only when the dish needed all of it and the amounts can be compared; oldest first) and changes nothing until "Oppdater matlageret og merk som laget", which sends one `brukLagervarer` and then marks the oppskrift(er) as laget. If none of it is in the matlager it says so and offers just "Merk som laget". `ViHarLagetOppskrift` wraps it for one oppskrift at the chosen porsjoner (OppskriftDetailPage).

### `components/matlager/ViHarLagetMåltid.tsx`

The same for a måltid, shown inside `MåltidPanel` with a back arrow: fetches the måltid's oppskrifter (`useGetOppskrifterMedIderQuery`) and adds up their ingredienser at the måltid's porsjoner (`antallIMåltid`: a "brød" oppskrift at the antall chosen in the måltid). In its own file because the lint rule for hot reload doesn't accept "å" in a named export next to other exports.

### `lib/bilde.ts`

`bildeUrl(id)` (`/api/bilder/{id}`), and `forminsk(fil)`: draws the photo on a canvas at most 1600 px on the longest side and saves it as JPEG (quality 0.82) — a few hundred kB instead of a phone's 3–8 MB — turned the right way up from its EXIF data.

### `lib/matlager.ts`

Date texts for the matlager: `lagtInnTekst`, `formatBestFør` (a "2026-12-10" date read as local time, not UTC midnight) and `erUtløpt`. Also `behovFra(oppskrift, porsjoner)` — an oppskrift's ingredienser scaled to the porsjoner, as the `Behov` "Vi har laget dette" works from.

---

### `lib/dager.ts`

Norwegian day names for .NET's English `DayOfWeek` (`DAGNAVN`), and `ukenummer()` for the ISO week number shown on kilder.

---

### `lib/kategoriFarger.ts`

The Tailwind classes for each kategori colour. The colours themselves are named in `packages/schemas` (`Grønnteal`, `Blåteal`, `Rosa`, `Blå`, `Smørgul`, `Lilla`, `Sjøglass`, `Lavendel` — the same names the backend uses). For each colour this file holds the Norwegian name shown to the user and the Tailwind classes for background + readable text colour. The class names are written out in full on purpose: Tailwind only generates classes it can find as plain text in the code, so building them like `` `bg-kategori-${farge}` `` would not work. The colour values themselves live in `index.css`.

Pages don't use it directly for a kategori — they ask `useKategoriFarge`.

---

### `frontend/public/manifest.webmanifest` and icons

Makes the app installable as a PWA: name, start URL, `display: standalone` (opens without Safari's address bar) and theme colour. The icons are `icon-192.png` / `icon-512.png` (manifest), `apple-touch-icon.png` (180×180, what iOS uses on the home screen) and `favicon.svg` (browser tab). The icon is a steaming bowl: light blue on the Natt gradient, with steam in the kategori colours rosa, smørgul and sjøglass. The PNGs were made from `favicon.svg` (rendered with headless Chrome at 512 px, then scaled down with macOS `sips`) — regenerate them the same way if the SVG changes. `index.html` links them, loads the fonts, sets the navy theme colour (`#1B1E48`) and sets `viewport-fit=cover` so the app can use the whole iPhone screen; the `safe-area-bottom` utility in `index.css` keeps the bottom nav above the home indicator.

---

### `frontend/nginx.conf.template` and `frontend/Dockerfile`

In production (and with `docker compose`) the frontend is served by nginx, not Vite. The Dockerfile builds the React app with pnpm, then copies the result into an nginx image. pnpm is pinned to the same version used locally (`pnpm@10.29.3`) — an unpinned `npm install -g pnpm` once picked up a newer pnpm that refused to install because of an unapproved build script. Packages allowed to run install scripts (currently `esbuild`) are listed under `onlyBuiltDependencies` in `pnpm-workspace.yaml`.

`nginx.conf.template` is a *template*: when the container starts, the nginx image replaces `${PORT}` and `${BACKEND_URL}` with environment variables. Locally they default to port 80 and `http://backend:5001` (the backend's name in docker compose). On Railway, `PORT` is set automatically and `BACKEND_URL` points at the backend's private address. Requests to `/api/` are forwarded to the backend (with `client_max_body_size 6m`, since nginx's default 1 MB would stop bilde uploads); everything else gets `index.html` so React Router can handle the URL.

The backend address is looked up again every 10 seconds (`resolver` + a variable in `proxy_pass`). Without that, nginx resolves `backend.railway.internal` once at startup; after a backend redeploy the backend has a new private IP and every `/api` request hangs ("Laster…" forever) until the frontend is restarted. `NGINX_ENTRYPOINT_LOCAL_RESOLVERS=1` in the Dockerfile makes the nginx image fill in the container's own DNS server, so the same config works in docker compose and on Railway.

See [Deploy to Railway](deploy-railway.md) for the production setup.

---

## Packages (`packages/schemas/`)

### `packages/schemas/src/kategori.ts`

Zod schemas for kategorier. `KATEGORI_FARGER` lists the eight palette colours in the order new kategorier get them, and `KategoriFargeSchema` validates one. `KategoriSchema` is a kategori as part of a måltid (id, navn, farge); `KategoriListeItemSchema` adds `antallMåltider` for the list of all kategorier. `KategoriRequestSchema` validates creating or updating one: navn (not empty, max 100 characters) and an optional farge.

---

### `packages/schemas/src/auth.ts`

Zod schemas for authentication:
- `LoginSchema` — validates the login form (email format, password min length). Used by React Hook Form on the frontend.
- `AuthResponseSchema` — the shape of a successful login response from the backend.
- `ChangePasswordSchema` — validates the change-password form: current password filled in, new password at least 8 characters, typed the same twice, and different from the current one. Only `{ currentPassword, newPassword }` (`ChangePasswordRequest`) is sent to the API.

---

### `packages/schemas/src/oppskrift.ts`

Zod schemas for oppskrifter and ingredienser. `OppskriftSchema` describes the create/edit request (including `måltidstyper`); the list item and detail also have `laget`, with `IngrediensRequestSchema` (butikkvare by name + optional avdeling, mengde, enhet, merknad); `OppskriftListItemSchema`, `OppskriftDetailSchema` and `IngrediensResponseSchema` describe what the API returns.

---

### `packages/schemas/src/ingrediens.ts`

The ingredient "brain", shared by every part of the frontend that deals with ingredienser:
- `ENHETER` / `AVDELINGER` (+ `AVDELINGSNAVN` for display) — the fixed lists
- `tolkIngredienslinje("2 ss smør, myk")` → `{ mengde: 2, enhet: 'ss', navn: 'smør', merknad: 'myk' }`. Understands decimal commas, fractions (1/2, ½, 1 1/2), ranges (2-3 → 3), numbers glued to units (200g), written-out units (spiseskje, gram, båter), "en/ei/et" as 1, and list bullets from pasted recipes
- `formatIngrediens` / `formatMengde` — back to text ("2 ss Smør, myk", "0,5")
- `finnButikkvare` / `foreslåButikkvarer` — exact match and "Mente du" suggestions
- `normaliserNavn` / `storForbokstav` — the same name rules as `Services/ButikkvareNavn.cs` in the backend

---

### `packages/schemas/src/ingrediens.test.ts`

Vitest tests for the parser — every format above, plus "formatting then parsing gives the same result". Run with `pnpm test` from the repo root; CI runs them on every push. This is where to add a case when the parser misreads something you typed.

---

### `packages/schemas/src/handleliste.ts`

Zod schemas for the handleliste (`Vare`, `Kilde`, `Handleliste`) and the display logic: `summerMengder` turns kilder into one readable amount, converting within weight (g/kg), volume (ml/dl/l) and spoons (ts/ss) and keeping other enheter side by side ("250 g + 2 ss"); `harAvvik` tells whether an avkrysset vare's need has changed since it was bought. **Vi har laget dette:** `foreslåBruk(behov, lagervarer)` — for each lagervare of a needed butikkvare, oldest first, whether it's suggested as used up and what's left otherwise (in its own enhet). **Har hjemme:** `vareMengde` is what's left to buy (the need minus `harHjemme`, converted within each kind), `behovMengde` the whole need, `erHeltHjemme` whether nothing is left, `harAltHjemme` the amounts to store for "Har alt hjemme", and `harNoeSkala` the − / + range for "Har noe" (steps of 50 g/ml, 100 from 1 kg/l, 1 otherwise). `kjøptSomMengde` is what was bought of an avkrysset vare as one amount for the matlager (none for several kinds of enhet, or if the need changed after buying). **The matlager on the list:** `matlagerHint` ("fryser (2), kjøleskap") and `matlagerForslag` — "alt" when the matlager has at least the need of every kind of enhet, "noe" with its amount when there's less of a one-kind need, nothing when amounts are unknown or can't be compared. Tested in `handleliste.test.ts`.

---

### `packages/schemas/src/lagervare.ts`

Zod schemas for the matlager (`Lagervare`, `Oppbevaring`, the requests, including `BrukLagervarerRequest`), `OPPBEVARINGER` in the order the matlager shows them, `foreslåOppbevaring(avdeling)`, and `foreslåOppbevaringFor` — where the newest lagervare of the butikkvare is, else from the avdeling. Tested in `lagervare.test.ts`.

---

### `packages/schemas/src/butikkvare.ts`

Zod schemas for butikkvarer: `ButikkvareSchema` (with `antallOppskrifter`), and the bulk-create and update requests.

---

### `packages/schemas/src/ukesmeny.ts`

Zod schemas for the ukesmeny: `MÅLTIDSTYPER` and `MåltidstypeSchema` (Frokost … Snack, the order the ukesmeny's rows and the filters use), `DayOfWeekSchema` (mirrors .NET's English day names), `SaveMåltidRequestSchema`, the response shapes `MåltidResponseSchema` and `UkesmenyResponseSchema`, and the constant `STANDARD_PORSJONER` (2) shared by the grid and the panel.

---

### `packages/schemas/src/index.ts`

Re-exports everything from all schema files. This is why the frontend can write `import { OppskriftSchema } from '@mealmate/schemas'` — one clean import, regardless of which file the schema lives in.
