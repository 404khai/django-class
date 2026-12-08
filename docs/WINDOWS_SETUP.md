# Windows setup: Python + Django + PostgreSQL

Use **Command Prompt (cmd.exe)** for the commands below. In VS Code, select
Terminal → Select Default Profile → Command Prompt, then open a new terminal.
Do not type the commands into the Python `>>>` prompt.

## 1. Install Python

Install Python **3.14** from [python.org](https://www.python.org/downloads/windows/).
If the installer offers an option to add Python to PATH, enable it. Reopen your
terminal after installation and check:

```bat
py -3.14 --version
```

Expect `Python 3.14.x`. If `py` is unavailable, try `python --version`. Use
`python -m venv .venv` below if that command points to Python 3.14.

Python runs the code. `pip` installs third-party packages. A virtual environment
keeps this project's packages separate from other Python projects.

## 2. Install PostgreSQL

Download the PostgreSQL **18** Windows installer from the
[official Windows download page](https://www.postgresql.org/download/windows/).
Include the server, pgAdmin, and command-line tools. Stack Builder extras are
not needed for this project.

During installation:

- Remember the password you choose for the `postgres` administrator account.
- Keep port `5432` unless another PostgreSQL instance already uses it.
- Finish the installation and ensure the PostgreSQL Windows service is running.

PostgreSQL is a separate database server. It continues running independently of
Django. pgAdmin is a graphical client for that server; it is not the database.

## 3. Create the project database

Open **SQL Shell (psql)** from the Start menu. Accept `localhost`, database
`postgres`, port `5432`, and username `postgres` (or your installation's values).
Enter the administrator password from installation. Password input is hidden.

At the `postgres=#` prompt, run these statements **one at a time**:

```sql
CREATE ROLE django_teacher WITH LOGIN PASSWORD 'choose-your-own-local-password';
CREATE DATABASE django_classroom OWNER django_teacher;
ALTER ROLE django_teacher CREATEDB;
```

Choose your own password in the first statement and put the same password in
`.env` later. If it contains an apostrophe, double the apostrophe inside the SQL
string. `database/setup.sql` contains the same statements for reference.

`django_teacher` is a PostgreSQL login role. `django_classroom` is the database it
owns. `CREATEDB` is only needed for Django's local automated tests, which create
a separate temporary database. The application itself does not require it.

Alternatively use pgAdmin's Query Tool connected to the `postgres` database.
Keep autocommit enabled and execute each statement separately: `CREATE DATABASE`
cannot run inside a transaction. If a role/database already exists, inspect and
reuse it or choose new names; do not delete someone else's database.

Exit SQL Shell with `\q`.

## 4. Open the supplied project and create a virtual environment

Copy this project folder onto each student's computer. In Command Prompt,
navigate to it. Replace this example path with its actual location:

```bat
cd /d C:\Users\YourName\Documents\django-class
dir
py -3.14 -m venv .venv
.venv\Scripts\activate.bat
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
python -m django --version
```

`dir` should show `manage.py`. The environment name `(.venv)` should appear after
activation. The Django version should be `5.2.x`.

If using PowerShell, activation is ` .\.venv\Scripts\Activate.ps1` (omit the
leading space). If script execution is blocked, use Command Prompt as above.
You can also skip activation and call `.venv\Scripts\python.exe` in place of
`python`; no execution-policy change is needed.

In VS Code install Microsoft's Python extension and select the interpreter at
`.venv\Scripts\python.exe` using “Python: Select Interpreter”.

## 5. Demonstrate environment configuration

```bat
copy .env.example .env
```

Open `.env` in your editor. Set `DB_PASSWORD` to your role's password. Keep the
database and role names consistent with step 3. Generate a Django secret:

```bat
python -c "from django.core.management.utils import get_random_secret_key; print(get_random_secret_key())"
```

Copy the output into `DJANGO_SECRET_KEY`, wrapped in **single quotes**:

```dotenv
DJANGO_SECRET_KEY='paste-the-generated-value-here'
DJANGO_DEBUG=True
DB_NAME=django_classroom
DB_USER=django_teacher
DB_PASSWORD='the-password-you-chose'
DB_HOST=127.0.0.1
DB_PORT=5432
```

Quotes protect values containing characters such as `#` or spaces. Use a simple
local password without quote characters for the first lesson.

Explain that `.env.example` documents the expected variables; `.env` holds the
actual local values and is excluded from Git. A `.env` file does not automatically
configure Django: `load_dotenv()` in `settings.py` reads it, and `os.environ`
supplies its values. Existing process environment variables take precedence.
Restart the development server after changing `.env`.

The Django secret signs data such as session-related values. It is **different
from the PostgreSQL password**. The admin account created below is also separate
from the PostgreSQL login.

## 6. Create tables and run

```bat
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver
```

Choose an admin username, email, and password. Then visit:

- Application: <http://127.0.0.1:8000/>
- Admin: <http://127.0.0.1:8000/admin/>

The application requires login. Use the signup link to register a student, or
use the superuser credentials to sign into admin. Each student sees only their
own tasks.

The database itself was created with SQL. `migrate` creates the tables **inside**
it, including Django's authentication tables and `tasks_task`.

Keep the terminal running while demonstrating the browser. Stop it with Ctrl+C.
On another day, open the project folder, activate `.venv`, and run
`python manage.py runserver`. You do not need to recreate the database or account.

## 7. Optional React frontend

Install Node.js 22.12 or newer from [nodejs.org](https://nodejs.org/). Keep Django
running on port 8000. Open a **second** Command Prompt in the project folder:

```bat
cd web
npm install
npm run dev
```

Open <http://127.0.0.1:5173/>. Use the same hostname throughout the demonstration
so browser cookies stay consistent. Register students through **Join the class**.
Log in with your Django superuser account to see the React admin dashboard.
The original templates remain available at port 8000.

See [web/README.md](../web/README.md) and the
[auth lesson](AUTH_REACT_GUIDE.md) for details.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| `py` is not recognized | Reopen the terminal; check Python installation; try `python --version`. |
| `No module named django` | Activate `.venv` and install requirements using that environment's Python. |
| `can't open file manage.py` | Navigate to the folder that contains `manage.py`. |
| `Set DJANGO_SECRET_KEY` | Copy `.env.example` to `.env` and fill in the secret. Check Windows did not save it as `.env.txt`. |
| PostgreSQL connection refused | Start the PostgreSQL service; verify host and port in `.env`. |
| Password authentication failed | Match the role name and password to PostgreSQL; do not use the Django admin password. |
| Database does not exist | Create it using SQL and match `DB_NAME`. |
| `relation tasks_task does not exist` | Run `python manage.py migrate`. |
| Permission denied to create test database | As the database administrator run `ALTER ROLE django_teacher CREATEDB;` for local testing. |
| Port 8000 already in use | Run `python manage.py runserver 8001` and open port 8001. |

These instructions follow Django's [Windows installation guide](https://docs.djangoproject.com/en/5.2/howto/windows/)
with PostgreSQL added. See also Django's [database documentation](https://docs.djangoproject.com/en/5.2/ref/databases/).
