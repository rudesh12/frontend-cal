// ═══════════════════════════════════════════════════════════════════
// APP - Main Application Entry Point
// ═══════════════════════════════════════════════════════════════════

import CONFIG from './config.js?v=7';
import { showToast, showLoading, hideLoading } from './utils.js?v=7';
import auth from './auth.js?v=7';
import jobs from './jobs.js?v=7';
import contests from './contests.js?v=7';
import admin from './admin.js?v=7';

// Re-export utils for any modules that might need them
export { showToast, showLoading, hideLoading };

// ═══════════════════════════════════════════════════════════════════
// TAB NAVIGATION
// ═══════════════════════════════════════════════════════════════════

class TabManager {
    constructor() {
        this.currentTab = 'jobs';
        this.tabs = ['jobs', 'contests', 'profile', 'admin'];
    }
    
    init() {
        // Setup tab click handlers
        document.querySelectorAll('.nav-tab').forEach(tab => {
            tab.addEventListener('click', () => {
                const tabName = tab.dataset.tab;
                this.switchTab(tabName);
            });
        });
        
        // Set initial tab
        this.switchTab('jobs');
    }
    
    switchTab(tabName) {
        if (!this.tabs.includes(tabName)) return;
        
        // Check admin access
        if (tabName === 'admin' && !auth.isAdmin()) {
            showToast('Admin access required', 'error');
            return;
        }
        
        // Check auth for protected tabs
        if (['profile', 'admin'].includes(tabName) && !auth.isAuthenticated) {
            showToast('Please login first', 'warning');
            auth.showModal();
            return;
        }
        
        this.currentTab = tabName;
        
        // Update nav buttons
        document.querySelectorAll('.nav-tab').forEach(t => {
            t.classList.toggle('active', t.dataset.tab === tabName);
        });
        
        // Update content visibility
        document.querySelectorAll('.tab-content').forEach(content => {
            content.classList.toggle('active', content.id === `${tabName}-tab`);
        });
        
        // Load data for tab
        this.loadTabData(tabName);
    }
    
    loadTabData(tabName) {
        switch (tabName) {
            case 'jobs':
                if (auth.isAuthenticated) {
                    jobs.loadJobs();
                }
                break;
            case 'contests':
                if (auth.isAuthenticated) {
                    contests.loadContests();
                }
                break;
            case 'profile':
                this.loadProfile();
                break;
            case 'admin':
                admin.loadUsers();
                break;
        }
    }
    
    loadProfile() {
        if (!auth.user) return;
        
        const profileInfo = document.getElementById('profile-info');
        if (!profileInfo) return;
        
        profileInfo.innerHTML = `
            <div class="profile-row">
                <span class="profile-label">Email</span>
                <span class="profile-value">${auth.user.email}</span>
            </div>
            <div class="profile-row">
                <span class="profile-label">Role</span>
                <span class="profile-value">
                    <span class="user-role role-${auth.user.role}">${auth.user.role}</span>
                </span>
            </div>
            <div class="profile-row">
                <span class="profile-label">Credits</span>
                <span class="profile-value">${auth.user.credits}</span>
            </div>
            <div class="profile-row">
                <span class="profile-label">Account Status</span>
                <span class="profile-value">${auth.user.is_active ? '✅ Active' : '❌ Inactive'}</span>
            </div>
            <div class="profile-row">
                <span class="profile-label">Email Verified</span>
                <span class="profile-value">${auth.user.is_verified ? '✅ Verified' : '❌ Not Verified'}</span>
            </div>
            <div class="profile-row">
                <span class="profile-label">Member Since</span>
                <span class="profile-value">${auth.user.created_at ? new Date(auth.user.created_at).toLocaleDateString() : 'N/A'}</span>
            </div>
        `;
    }
}

// ═══════════════════════════════════════════════════════════════════
// INITIALIZATION
// ═══════════════════════════════════════════════════════════════════

const tabManager = new TabManager();

async function initApp() {
    console.log('🚀 Initializing Contest & Internship Finder...');
    
    // Initialize modules
    await auth.init();
    jobs.init();
    contests.init();
    admin.init();
    tabManager.init();
    
    // Listen for auth changes to update tabs
    window.addEventListener('auth:changed', (e) => {
        console.log('🔄 Auth changed event received');
        if (e.detail?.user) {
            tabManager.loadTabData(tabManager.currentTab);
        }
    });
    
    console.log('✅ App initialized successfully!');
}

// Start app when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initApp);
} else {
    initApp();
}

// Export for use in other modules
export { tabManager };
