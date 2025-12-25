// ═══════════════════════════════════════════════════════════════════
// CONTESTS - Contests Module
// ═══════════════════════════════════════════════════════════════════

import api from './api.js?v=7';
import CONFIG from './config.js?v=7';
import auth from './auth.js?v=7';
import { showToast, showLoading, hideLoading, debounce, escapeHtml, formatDateTime } from './utils.js?v=7';

class Contests {
    constructor() {
        this.contests = [];
        this.totalContests = 0;
        this.currentPage = 1;
        this.pageSize = CONFIG.DEFAULT_PAGE_SIZE;
        this.filters = {
            search: '',
            category: '',
            platform: '',
            upcoming_only: true,
            sort_by: 'start_time',
            sort_order: 'asc'
        };
        this.countdownIntervals = [];
    }
    
    // Initialize contests module
    init() {
        this.setupEventListeners();
    }
    
    // Setup event listeners
    setupEventListeners() {
        // Search input
        document.getElementById('contests-search')?.addEventListener('input',
            debounce(() => this.handleFilterChange(), 300)
        );
        
        // Category filter
        document.getElementById('contests-category')?.addEventListener('change', () => {
            this.handleFilterChange();
        });
        
        // Platform filter
        document.getElementById('contests-platform')?.addEventListener('change', () => {
            this.handleFilterChange();
        });
        
        // Upcoming only checkbox
        document.getElementById('contests-upcoming')?.addEventListener('change', () => {
            this.handleFilterChange();
        });
        
        // Refresh button
        document.getElementById('refresh-contests-btn')?.addEventListener('click', () => {
            this.handleRefresh();
        });
        
        // Pagination
        document.getElementById('contests-prev')?.addEventListener('click', () => {
            this.changePage(-1);
        });
        
        document.getElementById('contests-next')?.addEventListener('click', () => {
            this.changePage(1);
        });
        
        // Listen for auth changes
        window.addEventListener('auth:changed', () => {
            this.loadContests();
        });
    }
    
    // Handle filter changes
    handleFilterChange() {
        this.filters.search = document.getElementById('contests-search')?.value || '';
        this.filters.category = document.getElementById('contests-category')?.value || '';
        this.filters.platform = document.getElementById('contests-platform')?.value || '';
        this.filters.upcoming_only = document.getElementById('contests-upcoming')?.checked || false;
        
        this.currentPage = 1;
        this.loadContests();
    }
    
    // Load contests from API
    async loadContests() {
        if (!auth.isAuthenticated) {
            this.renderEmptyState('Please login to view contests');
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
            
            if (this.filters.search) params.search = this.filters.search;
            if (this.filters.category) params.category = this.filters.category;
            if (this.filters.platform) params.platform = this.filters.platform;
            if (this.filters.upcoming_only) params.upcoming_only = true;
            
            const response = await api.getContests(params);
            
            this.contests = response.contests || response.items || response;
            this.totalContests = response.total || this.contests.length;
            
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
                showToast(error.message || 'Failed to load contests', 'error');
            }
            this.renderEmptyState('Failed to load contests');
        } finally {
            hideLoading();
        }
    }
    
    // Refresh contests (costs credits)
    async handleRefresh() {
        if (!auth.isAuthenticated) {
            showToast('Please login first', 'error');
            return;
        }
        
        if (auth.user.credits < CONFIG.CREDIT_COSTS.REFRESH_CALENDAR && auth.user.role !== 'admin') {
            showToast(`Not enough credits. Need ${CONFIG.CREDIT_COSTS.REFRESH_CALENDAR} credits.`, 'error');
            return;
        }
        
        showLoading();
        
        try {
            await api.refreshContests();
            await auth.refreshUser(); // Update credits display
            await this.loadContests();
            showToast('Contests refreshed!', 'success');
        } catch (error) {
            showToast(error.message || 'Failed to refresh contests', 'error');
        } finally {
            hideLoading();
        }
    }
    
    // Render contests grid
    render() {
        // Clear existing countdown intervals
        this.countdownIntervals.forEach(clearInterval);
        this.countdownIntervals = [];
        
        const grid = document.getElementById('contests-grid');
        if (!grid) return;
        
        if (!this.contests.length) {
            this.renderEmptyState('No contests found');
            return;
        }
        
        grid.innerHTML = this.contests.map(contest => this.renderContestCard(contest)).join('');
        
        // Setup countdown timers
        this.setupCountdowns();
        
        // Add event listeners for contest actions
        grid.querySelectorAll('.contest-card').forEach(card => {
            const contestId = card.dataset.contestId;
            
            card.querySelector('.calendar-btn')?.addEventListener('click', (e) => {
                e.stopPropagation();
                this.addToCalendar(contestId);
            });
            
            card.querySelector('.visit-btn')?.addEventListener('click', (e) => {
                e.stopPropagation();
                this.visitContest(contestId);
            });
            
            card.querySelector('.detail-btn')?.addEventListener('click', (e) => {
                e.stopPropagation();
                this.showContestDetail(contestId);
            });
            
            // Click on card also shows detail
            card.addEventListener('click', () => {
                this.showContestDetail(contestId);
            });
        });
        
        this.updatePagination();
    }
    
    // Render single contest card
    renderContestCard(contest) {
        const categoryClass = this.getCategoryClass(contest.category);
        const startDate = contest.start_time || contest.date;
        const endDate = contest.end_time || contest.end_date;
        
        // Calculate status
        const now = new Date();
        const start = startDate ? new Date(startDate) : null;
        const end = endDate ? new Date(endDate) : null;
        
        let statusBadge = '';
        if (start && end) {
            if (now < start) {
                statusBadge = '<span class="job-tag" style="background: var(--primary);">⏳ Upcoming</span>';
            } else if (now >= start && now <= end) {
                statusBadge = '<span class="job-tag" style="background: var(--success);">🔴 Live Now</span>';
            } else {
                statusBadge = '<span class="job-tag" style="background: var(--text-secondary);">✓ Ended</span>';
            }
        }
        
        return `
            <div class="contest-card" data-contest-id="${contest.id || contest._id}" style="cursor: pointer;">
                <div class="contest-card-header">
                    <h3 class="contest-title">${escapeHtml(contest.name || contest.title)}</h3>
                    <span class="contest-category ${categoryClass}">${escapeHtml(contest.category || 'Contest')}</span>
                </div>
                
                <p class="contest-platform">🏆 ${escapeHtml(contest.platform || 'Unknown Platform')}</p>
                
                <div class="contest-time">
                    <span>🗓️ ${formatDateTime(startDate)}</span>
                    ${contest.duration ? `<span>⏱️ ${this.formatDuration(contest.duration)}</span>` : ''}
                    ${statusBadge}
                </div>
                
                <div class="contest-countdown" data-start="${startDate}" style="font-weight: bold; color: var(--primary); margin: 0.5rem 0;">
                    ${this.getCountdownText(startDate)}
                </div>
                
                <div class="contest-actions">
                    <button class="btn btn-sm btn-primary calendar-btn">
                        📅 Calendar
                    </button>
                    ${contest.url ? `
                        <button class="btn btn-sm btn-success visit-btn">
                            🔗 Visit
                        </button>
                    ` : ''}
                    <button class="btn btn-sm btn-secondary detail-btn">
                        📋 Details
                    </button>
                </div>
            </div>
        `;
    }
    
    // Get category CSS class
    getCategoryClass(category) {
        const map = {
            'dsa': 'category-dsa',
            'competitive': 'category-dsa',
            'ml': 'category-ml',
            'machine learning': 'category-ml',
            'hackathon': 'category-hackathon',
            'ctf': 'category-contest',
            'contest': 'category-contest'
        };
        return map[category?.toLowerCase()] || 'category-contest';
    }
    
    // Render empty state
    renderEmptyState(message) {
        const grid = document.getElementById('contests-grid');
        if (!grid) return;
        
        grid.innerHTML = `
            <div class="empty-state" style="grid-column: 1 / -1;">
                <div class="empty-state-icon">🏆</div>
                <p>${message}</p>
            </div>
        `;
    }
    
    // Update stats bar
    updateStats() {
        const totalEl = document.getElementById('contests-total');
        const upcomingEl = document.getElementById('contests-upcoming-count');
        
        if (totalEl) totalEl.textContent = this.totalContests;
        
        const now = new Date();
        const upcoming = this.contests.filter(c => new Date(c.start_time) > now).length;
        if (upcomingEl) upcomingEl.textContent = upcoming;
    }
    
    // Update pagination controls
    updatePagination() {
        const totalPages = Math.ceil(this.totalContests / this.pageSize);
        
        document.getElementById('contests-page-info').textContent = 
            `Page ${this.currentPage} of ${totalPages || 1}`;
        
        document.getElementById('contests-prev').disabled = this.currentPage <= 1;
        document.getElementById('contests-next').disabled = this.currentPage >= totalPages;
    }
    
    // Change page
    changePage(delta) {
        const totalPages = Math.ceil(this.totalContests / this.pageSize);
        const newPage = this.currentPage + delta;
        
        if (newPage >= 1 && newPage <= totalPages) {
            this.currentPage = newPage;
            this.loadContests();
        }
    }
    
    // Setup countdown timers
    setupCountdowns() {
        const countdownEls = document.querySelectorAll('.contest-countdown');
        
        countdownEls.forEach(el => {
            const startTime = el.dataset.start;
            
            const updateCountdown = () => {
                el.textContent = this.getCountdownText(startTime);
            };
            
            updateCountdown();
            const interval = setInterval(updateCountdown, 60000); // Update every minute
            this.countdownIntervals.push(interval);
        });
    }
    
    // Get countdown text
    getCountdownText(startTimeStr) {
        const now = new Date();
        const startTime = new Date(startTimeStr);
        const diff = startTime - now;
        
        if (diff < 0) {
            return '🔴 Started';
        }
        
        const days = Math.floor(diff / (1000 * 60 * 60 * 24));
        const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
        const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
        
        if (days > 0) {
            return `⏰ Starts in ${days}d ${hours}h`;
        } else if (hours > 0) {
            return `⏰ Starts in ${hours}h ${minutes}m`;
        } else {
            return `⏰ Starts in ${minutes}m`;
        }
    }
    
    // Add contest to calendar
    async addToCalendar(contestId) {
        const contest = this.contests.find(c => (c.id || c._id) === contestId);
        if (!contest) return;
        
        try {
            // Try API first
            await api.addContestToCalendar(contestId);
            showToast('Added to calendar!', 'success');
        } catch (error) {
            // Fallback to generating ICS file
            this.downloadICS(contest);
        }
    }
    
    // Download ICS file
    downloadICS(contest) {
        const startDate = new Date(contest.start_time);
        const endDate = contest.end_time 
            ? new Date(contest.end_time) 
            : new Date(startDate.getTime() + (contest.duration || 120) * 60000);
        
        const ics = `BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//Contest Finder//EN
BEGIN:VEVENT
UID:${contest.id || contest._id}@contestfinder
DTSTAMP:${this.formatICSDate(new Date())}
DTSTART:${this.formatICSDate(startDate)}
DTEND:${this.formatICSDate(endDate)}
SUMMARY:${contest.name || contest.title}
DESCRIPTION:${contest.platform || ''} Contest\\n${contest.url || ''}
URL:${contest.url || ''}
END:VEVENT
END:VCALENDAR`;
        
        const blob = new Blob([ics], { type: 'text/calendar' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${contest.name || 'contest'}.ics`;
        a.click();
        URL.revokeObjectURL(url);
        
        showToast('Calendar file downloaded!', 'success');
    }
    
    // Format date for ICS
    formatICSDate(date) {
        return date.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
    }
    
    // Visit contest URL
    visitContest(contestId) {
        const contest = this.contests.find(c => (c.id || c._id) === contestId);
        if (contest?.url) {
            window.open(contest.url, '_blank');
        }
    }
    
    // Show contest detail modal
    showContestDetail(contestId) {
        const contest = this.contests.find(c => (c.id || c._id) === contestId);
        if (!contest) return;
        
        // Use the job detail modal (reuse existing modal)
        const modal = document.getElementById('job-detail-modal');
        const content = document.getElementById('job-detail-content');
        
        if (!modal || !content) return;
        
        const startDate = contest.start_time || contest.date;
        const endDate = contest.end_time || contest.end_date;
        
        // Format dates
        const startStr = startDate ? new Date(startDate).toLocaleString('en-US', {
            weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
            hour: '2-digit', minute: '2-digit', timeZoneName: 'short'
        }) : 'TBA';
        
        const endStr = endDate ? new Date(endDate).toLocaleString('en-US', {
            weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
            hour: '2-digit', minute: '2-digit', timeZoneName: 'short'
        }) : 'TBA';
        
        // Calculate status
        const now = new Date();
        const start = startDate ? new Date(startDate) : null;
        const end = endDate ? new Date(endDate) : null;
        
        let statusText = 'Unknown';
        let statusColor = 'var(--text-secondary)';
        if (start && end) {
            if (now < start) {
                statusText = '⏳ Upcoming';
                statusColor = 'var(--primary)';
            } else if (now >= start && now <= end) {
                statusText = '🔴 Live Now!';
                statusColor = 'var(--success)';
            } else {
                statusText = '✓ Ended';
                statusColor = 'var(--text-secondary)';
            }
        }
        
        // Duration
        const durationStr = contest.duration ? this.formatDuration(contest.duration / 60) : 'Unknown';
        
        content.innerHTML = `
            <h3>🏆 ${escapeHtml(contest.name || contest.title)}</h3>
            <p style="font-size: 1.2rem; color: var(--primary); margin-bottom: 1rem;">
                ${escapeHtml(contest.platform || 'Unknown Platform')}
            </p>
            
            <!-- Contest Status -->
            <div style="text-align: center; padding: 1rem; background: var(--bg-secondary); border-radius: 8px; margin-bottom: 1rem;">
                <span style="font-size: 1.5rem; font-weight: bold; color: ${statusColor};">${statusText}</span>
                <div class="contest-countdown" data-start="${startDate}" style="font-size: 1.2rem; margin-top: 0.5rem;">
                    ${this.getCountdownText(startDate)}
                </div>
            </div>
            
            <!-- Key Info Grid -->
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 1rem; margin: 1rem 0; padding: 1rem; background: var(--bg-secondary); border-radius: 8px;">
                <div>
                    <strong style="color: var(--text-secondary);">📅 Start Time</strong>
                    <p>${startStr}</p>
                </div>
                <div>
                    <strong style="color: var(--text-secondary);">🏁 End Time</strong>
                    <p>${endStr}</p>
                </div>
                <div>
                    <strong style="color: var(--text-secondary);">⏱️ Duration</strong>
                    <p>${durationStr}</p>
                </div>
                <div>
                    <strong style="color: var(--text-secondary);">📍 Location</strong>
                    <p>${escapeHtml(contest.location || 'Online')}</p>
                </div>
                <div>
                    <strong style="color: var(--text-secondary);">🏷️ Category</strong>
                    <p>${escapeHtml(contest.category || 'Contest')}</p>
                </div>
                <div>
                    <strong style="color: var(--text-secondary);">📡 Platform</strong>
                    <p>${escapeHtml(contest.platform || 'Unknown')}</p>
                </div>
            </div>
            
            ${contest.tags?.length ? `
                <div style="margin: 1rem 0;">
                    <strong>🏷️ Tags:</strong>
                    <div style="margin-top: 0.5rem;">
                        ${contest.tags.map(tag => `<span class="job-tag">${escapeHtml(tag)}</span>`).join(' ')}
                    </div>
                </div>
            ` : ''}
            
            ${contest.description ? `
                <div style="margin: 1rem 0;">
                    <h4>📝 Description</h4>
                    <div style="color: var(--text-secondary); line-height: 1.7; padding: 1rem; background: var(--bg-secondary); border-radius: 8px;">
                        ${escapeHtml(contest.description)}
                    </div>
                </div>
            ` : ''}
            
            <div style="margin-top: 1.5rem; display: flex; gap: 1rem; flex-wrap: wrap;">
                ${contest.url ? `
                    <a href="${escapeHtml(contest.url)}" target="_blank" class="btn btn-success" style="font-size: 1.1rem;">
                        🚀 Go to Contest →
                    </a>
                ` : ''}
                <button onclick="contests.addToCalendar('${contestId}')" class="btn btn-primary">
                    📅 Add to Calendar
                </button>
            </div>
            
            <p style="margin-top: 1rem; font-size: 0.8rem; color: var(--text-secondary);">
                Last Updated: ${contest.last_updated ? new Date(contest.last_updated).toLocaleString() : 'Unknown'} | 
                ID: ${contest.id || contest._id}
            </p>
        `;
        
        modal.classList.add('active');
        
        // Setup countdown for this modal
        const countdownEl = content.querySelector('.contest-countdown');
        if (countdownEl) {
            const interval = setInterval(() => {
                countdownEl.textContent = this.getCountdownText(startDate);
            }, 1000);
            this.countdownIntervals.push(interval);
        }
        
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

    // Utility: Format duration (keep this one as it's specific to contests)
    formatDuration(minutes) {
        if (!minutes) return '';
        const hours = Math.floor(minutes / 60);
        const mins = minutes % 60;
        
        if (hours > 0 && mins > 0) {
            return `${hours}h ${mins}m`;
        } else if (hours > 0) {
            return `${hours}h`;
        } else {
            return `${mins}m`;
        }
    }
}

// Export singleton
const contests = new Contests();

// Make available globally for onclick handlers in modal
window.contests = contests;

export default contests;
