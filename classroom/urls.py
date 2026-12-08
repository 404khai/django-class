from django.contrib import admin
from django.urls import include, path, re_path
from django.views.generic import RedirectView
from django.contrib.auth import views as auth_views
from tasks import views

urlpatterns = [
    # Vite forwards /admin to Django. Route this React dashboard alias before
    # admin.site.urls, whose catch-all would otherwise return a 404.
    re_path(r"^admin/dashboard/?$", RedirectView.as_view(
        url="http://127.0.0.1:5173/dashboard", permanent=False,
    ), name="react-dashboard"),
    path("admin/", admin.site.urls),
    path("api/", include("tasks.api_urls")),
    path("accounts/login/", auth_views.LoginView.as_view(template_name="tasks/login.html"), name="login"),
    path("accounts/logout/", auth_views.LogoutView.as_view(), name="logout"),
    path("accounts/signup/", views.signup, name="signup"),
    path("", include("tasks.urls")),
]
