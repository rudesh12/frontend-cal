# 🎨 Frontend Documentation

## Overview
Single-page application (SPA) built with vanilla JavaScript ES6 modules. No frameworks - just pure HTML, CSS, and JavaScript.

## Table of Contents
- [Quick Start](#quick-start)
- [Project Structure](#project-structure)
- [Architecture](#architecture)
- [Modules](#modules)
- [API Integration](#api-integration)
- [Authentication](#authentication)
- [State Management](#state-management)
- [Styling](#styling)
- [Configuration](#configuration)
- [Integration Guide](#integration-guide)

---

## Quick Start

### Prerequisites
- Modern browser (Chrome, Firefox, Edge, Safari)
- Backend API running on http://localhost:8000

### Running the Frontend
```bash
cd frontend

# Using Python
python -m http.server 3000

# Using Node.js
npx serve -p 3000

# Using VS Code Live Server
# Right-click index.html → Open with Live Server
```

### Access
Open http://localhost:3000 in your browser.

---

## Project Structure

```
frontend/
├── index.html              # Single page application
├── .env                    # Environment configuration
├── css/
│   └── styles.css          # All styles with CSS variables
└── js/
    ├── app.js              # Entry point, initialization
    ├── api.js              # HTTP client, all API calls
    ├── auth.js             # Authentication state & UI
    ├── jobs.js             # Jobs tab logic
    ├── contests.js         # Contests tab logic
    ├── admin.js            # Admin panel logic
    ├── config.js           # Configuration constants
    └── utils.js            # Shared utilities
```

---

## Architecture

### Module Dependency Graph
```
                    ┌─────────┐
                    │ app.js  │ (Entry Point)
                    └────┬────┘
                         │
         ┌───────────────┼───────────────┐
         │               │               │
         ▼               ▼               ▼
    ┌─────────┐    ┌─────────┐    ┌─────────┐
    │ auth.js │    │ jobs.js │    │contests │
    └────┬────┘    └────┬────┘    └────┬────┘
         │               │               │
         └───────────────┼───────────────┘
                         │
                    ┌────▼────┐
                    │ api.js  │ ←── HTTP Client
                    └────┬────┘
                         │
              ┌──────────┼──────────┐
              ▼          ▼          ▼
         ┌────────┐ ┌────────┐ ┌────────┐
         │config  │ │utils   │ │Backend │
         └────────┘ └────────┘ │  API   │
                               └────────┘
```

### Application Flow
```
1. index.html loads
2. app.js initializes all modules
3. auth.js checks for existing tokens
4. If authenticated → load jobs/contests
5. User interactions → module methods → API calls
6. API responses → state updates → UI re-render
```

---

## Modules

### app.js - Entry Point
```javascript
// Initializes all modules on DOMContentLoaded
import auth from './auth.js';
import jobs from './jobs.js';
import contests from './contests.js';
import admin from './admin.js';

document.addEventListener('DOMContentLoaded', () => {
    auth.init();
    jobs.init();
    contests.init();
    admin.init();
    // Setup tab navigation
});
```

### api.js - HTTP Client
Central API client for all backend communication.

```javascript
import api from './api.js';

// All available methods:
api.login(email, password)
api.register(email, password)
api.refreshAccessToken()
api.logout()
api.getMe()
api.getGoogleAuthUrl()
api.requestOTP(email)
api.verifyOTP(email, otp)

api.getJobs(params)
api.refreshJobs()
api.saveJob(jobId)
api.unsaveJob(jobId)
api.applyJob(jobId)
api.hideJob(jobId)
api.unhideJob(jobId)

api.getContests(params)
api.refreshContests()
api.addContestToCalendar(contestId)

api.getUsers(params)
api.updateUserRole(email, role)
api.updateUserCredits(email, newCredits, currentCredits)
```

### auth.js - Authentication
Handles all authentication state and UI.

```javascript
import auth from './auth.js';

// Properties
auth.user          // Current user object or null
auth.accessToken   // JWT access token
auth.refreshToken  // JWT refresh token
auth.isAuthenticated  // Boolean

// Methods
auth.init()               // Initialize, check stored tokens
auth.login(email, password)
auth.register(email, password)
auth.loginWithOTP(email, otp)
auth.logout()
auth.refreshUser()        // Refresh user data from API
auth.handleGoogleCallback(params)  // Process OAuth callback
```

### jobs.js - Jobs Module
Manages job listings, filtering, and actions.

```javascript
import jobs from './jobs.js';

// Properties
jobs.jobs          // Array of job objects
jobs.totalJobs     // Total count
jobs.currentPage   // Current page number
jobs.filters       // Current filter state

// Methods
jobs.init()
jobs.loadJobs()
jobs.handleRefresh()
jobs.saveJob(jobId)
jobs.applyJob(jobId)
jobs.hideJob(jobId)
jobs.showJobDetail(jobId)
```

### contests.js - Contests Module
Manages programming contests.

```javascript
import contests from './contests.js';

// Properties
contests.contests      // Array of contest objects
contests.totalContests // Total count
contests.filters       // Current filter state

// Methods
contests.init()
contests.loadContests()
contests.handleRefresh()
contests.addToCalendar(contestId)
contests.visitContest(contestId)
contests.showContestDetail(contestId)
```

### admin.js - Admin Panel
Admin-only functionality.

```javascript
import admin from './admin.js';

// Methods
admin.init()
admin.loadUsers()
admin.changeRole(userId)
admin.showCreditsModal(userId)
admin.updateCredits(email, amount)
```

### config.js - Configuration
```javascript
const CONFIG = {
    API_BASE_URL: 'http://localhost:8000',
    DEFAULT_PAGE_SIZE: 20,
    TOAST_DURATION: 3000,
    DEFAULT_CREDITS: 250,
    CREDIT_COSTS: {
        REFRESH_JOBS: 40,
        SEARCH: 5,
        REFRESH_CALENDAR: 40
    }
};
```

### utils.js - Utilities
```javascript
import { 
    showToast, 
    showLoading, 
    hideLoading, 
    debounce, 
    escapeHtml, 
    formatDate, 
    formatDateTime 
} from './utils.js';

// Show toast notification
showToast('Message', 'success');  // success, error, info, warning

// Loading indicator
showLoading();
hideLoading();

// Debounce function calls
const debouncedFn = debounce(() => search(), 300);

// Escape HTML to prevent XSS
const safe = escapeHtml('<script>alert("xss")</script>');

// Format dates
formatDate('2025-12-25T10:00:00Z');      // "Dec 25, 2025"
formatDateTime('2025-12-25T10:00:00Z');  // "Dec 25, 2025, 10:00 AM"
```

---

## API Integration

### Making API Calls
```javascript
import api from './api.js';

// The api module handles:
// 1. Base URL configuration
// 2. Authentication headers
// 3. Token refresh on 401
// 4. JSON parsing
// 5. Error handling

// Simple GET
const jobs = await api.getJobs({ status: 'new', limit: 10 });

// POST with body
const result = await api.login('email@example.com', 'password');

// Error handling
try {
    const data = await api.getJobs();
} catch (error) {
    if (error.status === 402) {
        showToast('Not enough credits!', 'error');
    } else {
        showToast(error.message, 'error');
    }
}
```

### API Response Handling
```javascript
// The api.request() method returns parsed JSON
// Error responses throw with { status, message } structure

async request(endpoint, options = {}) {
    // ... fetch logic ...
    
    if (!response.ok) {
        const error = new Error(data.detail || 'Request failed');
        error.status = response.status;
        throw error;
    }
    
    return data;
}
```

### Backend API Endpoints Used
| Method | Endpoint | Module | Description |
|--------|----------|--------|-------------|
| POST | `/auth/login` | auth | Login with email/password |
| POST | `/auth/register` | auth | Create new account |
| POST | `/auth/refresh` | api | Refresh access token |
| GET | `/auth/me` | auth | Get current user |
| GET | `/auth/google` | auth | Google OAuth redirect |
| POST | `/auth/otp/request` | auth | Request email OTP |
| POST | `/auth/otp/verify` | auth | Verify OTP |
| GET | `/jobs` | jobs | List jobs |
| POST | `/jobs/refresh` | jobs | Refresh from sources |
| POST | `/jobs/{id}/action` | jobs | Save/Apply/Hide |
| GET | `/contests` | contests | List contests |
| GET | `/contests/refresh` | contests | Refresh from CLIST |
| GET | `/admin/users` | admin | List users |
| POST | `/admin/credits` | admin | Adjust credits |
| POST | `/admin/promote` | admin | Change role |

---

## Authentication

### Token Storage
```javascript
// Tokens stored in localStorage
localStorage.setItem('access_token', token);
localStorage.setItem('refresh_token', token);
localStorage.setItem('user', JSON.stringify(user));
```

### Auth Flow
```
┌─────────────────┐
│   Page Load     │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ Check localStorage│
│ for tokens      │
└────────┬────────┘
         │
    ┌────┴────┐
    ▼         ▼
 Tokens?    No Tokens
    │           │
    ▼           ▼
┌─────────┐  ┌─────────┐
│Validate │  │Show Login│
│via /me  │  │  Button  │
└────┬────┘  └─────────┘
     │
┌────┴────┐
▼         ▼
Valid   Invalid
  │         │
  ▼         ▼
Show UI   Clear tokens
          Show Login
```

### Token Refresh
```javascript
// Automatic refresh on 401
if (response.status === 401 && authenticated) {
    const refreshed = await this.refreshAccessToken();
    if (refreshed) {
        // Retry original request
        return this.request(endpoint, options);
    } else {
        // Force logout
        this.clearTokens();
        window.dispatchEvent(new CustomEvent('auth:logout'));
    }
}
```

### Google OAuth Callback
```javascript
// auth.js handles callback on page load
handleGoogleCallback(params) {
    const accessToken = params.get('access_token');
    const refreshToken = params.get('refresh_token');
    const userJson = params.get('user');
    
    if (accessToken) {
        this.accessToken = accessToken;
        this.refreshToken = refreshToken;
        this.user = JSON.parse(decodeURIComponent(userJson));
        this.saveTokens();
        // Clean URL
        window.history.replaceState({}, '', window.location.pathname);
    }
}
```

---

## State Management

### Module State Pattern
Each module maintains its own state:
```javascript
class Jobs {
    constructor() {
        this.jobs = [];           // Current job list
        this.totalJobs = 0;       // Total count
        this.currentPage = 1;     // Pagination
        this.filters = {          // Filter state
            search: '',
            work_type: '',
            location: '',
            status: ''
        };
    }
}
```

### Event-Based Communication
```javascript
// Dispatch custom events for cross-module communication
window.dispatchEvent(new CustomEvent('auth:changed'));
window.dispatchEvent(new CustomEvent('auth:logout'));
window.dispatchEvent(new CustomEvent('credits:updated', { 
    detail: { credits: 100 } 
}));

// Listen for events
window.addEventListener('auth:changed', () => {
    this.loadJobs();  // Reload data when auth changes
});

window.addEventListener('auth:logout', () => {
    this.jobs = [];
    this.render();
});
```

### UI State Sync
```javascript
// After state change, call render
async loadJobs() {
    const response = await api.getJobs(params);
    this.jobs = response.jobs;          // Update state
    this.totalJobs = response.total;
    this.render();                       // Update UI
    this.updateStats();                  // Update counts
}

render() {
    const grid = document.getElementById('jobs-grid');
    grid.innerHTML = this.jobs.map(job => 
        this.renderJobCard(job)
    ).join('');
    this.attachEventListeners();
}
```

---

## Styling

### CSS Variables (Theming)
```css
:root {
    /* Colors */
    --primary: #6366f1;
    --primary-dark: #4f46e5;
    --success: #10b981;
    --warning: #f59e0b;
    --error: #ef4444;
    
    /* Background */
    --bg-primary: #0f172a;
    --bg-secondary: #1e293b;
    --bg-tertiary: #334155;
    
    /* Text */
    --text-primary: #f8fafc;
    --text-secondary: #94a3b8;
    
    /* Spacing */
    --spacing-xs: 0.25rem;
    --spacing-sm: 0.5rem;
    --spacing-md: 1rem;
    --spacing-lg: 1.5rem;
    --spacing-xl: 2rem;
    
    /* Border radius */
    --radius-sm: 0.25rem;
    --radius-md: 0.5rem;
    --radius-lg: 1rem;
}
```

### Component Classes
```css
/* Buttons */
.btn { }
.btn-primary { background: var(--primary); }
.btn-secondary { background: var(--bg-tertiary); }
.btn-success { background: var(--success); }

/* Cards */
.job-card { }
.contest-card { }

/* Tags */
.job-tag { }
.job-tag.remote { background: var(--success); }

/* Status badges */
.job-status { }
.status-new { }
.status-saved { }
.status-applied { }
.status-hidden { }

/* Score indicators */
.job-score { }
.score-high { color: var(--success); }
.score-medium { color: var(--warning); }
.score-low { color: var(--error); }
```

### Responsive Design
```css
/* Mobile-first approach */
.card-grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 1rem;
}

@media (min-width: 768px) {
    .card-grid {
        grid-template-columns: repeat(2, 1fr);
    }
}

@media (min-width: 1024px) {
    .card-grid {
        grid-template-columns: repeat(3, 1fr);
    }
}
```

---

## Configuration

### Environment Variables
Create `.env` file (optional - defaults work for local dev):
```bash
API_BASE_URL=http://localhost:8000
```

### config.js
```javascript
const CONFIG = {
    // API
    API_BASE_URL: 'http://localhost:8000',
    
    // Pagination
    DEFAULT_PAGE_SIZE: 20,
    
    // UI
    TOAST_DURATION: 3000,
    
    // Credits (for display only - actual costs are from backend)
    DEFAULT_CREDITS: 250,
    CREDIT_COSTS: {
        REFRESH_JOBS: 40,
        SEARCH: 5,
        REFRESH_CALENDAR: 40
    }
};

export default CONFIG;
```

### Cache Busting
Version query params prevent caching issues:
```html
<script type="module" src="js/app.js?v=11"></script>
```

Update version after changes:
```javascript
// In js files
import api from './api.js?v=11';
import CONFIG from './config.js?v=11';
```

---

## Integration Guide

### Adding a New Feature

#### 1. Add HTML
```html
<!-- In index.html -->
<section id="new-feature-tab" class="tab-content">
    <div class="section-header">
        <h2>🆕 New Feature</h2>
    </div>
    <div id="new-feature-content"></div>
</section>
```

#### 2. Add Navigation
```html
<nav class="tabs">
    <!-- Existing tabs -->
    <button class="tab-btn" data-tab="new-feature">New Feature</button>
</nav>
```

#### 3. Create Module
```javascript
// js/newFeature.js
import api from './api.js?v=11';
import { showToast, showLoading, hideLoading } from './utils.js?v=11';

class NewFeature {
    constructor() {
        this.data = [];
    }
    
    init() {
        this.setupEventListeners();
    }
    
    setupEventListeners() {
        // Add listeners
    }
    
    async loadData() {
        showLoading();
        try {
            const response = await api.getNewData();
            this.data = response.items;
            this.render();
        } catch (error) {
            showToast(error.message, 'error');
        } finally {
            hideLoading();
        }
    }
    
    render() {
        const container = document.getElementById('new-feature-content');
        container.innerHTML = this.data.map(item => 
            this.renderItem(item)
        ).join('');
    }
    
    renderItem(item) {
        return `<div class="item">${item.name}</div>`;
    }
}

const newFeature = new NewFeature();
export default newFeature;
```

#### 4. Initialize in app.js
```javascript
import newFeature from './newFeature.js?v=11';

document.addEventListener('DOMContentLoaded', () => {
    // ... existing init
    newFeature.init();
});
```

#### 5. Add API Method
```javascript
// In api.js
async getNewData(params = {}) {
    return this.request('/new-endpoint', { params });
}
```

### Adding a New API Endpoint

#### Frontend Side
```javascript
// 1. Add method to api.js
async newEndpoint(data) {
    return this.request('/new-endpoint', {
        method: 'POST',
        body: data
    });
}

// 2. Use in module
try {
    const result = await api.newEndpoint({ key: 'value' });
    showToast('Success!', 'success');
} catch (error) {
    if (error.status === 402) {
        showToast('Not enough credits', 'error');
    } else {
        showToast(error.message, 'error');
    }
}
```

### Handling Credits
```javascript
// Check credits before expensive action
if (auth.user.credits < CONFIG.CREDIT_COSTS.REFRESH_JOBS && auth.user.role !== 'admin') {
    showToast(`Need ${CONFIG.CREDIT_COSTS.REFRESH_JOBS} credits`, 'error');
    return;
}

// Refresh user after credit deduction
await auth.refreshUser();
```

### Working with Modals
```javascript
// Show modal
const modal = document.getElementById('modal-id');
modal.classList.add('active');

// Close modal
modal.classList.remove('active');

// Close on outside click
modal.addEventListener('click', (e) => {
    if (e.target === modal) {
        modal.classList.remove('active');
    }
});

// Close on X button
modal.querySelector('.modal-close').addEventListener('click', () => {
    modal.classList.remove('active');
});
```

---

## Common Patterns

### Loading State
```javascript
async loadData() {
    showLoading();
    try {
        // ... async operation
    } catch (error) {
        showToast(error.message, 'error');
    } finally {
        hideLoading();
    }
}
```

### Filter Pattern
```javascript
handleFilterChange() {
    this.filters.status = document.getElementById('status-filter').value;
    this.currentPage = 1;  // Reset to first page
    this.loadData();
}
```

### Pagination Pattern
```javascript
changePage(delta) {
    const maxPage = Math.ceil(this.total / this.pageSize);
    const newPage = this.currentPage + delta;
    if (newPage >= 1 && newPage <= maxPage) {
        this.currentPage = newPage;
        this.loadData();
    }
}

updatePagination() {
    const maxPage = Math.ceil(this.total / this.pageSize);
    document.getElementById('prev-btn').disabled = this.currentPage <= 1;
    document.getElementById('next-btn').disabled = this.currentPage >= maxPage;
    document.getElementById('page-info').textContent = 
        `Page ${this.currentPage} of ${maxPage}`;
}
```

### Event Delegation
```javascript
// Instead of adding listeners to each item
grid.querySelectorAll('.item').forEach(item => {
    item.addEventListener('click', handler);
});

// Use event delegation on parent
grid.addEventListener('click', (e) => {
    const item = e.target.closest('.item');
    if (item) {
        const id = item.dataset.id;
        this.handleItemClick(id);
    }
});
```

---

## Troubleshooting

### Common Issues

**1. API calls failing with CORS error**
- Check backend CORS settings
- Verify `API_BASE_URL` in config.js
- Ensure backend is running

**2. Module not found errors**
- Check import paths include version (`?v=11`)
- Verify file exists
- Check browser console for exact error

**3. UI not updating after state change**
- Ensure `render()` is called after state update
- Check if DOM elements exist
- Verify event listeners are attached

**4. Token issues**
- Clear localStorage and re-login
- Check token expiration
- Verify refresh token flow

**5. Credits not updating**
- Call `auth.refreshUser()` after operations
- Check if admin role bypasses credits

### Debug Mode
```javascript
// Add to api.js for debugging
console.log(`📡 API ${method} ${endpoint}`, { authenticated, hasBody: !!body });
```

---

*Last Updated: December 25, 2025*
