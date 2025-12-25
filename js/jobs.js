// ═══════════════════════════════════════════════════════════════════
// JOBS - Jobs Module
// ═══════════════════════════════════════════════════════════════════

import api from './api.js?v=7';
import CONFIG from './config.js?v=7';
import auth from './auth.js?v=7';
import { showToast, showLoading, hideLoading, debounce, escapeHtml, formatDate } from './utils.js?v=7';

class Jobs {
    constructor() {
        this.jobs = [];
        this.totalJobs = 0;
        this.currentPage = 1;
        this.pageSize = CONFIG.DEFAULT_PAGE_SIZE;
        this.filters = {
            search: '',
            work_type: '',
            location: '',
            status: '',
            sort_by: 'posted_at',
            sort_order: 'desc'
        };
    }
    
    // Initialize jobs module
    init() {
        this.setupEventListeners();
    }
    
    // Setup event listeners
    setupEventListeners() {
        // Search input
        document.getElementById('jobs-search')?.addEventListener('input', 
            debounce(() => this.handleFilterChange(), 300)
        );
        
        // Work type filter
        document.getElementById('jobs-work-type')?.addEventListener('change', () => {
            this.handleFilterChange();
        });
        
        // Location filter
        document.getElementById('jobs-location')?.addEventListener('change', () => {
            this.handleFilterChange();
        });
        
        // Status filter
        document.getElementById('jobs-status')?.addEventListener('change', () => {
            this.handleFilterChange();
        });
        
        // Sort by
        document.getElementById('jobs-sort')?.addEventListener('change', () => {
            this.handleFilterChange();
        });
        
        // Refresh button
        document.getElementById('refresh-jobs-btn')?.addEventListener('click', () => {
            this.handleRefresh();
        });
        
        // Pagination
        document.getElementById('jobs-prev')?.addEventListener('click', () => {
            this.changePage(-1);
        });
        
        document.getElementById('jobs-next')?.addEventListener('click', () => {
            this.changePage(1);
        });
        
        // Listen for auth changes
        window.addEventListener('auth:changed', () => {
            this.loadJobs();
        });
    }
    
    // Handle filter changes
    handleFilterChange() {
        this.filters.search = document.getElementById('jobs-search')?.value || '';
        this.filters.work_type = document.getElementById('jobs-work-type')?.value || '';
        this.filters.location = document.getElementById('jobs-location')?.value || '';
        this.filters.status = document.getElementById('jobs-status')?.value || '';
        this.filters.sort_by = document.getElementById('jobs-sort')?.value || 'posted_at';
        
        this.currentPage = 1;
        this.loadJobs();
    }
    
    // Load jobs from API
    async loadJobs() {
        if (!auth.isAuthenticated) {
            this.renderEmptyState('Please login to view jobs');
            return;
        }
        
        showLoading();
        
        try {
            const params = {
                page: this.currentPage,
                page_size: this.pageSize,
                sort_by: this.filters.sort_by,
                sort_order: this.filters.sort_order
            };
            
            if (this.filters.search) params.role = this.filters.search;
            if (this.filters.location) params.location = this.filters.location;
            if (this.filters.status) params.status = this.filters.status;
            if (this.filters.work_type === 'remote') params.remote_only = true;
            
            const response = await api.getJobs(params);
            
            let jobs = response.jobs || response.items || response;
            
            // Client-side filter for work type (onsite/hybrid)
            if (this.filters.work_type === 'onsite') {
                jobs = jobs.filter(j => !j.is_remote);
            } else if (this.filters.work_type === 'hybrid') {
                jobs = jobs.filter(j => j.location?.toLowerCase().includes('hybrid'));
            }
            
            this.jobs = jobs;
            this.totalJobs = response.total || this.jobs.length;
            
            // Show limit message for non-admin users
            if (response.limited && response.message) {
                showToast(response.message, 'info');
            }
            
            this.render();
            this.updateStats();
        } catch (error) {
            // Handle insufficient credits
            if (error.status === 402) {
                showToast('Not enough credits for search. Need 5 credits.', 'error');
            } else {
                showToast(error.message || 'Failed to load jobs', 'error');
            }
            this.renderEmptyState('Failed to load jobs');
        } finally {
            hideLoading();
        }
    }
    
    // Refresh jobs (costs credits)
    async handleRefresh() {
        if (!auth.isAuthenticated) {
            showToast('Please login first', 'error');
            return;
        }
        
        if (auth.user.credits < CONFIG.CREDIT_COSTS.REFRESH_JOBS && auth.user.role !== 'admin') {
            showToast(`Not enough credits. Need ${CONFIG.CREDIT_COSTS.REFRESH_JOBS} credits.`, 'error');
            return;
        }
        
        showLoading();
        
        try {
            await api.refreshJobs();
            await auth.refreshUser(); // Update credits display
            await this.loadJobs();
            showToast('Jobs refreshed!', 'success');
        } catch (error) {
            showToast(error.message || 'Failed to refresh jobs', 'error');
        } finally {
            hideLoading();
        }
    }
    
    // Render jobs grid
    render() {
        const grid = document.getElementById('jobs-grid');
        if (!grid) return;
        
        if (!this.jobs.length) {
            this.renderEmptyState('No jobs found');
            return;
        }
        
        grid.innerHTML = this.jobs.map(job => this.renderJobCard(job)).join('');
        
        // Add event listeners for job actions
        grid.querySelectorAll('.job-card').forEach(card => {
            const jobId = card.dataset.jobId;
            
            card.querySelector('.save-btn')?.addEventListener('click', (e) => {
                e.stopPropagation();
                this.toggleSave(jobId);
            });
            
            card.querySelector('.apply-btn')?.addEventListener('click', (e) => {
                e.stopPropagation();
                this.markApplied(jobId);
            });
            
            card.querySelector('.hide-btn')?.addEventListener('click', (e) => {
                e.stopPropagation();
                this.toggleHide(jobId);
            });
            
            card.addEventListener('click', () => {
                this.showJobDetail(jobId);
            });
        });
        
        this.updatePagination();
    }
    
    // Render single job card
    renderJobCard(job) {
        const scoreClass = job.score >= 8 ? 'score-high' : job.score >= 5 ? 'score-medium' : 'score-low';
        const statusClass = `status-${job.status || 'new'}`;
        const isSaved = job.status === 'saved' || job.status === 'applied';
        const isHidden = job.status === 'hidden';
        
        // Format posted date
        const postedDate = job.posted_at ? new Date(job.posted_at) : null;
        const postedStr = postedDate ? this.formatTimeAgo(postedDate) : '';
        
        // Work type badge
        const workType = job.is_remote ? '🌍 Remote' : '🏢 On-site';
        
        // Employment type badge
        const empType = job.employment_type ? job.employment_type.charAt(0).toUpperCase() + job.employment_type.slice(1) : '';
        
        // Salary info
        const hasSalary = job.salary_min || job.salary_max;
        const salaryStr = hasSalary 
            ? `💰 ${job.salary_currency || '$'}${job.salary_min || '?'} - ${job.salary_max || '?'}`
            : '💰 Unpaid/Not listed';
        
        return `
            <div class="job-card" data-job-id="${job.id || job._id}">
                <div class="job-card-header">
                    <h3 class="job-title">${escapeHtml(job.title)}</h3>
                    ${job.score ? `<span class="job-score ${scoreClass}">${job.score}</span>` : ''}
                </div>
                
                <p class="job-company">${escapeHtml(job.company || 'Unknown Company')}</p>
                
                <div class="job-meta">
                    <span class="job-tag ${job.is_remote ? 'remote' : ''}">${workType}</span>
                    ${job.location ? `<span class="job-tag">📍 ${escapeHtml(job.location)}</span>` : ''}
                    ${empType ? `<span class="job-tag">📋 ${empType}</span>` : ''}
                    ${postedStr ? `<span class="job-tag">🕐 ${postedStr}</span>` : ''}
                </div>
                
                <div class="job-meta" style="margin-top: 0.3rem;">
                    <span class="job-tag" style="font-size: 0.75rem;">${salaryStr}</span>
                    ${job.source ? `<span class="job-tag" style="font-size: 0.75rem;">📡 ${escapeHtml(job.source)}</span>` : ''}
                </div>
                
                <span class="job-status ${statusClass}">${job.status || 'new'}</span>
                
                <div class="job-actions">
                    ${job.apply_url ? `
                        <a href="${escapeHtml(job.apply_url)}" target="_blank" class="btn btn-sm btn-success" onclick="event.stopPropagation()">
                            🔗 Visit
                        </a>
                    ` : ''}
                    <button class="btn btn-sm btn-secondary save-btn">
                        ${isSaved ? '★ Saved' : '☆ Save'}
                    </button>
                    <button class="btn btn-sm btn-primary apply-btn" ${job.status === 'applied' ? 'disabled' : ''}>
                        ${job.status === 'applied' ? '✓ Applied' : 'Mark Applied'}
                    </button>
                    <button class="btn btn-sm btn-secondary hide-btn">
                        ${isHidden ? 'Unhide' : 'Hide'}
                    </button>
                </div>
            </div>
        `;
    }
    
    // Format time ago
    formatTimeAgo(date) {
        const now = new Date();
        const diff = now - date;
        const minutes = Math.floor(diff / 60000);
        const hours = Math.floor(diff / 3600000);
        const days = Math.floor(diff / 86400000);
        
        if (minutes < 60) return `${minutes}m ago`;
        if (hours < 24) return `${hours}h ago`;
        if (days < 7) return `${days}d ago`;
        return date.toLocaleDateString();
    }
    
    // Render empty state
    renderEmptyState(message) {
        const grid = document.getElementById('jobs-grid');
        if (!grid) return;
        
        grid.innerHTML = `
            <div class="empty-state" style="grid-column: 1 / -1;">
                <div class="empty-state-icon">📋</div>
                <p>${message}</p>
            </div>
        `;
    }
    
    // Update stats bar
    updateStats() {
        const totalEl = document.getElementById('jobs-total');
        const savedEl = document.getElementById('jobs-saved');
        const appliedEl = document.getElementById('jobs-applied');
        
        if (totalEl) totalEl.textContent = this.totalJobs;
        
        const saved = this.jobs.filter(j => j.status === 'saved').length;
        const applied = this.jobs.filter(j => j.status === 'applied').length;
        
        if (savedEl) savedEl.textContent = saved;
        if (appliedEl) appliedEl.textContent = applied;
    }
    
    // Update pagination controls
    updatePagination() {
        const totalPages = Math.ceil(this.totalJobs / this.pageSize);
        
        document.getElementById('jobs-page-info').textContent = 
            `Page ${this.currentPage} of ${totalPages || 1}`;
        
        document.getElementById('jobs-prev').disabled = this.currentPage <= 1;
        document.getElementById('jobs-next').disabled = this.currentPage >= totalPages;
    }
    
    // Change page
    changePage(delta) {
        const totalPages = Math.ceil(this.totalJobs / this.pageSize);
        const newPage = this.currentPage + delta;
        
        if (newPage >= 1 && newPage <= totalPages) {
            this.currentPage = newPage;
            this.loadJobs();
        }
    }
    
    // Toggle save status
    async toggleSave(jobId) {
        const job = this.jobs.find(j => (j.id || j._id) === jobId);
        if (!job) return;
        
        try {
            if (job.status === 'saved') {
                await api.unsaveJob(jobId);
                job.status = 'new';
            } else {
                await api.saveJob(jobId);
                job.status = 'saved';
            }
            this.render();
        } catch (error) {
            showToast(error.message || 'Failed to update job', 'error');
        }
    }
    
    // Mark job as applied
    async markApplied(jobId) {
        try {
            await api.applyJob(jobId);
            const job = this.jobs.find(j => (j.id || j._id) === jobId);
            if (job) job.status = 'applied';
            this.render();
            showToast('Marked as applied!', 'success');
        } catch (error) {
            showToast(error.message || 'Failed to update job', 'error');
        }
    }
    
    // Toggle hide status
    async toggleHide(jobId) {
        const job = this.jobs.find(j => (j.id || j._id) === jobId);
        if (!job) return;
        
        try {
            if (job.status === 'hidden') {
                await api.unhideJob(jobId);
                job.status = 'new';
            } else {
                await api.hideJob(jobId);
                job.status = 'hidden';
            }
            this.render();
        } catch (error) {
            showToast(error.message || 'Failed to update job', 'error');
        }
    }
    
    // Show job detail modal
    showJobDetail(jobId) {
        const job = this.jobs.find(j => (j.id || j._id) === jobId);
        if (!job) return;
        
        const modal = document.getElementById('job-detail-modal');
        const content = document.getElementById('job-detail-content');
        
        if (!modal || !content) return;
        
        // Format dates
        const postedDate = job.posted_at ? new Date(job.posted_at).toLocaleDateString('en-US', { 
            year: 'numeric', month: 'long', day: 'numeric' 
        }) : 'Unknown';
        const fetchedDate = job.fetched_at ? new Date(job.fetched_at).toLocaleDateString('en-US', { 
            year: 'numeric', month: 'long', day: 'numeric' 
        }) : '';
        
        // Salary info
        const hasSalary = job.salary_min || job.salary_max;
        const salaryStr = hasSalary 
            ? `${job.salary_currency || '$'}${job.salary_min?.toLocaleString() || '?'} - ${job.salary_max?.toLocaleString() || '?'}`
            : 'Not Listed (Possibly Unpaid)';
        
        // Work type
        const workType = job.is_remote ? '🌍 Remote' : '🏢 On-site';
        
        content.innerHTML = `
            <h3>${escapeHtml(job.title)}</h3>
            <p class="job-company" style="font-size: 1.2rem; margin-bottom: 1rem;">${escapeHtml(job.company || 'Unknown Company')}</p>
            
            <!-- Key Info Grid -->
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 1rem; margin: 1rem 0; padding: 1rem; background: var(--bg-secondary); border-radius: 8px;">
                <div>
                    <strong style="color: var(--text-secondary);">📍 Location</strong>
                    <p>${escapeHtml(job.location || 'Not specified')}</p>
                </div>
                <div>
                    <strong style="color: var(--text-secondary);">💼 Work Type</strong>
                    <p>${workType}</p>
                </div>
                <div>
                    <strong style="color: var(--text-secondary);">📋 Employment</strong>
                    <p>${job.employment_type ? job.employment_type.charAt(0).toUpperCase() + job.employment_type.slice(1) : 'Not specified'}</p>
                </div>
                <div>
                    <strong style="color: var(--text-secondary);">💰 Salary</strong>
                    <p>${salaryStr}</p>
                </div>
                <div>
                    <strong style="color: var(--text-secondary);">📅 Posted</strong>
                    <p>${postedDate}</p>
                </div>
                <div>
                    <strong style="color: var(--text-secondary);">📡 Source</strong>
                    <p>${escapeHtml(job.source || 'Unknown')}</p>
                </div>
                <div>
                    <strong style="color: var(--text-secondary);">⭐ Match Score</strong>
                    <p style="color: ${job.score >= 8 ? 'var(--success)' : job.score >= 5 ? 'var(--warning)' : 'var(--text-secondary)'}; font-weight: bold;">${job.score || 'N/A'}/10</p>
                </div>
                <div>
                    <strong style="color: var(--text-secondary);">🏷️ Status</strong>
                    <p>${job.status || 'new'}</p>
                </div>
            </div>
            
            ${job.stack_tags?.length ? `
                <div style="margin: 1rem 0;">
                    <strong>🛠️ Tech Stack:</strong>
                    <div style="margin-top: 0.5rem;">
                        ${job.stack_tags.map(tag => `<span class="job-tag">${escapeHtml(tag)}</span>`).join(' ')}
                    </div>
                </div>
            ` : ''}
            
            ${job.description ? `
                <div style="margin: 1rem 0;">
                    <h4>📝 Description</h4>
                    <div style="color: var(--text-secondary); line-height: 1.7; max-height: 400px; overflow-y: auto; padding: 1rem; background: var(--bg-secondary); border-radius: 8px;">
                        ${job.description}
                    </div>
                </div>
            ` : ''}
            
            ${job.requirements ? `
                <div style="margin: 1rem 0;">
                    <h4>✅ Requirements</h4>
                    <p style="color: var(--text-secondary); white-space: pre-wrap;">${escapeHtml(job.requirements)}</p>
                </div>
            ` : ''}
            
            ${job.notes ? `
                <div style="margin: 1rem 0;">
                    <h4>📌 Your Notes</h4>
                    <p style="color: var(--text-secondary); white-space: pre-wrap; padding: 0.5rem; background: var(--warning); border-radius: 4px;">${escapeHtml(job.notes)}</p>
                </div>
            ` : ''}
            
            <div style="margin-top: 1.5rem; display: flex; gap: 1rem; flex-wrap: wrap;">
                ${job.apply_url ? `
                    <a href="${escapeHtml(job.apply_url)}" target="_blank" class="btn btn-success" style="font-size: 1.1rem;">
                        🚀 Apply Now →
                    </a>
                ` : ''}
                ${job.canonical_url ? `
                    <a href="${escapeHtml(job.canonical_url)}" target="_blank" class="btn btn-primary">
                        View Original Posting →
                    </a>
                ` : ''}
            </div>
            
            <p style="margin-top: 1rem; font-size: 0.8rem; color: var(--text-secondary);">
                Fetched: ${fetchedDate} | ID: ${job.id || job._id}
            </p>
        `;
        
        modal.classList.add('active');
        
        // Close button
        modal.querySelector('.modal-close')?.addEventListener('click', () => {
            modal.classList.remove('active');
        });
        
        // Close on outside click
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                modal.classList.remove('active');
            }
        });
    }
}

// Export singleton
const jobs = new Jobs();
export default jobs;
