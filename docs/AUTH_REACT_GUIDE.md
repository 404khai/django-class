# Authentication and React: the next lesson

This lesson adds a second way to use the same Django application. The original
templates still work. React renders a separate interface, and Django returns
JSON instead of rendering HTML for its API requests.

## Demonstration order

1. Run Django on port 8000 and React on port 5173 (see `web/README.md`).
2. Open React's `/signup` and create a student account for Ada.
3. Create two tasks. Complete one and point out its struck-through title.
4. Refresh: the session and database records persist.
5. Log out using the sidebar action. Opening `/` now redirects to `/login`.
6. Open a separate browser profile or private window. Register Grace: she cannot
   see Ada's tasks. Compare the API responses in the browser Network panel.
7. Log in as a superuser created with `python manage.py createsuperuser`. The
   staff dashboard shows students, task counts, and completion progress. Staff
   can complete/reopen or delete tasks; Django admin offers full model editing.
8. As a student, request `/api/dashboard/` directly. The server returns 403 even
   though the UI already hides the staff navigation.
9. Visit port 8000 to show the original template views with the same login and
   ownership rules. Passwords and records are shared between the two interfaces.

## Authentication versus authorization

**Authentication** asks “Who is making this request?” Django verifies a username
and password, then associates the user with a session.

**Authorization** asks “May this user do this?” Students can only access their own
tasks. Staff can use separate classroom-management endpoints. Hiding a button or
redirecting a React route is a convenience; the API enforces the actual rules.

```python
# Personal tasks: every read/update/delete lookup must include the owner.
Task.objects.filter(owner=request.user)

# HTML detail views do the same:
get_object_or_404(Task, pk=pk, owner=request.user)
```

Foreign tasks return 404 to the requesting student. On creation, the server sets
`task.owner = request.user`. The browser cannot choose another user's ID to
transfer ownership. Public registration also cannot set `is_staff`.

## The registration flow

The React signup page collects name, username, email, password, and confirmation.
`StudentRegistrationForm` extends Django's `UserCreationForm`; it validates
passwords, checks username uniqueness, and saves a **hashed** password. The user
is then logged in. Email is required as contact information, but this small demo
does not verify addresses or implement email-based login; login uses username.

Never demonstrate password storage by assigning a raw string to `user.password`.
Use `UserCreationForm`, `create_user()`, or `set_password()`.

## Login, cookies, and sessions

```text
React GET /api/auth/session/
    → Django returns current user (or null) and a CSRF token

React POST /api/auth/login/ with username/password + CSRF header
    → AuthenticationForm checks the credentials and active status
    → login(request, user) establishes a Django session
    → response sets the session cookie and returns the user + new CSRF token

React GET /api/tasks/
    → browser sends session cookie automatically
    → Django resolves request.user
    → API returns only that user's tasks

React POST /api/auth/logout/ with CSRF header
    → logout(request) clears the session
    → protected endpoints now return 401
```

The session cookie is HttpOnly: JavaScript does not read its contents. The React
app does not put passwords or session tokens into localStorage. Its in-memory
user state decides what to display; the server still decides what is allowed.

## CSRF with a React frontend

Cookie-based authentication needs CSRF protection on requests that change state.
Our API uses the same CSRF middleware as the template application. It has no
`csrf_exempt` views.

`GET /api/auth/session/` calls `get_token(request)` and returns a CSRF token.
`web/src/api.js` sends it in an `X-CSRFToken` header. Login rotates Django's CSRF
secret, so signup and login responses supply an updated token. Logout is a POST.

```js
fetch('/api/tasks/', {
  method: 'POST',
  credentials: 'same-origin',
  headers: {
    'Content-Type': 'application/json',
    'X-CSRFToken': csrfToken,
  },
  body: JSON.stringify({ title: 'Learn Django sessions', description: '' }),
});
```

The browser calls Vite on its own origin. Vite forwards `/api` to Django. The
two local Vite origins are explicitly listed in `CSRF_TRUSTED_ORIGINS`; this
does not disable CSRF token checking. No permissive CORS settings are required.

## API map

| Method and path | Purpose | Access |
| --- | --- | --- |
| `GET /api/auth/session/` | Current user and CSRF bootstrap | Anyone |
| `POST /api/auth/signup/` | Register and log in | Anonymous |
| `POST /api/auth/login/` | Check credentials and establish session | Anyone |
| `POST /api/auth/logout/` | End session | Anyone with valid CSRF |
| `GET /api/tasks/` | List personal tasks | Logged-in user |
| `POST /api/tasks/` | Create personal task | Logged-in user |
| `PATCH /api/tasks/<id>/` | Edit fields or set completion | Owner |
| `DELETE /api/tasks/<id>/` | Delete task | Owner |
| `GET /api/dashboard/` | Counts, students, and classroom tasks | Staff |
| `PATCH /api/dashboard/tasks/<id>/` | Update classroom task | Staff |
| `DELETE /api/dashboard/tasks/<id>/` | Delete classroom task | Staff |

Form errors use status 400 and an `errors` dictionary keyed by field name.
Unauthenticated API requests get 401; non-staff requests to staff endpoints get
403. Missing or non-owned tasks get 404. Invalid methods get 405. HTML views
redirect unauthenticated visitors to the template login instead of returning JSON.

## Ownership migration and older tasks

Migration `0002_task_owner` adds a nullable user foreign key without deleting or
arbitrarily assigning existing records. Old tasks have no owner and are only
visible in staff management. New tasks always get the logged-in creator.
Deleting a user leaves their tasks unassigned (`SET_NULL`); staff can still
inspect them. Discuss this choice before changing it to cascading deletion.

## React concepts to point out

- **Components:** `AuthPage`, `TasksPage`, `StaffDashboard`, and shared task rows.
- **State:** the loaded user, task list, active filter, form errors, and busy state.
- **Effects:** load the session and task data when the relevant component mounts.
- **Context:** share the current user and logout updates across pages.
- **Routing:** public signup/login routes and protected workspace routes.
- **Forms:** read input, submit JSON, display server errors, refresh saved data.
- **Derived display:** completion counts, search results, and status filters come
  from the current task data. CSS `.is-complete .task-title` adds line-through.

Both frontends use Django forms for server-side validation. React's required
attributes and input limits improve usability; they do not replace validation.

## Practice exercises

1. Inspect the login request and its session cookie in browser developer tools.
2. Remove the CSRF header from an API request and observe the rejection.
3. Add a third student and verify that personal lists remain isolated.
4. Read the staff endpoint decorator and explain why editing a React route cannot
   grant access.
5. Add a test that submitting another user's task ID cannot change that task.

This lesson intentionally stops at local session authentication. Password reset,
email verification, and production deployment are separate lessons.

References: [Django authentication](https://docs.djangoproject.com/en/5.2/topics/auth/default/),
[CSRF with AJAX](https://docs.djangoproject.com/en/5.2/howto/csrf/), and
[Vite](https://vite.dev/guide/).
