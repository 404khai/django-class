from django.contrib import admin
from django.utils.html import format_html
from .models import Task


@admin.register(Task)
class TaskAdmin(admin.ModelAdmin):
    list_display = ["task_title", "owner", "completed", "created_at"]
    list_filter = ["completed"]
    search_fields = ["title", "description", "owner__username"]
    list_select_related = ["owner"]

    @admin.display(description="Task", ordering="title")
    def task_title(self, task):
        if task.completed:
            return format_html('<s style="color: #777">{}</s>', task.title)
        return task.title
