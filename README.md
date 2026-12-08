# Teaching Django to Python students

A runnable **Classroom Tasks** project and a lesson guide. Students can add a task,
view its details, edit it, mark it complete, and delete it. Students can register,
log in, and keep their own private tasks. These operations teach
CRUD: Create, Read, Update, Delete.

Start with [Windows setup](docs/WINDOWS_SETUP.md), then teach from the
[lesson guide](docs/LESSON_GUIDE.md). The working code is the reference solution;
the guide explains how to build it in stages.

The original Django templates are preserved. A separate black-and-white React
frontend is in [`web/`](web/README.md), with signup, login, personal tasks, and
a staff dashboard. See [authentication and React wiring](docs/AUTH_REACT_GUIDE.md)
for the next lesson.

## Technology

- Python 3.14, Django 5.2 LTS, PostgreSQL 18.
- Django templates work without JavaScript tooling; the React option uses Node.js
  22.12+ and Vite.
- `psycopg` connects Python to PostgreSQL.
- `python-dotenv` loads local configuration from `.env`.

Django 5.2 LTS receives extended support through April 2028. Its supported Python
versions include Python 3.14 from Django 5.2.8 onward. The requirements allow patch
updates within the 5.2 series. See the official [support table](https://www.djangoproject.com/download/)
and [Python compatibility table](https://docs.djangoproject.com/en/5.2/faq/install/).

## Run the supplied project on Windows

Install Python and PostgreSQL first; the full instructions explain both.
Open **Command Prompt** in this folder (the folder containing `manage.py`):

```bat
py -3.14 -m venv .venv
.venv\Scripts\activate.bat
python -m pip install -r requirements.txt
copy .env.example .env
```

Set your values in `.env`, create the database using
[database/setup.sql](database/setup.sql), then run:

```bat
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver
```

Open <http://127.0.0.1:8000/> and <http://127.0.0.1:8000/admin/>.
The template app redirects to login; students can use the signup link.
Press **Ctrl+C** to stop the server. Reactivate the virtual environment whenever
you open a new terminal. The supplied migrations are already included; run
`makemigrations` when students change a model.

For macOS/Linux, create the environment with `python3.14 -m venv .venv`, activate
it with `source .venv/bin/activate`, and copy with `cp .env.example .env`.
The remaining `python` commands are the same. An existing configured `.env` should
be kept rather than overwritten.

## Try the app

1. Add “Learn Django URLs” with a description.
2. Click its title to open its detail page.
3. Edit its description.
4. Mark it complete on the home page.
5. Open Admin and find the same task: both interfaces use the same database table.
6. Delete it through the confirmation page.

All task pages require login and show only the current user's tasks. Completed
titles are struck through. Django admin and the React staff dashboard can inspect
the classroom's tasks. Existing tasks from before the authentication lesson remain
unassigned and are visible to staff, rather than being assigned to an arbitrary
student. This is a local classroom exercise with debugging enabled.

## Run the React frontend

Keep Django running on port 8000. In a second terminal:

```bat
cd web
npm install
npm run dev
```

Open <http://127.0.0.1:5173/>. Students sign up or log in there; a superuser
created by `createsuperuser` lands on `/dashboard`. React sends JSON requests to
Django through Vite's local proxy. Password checks, sessions, CSRF checks, and
permissions are all handled by Django. Keep using the same browser hostname.

## Project map

```text
django-class/
├── manage.py                    # Project command-line entry point
├── requirements.txt            # Python dependencies
├── .env.example                # Configuration template (safe to share)
├── .env                        # Your local values (ignored by Git)
├── classroom/                  # Project configuration
│   ├── settings.py             # Apps, middleware, database, templates
│   ├── urls.py                 # Root URL routing
│   ├── asgi.py                 # ASGI server entry point
│   └── wsgi.py                 # WSGI server entry point
├── tasks/                      # One application inside the project
│   ├── models.py               # Task data structure
│   ├── forms.py                # User inputs and validation
│   ├── views.py                # Request handling
│   ├── urls.py                 # Task routes
│   ├── admin.py                # Admin registration
│   ├── migrations/             # Versioned database schema changes
│   ├── templates/tasks/        # HTML templates
│   ├── static/tasks/           # CSS
│   └── tests.py                # Behavior checks
├── database/setup.sql          # Create local PostgreSQL role and database
├── web/                        # React/Vite frontend and browser test
└── docs/
    ├── WINDOWS_SETUP.md
    └── LESSON_GUIDE.md
```

## Verify

```bat
python manage.py check
python manage.py makemigrations --check --dry-run
python manage.py test
```

Tests use a separate `test_django_classroom` database, created and removed by
Django. The local role needs `CREATEDB` for this; the setup SQL includes it.
The tests check validation, CRUD, missing records, CSRF protection, HTML escaping,
signup, session login/logout, student isolation, and staff permissions. A browser
test is documented in [web/README.md](web/README.md).
