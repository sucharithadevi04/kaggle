// State Management
let state = {
    allReleases: [],
    filteredReleases: [],
    selectedRelease: null,
    currentFilter: 'All',
    searchQuery: '',
    isLoading: false,
    lastUpdated: null,
    // Composer options
    includeBigQueryHash: true,
    includeGCPHash: true,
    includeLink: true
};

// SVG Icons Constants for UI
const ICONS = {
    calendar: `<svg viewBox="0 0 24 24"><path d="M19 4h-1V2h-2v2H8V2H6v2H5c-1.11 0-1.99.9-1.99 2L3 20c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 16H5V10h14v10zm0-12H5V6h14v6z"/></svg>`,
    externalLink: `<svg viewBox="0 0 24 24"><path d="M19 19H5V5h7V3H5c-1.11 0-2 .9-2 2v14c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2v-7h-2v7zM14 3v2h3.59l-9.83 9.83 1.41 1.41L19 6.41V10h2V3h-7z"/></svg>`,
    check: `<svg viewBox="0 0 24 24"><path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/></svg>`,
    twitter: `<svg viewBox="0 0 24 24"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>`,
    search: `<svg viewBox="0 0 24 24"><path d="M15.5 14h-.79l-.28-.27C15.41 12.59 16 11.11 16 9.5 16 5.91 13.09 3 9.5 3S3 5.91 3 9.5 5.91 16 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"/></svg>`
};

// DOM Elements
const elements = {
    refreshBtn: document.getElementById('refreshBtn'),
    lastUpdatedText: document.getElementById('lastUpdatedText'),
    statusBadge: document.getElementById('statusBadge'),
    searchInput: document.getElementById('searchInput'),
    filterPills: document.getElementById('filterPills'),
    feedList: document.getElementById('feedList'),
    composerSection: document.getElementById('composerSection'),
    toastContainer: document.getElementById('toastContainer')
};

// Initialize Application
document.addEventListener('DOMContentLoaded', () => {
    setupEventListeners();
    fetchReleases();
});

// Setup Event Listeners
function setupEventListeners() {
    elements.refreshBtn.addEventListener('click', () => {
        if (!state.isLoading) {
            fetchReleases(true);
        }
    });

    elements.searchInput.addEventListener('input', (e) => {
        state.searchQuery = e.target.value;
        filterAndRenderReleases();
    });

    // Event delegation for filter pills
    elements.filterPills.addEventListener('click', (e) => {
        if (e.target.classList.contains('filter-pill')) {
            document.querySelectorAll('.filter-pill').forEach(pill => pill.classList.remove('active'));
            e.target.classList.add('active');
            state.currentFilter = e.target.getAttribute('data-filter');
            filterAndRenderReleases();
        }
    });
}

// Fetch Release Notes
async function fetchReleases(forceRefresh = false) {
    setLoading(true);
    try {
        const url = `/api/releases${forceRefresh ? '?refresh=true' : ''}`;
        const response = await fetch(url);
        const result = await response.json();

        if (result.status === 'success' || result.status === 'warning') {
            state.allReleases = result.data;
            state.lastUpdated = new Date();
            
            // Render last updated status
            updateStatusBadge(result.status, result.source);
            updateLastUpdatedTime();
            
            if (result.status === 'warning') {
                showToast(result.message, 'warning');
            } else if (forceRefresh) {
                showToast('Release notes updated successfully!', 'success');
            }
        } else {
            throw new Error(result.message || 'Unknown server error');
        }
    } catch (error) {
        console.error('Fetch error:', error);
        showToast(`Failed to load release notes: ${error.message}`, 'error');
        updateStatusBadge('error', null);
    } finally {
        setLoading(false);
        filterAndRenderReleases();
    }
}

// Set Loading State Visuals
function setLoading(loading) {
    state.isLoading = loading;
    if (loading) {
        elements.refreshBtn.classList.add('loading');
        renderSkeletons();
    } else {
        elements.refreshBtn.classList.remove('loading');
    }
}

// Update Status Badge UI
function updateStatusBadge(status, source) {
    if (status === 'success') {
        elements.statusBadge.className = 'status-badge';
        elements.statusBadge.textContent = source === 'cache' ? 'Cached Feed' : 'Live Feed';
    } else if (status === 'warning') {
        elements.statusBadge.className = 'status-badge stale';
        elements.statusBadge.textContent = 'Stale Feed';
    } else {
        elements.statusBadge.className = 'status-badge stale';
        elements.statusBadge.textContent = 'Offline';
    }
}

// Update Last Updated Text (Live Counter)
function updateLastUpdatedTime() {
    if (!state.lastUpdated) return;
    
    const diffMs = new Date() - state.lastUpdated;
    const diffSec = Math.floor(diffMs / 1000);
    
    if (diffSec < 60) {
        elements.lastUpdatedText.textContent = 'Last updated: Just now';
    } else {
        const diffMin = Math.floor(diffSec / 60);
        elements.lastUpdatedText.textContent = `Last updated: ${diffMin} min ago`;
    }
}

// Update time text periodically
setInterval(updateLastUpdatedTime, 30000);

// Render Skeleton Loader Cards
function renderSkeletons() {
    let skeletonsHTML = '';
    for (let i = 0; i < 3; i++) {
        skeletonsHTML += `
            <div class="skeleton-card">
                <div class="skeleton-header">
                    <div class="skeleton-meta shimmer"></div>
                    <div class="skeleton-pill shimmer"></div>
                </div>
                <div class="skeleton-body">
                    <div class="skeleton-line shimmer"></div>
                    <div class="skeleton-line shimmer"></div>
                    <div class="skeleton-line shimmer"></div>
                </div>
                <div class="skeleton-footer shimmer"></div>
            </div>
        `;
    }
    elements.feedList.innerHTML = skeletonsHTML;
}

// Filter and Render Releases List
function filterAndRenderReleases() {
    if (state.isLoading) return;

    const query = state.searchQuery.toLowerCase().trim();
    
    state.filteredReleases = state.allReleases.filter(release => {
        // Tag Filter matches
        const matchesTag = state.currentFilter === 'All' || 
            release.type.toLowerCase() === state.currentFilter.toLowerCase();
            
        // Search matches text, type, or date
        const matchesSearch = !query || 
            release.date.toLowerCase().includes(query) ||
            release.type.toLowerCase().includes(query) ||
            release.content_text.toLowerCase().includes(query);
            
        return matchesTag && matchesSearch;
    });

    renderReleases();
    renderComposer();
}

// Render Releases to Page
function renderReleases() {
    if (state.filteredReleases.length === 0) {
        elements.feedList.innerHTML = `
            <div class="no-results">
                ${ICONS.search}
                <h3>No updates found</h3>
                <p>Try adjusting your search query or category filters.</p>
            </div>
        `;
        return;
    }

    elements.feedList.innerHTML = state.filteredReleases.map(release => {
        const typeClass = release.type.toLowerCase();
        const isSelected = state.selectedRelease && state.selectedRelease.id === release.id;
        
        return `
            <div class="update-card ${isSelected ? 'selected' : ''}" 
                 data-id="${release.id}" 
                 onclick="selectRelease('${release.id}')">
                <div class="card-header">
                    <div class="card-meta">
                        <span class="card-date">
                            ${ICONS.calendar}
                            ${release.date}
                        </span>
                        <span class="type-pill ${typeClass}">${release.type}</span>
                    </div>
                    <div class="card-actions">
                        <div class="select-indicator">
                            ${ICONS.check}
                        </div>
                    </div>
                </div>
                <div class="card-content">
                    ${release.content_html}
                </div>
                <div class="card-footer">
                    <a href="${release.link}" target="_blank" class="original-link" onclick="event.stopPropagation()">
                        Original Release Notes ${ICONS.externalLink}
                    </a>
                    <button class="tweet-shortcut-btn" onclick="event.stopPropagation(); quickTweet('${release.id}')">
                        ${ICONS.twitter}
                        Tweet This
                    </button>
                </div>
            </div>
        `;
    }).join('');
}

// Select a release card
window.selectRelease = function(id) {
    const release = state.allReleases.find(r => r.id === id);
    if (!release) return;

    if (state.selectedRelease && state.selectedRelease.id === id) {
        // Deselect if clicked again
        state.selectedRelease = null;
    } else {
        state.selectedRelease = release;
    }
    
    // Rerender list to show highlighted card and refresh composer
    renderReleases();
    renderComposer();
};

// Render Twitter Composer Panel
function renderComposer() {
    if (!state.selectedRelease) {
        elements.composerSection.innerHTML = `
            <div class="composer-card">
                <div class="composer-header">
                    <h2>
                        ${ICONS.twitter}
                        X Composer
                    </h2>
                    <p>Select any BigQuery update to draft a post</p>
                </div>
                <div class="empty-composer-state">
                    ${ICONS.twitter}
                    <h3>No update selected</h3>
                    <p>Click on any release card in the feed to start customizing your tweet.</p>
                </div>
            </div>
        `;
        return;
    }

    const release = state.selectedRelease;
    const typeEmoji = getEmojiForType(release.type);
    
    // If first render of this selected release, pre-populate default text
    if (!release.customTweetText) {
        // Generate a clean summary of text
        let snippet = release.content_text;
        
        // Remove trailing sentences to fit character limits if needed
        // But leave enough text. We will compose in parts.
        release.baseText = `${typeEmoji} BigQuery [${release.type}] (${release.date}): ${snippet}`;
        
        // Trim if standard parts exceed 180 chars to leave space for hashtags and link
        if (release.baseText.length > 200) {
            release.baseText = release.baseText.substring(0, 197) + '...';
        }
        
        release.customTweetText = release.baseText;
    }

    elements.composerSection.innerHTML = `
        <div class="composer-card has-selection">
            <div class="composer-header">
                <h2>
                    ${ICONS.twitter}
                    X Composer
                </h2>
                <p>Customize your post before sharing</p>
            </div>
            
            <div class="tweet-mockup">
                <div class="mockup-user">
                    <div class="mockup-avatar">
                        <svg viewBox="0 0 24 24"><path d="M19.35 10.04C18.67 6.59 15.64 4 12 4 9.11 4 6.6 5.64 5.35 8.04 2.34 8.36 0 10.91 0 14c0 3.31 2.69 6 6 6h13c2.76 0 5-2.24 5-5 0-2.64-2.05-4.78-4.65-4.96zM19 18H6c-2.21 0-4-1.79-4-4 0-2.05 1.53-3.76 3.56-3.97l1.07-.11.5-.95C8.08 7.14 9.94 6 12 6c2.62 0 4.88 1.86 5.39 4.43l.3 1.5 1.53.11c1.56.1 2.78 1.41 2.78 2.96 0 1.65-1.35 3-3 3z"/></svg>
                    </div>
                    <div class="mockup-names">
                        <span class="mockup-display">Google Cloud BigQuery Updates</span>
                        <span class="mockup-username">@BigQueryNotes</span>
                    </div>
                </div>
                
                <div class="tweet-editor-wrapper">
                    <textarea id="tweetTextarea" 
                              class="tweet-textarea" 
                              placeholder="What's happening in BigQuery?" 
                              oninput="updateTweetText(this.value)">${release.customTweetText}</textarea>
                </div>
                
                <div class="composer-options">
                    <label class="option-checkbox">
                        <input type="checkbox" id="chkBigQuery" ${state.includeBigQueryHash ? 'checked' : ''} onchange="toggleOption('includeBigQueryHash')">
                        Include #BigQuery
                    </label>
                    <label class="option-checkbox">
                        <input type="checkbox" id="chkGCP" ${state.includeGCPHash ? 'checked' : ''} onchange="toggleOption('includeGCPHash')">
                        Include #GoogleCloud
                    </label>
                    <label class="option-checkbox">
                        <input type="checkbox" id="chkLink" ${state.includeLink ? 'checked' : ''} onchange="toggleOption('includeLink')">
                        Include link to official release
                    </label>
                </div>
            </div>
            
            <div class="composer-footer">
                <div class="char-counter" id="charCounter">
                    <div class="char-progress">
                        <svg width="24" height="24">
                            <circle class="bg-circle" cx="12" cy="12" r="10"></circle>
                            <circle class="fg-circle" id="charProgressCircle" cx="12" cy="12" r="10"></circle>
                        </svg>
                    </div>
                    <span class="char-num" id="charCountLabel">280</span>
                </div>
                
                <button class="tweet-btn" id="tweetBtn" onclick="postTweet()">
                    ${ICONS.twitter}
                    Post to X
                </button>
            </div>
        </div>
    `;

    // Recalculate character counts and update UI
    calculateCharacterCount();
}

// Get emoji based on category
function getEmojiForType(type) {
    switch (type.toLowerCase()) {
        case 'feature': return '🚀';
        case 'change': return '🔄';
        case 'deprecation': return '⚠️';
        case 'update': return '📢';
        default: return '💡';
    }
}

// Triggered when user edits textarea text directly
window.updateTweetText = function(text) {
    if (state.selectedRelease) {
        state.selectedRelease.customTweetText = text;
        calculateCharacterCount();
    }
};

// Checkbox state toggling
window.toggleOption = function(option) {
    state[option] = !state[option];
    
    // Regenerate tweet custom text when changing options to maintain cleanliness,
    // or let the user toggle dynamically. Let's adjust options dynamically.
    calculateCharacterCount();
};

// Characters check with URL standard (23 characters) and checkbox options
function calculateCharacterCount() {
    if (!state.selectedRelease) return;

    let fullText = state.selectedRelease.customTweetText;
    
    // Accumulate extensions
    let extensions = "";
    if (state.includeBigQueryHash) extensions += " #BigQuery";
    if (state.includeGCPHash) extensions += " #GoogleCloud";
    
    // Standard text length
    let baseLen = fullText.length;
    let extensionLen = extensions.length;
    let urlLen = 0;
    
    if (state.includeLink) {
        // Twitter web intents count any URL as 23 characters
        urlLen = 24; // 1 space + 23 characters for link
    }
    
    const totalLength = baseLen + extensionLen + urlLen;
    const remaining = 280 - totalLength;
    
    // DOM updates for composer
    const label = document.getElementById('charCountLabel');
    const counterDiv = document.getElementById('charCounter');
    const progressCircle = document.getElementById('charProgressCircle');
    const tweetBtn = document.getElementById('tweetBtn');
    
    if (label && progressCircle && tweetBtn) {
        label.textContent = remaining;
        
        // Progress percentage for radial bar
        const percent = Math.min(100, (totalLength / 280) * 100);
        const circumference = 2 * Math.PI * 10; // ~62.83
        const offset = circumference - (percent / 100) * circumference;
        progressCircle.style.strokeDashoffset = offset;
        
        // Warnings classes
        counterDiv.classList.remove('warning', 'error');
        if (remaining < 0) {
            counterDiv.classList.add('error');
            tweetBtn.disabled = true;
        } else if (remaining <= 20) {
            counterDiv.classList.add('warning');
            tweetBtn.disabled = false;
        } else {
            tweetBtn.disabled = false;
        }
    }
}

// Quick tweet from card shortcut
window.quickTweet = function(id) {
    const release = state.allReleases.find(r => r.id === id);
    if (!release) return;
    
    state.selectedRelease = release;
    
    // Create baseline custom text immediately if none exists
    const typeEmoji = getEmojiForType(release.type);
    let snippet = release.content_text;
    let baseText = `${typeEmoji} BigQuery [${release.type}] (${release.date}): ${snippet}`;
    if (baseText.length > 200) {
        baseText = baseText.substring(0, 197) + '...';
    }
    release.customTweetText = baseText;
    
    renderReleases();
    renderComposer();
    
    // Scroll to composer on mobile
    if (window.innerWidth <= 1024) {
        elements.composerSection.scrollIntoView({ behavior: 'smooth' });
    }
    
    // Automatically trigger posting after composing
    postTweet();
};

// Post Tweet: Open Twitter Intent
window.postTweet = function() {
    if (!state.selectedRelease) return;
    
    let text = state.selectedRelease.customTweetText;
    let hashtags = [];
    
    if (state.includeBigQueryHash) hashtags.push("BigQuery");
    if (state.includeGCPHash) hashtags.push("GoogleCloud");
    
    // Build query parameters
    let url = "https://x.com/intent/tweet?text=" + encodeURIComponent(text);
    
    if (hashtags.length > 0) {
        // We can either append directly or use intent query param
        // Appending directly is safer to preserve structure, let's just do it
        let hashStr = hashtags.map(h => `#${h}`).join(" ");
        url = "https://x.com/intent/tweet?text=" + encodeURIComponent(text + " " + hashStr);
    }
    
    if (state.includeLink) {
        // Appending link via url parameter or text parameter
        // Using direct text append is usually better for custom control
        let currentText = text;
        if (hashtags.length > 0) {
            currentText += " " + hashtags.map(h => `#${h}`).join(" ");
        }
        currentText += " " + state.selectedRelease.link;
        url = "https://x.com/intent/tweet?text=" + encodeURIComponent(currentText);
    }
    
    window.open(url, '_blank', 'width=550,height=420,toolbar=0,status=0');
    showToast('Redirected to X composer!', 'success');
};

// Toast Notifications System
function showToast(message, type = 'success') {
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    
    let icon = ICONS.check;
    if (type === 'warning') {
        icon = `<svg viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h-2V9h4v8zm0-10h-2V5h2v2z"/></svg>`;
    } else if (type === 'error') {
        icon = `<svg viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z"/></svg>`;
    }
    
    toast.innerHTML = `${icon}<span>${message}</span>`;
    elements.toastContainer.appendChild(toast);
    
    // Auto fade out
    setTimeout(() => {
        toast.classList.add('fade-out');
        toast.addEventListener('animationend', () => {
            toast.remove();
        });
    }, 4000);
}
