import { useEffect, useState } from 'react';
import './App.css';

const DEFAULT_DUE_DATE = '2026-08-28';
const AUTH_STORAGE_KEY = 'tm_auth_session_v1';
const TASKS_STORAGE_KEY = 'tm_tasks_data_v1';

// Base64URL encoder for JWT Token Simulation
function encodeBase64Url(obj) {
  const json = JSON.stringify(obj);
  const base64 = btoa(unescape(encodeURIComponent(json)));
  return base64.replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

function decodeBase64Url(segment) {
  try {
    const padded = segment.replace(/-/g, '+').replace(/_/g, '/');
    const json = decodeURIComponent(escape(atob(padded)));
    return JSON.parse(json);
  } catch {
    return null;
  }
}

// Generate a simulated JWT token (header.payload.signature)
function createSimulatedJWT(username, rememberMe) {
  const nowSeconds = Math.floor(Date.now() / 1000);
  const expiresInSeconds = rememberMe ? 7 * 24 * 3600 : 2 * 3600;

  const header = { alg: 'HS256', typ: 'JWT' };
  const payload = {
    sub: username,
    username,
    role: 'StudentUser',
    rememberMe,
    iat: nowSeconds,
    exp: nowSeconds + expiresInSeconds,
  };

  const encodedHeader = encodeBase64Url(header);
  const encodedPayload = encodeBase64Url(payload);
  const mockSignature = encodeBase64Url({
    sig: `${username}-${nowSeconds}-secret`,
  }).slice(0, 24);

  return `${encodedHeader}.${encodedPayload}.${mockSignature}`;
}

function isTokenValid(token) {
  if (!token || typeof token !== 'string') return false;
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  const payload = decodeBase64Url(parts[1]);
  if (!payload || !payload.exp) return false;
  return payload.exp > Math.floor(Date.now() / 1000);
}

// Evaluate Password Strength
function evaluatePasswordStrength(password) {
  if (!password) {
    return { label: '', score: 0, className: '' };
  }

  let score = 0;
  if (password.length >= 6) score += 1;
  if (password.length >= 10) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;

  if (score <= 2) {
    return { label: 'Weak', score: 1, className: 'strength-weak' };
  }
  if (score <= 4) {
    return { label: 'Medium', score: 2, className: 'strength-medium' };
  }
  return { label: 'Strong', score: 3, className: 'strength-strong' };
}

function getCurrentDateTimeString() {
  const now = new Date();
  return now.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function formatDueDateDisplay(dateStr) {
  if (!dateStr) return '28 Aug 2026';
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function parseRouteFromHash() {
  const rawHash = window.location.hash || '#/dashboard';
  const cleaned = rawHash.replace(/^#/, '');
  const [pathPart, queryPart] = cleaned.split('?');
  const searchParams = new URLSearchParams(queryPart || '');
  const segments = pathPart.split('/').filter(Boolean);

  if (segments[0] === 'login') {
    return { page: 'login', taskId: null, searchParams };
  }
  if (segments.length === 0 || segments[0] === 'dashboard') {
    return { page: 'dashboard', taskId: null, searchParams };
  }
  if (segments[0] === 'tasks' && segments[1]) {
    return { page: 'task-details', taskId: segments[1], searchParams };
  }
  if (segments[0] === 'tasks') {
    return { page: 'tasks', taskId: null, searchParams };
  }
  if (segments[0] === 'add-task') {
    return { page: 'add-task', taskId: null, searchParams };
  }
  if (segments[0] === 'completed') {
    return { page: 'completed', taskId: null, searchParams };
  }

  return { page: 'dashboard', taskId: null, searchParams };
}

const initialTasks = [
  {
    id: '101',
    header: 'Implement JWT Authentication',
    description: 'Protect Dashboard and Task routes using Local Storage and simulated JWT.',
    priority: 'High',
    category: 'Academic',
    raisedAt: '10 Aug 2026, 10:30:00',
    dueDate: DEFAULT_DUE_DATE,
    status: 'Pending',
  },
  {
    id: '102',
    header: 'Prepare Frontend Lab Submission',
    description: 'Verify login validation, password strength meter, and remember user.',
    priority: 'Medium',
    category: 'Academic',
    raisedAt: '12 Aug 2026, 04:15:00',
    dueDate: DEFAULT_DUE_DATE,
    status: 'Raised',
  },
  {
    id: '103',
    header: 'Organize Study Notes',
    description: 'Arrange React Router and Local Storage notes.',
    priority: 'Low',
    category: 'Personal',
    raisedAt: '05 Aug 2026, 09:00:00',
    dueDate: DEFAULT_DUE_DATE,
    status: 'Closed',
  },
];

const emptyTaskForm = {
  header: '',
  description: '',
  priority: 'Medium',
  category: 'Academic',
  dueDate: DEFAULT_DUE_DATE,
  status: 'Raised',
};

function loadStoredSession() {
  try {
    const rawLocal = localStorage.getItem(AUTH_STORAGE_KEY);
    const rawSession = sessionStorage.getItem(AUTH_STORAGE_KEY);
    const raw = rawLocal || rawSession;
    if (!raw) return null;

    const parsed = JSON.parse(raw);
    if (!parsed?.token || !isTokenValid(parsed.token)) {
      localStorage.removeItem(AUTH_STORAGE_KEY);
      sessionStorage.removeItem(AUTH_STORAGE_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function App() {
  const [session, setSession] = useState(() => loadStoredSession());
  const [route, setRoute] = useState(() => parseRouteFromHash());

  // Login Form States
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [loginErrors, setLoginErrors] = useState({ username: '', password: '' });
  const [authNotice, setAuthNotice] = useState('');

  // Task Manager States (from Assignment 6)
  const [tasks, setTasks] = useState(() => {
    try {
      const saved = localStorage.getItem(TASKS_STORAGE_KEY);
      return saved ? JSON.parse(saved) : initialTasks;
    } catch {
      return initialTasks;
    }
  });
  const [formData, setFormData] = useState(emptyTaskForm);
  const [editingTaskId, setEditingTaskId] = useState(null);
  const [formError, setFormError] = useState('');

  const [statusFilter, setStatusFilter] = useState(
    () => parseRouteFromHash().searchParams.get('status') || 'All'
  );
  const [categoryFilter, setCategoryFilter] = useState(
    () => parseRouteFromHash().searchParams.get('category') || 'All'
  );
  const [priorityFilter, setPriorityFilter] = useState(
    () => parseRouteFromHash().searchParams.get('priority') || 'All'
  );

  useEffect(() => {
    try {
      localStorage.setItem(TASKS_STORAGE_KEY, JSON.stringify(tasks));
    } catch {
      // Ignore storage quota errors
    }
  }, [tasks]);

  useEffect(() => {
    const handleHashChange = () => {
      const nextRoute = parseRouteFromHash();
      setRoute(nextRoute);
      setStatusFilter(nextRoute.searchParams.get('status') || 'All');
      setCategoryFilter(nextRoute.searchParams.get('category') || 'All');
      setPriorityFilter(nextRoute.searchParams.get('priority') || 'All');
    };

    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  // Route Protection Redirect Effect
  useEffect(() => {
    const isAuthenticated = Boolean(session && isTokenValid(session.token));
    if (!isAuthenticated && route.page !== 'login') {
      setAuthNotice('Please log in to access the Protected Dashboard and Tasks.');
      window.location.hash = '#/login';
    } else if (isAuthenticated && route.page === 'login') {
      window.location.hash = '#/dashboard';
    }
  }, [session, route.page]);

  const navigateTo = (hashPath) => {
    window.location.hash = hashPath;
  };

  // Login Handler with Validation + JWT Simulation + Remember User
  const handleLoginSubmit = (e) => {
    e.preventDefault();

    const trimmedUser = username.trim();
    const errors = { username: '', password: '' };

    if (!trimmedUser) {
      errors.username = 'Username is required.';
    }
    if (!password) {
      errors.password = 'Password is required.';
    }

    setLoginErrors(errors);
    if (errors.username || errors.password) {
      return;
    }

    const token = createSimulatedJWT(trimmedUser, rememberMe);
    const newSession = {
      username: trimmedUser,
      token,
      rememberMe,
      loginTime: getCurrentDateTimeString(),
    };

    if (rememberMe) {
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(newSession));
      sessionStorage.removeItem(AUTH_STORAGE_KEY);
    } else {
      sessionStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(newSession));
      localStorage.removeItem(AUTH_STORAGE_KEY);
    }

    setSession(newSession);
    setUsername('');
    setPassword('');
    setLoginErrors({ username: '', password: '' });
    setAuthNotice('');
    navigateTo('#/dashboard');
  };

  // Logout Handler
  const handleLogout = () => {
    localStorage.removeItem(AUTH_STORAGE_KEY);
    sessionStorage.removeItem(AUTH_STORAGE_KEY);
    setSession(null);
    setEditingTaskId(null);
    setFormData(emptyTaskForm);
    setAuthNotice('You have been logged out successfully.');
    navigateTo('#/login');
  };

  const updateTasksUrlParams = (nextStatus, nextCategory, nextPriority) => {
    const params = new URLSearchParams();
    if (nextStatus && nextStatus !== 'All') params.set('status', nextStatus);
    if (nextCategory && nextCategory !== 'All') params.set('category', nextCategory);
    if (nextPriority && nextPriority !== 'All') params.set('priority', nextPriority);
    const queryStr = params.toString();
    navigateTo(queryStr ? `#/tasks?${queryStr}` : '#/tasks');
  };

  const handleTaskFormChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleCreateOrUpdateTask = (e) => {
    e.preventDefault();

    if (!formData.header.trim() || !formData.description.trim()) {
      setFormError('Please enter both Task Header and Task Description.');
      return;
    }

    setFormError('');

    if (editingTaskId) {
      setTasks((prev) =>
        prev.map((item) =>
          item.id === editingTaskId
            ? {
                ...item,
                header: formData.header.trim(),
                description: formData.description.trim(),
                priority: formData.priority,
                category: formData.category,
                dueDate: formData.dueDate || DEFAULT_DUE_DATE,
                status: formData.status,
              }
            : item
        )
      );
      const targetId = editingTaskId;
      setEditingTaskId(null);
      setFormData(emptyTaskForm);
      navigateTo(`#/tasks/${targetId}`);
      return;
    }

    const newTask = {
      id: String(Date.now()),
      header: formData.header.trim(),
      description: formData.description.trim(),
      priority: formData.priority,
      category: formData.category,
      raisedAt: getCurrentDateTimeString(),
      dueDate: formData.dueDate || DEFAULT_DUE_DATE,
      status: formData.status,
    };

    setTasks((prev) => [newTask, ...prev]);
    setFormData(emptyTaskForm);
    navigateTo('#/tasks');
  };

  const handleStartEdit = (task) => {
    setEditingTaskId(task.id);
    setFormData({
      header: task.header,
      description: task.description,
      priority: task.priority,
      category: task.category,
      dueDate: task.dueDate || DEFAULT_DUE_DATE,
      status: task.status,
    });
    setFormError('');
    navigateTo('#/add-task');
  };

  const handleMarkCompleted = (id) => {
    setTasks((prev) =>
      prev.map((item) => (item.id === id ? { ...item, status: 'Closed' } : item))
    );
  };

  const handleStatusChange = (id, newStatus) => {
    setTasks((prev) =>
      prev.map((item) => (item.id === id ? { ...item, status: newStatus } : item))
    );
  };

  const handleDeleteTask = (id) => {
    setTasks((prev) => prev.filter((item) => item.id !== id));
    if (route.page === 'task-details' && route.taskId === id) {
      navigateTo('#/tasks');
    }
  };

  const passwordStrength = evaluatePasswordStrength(password);
  const isAuthenticated = Boolean(session && isTokenValid(session.token));

  // Unauthenticated View -> Protected Route redirects to Login Page
  if (!isAuthenticated) {
    return (
      <div className="auth-page-wrapper">
        <div className="login-card">
          <div className="login-header">
            <h1>Task Manager Login</h1>
            <p>Sign in to access your Protected Dashboard</p>
          </div>

          {authNotice && <div className="notice-banner">{authNotice}</div>}

          <form onSubmit={handleLoginSubmit} className="login-form" noValidate>
            <div className="form-row">
              <label htmlFor="login-username">
                Username <span className="required-star">*</span>
              </label>
              <input
                id="login-username"
                type="text"
                placeholder="Enter your username"
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  if (loginErrors.username) {
                    setLoginErrors((prev) => ({ ...prev, username: '' }));
                  }
                }}
              />
              {loginErrors.username && (
                <span className="field-error">{loginErrors.username}</span>
              )}
            </div>

            <div className="form-row">
              <label htmlFor="login-password">
                Password <span className="required-star">*</span>
              </label>
              <div className="password-input-wrap">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (loginErrors.password) {
                      setLoginErrors((prev) => ({ ...prev, password: '' }));
                    }
                  }}
                />
                <button
                  type="button"
                  className="toggle-pwd-btn"
                  onClick={() => setShowPassword((prev) => !prev)}
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
              {loginErrors.password && (
                <span className="field-error">{loginErrors.password}</span>
              )}

              {/* Password Strength Meter */}
              {password && (
                <div className="strength-box">
                  <div className="strength-bars">
                    <span
                      className={`bar ${
                        passwordStrength.score >= 1 ? passwordStrength.className : ''
                      }`}
                    ></span>
                    <span
                      className={`bar ${
                        passwordStrength.score >= 2 ? passwordStrength.className : ''
                      }`}
                    ></span>
                    <span
                      className={`bar ${
                        passwordStrength.score >= 3 ? passwordStrength.className : ''
                      }`}
                    ></span>
                  </div>
                  <span className={`strength-text ${passwordStrength.className}`}>
                    Password Strength: <strong>{passwordStrength.label}</strong>
                  </span>
                </div>
              )}
            </div>

            <div className="remember-row">
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                />
                <span>Remember User (persist session in Local Storage)</span>
              </label>
            </div>

            <button type="submit" className="btn-primary full-btn">
              Login &amp; Generate JWT
            </button>
          </form>
        </div>
      </div>
    );
  }

  // Decoded JWT payload for display on Protected Dashboard
  const decodedPayload = decodeBase64Url(session.token.split('.')[1]);

  const filteredTasks = tasks.filter((task) => {
    const matchesStatus = statusFilter === 'All' || task.status === statusFilter;
    const matchesCategory =
      categoryFilter === 'All' || task.category === categoryFilter;
    const matchesPriority =
      priorityFilter === 'All' || task.priority === priorityFilter;
    return matchesStatus && matchesCategory && matchesPriority;
  });

  const completedTasks = tasks.filter((t) => t.status === 'Closed');
  const activeCount = tasks.filter((t) => t.status !== 'Closed').length;
  const selectedTask = tasks.find((t) => t.id === route.taskId);

  return (
    <div className="tm-app">
      <header className="tm-header">
        <div className="tm-brand">
          <div>
            <h1>Task Manager</h1>
            <span className="welcome-sub">
              Logged in as <strong>{session.username}</strong> •{' '}
              {session.rememberMe ? 'Remembered (LocalStorage)' : 'Session Only'}
            </span>
          </div>

          <div className="header-right">
            <span className="route-badge">
              Route: {window.location.hash || '#/dashboard'}
            </span>
            <button type="button" className="btn-logout" onClick={handleLogout}>
              Logout
            </button>
          </div>
        </div>

        <nav className="tm-nav" aria-label="Primary Navigation">
          <button
            type="button"
            className={route.page === 'dashboard' ? 'nav-btn active' : 'nav-btn'}
            onClick={() => navigateTo('#/dashboard')}
          >
            Dashboard
          </button>
          <button
            type="button"
            className={route.page === 'tasks' ? 'nav-btn active' : 'nav-btn'}
            onClick={() => navigateTo('#/tasks')}
          >
            Tasks ({tasks.length})
          </button>
          <button
            type="button"
            className={route.page === 'add-task' ? 'nav-btn active' : 'nav-btn'}
            onClick={() => {
              setEditingTaskId(null);
              setFormData(emptyTaskForm);
              navigateTo('#/add-task');
            }}
          >
            Add Task
          </button>
          <button
            type="button"
            className={route.page === 'completed' ? 'nav-btn active' : 'nav-btn'}
            onClick={() => navigateTo('#/completed')}
          >
            Completed Tasks ({completedTasks.length})
          </button>
        </nav>
      </header>

      <main className="tm-main">
        {/* Protected Dashboard */}
        {route.page === 'dashboard' && (
          <section className="panel-card">
            <h2>Protected Dashboard</h2>

            {/* JWT Token Simulation Card */}
            <div className="jwt-card">
              <div className="jwt-head">
                <strong>Simulated JWT Session Token</strong>
                <span className="jwt-valid-tag">Active &amp; Verified</span>
              </div>
              <code className="jwt-token-text">{session.token}</code>
              {decodedPayload && (
                <p className="jwt-meta">
                  User: <strong>{decodedPayload.username}</strong> | Login:{' '}
                  {session.loginTime} | Remember User:{' '}
                  <strong>{session.rememberMe ? 'Yes' : 'No'}</strong>
                </p>
              )}
            </div>

            <div className="stats-grid">
              <div className="stat-card">
                <span>Total Tasks</span>
                <strong>{tasks.length}</strong>
              </div>
              <div className="stat-card">
                <span>Active (Raised / Pending)</span>
                <strong>{activeCount}</strong>
              </div>
              <div className="stat-card">
                <span>Completed (Closed)</span>
                <strong>{completedTasks.length}</strong>
              </div>
            </div>

            <div className="recent-block">
              <h3>Recent Tasks</h3>
              <div className="task-list">
                {tasks.map((task) => (
                  <div key={task.id} className="task-item-card">
                    <div className="task-item-head">
                      <div>
                        <h4>{task.header}</h4>
                        <span className="meta-line">
                          {task.category} • Priority: {task.priority} • Due:{' '}
                          {formatDueDateDisplay(task.dueDate)}
                        </span>
                      </div>
                      <span className={`status-pill st-${task.status.toLowerCase()}`}>
                        {task.status}
                      </span>
                    </div>
                    <p className="task-desc">{task.description}</p>
                    <div className="task-actions">
                      <button
                        type="button"
                        className="btn-link"
                        onClick={() => navigateTo(`#/tasks/${task.id}`)}
                      >
                        View Details (ID: {task.id})
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* Tasks Page */}
        {route.page === 'tasks' && (
          <section className="panel-card">
            <h2>All Tasks</h2>

            <div className="filters-bar">
              <div className="filter-item">
                <label htmlFor="filter-status">Status</label>
                <select
                  id="filter-status"
                  value={statusFilter}
                  onChange={(e) => {
                    const next = e.target.value;
                    setStatusFilter(next);
                    updateTasksUrlParams(next, categoryFilter, priorityFilter);
                  }}
                >
                  <option value="All">All</option>
                  <option value="Raised">Raised</option>
                  <option value="Pending">Pending</option>
                  <option value="Closed">Closed</option>
                </select>
              </div>

              <div className="filter-item">
                <label htmlFor="filter-category">Category</label>
                <select
                  id="filter-category"
                  value={categoryFilter}
                  onChange={(e) => {
                    const next = e.target.value;
                    setCategoryFilter(next);
                    updateTasksUrlParams(statusFilter, next, priorityFilter);
                  }}
                >
                  <option value="All">All</option>
                  <option value="Academic">Academic</option>
                  <option value="Personal">Personal</option>
                </select>
              </div>

              <div className="filter-item">
                <label htmlFor="filter-priority">Priority</label>
                <select
                  id="filter-priority"
                  value={priorityFilter}
                  onChange={(e) => {
                    const next = e.target.value;
                    setPriorityFilter(next);
                    updateTasksUrlParams(statusFilter, categoryFilter, next);
                  }}
                >
                  <option value="All">All</option>
                  <option value="High">High</option>
                  <option value="Medium">Medium</option>
                  <option value="Low">Low</option>
                </select>
              </div>
            </div>

            {filteredTasks.length === 0 ? (
              <p className="empty-msg">No tasks match the selected filters.</p>
            ) : (
              <div className="task-list">
                {filteredTasks.map((task) => (
                  <div key={task.id} className="task-item-card">
                    <div className="task-item-head">
                      <div>
                        <h4>{task.header}</h4>
                        <span className="meta-line">
                          Category: {task.category} | Priority: {task.priority} |
                          Raised: {task.raisedAt} | Due:{' '}
                          {formatDueDateDisplay(task.dueDate)}
                        </span>
                      </div>
                      <span className={`status-pill st-${task.status.toLowerCase()}`}>
                        {task.status}
                      </span>
                    </div>

                    <p className="task-desc">{task.description}</p>

                    <div className="task-actions">
                      <button
                        type="button"
                        className="btn-link"
                        onClick={() => navigateTo(`#/tasks/${task.id}`)}
                      >
                        Task Details
                      </button>

                      <select
                        aria-label={`Change status for ${task.header}`}
                        value={task.status}
                        onChange={(e) =>
                          handleStatusChange(task.id, e.target.value)
                        }
                        className="mini-select"
                      >
                        <option value="Raised">Raised</option>
                        <option value="Pending">Pending</option>
                        <option value="Closed">Closed</option>
                      </select>

                      {task.status !== 'Closed' && (
                        <button
                          type="button"
                          className="btn-complete"
                          onClick={() => handleMarkCompleted(task.id)}
                        >
                          Complete
                        </button>
                      )}

                      <button
                        type="button"
                        className="btn-edit"
                        onClick={() => handleStartEdit(task)}
                      >
                        Update
                      </button>

                      <button
                        type="button"
                        className="btn-delete"
                        onClick={() => handleDeleteTask(task.id)}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Add / Update Task Page */}
        {route.page === 'add-task' && (
          <section className="panel-card">
            <h2>{editingTaskId ? 'Update Task' : 'Add New Task'}</h2>
            <p className="helper-note">
              Raised Date &amp; Time is picked automatically; default Due Date is
              28 Aug 2026.
            </p>

            {formError && <p className="error-text">{formError}</p>}

            <form onSubmit={handleCreateOrUpdateTask} className="task-form">
              <div className="form-row">
                <label htmlFor="header">Task Header</label>
                <input
                  id="header"
                  name="header"
                  type="text"
                  placeholder="Enter task title"
                  value={formData.header}
                  onChange={handleTaskFormChange}
                />
              </div>

              <div className="form-row">
                <label htmlFor="description">Task Description</label>
                <textarea
                  id="description"
                  name="description"
                  rows="3"
                  placeholder="Enter task details"
                  value={formData.description}
                  onChange={handleTaskFormChange}
                />
              </div>

              <div className="form-grid-3">
                <div className="form-row">
                  <label htmlFor="priority">Priority</label>
                  <select
                    id="priority"
                    name="priority"
                    value={formData.priority}
                    onChange={handleTaskFormChange}
                  >
                    <option value="High">High</option>
                    <option value="Medium">Medium</option>
                    <option value="Low">Low</option>
                  </select>
                </div>

                <div className="form-row">
                  <label htmlFor="category">Category</label>
                  <select
                    id="category"
                    name="category"
                    value={formData.category}
                    onChange={handleTaskFormChange}
                  >
                    <option value="Academic">Academic</option>
                    <option value="Personal">Personal</option>
                  </select>
                </div>

                <div className="form-row">
                  <label htmlFor="status">Status</label>
                  <select
                    id="status"
                    name="status"
                    value={formData.status}
                    onChange={handleTaskFormChange}
                  >
                    <option value="Raised">Raised</option>
                    <option value="Pending">Pending</option>
                    <option value="Closed">Closed</option>
                  </select>
                </div>
              </div>

              <div className="form-row">
                <label htmlFor="dueDate">Due Date</label>
                <input
                  id="dueDate"
                  name="dueDate"
                  type="date"
                  value={formData.dueDate}
                  onChange={handleTaskFormChange}
                />
              </div>

              <div className="form-actions">
                <button type="submit" className="btn-primary">
                  {editingTaskId ? 'Save Changes' : 'Create Task'}
                </button>
                {editingTaskId && (
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => {
                      setEditingTaskId(null);
                      setFormData(emptyTaskForm);
                      navigateTo('#/tasks');
                    }}
                  >
                    Cancel Edit
                  </button>
                )}
              </div>
            </form>
          </section>
        )}

        {/* Task Details Page */}
        {route.page === 'task-details' && (
          <section className="panel-card">
            <div className="details-top">
              <h2>Task Details</h2>
              <span className="param-tag">URL Param ID: {route.taskId}</span>
            </div>

            {!selectedTask ? (
              <div className="empty-msg">
                <p>Task with ID &ldquo;{route.taskId}&rdquo; was not found.</p>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => navigateTo('#/tasks')}
                >
                  Back to Tasks
                </button>
              </div>
            ) : (
              <div className="detail-box">
                <h3>{selectedTask.header}</h3>
                <p className="detail-desc">{selectedTask.description}</p>

                <div className="detail-meta-grid">
                  <p><strong>Task ID:</strong> {selectedTask.id}</p>
                  <p><strong>Priority:</strong> {selectedTask.priority}</p>
                  <p><strong>Category:</strong> {selectedTask.category}</p>
                  <p><strong>Status:</strong> {selectedTask.status}</p>
                  <p><strong>Raised Date &amp; Time:</strong> {selectedTask.raisedAt}</p>
                  <p>
                    <strong>Due Date:</strong>{' '}
                    {formatDueDateDisplay(selectedTask.dueDate)}
                  </p>
                </div>

                <div className="task-actions">
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => navigateTo('#/tasks')}
                  >
                    ← Back to Tasks
                  </button>
                  {selectedTask.status !== 'Closed' && (
                    <button
                      type="button"
                      className="btn-complete"
                      onClick={() => handleMarkCompleted(selectedTask.id)}
                    >
                      Mark Completed
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn-edit"
                    onClick={() => handleStartEdit(selectedTask)}
                  >
                    Edit Task
                  </button>
                  <button
                    type="button"
                    className="btn-delete"
                    onClick={() => handleDeleteTask(selectedTask.id)}
                  >
                    Delete Task
                  </button>
                </div>
              </div>
            )}
          </section>
        )}

        {/* Completed Tasks Page */}
        {route.page === 'completed' && (
          <section className="panel-card">
            <h2>Completed Tasks</h2>
            {completedTasks.length === 0 ? (
              <p className="empty-msg">No completed tasks yet.</p>
            ) : (
              <div className="task-list">
                {completedTasks.map((task) => (
                  <div key={task.id} className="task-item-card">
                    <div className="task-item-head">
                      <div>
                        <h4>{task.header}</h4>
                        <span className="meta-line">
                          Category: {task.category} | Priority: {task.priority} |
                          Due: {formatDueDateDisplay(task.dueDate)}
                        </span>
                      </div>
                      <span className="status-pill st-closed">{task.status}</span>
                    </div>
                    <p className="task-desc">{task.description}</p>
                    <div className="task-actions">
                      <button
                        type="button"
                        className="btn-link"
                        onClick={() => navigateTo(`#/tasks/${task.id}`)}
                      >
                        View Details
                      </button>
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={() => handleStatusChange(task.id, 'Pending')}
                      >
                        Reopen (Pending)
                      </button>
                      <button
                        type="button"
                        className="btn-delete"
                        onClick={() => handleDeleteTask(task.id)}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}

export default App;