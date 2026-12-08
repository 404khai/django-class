# Django lesson guide

The reference project now includes authentication and a React frontend. This
guide introduces the server-rendered concepts first; follow it with
[the auth and React lesson](AUTH_REACT_GUIDE.md). In the current app students
must sign up or log in, and every task belongs to its creator.

## What students should already know

Python functions, classes, imports, lists, dictionaries, and basic HTML forms.
Review HTTP briefly: a browser sends a request, and a server sends a response.
The browser receives HTML, not the Python code that produced it.

Suggested pace: three sessions of about 90 minutes each. Allow extra time for
Windows installation and hands-on exercises.

| Session | Focus | Result students can demonstrate |
| --- | --- | --- |
| 1 | Setup, HTTP, project/app, URLs, views, templates | A page rendered by a Python function |
| 2 | PostgreSQL, models, migrations, ORM, admin | Tasks stored and displayed from the database |
| 3 | Forms, validation, CRUD, CSRF, tests | A working task application |

## 1. What Django does

Django is a Python web framework. It provides URL routing, database access,
HTML rendering, form validation, authentication, and an admin interface.
Students write the application rules while Django supplies these common pieces.

Use this concrete example throughout: **“A student wants to add a learning task.”**

```text
Browser: GET /
    → classroom/urls.py includes tasks/urls.py
    → tasks/urls.py chooses task_list
    → task_list asks the Task model for database records
    → Django's ORM queries PostgreSQL
    → task_list passes those records to task_list.html
    → Django renders HTML and returns an HTTP response
    → the browser displays the page and requests its CSS
```

Django calls its organization **Model–Template–View (MTV)**:

| Concept | Job | Example in this project |
| --- | --- | --- |
| Model | Describe stored data and interact with it | `Task` in `tasks/models.py` |
| Template | Describe the HTML output | `tasks/templates/tasks/task_list.html` |
| View | Handle a request and choose a response | `task_list()` in `tasks/views.py` |
| URL configuration | Match a path to a view | `path("", views.task_list, name="list")` |

Students familiar with MVC should know that a Django **view is Python request
handling code**; the HTML presentation is the template.

## 2. Project versus app

The **project** is the complete website and its shared configuration. Here it is
`classroom`. An **app** groups a feature: here `tasks`. A larger project might
also have `accounts`, `courses`, and `payments` apps.

Explain these commands for building a separate practice copy from scratch.
Run them in a **new empty folder**, after creating a virtual environment and
installing the requirements. Do not run `startproject` over the supplied project.

```bat
python -m django startproject classroom .
python manage.py startapp tasks
```

The final dot puts `manage.py` in the current folder. `startapp` generates a
skeleton; students still create `urls.py`, `forms.py`, templates, and static
directories themselves. Register `"tasks.apps.TasksConfig"` in `INSTALLED_APPS`.
Copy or build the supplied PostgreSQL and `.env` settings before migrating.

`manage.py` runs commands with the project's settings. `settings.py` configures
the installed apps, database, middleware, templates, time zone, and static files.
`wsgi.py` and `asgi.py` expose the application to compatible servers; leave them
alone in this introductory lesson.

**Check understanding:** “Is PostgreSQL an app inside our Django project?”
Expected answer: no, it is a separate database server that Django connects to.

## 3. First success: a URL and a plain response

Before introducing models, add this temporary view to `tasks/views.py`:

```python
from django.http import HttpResponse

def hello(request):
    return HttpResponse("Hello, Python students!")
```

Add this route to `tasks/urls.py` (keep its other routes):

```python
path("hello/", views.hello, name="hello"),
```

The root configuration connects the app:

```python
# classroom/urls.py
path("", include("tasks.urls")),
```

Visit `/hello/`. The URL dispatcher finds a function; Django supplies the
`request` object; the function returns a response. No model or template is
needed for this example. These temporary additions are a classroom exercise and
are not part of the reference solution.

**Exercise:** change the greeting, reload, then request an unknown path and
observe the 404 response.

## 4. Templates and context

Replace the temporary `hello` view body with:

```python
from django.shortcuts import render

def hello(request):
    return render(request, "tasks/hello.html", {"student_name": "Ada"})
```

Create `tasks/templates/tasks/hello.html`:

```html
<h1>Hello, {{ student_name }}!</h1>
```

The dictionary is the **context**. Its keys become names available in the
template. `render()` combines a template and context and returns an HTTP
response. The repeated `tasks` directory namespaces templates so different
apps can have files with the same short name.

In the completed app, open `task_list.html` and identify:

- `{{ task.title }}`: output a value, HTML-escaped by default.
- `{% for task in tasks %}`: repeat HTML for each task.
- `{% empty %}`: display an alternative when the list is empty.
- `{% if task.completed %}`: choose HTML based on a condition.
- `{% url 'tasks:detail' task.pk %}`: build a URL from its name and record ID.
- `{% extends 'tasks/base.html' %}` and blocks: reuse the shared page structure.
- `{{ task.created_at|date:"M j, Y, H:i" }}`: format a value using a filter.

Template tags use `{% ... %}`; output expressions use `{{ ... }}`. Templates
have their own limited language, not arbitrary Python expressions.

## 5. Models: a Python class that describes data

Read the actual `Task` class in `tasks/models.py`:

```python
class Task(models.Model):
    title = models.CharField(max_length=120)
    description = models.TextField(blank=True)
    completed = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
```

One task instance corresponds to one row. Fields correspond to columns. Django
adds an `id` primary key automatically; `pk` is its general primary-key alias.

- `CharField`: a short string with a maximum length.
- `TextField`: longer text. `blank=True` makes it optional in forms; this project
  stores an empty string, rather than SQL NULL, when it is left empty.
- `BooleanField`: true/false, initially false.
- `auto_now_add`: set the timestamp when a record is first created.
- `Meta.ordering`: show newest tasks first when no other ordering is requested.
- `__str__`: a readable label in admin and the Python shell.

This model creates the table `tasks_task` by default. Students do not have to
write `CREATE TABLE` for the model.

## 6. Migrations: turning model changes into database changes

```bat
python manage.py makemigrations tasks
python manage.py sqlmigrate tasks 0001
python manage.py migrate
python manage.py showmigrations
```

`makemigrations` compares models against migration history and writes a Python
migration file. `sqlmigrate` previews SQL for one migration. `migrate` applies
pending migrations to the configured database. `showmigrations` shows which
have been applied.

The supplied project includes the initial migration and the later owner migration,
so the first command
normally reports “No changes detected.” In a fresh practice copy it creates
that file. Commit migration files with the source code. Changing a Python model
alone does not alter existing database tables.

**Exercise:** add `due_date = models.DateField(null=True, blank=True)`, generate
and inspect the next migration, then apply it. Existing tasks get NULL dates.
To expose the date in the UI, add it to `TaskForm.Meta.fields` and a template.

## 7. ORM: database operations using Python

The **Object-Relational Mapper (ORM)** translates model operations into SQL.
Open a shell configured for the project:

```bat
python manage.py shell
```

Enter the following Python statements (the `>>>` prompt is not part of them):

```python
from tasks.models import Task

from django.contrib.auth import get_user_model
student = get_user_model().objects.get(username="ada")  # Sign up this student first.
task = Task.objects.create(title="Learn Django", description="Build a task app", owner=student)
task.pk
Task.objects.all()
Task.objects.filter(completed=False)
Task.objects.filter(title__icontains="django")
Task.objects.get(pk=task.pk)
task.completed = True
task.save()
Task.objects.count()
task.delete()
exit()
```

`objects` is the model's default manager. `filter()` returns a QuerySet (a
query representing a collection); `get()` expects exactly one object and raises
an exception when none or multiple match. QuerySets are generally lazy: building
a query and evaluating its results are separate steps.

The ORM's `save()` does **not** automatically run all model validation. Our
browser flow uses a `ModelForm` and `is_valid()` to validate user input.

Show the database connection separately:

```bat
python manage.py dbshell
```

If PostgreSQL's `psql` is on PATH, this opens a SQL session for the configured
database. Otherwise use SQL Shell or pgAdmin. Inspect the same records with:

```sql
SELECT id, title, completed FROM tasks_task ORDER BY id;
```

## 8. Admin: an interface supplied by Django

```bat
python manage.py createsuperuser
```

Visit `/admin/`. The model is registered in `tasks/admin.py`. `list_display`
selects columns, `list_filter` adds a status filter, and `search_fields` enables
search. Add a task there with your student account selected as its owner, then
refresh that student's task list to prove both use the same model and database.

Admin is a staff management interface. It does not automatically create the
student-facing task screens; those are the views and templates we write.

## 9. Read a real view from URL to HTML

Trace `/tasks/3/`:

```python
# tasks/urls.py
path("tasks/<int:pk>/", views.task_detail, name="detail")

# tasks/views.py
def task_detail(request, pk):
    task = get_object_or_404(Task, pk=pk, owner=request.user)
    return render(request, "tasks/task_detail.html", {"task": task})
```

`<int:pk>` extracts `3` as an integer and passes it to the view. A missing task
produces a 404 response rather than an unhandled `DoesNotExist` error. The route
name `detail` plus `app_name = "tasks"` gives the name `tasks:detail` used by
templates and redirects.

## 10. Forms and validation

`TaskForm` is a `ModelForm`: Django derives form fields and validation from
`Task`. Its explicit `fields` list exposes only title and description.

Read `task_create()` alongside `task_form.html`:

1. **GET** `/tasks/new/`: create an empty form and show HTML.
2. The student submits the form; the browser sends **POST** data.
3. `TaskForm(request.POST)` binds the submitted values to a form.
4. `form.is_valid()` checks required input and the title length.
5. If valid, `form.save()` writes a database row and `redirect()` sends the
   browser back to the list.
6. If invalid, render the bound form again with errors and the submitted input.

`{{ form.as_p }}` renders labels, widgets, and validation errors. Try a blank
title to see an error. Browser validation can block submission too; use tests
to demonstrate that server-side validation still rejects invalid requests.

The success flow is **POST → redirect → GET**. Refreshing the resulting list
repeats a read request rather than submitting the form again.

Editing uses the same form with `instance=task`; this updates an existing record
instead of creating a new one.

## 11. HTTP methods, CSRF, and deletion

GET requests read pages. POST requests in this app change stored data. A normal
link sends GET, so completing a task uses a small POST form instead of a link.
`@require_POST` rejects GET on the toggle endpoint with status 405.

Every POST form includes `{% csrf_token %}`. Django's CSRF middleware checks
that the request has a valid token to help prevent unwanted cross-site form
submissions. This is not user authentication or permission checking.

Deletion uses two requests: GET displays a confirmation, then POST performs
the deletion. Opening the confirmation URL alone never deletes a record.

Common responses in this project: 200 (page), 302 (redirect), 403 (CSRF failure),
404 (missing route/record), and 405 (unsupported method).

## 12. Static files, middleware, and authentication

**Static files** are assets such as CSS. `{% load static %}` and
`{% static 'tasks/style.css' %}` produce the CSS URL. The development server
serves static assets while debugging is enabled. File uploads are media, a
separate topic for a later lesson.

**Middleware** processes requests and responses around the view. The configured
middleware handles concerns such as security headers, sessions, authentication,
and CSRF checks. Sessions let the server recognize a browser across requests;
authentication associates a session with a logged-in user. Django's auth
middleware makes that user available as `request.user`.

Our app now has an owner `ForeignKey`, requires login on task views, assigns
`request.user` on creation, and filters record lookups by that user. A login
check alone would not stop one user editing another user's task. The React
staff dashboard deliberately uses separate staff-only endpoints to inspect and
manage the whole classroom. Walk through this in the next
[auth and React lesson](AUTH_REACT_GUIDE.md).

## 13. Automated checks

```bat
python manage.py check
python manage.py test
```

Open `tasks/tests.py`. Django's test client simulates requests without launching
a browser or a development server. `TestCase` isolates test data. Django creates
a separate PostgreSQL test database and removes it afterward.

The client skips CSRF checks by default; our CSRF test explicitly enables them.
Read `test_delete_get_confirms_post_deletes` first: it verifies the important
behavior that opening a page does not delete data, while confirming does.

**Exercise:** write a test showing that editing with a blank title leaves the
old database title unchanged.

## 14. Practice and teaching checkpoints

Ask students to explain the next step before opening each file:

- Which file receives the path `/tasks/5/edit/`? `tasks/urls.py`.
- Which function decides what happens? `task_edit` in `views.py`.
- Where do validation rules come from? `TaskForm` and its model fields.
- Where is the data stored? PostgreSQL; a Python object represents a row.
- Why do we redirect after saving? To follow POST with a fresh GET.
- What changes the database schema? Applying migrations.

Then assign small extensions in order:

1. Change the heading and CSS to make a class-specific board.
2. Add a completed-task count using the ORM and template context.
3. Filter tasks with `?status=done` using `request.GET`.
4. Add an optional due date and migration.
5. Introduce a `Course` model and `ForeignKey` so a course has many tasks.
6. Follow the auth and React lesson to explore the included login and ownership.

Introduce each concept when a feature needs it. Function-based views make the
HTTP flow visible; generic class-based views can follow once students can
explain the create/edit cycle themselves.

## Official references

- [Django tutorial](https://docs.djangoproject.com/en/5.2/intro/tutorial01/)
- [Models](https://docs.djangoproject.com/en/5.2/topics/db/models/)
- [Queries](https://docs.djangoproject.com/en/5.2/topics/db/queries/)
- [Migrations](https://docs.djangoproject.com/en/5.2/topics/migrations/)
- [Model forms](https://docs.djangoproject.com/en/5.2/topics/forms/modelforms/)
- [CSRF](https://docs.djangoproject.com/en/5.2/ref/csrf/)
