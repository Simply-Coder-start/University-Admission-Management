/**
 * Pacific Global Header Component
 * Enforces strict UI consistency across the platform.
 */

const PACIFIC_HEADER = {
    ADMIN_LINKS: [
        { label: 'Dashboard', href: 'dashboard.html' },
        { label: 'Applicants', href: 'applicants.html' },
        { label: 'Merit List', href: 'meritlist.html' },
        { label: 'Allocation', href: 'seatallocation.html' },
        { label: 'Verification', href: 'documents.html' },
        { label: 'Settings', href: 'settings.html' }
    ],
    STUDENT_LINKS: [
        { label: 'My Profile', href: 'student_settings.html' }
    ],

    init: () => {
        // 1. Determine Identity (Admin vs Student)
        const isStudent = window.location.pathname.includes('student_') || window.USER_ROLE === 'student';
        const roleName = isStudent ? 'Student' : 'Admin';
        const roleLabel = isStudent ? 'Computer Science' : 'Super Admin';
        const links = isStudent ? PACIFIC_HEADER.STUDENT_LINKS : PACIFIC_HEADER.ADMIN_LINKS;
        const name = isStudent ? 'Alex Sterling' : 'Admin User';

        // 2. Build HTML
        const navItems = links.map(link => {
            const isActive = window.location.href.includes(link.href) ? 'active' : '';
            return `<li><a href="${link.href}" class="${isActive}">${link.label}</a></li>`;
        }).join('');

        const html = `
            <div class="gh-brand">
                <i data-lucide="landmark"></i> Pacific Admissions
            </div>
            <ul class="gh-nav">
                ${navItems}
            </ul>
            <div class="gh-user">
                <!-- Notifications -->
                <div class="gh-notif-container" style="position: relative;">
                    <button class="gh-icon-btn" onclick="PACIFIC_HEADER.toggleNotifications()">
                        <i data-lucide="bell"></i>
                        <span id="notif-badge" class="gh-badge" style="display: none;"></span>
                    </button>
                    
                    <!-- Dropdown -->
                    <div id="notif-dropdown" class="notif-dropdown" style="display: none; position: absolute; right: 0; top: 40px; width: 320px; background: white; border: 1px solid #e2e8f0; border-radius: 8px; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1); z-index: 50;">
                        <div style="padding: 12px 16px; border-bottom: 1px solid #f1f5f9; display: flex; justify-content: space-between; align-items: center;">
                            <h4 style="margin: 0; font-size: 0.9rem; font-weight: 600;">Notifications</h4>
                            <button onclick="PACIFIC_HEADER.markAllRead()" style="background: none; border: none; color: #4F46E5; font-size: 0.75rem; cursor: pointer;">Mark all read</button>
                        </div>
                        <div id="notif-list" style="max-height: 300px; overflow-y: auto;">
                            <!-- Items -->
                        </div>
                    </div>
                </div>

                <div class="gh-user-info">
                    <div class="gh-name">${name}</div>
                    <div class="gh-role">${roleLabel}</div>
                </div>
                <img src="https://ui-avatars.com/api/?name=${name.replace(' ', '+')}&background=0F172A&color=fff&bold=true" class="gh-avatar">
                <button class="gh-logout" onclick="PACIFIC_HEADER.logout()"><i data-lucide="log-out" width="14"></i></button>
            </div>
        `;

        // 3. Inject
        let headerEl = document.getElementById('global-header');
        if (!headerEl) {
            headerEl = document.createElement('header');
            headerEl.id = 'global-header';
            document.body.prepend(headerEl);
        }
        headerEl.innerHTML = html;

        // 4. Refresh Icons
        if (window.lucide) window.lucide.createIcons();

        // 5. Start Notification Polling
        PACIFIC_HEADER.fetchNotifications();
        setInterval(PACIFIC_HEADER.fetchNotifications, 10000);

        // Close dropdown on click outside
        document.addEventListener('click', (e) => {
            if (!e.target.closest('.gh-notif-container')) {
                document.getElementById('notif-dropdown').style.display = 'none';
            }
        });
    },

    toggleNotifications: () => {
        const dd = document.getElementById('notif-dropdown');
        const isHidden = dd.style.display === 'none';
        dd.style.display = isHidden ? 'block' : 'none';
    },

    fetchNotifications: async () => {
        try {
            // Determine Context
            const isStudent = window.location.pathname.includes('student_') || window.USER_ROLE === 'student';
            const role = isStudent ? 'student' : 'admin';

            // Get ID (Fallback logic)
            // Ideally, this ID is in a global state or token. 
            // For this demo, we use localStorage or a hardcoded fallback for the demo user 'Soumyadip'
            const studentId = localStorage.getItem('student_id') || '77094675-4748-4d9b-ab37-5cd134aa9b8f';

            // Determine API URL (Handle localhost vs file)
            const API_ROOT = (window.location.hostname === 'localhost' && window.location.port === '5000') ? '' : 'http://localhost:5000';

            // Build Query
            const query = new URLSearchParams({ role });
            if (isStudent) query.append('studentId', studentId);

            const res = await fetch(`${API_ROOT}/api/notifications?${query.toString()}`);
            if (!res.ok) return;
            const json = await res.json();

            PACIFIC_HEADER.renderNotifications(json.data, json.unread);
        } catch (e) {
            console.error(e);
        }
    },

    renderNotifications: (list, unreadCount) => {
        const badge = document.getElementById('notif-badge');
        if (unreadCount > 0) {
            badge.style.display = 'flex';
            badge.innerText = unreadCount > 9 ? '9+' : unreadCount;
            // Style
            badge.style.position = 'absolute';
            badge.style.top = '-4px';
            badge.style.right = '-4px';
            badge.style.background = '#EF4444';
            badge.style.color = 'white';
            badge.style.borderRadius = '50%';
            badge.style.width = '16px';
            badge.style.height = '16px';
            badge.style.fontSize = '10px';
            badge.style.alignItems = 'center';
            badge.style.justifyContent = 'center';
        } else {
            badge.style.display = 'none';
        }

        const container = document.getElementById('notif-list');
        if (!list || list.length === 0) {
            container.innerHTML = '<div style="padding: 20px; text-align: center; color: #94a3b8; font-size: 0.85rem;">No notifications</div>';
            return;
        }

        container.innerHTML = list.map(n => `
            <div style="padding: 12px 16px; border-bottom: 1px solid #f1f5f9; background: ${n.is_read ? 'white' : '#F8FAFC'}; cursor: pointer;" onclick="PACIFIC_HEADER.markRead('${n._id}')">
                <div style="display: flex; gap: 8px;">
                    <div style="margin-top: 2px;">
                        ${n.type === 'success' ? '<span style="color: #10B981;">●</span>' : '<span style="color: #4F46E5;">●</span>'}
                    </div>
                    <div>
                        <div style="font-size: 0.85rem; font-weight: ${n.is_read ? '500' : '600'}; color: #1e293b;">${n.title}</div>
                        <div style="font-size: 0.8rem; color: #64748b; margin-top: 2px;">${n.message}</div>
                        <div style="font-size: 0.7rem; color: #94a3b8; margin-top: 4px;">${new Date(n.created_at).toLocaleString()}</div>
                    </div>
                </div>
            </div>
        `).join('');
    },

    markRead: async (id) => {
        const API_ROOT = (window.location.hostname === 'localhost' && window.location.port === '5000') ? '' : 'http://localhost:5000';
        await fetch(`${API_ROOT}/api/notifications/${id}/read`, { method: 'PATCH' });
        PACIFIC_HEADER.fetchNotifications();
    },

    markAllRead: async () => {
        const API_ROOT = (window.location.hostname === 'localhost' && window.location.port === '5000') ? '' : 'http://localhost:5000';
        await fetch(`${API_ROOT}/api/notifications/read-all`, { method: 'PATCH' });
        PACIFIC_HEADER.fetchNotifications();
    },

    logout: () => {
        if (confirm('Are you sure you want to logout?')) {
            window.location.href = 'index.html';
        }
    }
};

// Auto-init on load
document.addEventListener('DOMContentLoaded', PACIFIC_HEADER.init);
