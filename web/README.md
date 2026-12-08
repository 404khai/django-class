# Classroom web

A small React frontend for the Django teaching project. Black, white, and neutral
grays, with responsive layouts and no gradients. It includes:

- `/signup`: student registration with Django password validation.
- `/login`: session login; logout is a POST action in the sidebar.
- `/`: the student's own tasks, create/edit/delete, search, filters, completion
  counts, and struck-through completed titles.
- `/dashboard`: staff-only classroom counts, all tasks, and a student directory
  with completion progress. Staff can complete/reopen and delete classroom tasks.
- `/admin/`: the existing Django admin, linked from the staff dashboard. Completed
  task titles are also struck through in its task list.

`/admin/dashboard` (with or without a trailing slash) redirects to the React
dashboard at `http://127.0.0.1:5173/dashboard`, including when opened on port 8000.

## Start

Requires Node.js 22.12+ (Node 24 recommended). Configure the root `.env` and
PostgreSQL first. In the project root, activate the Python environment and run:

```sh
python manage.py migrate
python manage.py runserver
```

In another terminal, from this `web` folder:

```sh
npm install
npm run dev
```

Open **http://127.0.0.1:5173/**. The backend must run on port 8000. Vite uses a
fixed port 5173 so Django's trusted development CSRF origins stay predictable.
Use one hostname consistently (`127.0.0.1` or `localhost`).

Create a staff account from the project root with `python manage.py createsuperuser`.
Sign into the same login page with that account to open the staff dashboard.
Student signup never grants staff privileges.

## How it fits together

`src/main.jsx` contains the page components and routes. `src/api.js` wraps `fetch`
and handles the CSRF header. `src/styles.css` contains the design. Vite proxies
`/api`, `/admin`, and `/static` to Django during development. No CORS package or
browser token storage is needed: Django session cookies identify the user.

The original server-rendered app still runs independently at port 8000.
See [the auth teaching guide](../docs/AUTH_REACT_GUIDE.md) for request examples.

## Verify

```sh
npm run build
npx playwright install chromium
npm run test:e2e
```

The Playwright test can start the two development servers if they are not already
running. It expects the root `.venv` layout shown in the setup guide. It uses
the configured **local** database, creates uniquely named temporary student/staff
accounts, and removes those accounts and their tasks afterward. Screenshots and
failure traces go in ignored `test-results/`. Backend tests use a separate Django
test database: run `python manage.py test` from the project root.

`npm run build` produces `dist/`. The Vite proxy is a development-server feature;
serving this build in production requires routing `/api` to Django on the same
origin. `npm run preview` previews static output and does not configure that
backend routing.
