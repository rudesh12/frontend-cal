// ═══════════════════════════════════════════════════════════════════
// CONFIG - Application Configuration
// ═══════════════════════════════════════════════════════════════════

const CONFIG = {
    // API Base URL - reads from environment or defaults to localhost
    API_URL: 'http://localhost:8000',
    
    // Token storage keys
    STORAGE_KEYS: {
        ACCESS_TOKEN: 'access_token',
        REFRESH_TOKEN: 'refresh_token',
        USER: 'user_data'
    },
    
    // Credit costs (match backend)
    CREDIT_COSTS: {
        REFRESH_JOBS: 20,
        SEARCH_JOBS: 5,
        REFRESH_CALENDAR: 20
    },
    
    // Default credits for new users
    DEFAULT_CREDITS: 250,
    
    // Pagination
    DEFAULT_PAGE_SIZE: 20,
    
    // Job categories
    JOB_CATEGORIES: [
        { value: '', label: 'All Categories' },
        { value: 'software', label: 'Software' },
        { value: 'data', label: 'Data Science' },
        { value: 'ml', label: 'Machine Learning' },
        { value: 'web', label: 'Web Development' },
        { value: 'mobile', label: 'Mobile Development' },
        { value: 'devops', label: 'DevOps' },
        { value: 'security', label: 'Security' },
        { value: 'other', label: 'Other' }
    ],
    
    // Contest categories
    CONTEST_CATEGORIES: [
        { value: '', label: 'All Categories' },
        { value: 'dsa', label: 'DSA / Competitive' },
        { value: 'ml', label: 'Machine Learning' },
        { value: 'hackathon', label: 'Hackathon' },
        { value: 'ctf', label: 'CTF / Security' },
        { value: 'other', label: 'Other' }
    ],
    
    // Contest platforms
    CONTEST_PLATFORMS: [
        'Codeforces',
        'LeetCode',
        'AtCoder',
        'CodeChef',
        'HackerRank',
        'Kaggle',
        'TopCoder',
        'Google',
        'Other'
    ],
    
    // Job status options
    JOB_STATUSES: [
        { value: '', label: 'All Status' },
        { value: 'new', label: 'New' },
        { value: 'saved', label: 'Saved' },
        { value: 'applied', label: 'Applied' },
        { value: 'hidden', label: 'Hidden' }
    ],
    
    // Sort options
    JOB_SORT_OPTIONS: [
        { value: 'posted_date', label: 'Date Posted' },
        { value: 'score', label: 'Match Score' },
        { value: 'company', label: 'Company Name' },
        { value: 'title', label: 'Job Title' }
    ],
    
    CONTEST_SORT_OPTIONS: [
        { value: 'start_time', label: 'Start Time' },
        { value: 'end_time', label: 'End Time' },
        { value: 'name', label: 'Contest Name' }
    ]
};

// Freeze config to prevent accidental modification
Object.freeze(CONFIG);
Object.freeze(CONFIG.STORAGE_KEYS);
Object.freeze(CONFIG.CREDIT_COSTS);

export default CONFIG;
