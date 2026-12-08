import json

from django.contrib.auth import get_user_model
from django.test import Client, TestCase

from .models import Task

User = get_user_model()


class AuthApiTests(TestCase):
    """Exercise real session cookies and CSRF checks, including token rotation."""
    def setUp(self):
        self.client = Client(enforce_csrf_checks=True)

    def bootstrap(self):
        data = self.client.get('/api/auth/session/').json()
        self.token = data['csrfToken']
        return data

    def post(self, path, body):
        return self.client.post(path, json.dumps(body), content_type='application/json', HTTP_X_CSRFTOKEN=self.token)

    def signup_data(self, **overrides):
        return {"first_name": "Ada", "username": "ada", "email": "ada@example.com",
                "password1": "Curious-student-49!", "password2": "Curious-student-49!", **overrides}

    def test_signup_logs_in_hashes_password_and_never_grants_staff(self):
        self.assertIsNone(self.bootstrap()['user'])
        old_token = self.token
        response = self.post('/api/auth/signup/', self.signup_data(is_staff=True))
        self.assertEqual(response.status_code, 201)
        user = User.objects.get(username='ada')
        self.assertTrue(user.check_password('Curious-student-49!'))
        self.assertNotEqual(user.password, 'Curious-student-49!')
        self.assertFalse(user.is_staff)
        self.assertFalse(user.is_superuser)
        self.assertNotEqual(response.json()['csrfToken'], old_token)
        self.assertEqual(self.client.get('/api/auth/session/').json()['user']['username'], 'ada')

    def test_signup_validates_passwords_email_and_unique_username(self):
        self.bootstrap()
        User.objects.create_user(username='ada')
        response = self.post('/api/auth/signup/', self.signup_data(email='invalid', password1='123', password2='456'))
        self.assertEqual(response.status_code, 400)
        errors = response.json()['errors']
        for field in ['username', 'email', 'password2']:
            self.assertIn(field, errors)
        self.assertEqual(User.objects.count(), 1)

    def test_login_and_logout_with_rotated_csrf(self):
        User.objects.create_user(username='ada', password='Curious-student-49!')
        self.bootstrap()
        response = self.post('/api/auth/login/', {'username': 'ada', 'password': 'wrong'})
        self.assertEqual(response.status_code, 400)
        response = self.post('/api/auth/login/', {'username': 'ada', 'password': 'Curious-student-49!'})
        self.assertEqual(response.status_code, 200)
        self.token = response.json()['csrfToken']
        self.assertEqual(self.client.get('/api/tasks/').status_code, 200)
        self.assertEqual(self.post('/api/auth/logout/', {}).status_code, 200)
        self.assertIsNone(self.client.get('/api/auth/session/').json()['user'])
        self.assertEqual(self.client.get('/api/tasks/').status_code, 401)
        self.assertEqual(self.client.get('/api/auth/logout/').status_code, 405)

    def test_inactive_user_cannot_login(self):
        User.objects.create_user(username='ada', password='Curious-student-49!', is_active=False)
        self.bootstrap()
        self.assertEqual(self.post('/api/auth/login/', {'username': 'ada', 'password': 'Curious-student-49!'}).status_code, 400)

    def test_csrf_required_for_auth_and_mutations(self):
        for path in ['/api/auth/signup/', '/api/auth/login/', '/api/auth/logout/', '/api/tasks/']:
            self.assertEqual(self.client.post(path, '{}', content_type='application/json').status_code, 403)

    def test_dev_origin_is_accepted_with_valid_token(self):
        self.bootstrap()
        response = self.client.post('/api/auth/signup/', json.dumps(self.signup_data()), content_type='application/json', HTTP_X_CSRFTOKEN=self.token, HTTP_ORIGIN='http://127.0.0.1:5173')
        self.assertEqual(response.status_code, 201)

    def test_untrusted_origin_is_rejected(self):
        self.bootstrap()
        response = self.client.post('/api/auth/signup/', json.dumps(self.signup_data()), content_type='application/json', HTTP_X_CSRFTOKEN=self.token, HTTP_ORIGIN='https://evil.example')
        self.assertEqual(response.status_code, 403)

    def test_malformed_json_and_non_object_body_return_400(self):
        self.bootstrap()
        for body in ['{', '[]', 'null', '{"username": []}']:
            response = self.client.post('/api/auth/login/', body, content_type='application/json', HTTP_X_CSRFTOKEN=self.token)
            self.assertEqual(response.status_code, 400)


class TaskApiTests(TestCase):
    def setUp(self):
        self.student = User.objects.create_user(username='ada')
        self.other = User.objects.create_user(username='grace')
        self.staff = User.objects.create_user(username='teacher', is_staff=True)
        self.task = Task.objects.create(title='Learn Django', owner=self.student)
        self.private = Task.objects.create(title='Other student', owner=self.other)
        self.legacy = Task.objects.create(title='Old task')
        self.client.force_login(self.student)

    def send(self, method, path, body):
        return getattr(self.client, method)(path, json.dumps(body), content_type='application/json')

    def test_list_only_own_tasks(self):
        data = self.client.get('/api/tasks/').json()
        self.assertEqual([t['id'] for t in data['tasks']], [self.task.pk])

    def test_create_assigns_current_user_and_ignores_owner(self):
        response = self.send('post', '/api/tasks/', {'title': 'New task', 'owner': str(self.other.pk)})
        self.assertEqual(response.status_code, 201)
        self.assertEqual(Task.objects.get(pk=response.json()['task']['id']).owner, self.student)

    def test_invalid_create_and_update_do_not_write(self):
        self.assertEqual(self.send('post', '/api/tasks/', {'title': ' '}).status_code, 400)
        self.assertEqual(self.send('patch', f'/api/tasks/{self.task.pk}/', {'title': 'x' * 121}).status_code, 400)
        self.task.refresh_from_db()
        self.assertEqual(self.task.title, 'Learn Django')
        self.assertEqual(Task.objects.count(), 3)

    def test_update_title_description_and_completion_then_delete(self):
        path = f'/api/tasks/{self.task.pk}/'
        self.assertEqual(self.send('patch', path, {'title': 'New title', 'description': 'Notes', 'completed': True}).status_code, 200)
        self.task.refresh_from_db()
        self.assertTrue(self.task.completed)
        self.assertEqual(self.task.title, 'New title')
        self.assertEqual(self.task.description, 'Notes')
        self.assertEqual(self.send('patch', path, {'completed': 'false'}).status_code, 400)
        self.assertEqual(self.client.delete(path).status_code, 200)
        self.assertFalse(Task.objects.filter(pk=self.task.pk).exists())

    def test_cannot_modify_others_or_unassigned_records(self):
        for task in [self.private, self.legacy]:
            path = f'/api/tasks/{task.pk}/'
            self.assertEqual(self.send('patch', path, {'completed': True}).status_code, 404)
            self.assertEqual(self.client.delete(path).status_code, 404)
        self.assertEqual(Task.objects.count(), 3)

    def test_staff_endpoints_reject_student_and_anonymous_users(self):
        path = f'/api/dashboard/tasks/{self.private.pk}/'
        self.assertEqual(self.client.get('/api/dashboard/').status_code, 403)
        self.assertEqual(self.send('patch', path, {'completed': True}).status_code, 403)
        self.assertEqual(self.client.delete(path).status_code, 403)
        self.client.logout()
        self.assertEqual(self.client.get('/api/dashboard/').status_code, 401)
        self.assertEqual(self.client.get('/api/tasks/').status_code, 401)

    def test_staff_dashboard_counts_and_manages_classroom_tasks(self):
        self.client.force_login(self.staff)
        self.task.completed = True
        self.task.save()
        data = self.client.get('/api/dashboard/').json()
        self.assertEqual(data['stats'], {'students': 2, 'tasks': 3, 'completed': 1, 'pending': 2})
        self.assertEqual(len(data['tasks']), 3)
        ada = next(s for s in data['students'] if s['username'] == 'ada')
        self.assertEqual(ada['completed_count'], 1)
        self.assertEqual(self.send('patch', f'/api/dashboard/tasks/{self.private.pk}/', {'completed': True}).status_code, 200)
        self.assertEqual(self.client.delete(f'/api/dashboard/tasks/{self.legacy.pk}/').status_code, 200)
        # Staff still only see their own tasks on the personal endpoint.
        self.assertEqual(self.client.get('/api/tasks/').json()['tasks'], [])
