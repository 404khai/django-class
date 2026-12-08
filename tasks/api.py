"""Small JSON API using Django sessions, forms, ORM, and CSRF middleware."""
import json
from functools import wraps

from django.contrib.auth import get_user_model, login, logout
from django.contrib.auth.forms import AuthenticationForm
from django.db.models import Count, Q
from django.http import JsonResponse
from django.middleware.csrf import get_token
from django.views.decorators.http import require_http_methods

from .forms import StudentRegistrationForm, TaskForm
from .models import Task


def user_data(user):
    if not user.is_authenticated:
        return None
    return {"id": user.pk, "username": user.username, "name": user.first_name,
            "email": user.email, "is_staff": user.is_staff}


def task_data(task):
    return {"id": task.pk, "title": task.title, "description": task.description,
            "completed": task.completed, "created_at": task.created_at.isoformat(),
            "owner": user_data(task.owner) if task.owner else None}


def api_access(staff=False):
    def decorate(view):
        @wraps(view)
        def wrapped(request, *args, **kwargs):
            if not request.user.is_authenticated:
                return JsonResponse({"error": "Please log in to continue."}, status=401)
            if staff and not request.user.is_staff:
                return JsonResponse({"error": "This page is for staff only."}, status=403)
            return view(request, *args, **kwargs)
        return wrapped
    return decorate


def json_body(view):
    @wraps(view)
    def wrapped(request, *args, **kwargs):
        try:
            data = json.loads(request.body)
            if not isinstance(data, dict):
                raise ValueError
            if any(not isinstance(value, (str, bool)) for value in data.values()):
                raise ValueError
        except (ValueError, UnicodeDecodeError):
            return JsonResponse({"error": "Send a JSON object with valid field values."}, status=400)
        return view(request, data, *args, **kwargs)
    return wrapped


def form_errors(form):
    return JsonResponse({"error": "Please check the highlighted fields.", "errors": dict(form.errors)}, status=400)


@require_http_methods(["GET"])
def session(request):
    # Bootstrap CSRF before signup/login, including for anonymous visitors.
    return JsonResponse({"user": user_data(request.user), "csrfToken": get_token(request)})


@require_http_methods(["POST"])
@json_body
def register(request, data):
    if request.user.is_authenticated:
        return JsonResponse({"error": "Log out before creating another account."}, status=400)
    form = StudentRegistrationForm(data)
    if not form.is_valid():
        return form_errors(form)
    user = form.save()  # UserCreationForm hashes the password; never store plaintext.
    login(request, user)
    return JsonResponse({"user": user_data(user), "csrfToken": get_token(request)}, status=201)


@require_http_methods(["POST"])
@json_body
def sign_in(request, data):
    form = AuthenticationForm(request, data=data)
    if not form.is_valid():
        return form_errors(form)
    login(request, form.get_user())
    # Login rotates the CSRF token. Return the new one to the frontend.
    return JsonResponse({"user": user_data(request.user), "csrfToken": get_token(request)})


@require_http_methods(["POST"])
def sign_out(request):
    logout(request)
    return JsonResponse({"user": None, "csrfToken": get_token(request)})


@require_http_methods(["GET", "POST"])
@api_access()
def task_collection(request):
    if request.method == "GET":
        return JsonResponse({"tasks": [task_data(t) for t in Task.objects.filter(owner=request.user).select_related("owner")]})
    return create_task(request)


@json_body
def create_task(request, data):
    form = TaskForm(data)
    if not form.is_valid():
        return form_errors(form)
    task = form.save(commit=False)
    task.owner = request.user  # Never accept an owner or staff flag from the browser.
    task.save()
    return JsonResponse({"task": task_data(task)}, status=201)


@require_http_methods(["PATCH", "DELETE"])
@api_access()
def task_item(request, pk):
    return change_task(request, pk, Task.objects.filter(owner=request.user))


def change_task(request, pk, queryset):
    task = queryset.select_related("owner").filter(pk=pk).first()
    if task is None:
        return JsonResponse({"error": "Task not found."}, status=404)
    if request.method == "DELETE":
        task.delete()
        return JsonResponse({"deleted": True})
    return update_task(request, task=task)


@json_body
def update_task(request, data, task):
    if "completed" in data and not isinstance(data["completed"], bool):
        return JsonResponse({"error": "Completed must be true or false."}, status=400)
    form = TaskForm({"title": data.get("title", task.title), "description": data.get("description", task.description)}, instance=task)
    if not form.is_valid():
        return form_errors(form)
    task = form.save(commit=False)
    task.completed = data.get("completed", task.completed)
    task.save()
    return JsonResponse({"task": task_data(task)})


@require_http_methods(["GET"])
@api_access(staff=True)
def dashboard(request):
    tasks = Task.objects.select_related("owner").all()
    students = get_user_model().objects.filter(is_staff=False).annotate(
        task_count=Count("tasks"), completed_count=Count("tasks", filter=Q(tasks__completed=True))
    ).order_by("username")
    return JsonResponse({
        "stats": {"students": students.count(), "tasks": tasks.count(),
                  "completed": tasks.filter(completed=True).count(),
                  "pending": tasks.filter(completed=False).count()},
        "tasks": [task_data(t) for t in tasks],
        "students": [{**user_data(s), "task_count": s.task_count, "completed_count": s.completed_count} for s in students],
    })


@require_http_methods(["PATCH", "DELETE"])
@api_access(staff=True)
def dashboard_task(request, pk):
    return change_task(request, pk, Task.objects.all())
