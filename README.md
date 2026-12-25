# IQLocker client

React and Material UI workspace. The planner and study assistant use TypeScript alongside existing JavaScript components. Run npm ci and npm start with Node 24. The local API defaults to http://localhost:3005. Set REACT_APP_API_URL before a build to select a different API. Never include service credentials in browser variables.

- Run npm run lint and npm run typecheck.
- Run CI=true npm test -- --watchAll=false --runInBand and CI=true npm run build.
- The optional npm run test:browser smoke check requires disposable loopback services, Chrome and explicit opt-in. See backend/docs/TESTING.md in the companion checkout.

Open Materials to review uploads. Confirm dates and manage work in Upcoming deadlines. Search covers courses, folders, materials, work and source passages. Study assistant saves activities and supports citation-based questions, study suggestions, practice quizzes and note comparison.

# Admin user management

Admin accounts also have Profile menu -> User management at
`/:handle/user-management`. The backend role from sign-in/session refresh controls
menu visibility; server admin authorization protects all management requests.
The page searches users by name/email, paginates results and confirms role changes.
The current account cannot change its own role through this page. First-admin
database setup is documented in backend/README.md. No production account is seeded.

# Academic school and major suggestions

Setup and Profile share searchable fields backed by a local, lazy-loaded catalog.
The catalog is requested only when a school/major dropdown is opened or typed
into, not when the fields mount. Both fields share the cached request and data.
Loading failures keep manual entry available; reopening or typing retries.
Source metadata and SHA-256 hashes are in `src/data/academic-catalog.sources.json`.
School/major typing stays within IQLocker; no external search API or key is used.

Sources:

- [NCES IPEDS HD2024 directory](https://nces.ed.gov/ipeds/datacenter/data/HD2024.zip):
  active postsecondary institutions in the 50 states and DC. This is not an
  exhaustive list of every school, and institutions can change names or close.
- [NCES CIP 2020 program titles](https://nces.ed.gov/ipeds/cipcode/Files/CIPCode2020.csv):
  six-digit, non-deleted program titles; not school-specific major offerings.

Download the two public files and rebuild offline with Python's standard library:

```sh
python3 scripts/build-academic-catalog.py /path/to/HD2024.zip /path/to/CIPCode2020.csv
```

Review generated counts and metadata before committing an updated snapshot.
The script does not run during build/deployment and the original downloads are
not bundled. Update its retrieval date when refreshing the source snapshot.
Custom school/major text is allowed for missing entries; Undecided/Undeclared
is not an accepted major. Expected graduation year is stored separately as a
number for future planning; it does not establish an exact graduation term.

## Development tooling

The start script uses the existing react-scripts development compiler and a loopback webpack-dev-server 6 launcher. The previous launcher passes retired options and cannot run the patched server. HOST, PORT, HTTPS and BROWSER control local startup. Only configure a non-loopback host in a trusted environment. Build and test still use react-scripts. The lockfile overrides dependencies in the development server, webpack loaders, HTML and SVG tooling, and Jest to resolve reported security advisories. Some overrides exceed the ranges declared by the existing react-scripts dependencies. Recheck Node 24 startup, the full test suite, the production build and `npm audit --audit-level=high` when updating them.
