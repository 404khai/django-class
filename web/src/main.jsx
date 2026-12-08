import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, NavLink, Navigate, Outlet, Routes, Route, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, BookOpen, Check, CheckCheck, ChevronRight, Circle, Command, LayoutDashboard, ListTodo, LoaderCircle, LogOut, Menu, Pencil, Plus, Search, ShieldCheck, Trash2, Users, X } from 'lucide-react';
import { api } from './api';
import './styles.css';

const AuthContext = createContext(null);
const useAuth = () => useContext(AuthContext);

function Brand({ light = false }) {
  return <Link className={`brand ${light ? 'brand-light' : ''}`} to="/"><span className="brand-mark"><BookOpen size={19} strokeWidth={2} /></span>classroom<span className="brand-period">.</span></Link>;
}

function Loading({ text = 'Opening your workspace…' }) {
  return <div className="loading-state" role="status"><LoaderCircle className="spin" size={22} /><span>{text}</span></div>;
}

function ErrorMessage({ error }) {
  return error ? <div className="error-message" role="alert">{error.message || error}</div> : null;
}

function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  useEffect(() => {
    api('/auth/session/').then(data => setUser(data.user)).catch(setError).finally(() => setLoading(false));
  }, []);
  if (loading) return <Loading />;
  if (error) return <main className="connection-error"><Brand /><h1>Let’s reconnect.</h1><p>Make sure the Django server is running on port 8000.</p><ErrorMessage error={error} /><button className="button primary" onClick={() => window.location.reload()}>Try again <ArrowRight size={16} /></button></main>;
  return <AuthContext.Provider value={{ user, setUser }}><AppRoutes /></AuthContext.Provider>;
}

// Keeping routes together makes the distinction between public and protected pages visible.
function AppRoutes() {
  return <Routes>
    <Route path="/login" element={<AuthPage />} />
    <Route path="/signup" element={<AuthPage signup />} />
    <Route element={<ProtectedLayout />}>
      <Route index element={<TasksPage />} />
      <Route path="dashboard" element={<DashboardPage />} />
    </Route>
    <Route path="*" element={<div className="connection-error"><Brand /><h1>Page not found.</h1><Link to="/">Back to your workspace <ArrowRight size={16} /></Link></div>} />
  </Routes>;
}

function AuthPage({ signup = false }) {
  const { user, setUser } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { setError(null); }, [signup]);
  if (user) return <Navigate to={user.is_staff ? '/dashboard' : '/'} replace />;
  async function submit(event) {
    event.preventDefault();
    setError(null); setBusy(true);
    try {
      const body = Object.fromEntries(new FormData(event.currentTarget));
      const data = await api(signup ? '/auth/signup/' : '/auth/login/', { method: 'POST', body });
      setUser(data.user);
      const intended = location.state?.from;
      navigate(intended && intended !== '/login' ? intended : data.user.is_staff ? '/dashboard' : '/', { replace: true });
    } catch (err) { setError(err); } finally { setBusy(false); }
  }
  return <div className="auth-layout">
    <aside className="auth-story">
      <Brand light />
      <div className="story-content"><span className="eyebrow inverse"><span className="tiny-dot" /> YOUR LEARNING, IN MOTION</span>
        <h1>A little progress.<br />{' '}Every single day.</h1>
        <p>Big ideas start with small steps. Make room for what you want to learn next.</p>
        <div className="story-tasks"><div><span className="story-check"><Check size={14} /></span><s>Show up. Stay curious.</s><span>01</span></div><div><span className="story-check"><Check size={14} /></span><s>Learn something new.</s><span>02</span></div><div><span className="story-circle" />Build something that matters.<span>03</span></div></div>
      </div>
      <footer><span>A space for curious minds.</span><ArrowUpRight size={18} /></footer>
    </aside>
    <main className="auth-main">
      <div className="auth-top"><span>{signup ? 'Already part of the class?' : 'New to the classroom?'}</span><Link to={signup ? '/login' : '/signup'}>{signup ? 'Log in' : 'Join the class'} <ArrowUpRight size={14} /></Link></div>
      <div className="auth-form-wrap"><div className="auth-symbol"><Command size={25} strokeWidth={1.6} /></div>
        <span className="eyebrow">{signup ? 'YOUR NEXT CHAPTER' : 'PICK UP WHERE YOU LEFT OFF'}</span>
        <h2>{signup ? 'Make yourself at home.' : 'Welcome back.'}</h2>
        <p className="muted">{signup ? 'Create your account. Start your learning journey.' : 'Your ideas, your tasks, your next small win.'}</p>
        <form key={signup ? 'signup' : 'login'} onSubmit={submit} className="auth-form">
          {signup && <Field name="first_name" label="Your name" placeholder="Ada Lovelace" autoComplete="given-name" maxLength={150} errors={error?.fields} />}
          <Field name="username" label="Username" placeholder="Your username" autoComplete="username" maxLength={150} errors={error?.fields} />
          {signup && <Field name="email" label="Email address" type="email" placeholder="you@example.com" autoComplete="email" errors={error?.fields} />}
          <Field name={signup ? 'password1' : 'password'} label="Password" type="password" placeholder={signup ? 'Create a strong password' : 'Enter your password'} autoComplete={signup ? 'new-password' : 'current-password'} errors={error?.fields} />
          {signup && <><p className="field-hint">Use at least 8 characters. Avoid common or entirely numeric passwords.</p><Field name="password2" label="Confirm password" type="password" placeholder="One more time" autoComplete="new-password" errors={error?.fields} /></>}
          <ErrorMessage error={error} />
          {error?.fields?.__all__?.map(text => <p className="field-error" key={text}>{text}</p>)}
          <button className="button primary auth-submit" disabled={busy}>{busy ? <LoaderCircle className="spin" size={18} /> : <>{signup ? 'Create your account' : 'Log in to classroom'}<ArrowRight size={17} /></>}</button>
        </form>
        <p className="auth-note"><ShieldCheck size={14} /> Your own space to learn, plan, and make progress.</p>
      </div>
      <footer className="auth-footer"><span>CLASSROOM / LEARNING WORKSPACE</span><span>One step at a time.</span></footer>
    </main>
  </div>;
}

function Field({ name, label, errors, ...props }) {
  return <div className="field"><label htmlFor={name}>{label}</label><input id={name} name={name} required aria-invalid={!!errors?.[name]} aria-describedby={errors?.[name] ? `${name}-error` : undefined} {...props} />{errors?.[name] && <span id={`${name}-error`} className="field-error">{errors[name].join(' ')}</span>}</div>;
}

function ProtectedLayout() {
  const { user, setUser } = useAuth();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  useEffect(() => { setMobileOpen(false); }, [location.pathname]);
  if (!user) return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  async function signOut() {
    setBusy(true); setError(null);
    try { await api('/auth/logout/', { method: 'POST' }); setUser(null); navigate('/login'); }
    catch (err) { setError(err); } finally { setBusy(false); }
  }
  return <div className="workspace">
    <div className="mobile-header"><Brand /><button className="icon-button" aria-label="Toggle navigation" onClick={() => setMobileOpen(!mobileOpen)}>{mobileOpen ? <X /> : <Menu />}</button></div>
    {mobileOpen && <button className="sidebar-scrim" aria-label="Close navigation" onClick={() => setMobileOpen(false)} />}
    <aside className={`sidebar ${mobileOpen ? 'is-open' : ''}`}><Brand />
      <div className="workspace-label"><span className="workspace-avatar">C</span><div>Learning workspace<small>{user.is_staff ? 'Staff account' : 'Student account'}</small></div><span className="mini-badge">{user.is_staff ? 'STAFF' : 'FREE'}</span></div>
      <span className="nav-caption">WORKSPACE</span>
      <nav aria-label="Workspace"><NavLink to="/" end><ListTodo size={18} />My tasks</NavLink>{user.is_staff && <NavLink to="/dashboard"><LayoutDashboard size={18} />Admin dashboard</NavLink>}</nav>
      <div className="sidebar-bottom"><div className="sidebar-note"><span className="tiny-dot" /> A little better than yesterday.<p>Small steps add up.<br />Keep going, you’re doing fine.</p></div>
        <div className="profile"><span className="avatar">{(user.name || user.username).slice(0, 1).toUpperCase()}</span><div><strong>{user.name || user.username}</strong><small>@{user.username}</small></div><button disabled={busy} className="icon-button" onClick={signOut} aria-label="Log out" title="Log out"><LogOut size={17} /></button></div><ErrorMessage error={error} /></div>
    </aside>
    <div className="workspace-body"><header className="topbar"><span>Workspace <ChevronRight size={13} /><strong>{location.pathname === '/dashboard' ? 'Admin dashboard' : 'My tasks'}</strong></span><span className="topbar-end"><span className="tiny-dot" /> Let’s make progress</span></header><Outlet /></div>
  </div>;
}

function useWorkspaceData(path) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const { setUser } = useAuth();
  async function reload() {
    try { const result = await api(path); setData(result); setError(null); }
    catch (err) { if (err.status === 401) setUser(null); else setError(err); }
    finally { setLoading(false); }
  }
  useEffect(() => { reload(); }, [path]);
  return { data, error, setError, loading, reload };
}

function TasksPage() {
  const { user } = useAuth();
  const state = useWorkspaceData('/tasks/');
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(null);
  const [notice, setNotice] = useState('');
  const tasks = state.data?.tasks || [];
  const completed = tasks.filter(t => t.completed).length;
  const visible = tasks.filter(t => (filter === 'all' || t.completed === (filter === 'done')) && `${t.title} ${t.description}`.toLowerCase().includes(query.toLowerCase()));
  async function toggle(task) {
    setBusy(task.id); state.setError(null);
    try { await api(`/tasks/${task.id}/`, { method: 'PATCH', body: { completed: !task.completed } }); await state.reload(); setNotice(task.completed ? 'Task moved back to your list.' : 'One more small win. Task completed.'); }
    catch (err) { state.setError(err); } finally { setBusy(null); }
  }
  return <main className="page">
    <div className="page-heading"><div><span className="eyebrow">YOUR PERSONAL CLASSROOM</span><h1>Room to make progress<span className="heading-dot">.</span></h1><p>A fresh idea, a small step. What will you learn today, {user.name?.split(' ')[0] || user.username}?</p></div><button className="button primary" onClick={() => setEditing({})}><Plus size={17} />New task</button></div>
    <div className="stats-row"><Stat label="Total tasks" value={tasks.length} icon={<ListTodo size={17} />} detail="Ideas put into motion" /><Stat label="In progress" value={tasks.length - completed} icon={<Circle size={17} />} detail="Your next small steps" /><Stat label="Completed" value={completed} icon={<CheckCheck size={18} />} detail="Look how far you’ve come" /></div>
    <div className="section-heading"><div><h2>Your learning list <span className="count-badge">{tasks.length}</span></h2><p>Make space for the things that matter.</p></div><div className="progress-summary"><span>{tasks.length ? Math.round(completed / tasks.length * 100) : 0}% complete</span><div><i style={{ width: `${tasks.length ? completed / tasks.length * 100 : 0}%` }} /></div></div></div>
    <section className="list-panel" aria-label="Learning tasks"><div className="list-toolbar"><Tabs filter={filter} setFilter={setFilter} all={tasks.length} pending={tasks.length - completed} done={completed} /><SearchBox query={query} setQuery={setQuery} placeholder="Search tasks…" /></div>
      <ErrorMessage error={state.error} />
      {state.loading ? <Loading text="Loading your tasks…" /> : visible.length ? <div className="task-rows">{visible.map(task => <TaskRow key={task.id} task={task} busy={busy === task.id} toggle={toggle} edit={setEditing} remove={setDeleting} />)}</div> : <EmptyState filtered={!!query || filter !== 'all'} create={() => setEditing({})} />}
      <div className="list-footer"><span>{visible.length} {visible.length === 1 ? 'task' : 'tasks'} in this view</span><span><Check size={13} /> Every step counts</span></div>
    </section>
    <div className="page-footnote"><span>“The secret of getting ahead is getting started.”</span><span>MAKE TODAY COUNT <ArrowUpRight size={13} /></span></div>
    <p className="sr-only" role="status">{notice}</p>
    {editing && <TaskDialog task={editing} close={() => setEditing(null)} saved={state.reload} />}
    {deleting && <DeleteDialog task={deleting} close={() => setDeleting(null)} saved={state.reload} />}
  </main>;
}

function Stat({ label, value, icon, detail }) {
  return <div className="stat"><div><span>{label}</span>{icon}</div><strong>{value}</strong><small>{detail}</small></div>;
}
function Tabs({ filter, setFilter, all, pending, done }) {
  return <div className="tabs" role="group" aria-label="Filter tasks">{[['all', 'All tasks', all], ['pending', 'In progress', pending], ['done', 'Completed', done]].map(([key, label, count]) => <button key={key} className={filter === key ? 'selected' : ''} aria-pressed={filter === key} onClick={() => setFilter(key)}>{label}<span>{count}</span></button>)}</div>;
}
function SearchBox({ query, setQuery, placeholder }) {
  return <label className="search-box"><Search size={15} /><input aria-label={placeholder} placeholder={placeholder} value={query} onChange={e => setQuery(e.target.value)} /></label>;
}
function TaskRow({ task, busy, toggle, edit, remove, admin = false }) {
  return <div className={`task-row ${task.completed ? 'is-complete' : ''}`}>
    <button className={`task-checkbox ${task.completed ? 'checked' : ''}`} aria-label={`${task.completed ? 'Mark incomplete' : 'Complete'}: ${task.title}`} aria-pressed={task.completed} disabled={busy} onClick={() => toggle(task)}>{busy ? <LoaderCircle size={13} className="spin" /> : task.completed && <Check size={14} strokeWidth={2.5} />}</button>
    <div className="task-copy"><strong className="task-title">{task.title}</strong>{task.description && <p>{task.description}</p>}{admin && <small className="task-owner">{task.owner ? `${task.owner.name || task.owner.username} · @${task.owner.username}` : 'Unassigned · pre-auth lesson'}</small>}</div>
    <span className={`status-pill ${task.completed ? 'done' : ''}`}><span className="tiny-dot" />{task.completed ? 'Completed' : 'In progress'}</span>
    <span className="task-date">{new Date(task.created_at).toLocaleDateString('en', { month: 'short', day: 'numeric' })}</span>
    <div className="row-actions">{edit && <button className="icon-button" title="Edit task" aria-label={`Edit: ${task.title}`} onClick={() => edit(task)}><Pencil size={15} /></button>}<button className="icon-button" title="Delete task" aria-label={`Delete: ${task.title}`} onClick={() => remove(task)}><Trash2 size={15} /></button></div>
  </div>;
}
function EmptyState({ filtered, create }) {
  return <div className="empty-state"><span className="empty-icon"><ListTodo size={25} strokeWidth={1.4} /></span><h3>{filtered ? 'A little quiet in this view.' : 'Every big idea starts somewhere.'}</h3><p>{filtered ? 'Try a different filter or search term.' : 'Add your first task and give your next idea a place to begin.'}</p>{!filtered && create && <button className="button primary" onClick={create}><Plus size={15} />Add your first task</button>}</div>;
}

function Modal({ title, close, children }) {
  const ref = useRef(null);
  const previousFocus = useRef(document.activeElement);
  useEffect(() => {
    ref.current.showModal();
    return () => previousFocus.current?.focus();
  }, []);
  return <dialog ref={ref} className="modal" aria-labelledby="dialog-title" onCancel={e => { e.preventDefault(); close(); }} onClick={e => { if (e.target === ref.current) close(); }}><div className="modal-heading"><h2 id="dialog-title">{title}</h2><button className="icon-button" aria-label="Close dialog" onClick={close}><X size={20} /></button></div>{children}</dialog>;
}
function TaskDialog({ task, close, saved }) {
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault(); setBusy(true); setError(null);
    try { await api(task.id ? `/tasks/${task.id}/` : '/tasks/', { method: task.id ? 'PATCH' : 'POST', body: Object.fromEntries(new FormData(e.currentTarget)) }); await saved(); close(); }
    catch (err) { setError(err); } finally { setBusy(false); }
  }
  return <Modal title={task.id ? 'A little refinement.' : 'What’s your next step?'} close={close}><p className="muted">Give your learning a little direction.</p><form onSubmit={submit}><Field name="title" label="Task title" placeholder="e.g. Build my first Django model" maxLength={120} defaultValue={task.title || ''} errors={error?.fields} /><div className="field"><label htmlFor="description">A few details <span className="muted">(optional)</span></label><textarea id="description" name="description" placeholder="Notes, ideas, or a place to start…" rows={4} defaultValue={task.description || ''} /></div><ErrorMessage error={error} /><div className="modal-actions"><button type="button" className="button secondary" onClick={close}>Cancel</button><button className="button primary" disabled={busy}>{busy ? <LoaderCircle className="spin" size={16} /> : task.id ? 'Save changes' : 'Create task'}<ArrowRight size={15} /></button></div></form></Modal>;
}
function DeleteDialog({ task, close, saved, admin = false }) {
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  async function remove() {
    setBusy(true); setError(null);
    try { await api(`${admin ? '/dashboard' : ''}/tasks/${task.id}/`, { method: 'DELETE' }); await saved(); close(); }
    catch (err) { setError(err); } finally { setBusy(false); }
  }
  return <Modal title="Let this one go?" close={close}><p className="muted">“{task.title}” will be permanently deleted.</p><ErrorMessage error={error} /><div className="modal-actions"><button className="button secondary" onClick={close}>Keep task</button><button className="button primary" disabled={busy} onClick={remove}>{busy ? <LoaderCircle className="spin" size={16} /> : <Trash2 size={15} />}Delete task</button></div></Modal>;
}

function DashboardPage() {
  const { user } = useAuth();
  if (!user.is_staff) return <Navigate to="/" replace />;
  return <StaffDashboard />;
}
function StaffDashboard() {
  const state = useWorkspaceData('/dashboard/');
  const [view, setView] = useState('tasks');
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(null);
  const stats = state.data?.stats || { students: 0, tasks: 0, completed: 0, pending: 0 };
  const tasks = (state.data?.tasks || []).filter(t => (filter === 'all' || t.completed === (filter === 'done')) && `${t.title} ${t.owner?.name || ''} ${t.owner?.username || ''}`.toLowerCase().includes(query.toLowerCase()));
  const students = (state.data?.students || []).filter(s => `${s.name} ${s.username} ${s.email}`.toLowerCase().includes(query.toLowerCase()));
  async function toggle(task) {
    setBusy(task.id); state.setError(null);
    try { await api(`/dashboard/tasks/${task.id}/`, { method: 'PATCH', body: { completed: !task.completed } }); await state.reload(); }
    catch (err) { state.setError(err); } finally { setBusy(null); }
  }
  return <main className="page"><div className="page-heading"><div><span className="eyebrow">THE BIGGER PICTURE</span><h1>A classroom in motion.</h1><p>A little oversight. A lot of possibilities. Here’s how everyone’s doing.</p></div><a className="button secondary" href="/admin/" target="_blank" rel="noreferrer">Django admin<ArrowUpRight size={16} /></a></div>
    <div className="stats-row four"><Stat label="Students" value={stats.students} icon={<Users size={18} />} detail="Curious minds, one classroom" /><Stat label="Total tasks" value={stats.tasks} icon={<ListTodo size={17} />} detail="Across the whole classroom" /><Stat label="In progress" value={stats.pending} icon={<Circle size={17} />} detail="Learning in the making" /><Stat label="Completed" value={stats.completed} icon={<CheckCheck size={18} />} detail="Small wins worth celebrating" /></div>
    <div className="section-heading"><div><h2>Classroom overview</h2><p>Everyone’s progress, all in one place.</p></div><span className="staff-badge"><ShieldCheck size={14} />Staff access</span></div>
    <div className="dashboard-switch"><button className={view === 'tasks' ? 'active' : ''} onClick={() => { setView('tasks'); setQuery(''); }}><ListTodo size={16} />All tasks</button><button className={view === 'students' ? 'active' : ''} onClick={() => { setView('students'); setQuery(''); }}><Users size={16} />Students</button></div>
    <section className="list-panel" aria-label="Classroom overview"><div className="list-toolbar">{view === 'tasks' ? <Tabs filter={filter} setFilter={setFilter} all={stats.tasks} pending={stats.pending} done={stats.completed} /> : <strong className="student-heading">Student directory <span className="count-badge">{stats.students}</span></strong>}<SearchBox query={query} setQuery={setQuery} placeholder={view === 'tasks' ? 'Search tasks or students…' : 'Search students…'} /></div><ErrorMessage error={state.error} />
      {state.loading ? <Loading text="Opening the classroom…" /> : view === 'tasks' ? tasks.length ? tasks.map(task => <TaskRow key={task.id} task={task} admin busy={busy === task.id} toggle={toggle} remove={setDeleting} />) : <EmptyState filtered /> : students.length ? <div className="student-table-wrap"><table className="student-table"><thead><tr><th>Student</th><th>Tasks</th><th>Completed</th><th>Progress</th></tr></thead><tbody>{students.map(student => <tr key={student.id}><td><div className="student-name"><span className="avatar">{(student.name || student.username).slice(0, 1).toUpperCase()}</span><div><strong>{student.name || student.username}</strong><small>{student.email || `@${student.username}`}</small></div></div></td><td>{student.task_count}</td><td>{student.completed_count}</td><td><div className="student-progress"><span>{student.task_count ? Math.round(student.completed_count / student.task_count * 100) : 0}%</span><div><i style={{ width: `${student.task_count ? student.completed_count / student.task_count * 100 : 0}%` }} /></div></div></td></tr>)}</tbody></table></div> : <div className="empty-state"><Users size={26} /><h3>No students here yet.</h3><p>{query ? 'Try another search.' : 'Students appear here when they sign up.'}</p></div>}
      <div className="list-footer"><span>{view === 'tasks' ? `${tasks.length} tasks` : `${students.length} students`} in this view</span><span><ShieldCheck size={13} /> Classroom staff</span></div></section><div className="page-footnote"><span>Good teaching makes room for everyone.</span><span>CLASSROOM OVERVIEW <ArrowUpRight size={13} /></span></div>
    {deleting && <DeleteDialog task={deleting} admin close={() => setDeleting(null)} saved={state.reload} />}
  </main>;
}

createRoot(document.getElementById('root')).render(<BrowserRouter><App /></BrowserRouter>);
