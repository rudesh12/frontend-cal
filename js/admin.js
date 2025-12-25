// ═══════════════════════════════════════════════════════════════════
// ADMIN - Admin Panel Module
// ═══════════════════════════════════════════════════════════════════

import api from './api.js?v=7';
import auth from './auth.js?v=7';
import { showToast, showLoading, hideLoading, debounce, escapeHtml, formatDate } from './utils.js?v=7';

class Admin {
    constructor() {
        this.users = [];
        this.totalUsers = 0;
        this.currentPage = 1;
        this.pageSize = 20;
        this.filters = {
            search: '',
            role: '',
            is_active: ''
        };
    }
    
    // Initialize admin module
    init() {
        this.setupEventListeners();
    }
    
    // Setup event listeners
    setupEventListeners() {
        // Search input
        document.getElementById('admin-search')?.addEventListener('input',
            debounce(() => this.handleFilterChange(), 300)
        );
        
        // Role filter
        document.getElementById('admin-role-filter')?.addEventListener('change', () => {
            this.handleFilterChange();
        });
        
        // Status filter
        document.getElementById('admin-status-filter')?.addEventListener('change', () => {
            this.handleFilterChange();
        });
        
        // Listen for auth changes
        window.addEventListener('auth:changed', (e) => {
            if (e.detail?.user?.role === 'admin') {
                this.loadUsers();
            }
        });
    }
    
    // Handle filter changes
    handleFilterChange() {
        this.filters.search = document.getElementById('admin-search')?.value || '';
        this.filters.role = document.getElementById('admin-role-filter')?.value || '';
        this.filters.is_active = document.getElementById('admin-status-filter')?.value || '';
        
        this.currentPage = 1;
        this.loadUsers();
    }
    
    // Load users from API
    async loadUsers() {
        if (!auth.isAdmin()) {
            this.renderEmptyState('Admin access required');
            return;
        }
        
        showLoading();
        
        try {
            const params = {
                page: this.currentPage,
                page_size: this.pageSize
            };
            
            if (this.filters.search) params.search = this.filters.search;
            if (this.filters.role) params.role = this.filters.role;
            if (this.filters.is_active !== '') params.is_active = this.filters.is_active === 'true';
            
            const response = await api.getUsers(params);
            
            this.users = response.users || response.items || response;
            this.totalUsers = response.total || this.users.length;
            
            this.render();
            this.updateStats();
        } catch (error) {
            showToast(error.message || 'Failed to load users', 'error');
            this.renderEmptyState('Failed to load users');
        } finally {
            hideLoading();
        }
    }
    
    // Render users table
    render() {
        const container = document.getElementById('users-table-body');
        if (!container) return;
        
        if (!this.users.length) {
            this.renderEmptyState('No users found');
            return;
        }
        
        container.innerHTML = this.users.map(user => this.renderUserRow(user)).join('');
        
        // Add event listeners for user actions
        container.querySelectorAll('tr').forEach(row => {
            const userId = row.dataset.userId;
            
            row.querySelector('.role-select')?.addEventListener('change', (e) => {
                this.updateRole(userId, e.target.value);
            });
            
            row.querySelector('.credits-btn')?.addEventListener('click', () => {
                this.showCreditsModal(userId);
            });
            
            row.querySelector('.toggle-active-btn')?.addEventListener('click', () => {
                this.toggleActive(userId);
            });
        });
    }
    
    // Render single user row
    renderUserRow(user) {
        const isCurrentUser = user.email === auth.user?.email;
        
        return `
            <tr data-user-id="${user.id || user._id}">
                <td>${escapeHtml(user.email)}</td>
                <td>
                    <select class="role-select" ${isCurrentUser ? 'disabled' : ''}>
                        <option value="user" ${user.role === 'user' ? 'selected' : ''}>User</option>
                        <option value="admin" ${user.role === 'admin' ? 'selected' : ''}>Admin</option>
                    </select>
                </td>
                <td>
                    <span class="user-credits">${user.credits}</span>
                    <button class="btn btn-sm btn-secondary credits-btn">Edit</button>
                </td>
                <td>
                    <span class="job-status ${user.is_active ? 'status-applied' : 'status-hidden'}">
                        ${user.is_active ? 'Active' : 'Inactive'}
                    </span>
                </td>
                <td>${formatDate(user.created_at)}</td>
                <td>
                    <button class="btn btn-sm btn-secondary toggle-active-btn" ${isCurrentUser ? 'disabled' : ''}>
                        ${user.is_active ? 'Deactivate' : 'Activate'}
                    </button>
                </td>
            </tr>
        `;
    }
    
    // Render empty state
    renderEmptyState(message) {
        const container = document.getElementById('users-table-body');
        if (!container) return;
        
        container.innerHTML = `
            <tr>
                <td colspan="6" style="text-align: center; padding: 2rem;">
                    <div class="empty-state-icon">👥</div>
                    <p>${message}</p>
                </td>
            </tr>
        `;
    }
    
    // Update stats
    updateStats() {
        const totalEl = document.getElementById('admin-total-users');
        const activeEl = document.getElementById('admin-active-users');
        const adminEl = document.getElementById('admin-admin-users');
        
        if (totalEl) totalEl.textContent = this.totalUsers;
        
        const active = this.users.filter(u => u.is_active).length;
        const admins = this.users.filter(u => u.role === 'admin').length;
        
        if (activeEl) activeEl.textContent = active;
        if (adminEl) adminEl.textContent = admins;
    }
    
    // Update user role
    async updateRole(userId, newRole) {
        const user = this.users.find(u => (u.id || u._id) === userId);
        if (!user) return;
        
        try {
            await api.updateUserRole(user.email, newRole);
            showToast('Role updated successfully!', 'success');
            
            user.role = newRole;
            this.updateStats();
        } catch (error) {
            showToast(error.message || 'Failed to update role', 'error');
            this.loadUsers(); // Reload to reset
        }
    }
    
    // Show credits modal
    showCreditsModal(userId) {
        const user = this.users.find(u => (u.id || u._id) === userId);
        if (!user) return;
        
        const newCredits = prompt(`Enter new credits for ${user.email}:`, user.credits);
        
        if (newCredits !== null) {
            const credits = parseInt(newCredits, 10);
            if (isNaN(credits) || credits < 0) {
                showToast('Please enter a valid number', 'error');
                return;
            }
            this.updateCredits(user, credits);
        }
    }
    
    // Update user credits
    async updateCredits(user, newCredits) {
        try {
            await api.updateUserCredits(user.email, newCredits, user.credits);
            showToast('Credits updated successfully!', 'success');
            
            user.credits = newCredits;
            this.render();
        } catch (error) {
            showToast(error.message || 'Failed to update credits', 'error');
        }
    }
    
    // Toggle user active status
    async toggleActive(userId) {
        try {
            await api.toggleUserActive(userId);
            showToast('User status updated!', 'success');
            
            const user = this.users.find(u => (u.id || u._id) === userId);
            if (user) user.is_active = !user.is_active;
            this.render();
            this.updateStats();
        } catch (error) {
            showToast(error.message || 'Failed to update status', 'error');
        }
    }
}

// Export singleton
const admin = new Admin();
export default admin;
