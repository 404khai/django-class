from django.test import Client, TestCase
from django.urls import reverse
from django.contrib.auth import get_user_model
from .models import Task


class TaskTests(TestCase):
    def setUp(self):
        self.user = get_user_model().objects.create_user(username="ada", password="a-strong-demo-password")
        self.client.force_login(self.user)
        self.task = Task.objects.create(title="Learn Django", description="Build a task app", owner=self.user)

    def test_list_displays_tasks(self):
        response = self.client.get(reverse("tasks:list"))
        self.assertContains(response, "Learn Django")
        self.assertTemplateUsed(response, "tasks/task_list.html")

    def test_empty_list(self):
        self.task.delete()
        self.assertContains(self.client.get(reverse("tasks:list")), "No tasks yet")

    def test_create_redirects_and_persists(self):
        response = self.client.post(reverse("tasks:create"), {"title": "Learn forms", "description": ""})
        self.assertRedirects(response, reverse("tasks:list"))
        self.assertTrue(Task.objects.filter(title="Learn forms", completed=False).exists())

    def test_invalid_title_is_not_saved(self):
        for title in ["", "   ", "x" * 121]:
            with self.subTest(title=title):
                response = self.client.post(reverse("tasks:create"), {"title": title})
                self.assertEqual(response.status_code, 200)
                self.assertTrue(response.context["form"].errors)
        self.assertEqual(Task.objects.count(), 1)

    def test_create_and_edit_pages_render_forms(self):
        for url in [reverse("tasks:create"), reverse("tasks:edit", args=[self.task.pk])]:
            self.assertContains(self.client.get(url), 'name="title"')

    def test_edit_updates_existing_task(self):
        response = self.client.post(reverse("tasks:edit", args=[self.task.pk]), {"title": "Updated", "description": "Notes"})
        self.assertRedirects(response, reverse("tasks:detail", args=[self.task.pk]))
        self.task.refresh_from_db()
        self.assertEqual(self.task.title, "Updated")
        self.assertEqual(Task.objects.count(), 1)

    def test_toggle_requires_post_and_changes_status(self):
        url = reverse("tasks:toggle", args=[self.task.pk])
        self.assertEqual(self.client.get(url).status_code, 405)
        self.task.refresh_from_db()
        self.assertFalse(self.task.completed)
        for expected in [True, False]:
            self.assertRedirects(self.client.post(url), reverse("tasks:list"))
            self.task.refresh_from_db()
            self.assertEqual(self.task.completed, expected)

    def test_delete_get_confirms_post_deletes(self):
        url = reverse("tasks:delete", args=[self.task.pk])
        self.assertContains(self.client.get(url), "Delete task?")
        self.assertTrue(Task.objects.filter(pk=self.task.pk).exists())
        self.assertRedirects(self.client.post(url), reverse("tasks:list"))
        self.assertFalse(Task.objects.filter(pk=self.task.pk).exists())

    def test_unknown_task_returns_404(self):
        for name in ["detail", "edit", "delete"]:
            self.assertEqual(self.client.get(reverse(f"tasks:{name}", args=[99999])).status_code, 404)
        self.assertEqual(self.client.post(reverse("tasks:toggle", args=[99999])).status_code, 404)

    def test_user_text_is_escaped(self):
        self.task.title = "<script>alert('hi')</script>"
        self.task.save()
        response = self.client.get(reverse("tasks:detail", args=[self.task.pk]))
        self.assertContains(response, "&lt;script&gt;")
        self.assertNotContains(response, "<script>")

    def test_post_requires_csrf_token(self):
        client = Client(enforce_csrf_checks=True)
        client.force_login(self.user)
        self.assertEqual(client.post(reverse("tasks:create"), {"title": "No token"}).status_code, 403)
        client.get(reverse("tasks:create"))
        response = client.post(reverse("tasks:create"), {"title": "With token", "csrfmiddlewaretoken": client.cookies["csrftoken"].value})
        self.assertRedirects(response, reverse("tasks:list"))

    def test_admin_requires_login(self):
        response = self.client.get(reverse("admin:index"))
        self.assertEqual(response.status_code, 302)
        self.assertIn(reverse("admin:login"), response.url)

    def test_admin_dashboard_alias_redirects_to_react(self):
        for url in ["/admin/dashboard", "/admin/dashboard/"]:
            with self.subTest(url=url):
                response = self.client.get(url)
                self.assertRedirects(response, "http://127.0.0.1:5173/dashboard", fetch_redirect_response=False)

    def test_html_pages_require_login(self):
        self.client.logout()
        for name in ["list", "create"]:
            response = self.client.get(reverse(f"tasks:{name}"))
            self.assertEqual(response.status_code, 302)
            self.assertIn(reverse("login"), response.url)

    def test_other_students_tasks_cannot_be_read_or_changed(self):
        other = get_user_model().objects.create_user(username="grace")
        task = Task.objects.create(title="Private task", owner=other)
        self.assertNotContains(self.client.get(reverse("tasks:list")), "Private task")
        for name in ["detail", "edit", "delete"]:
            url = reverse(f"tasks:{name}", args=[task.pk])
            self.assertEqual(self.client.get(url).status_code, 404)
            if name != "detail":
                self.assertEqual(self.client.post(url, {"title": "Stolen"}).status_code, 404)
        self.assertEqual(self.client.post(reverse("tasks:toggle", args=[task.pk])).status_code, 404)
        task.refresh_from_db()
        self.assertEqual(task.title, "Private task")
        self.assertFalse(task.completed)

    def test_completed_task_has_strikethrough_class(self):
        self.task.completed = True
        self.task.save()
        self.assertContains(self.client.get(reverse("tasks:list")), 'class="completed"')
