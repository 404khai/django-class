from django.urls import path
from . import api

urlpatterns = [
    path("auth/session/", api.session),
    path("auth/signup/", api.register),
    path("auth/login/", api.sign_in),
    path("auth/logout/", api.sign_out),
    path("tasks/", api.task_collection),
    path("tasks/<int:pk>/", api.task_item),
    path("dashboard/", api.dashboard),
    path("dashboard/tasks/<int:pk>/", api.dashboard_task),
]
