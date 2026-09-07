/**
 * Fuzion Salon & Grooming - Authentication & Google/Gmail Sign-In System
 * Supports official Google Identity Services (GIS) & direct Gmail authentication
 */

(function () {
    'use strict';

    const AUTH_STORAGE_KEYS = {
        CURRENT_USER: 'fuzion_current_user',
        USERS_DB: 'fuzion_registered_users',
        GOOGLE_CLIENT_ID: 'fuzion_google_client_id'
    };

    // User's Google Cloud OAuth 2.0 Client ID
    const DEFAULT_GOOGLE_CLIENT_ID = '505002476184-ci32votk9mg4da131cb6kd6vl0nn6id1.apps.googleusercontent.com';

    let currentUser = null;

    // =========================================================================
    // Initialization
    // =========================================================================
    function initAuth() {
        loadUserFromStorage();
        initGoogleIdentityServices();
        renderAuthUI();
        bindAuthEvents();
    }

    function loadUserFromStorage() {
        try {
            const saved = localStorage.getItem(AUTH_STORAGE_KEYS.CURRENT_USER);
            currentUser = saved ? JSON.parse(saved) : null;
        } catch (e) {
            currentUser = null;
        }
    }

    function saveUserToStorage(user) {
        currentUser = user;
        if (user) {
            localStorage.setItem(AUTH_STORAGE_KEYS.CURRENT_USER, JSON.stringify(user));
            // Register in local users directory
            registerUserInDirectory(user);
        } else {
            localStorage.removeItem(AUTH_STORAGE_KEYS.CURRENT_USER);
        }
        notifyAuthChange();
    }

    function registerUserInDirectory(user) {
        try {
            const raw = localStorage.getItem(AUTH_STORAGE_KEYS.USERS_DB);
            let users = raw ? JSON.parse(raw) : [];
            const existingIdx = users.findIndex(u => u.email.toLowerCase() === user.email.toLowerCase());
            if (existingIdx > -1) {
                users[existingIdx] = { ...users[existingIdx], ...user, lastLogin: new Date().toISOString() };
            } else {
                users.push({ ...user, registeredAt: new Date().toISOString() });
            }
            localStorage.setItem(AUTH_STORAGE_KEYS.USERS_DB, JSON.stringify(users));
        } catch (e) {
            console.error('Error saving to users database:', e);
        }
    }

    function notifyAuthChange() {
        renderAuthUI();
        const event = new CustomEvent('fuzion:authChange', { detail: { user: currentUser } });
        window.dispatchEvent(event);
    }

    // =========================================================================
    // Google Identity Services (GIS) Handler
    // =========================================================================
    function initGoogleIdentityServices() {
        // Wait for google.accounts.id to load
        const checkGsiLoaded = setInterval(() => {
            if (window.google && window.google.accounts && window.google.accounts.id) {
                clearInterval(checkGsiLoaded);
                setupGoogleSignIn();
            }
        }, 300);

        // Stop checking after 6 seconds to avoid infinite interval
        setTimeout(() => clearInterval(checkGsiLoaded), 6000);
    }

    function setupGoogleSignIn() {
        if (!window.google || !window.google.accounts) return;

        const clientId = localStorage.getItem(AUTH_STORAGE_KEYS.GOOGLE_CLIENT_ID) || DEFAULT_GOOGLE_CLIENT_ID;

        try {
            window.google.accounts.id.initialize({
                client_id: clientId,
                callback: handleGoogleCredentialResponse,
                auto_select: false,
                cancel_on_tap_outside: true
            });

            // Render Google Button in modal
            const googleBtnContainer = document.getElementById('googleSignInBtnDiv');
            if (googleBtnContainer) {
                window.google.accounts.id.renderButton(googleBtnContainer, {
                    theme: 'outline',
                    size: 'large',
                    type: 'standard',
                    shape: 'pill',
                    text: 'signin_with',
                    logo_alignment: 'left',
                    width: 280
                });
            }
        } catch (err) {
            console.log('Google Identity initialized in client fallback mode:', err);
        }
    }

    function handleGoogleCredentialResponse(response) {
        if (!response || !response.credential) {
            console.error('No credential received from Google');
            return;
        }

        try {
            // Parse Google JWT Token Payload
            const payload = parseJwt(response.credential);
            
            // Extract all available Google account details
            const fullName = payload.name || [payload.given_name, payload.family_name].filter(Boolean).join(' ') || 'Google User';
            const firstName = payload.given_name || fullName.split(' ')[0] || '';
            const lastName = payload.family_name || fullName.split(' ').slice(1).join(' ') || '';
            const avatarUrl = payload.picture || generateFallbackAvatar(fullName);

            const user = {
                id: `google_${payload.sub}`,
                googleId: payload.sub,
                name: fullName,
                firstName: firstName,
                lastName: lastName,
                email: payload.email,
                avatar: avatarUrl,
                picture: payload.picture || '',
                locale: payload.locale || 'en',
                emailVerified: payload.email_verified !== undefined ? payload.email_verified : true,
                authProvider: 'google',
                phone: (currentUser && currentUser.phone) ? currentUser.phone : '',
                lastLogin: new Date().toISOString(),
                rawGooglePayload: payload
            };

            saveUserToStorage(user);
            closeAuthModal();
            if (window.fuzionApp && window.fuzionApp.showToast) {
                window.fuzionApp.showToast(`Signed in with Google as ${user.name}!`, 'success');
            }
        } catch (e) {
            console.error('Error decoding Google response:', e);
            if (window.fuzionApp && window.fuzionApp.showToast) {
                window.fuzionApp.showToast('Could not complete Google Sign-in. Please try again.', 'danger');
            }
        }
    }

    // Client-side JWT Decode
    function parseJwt(token) {
        const base64Url = token.split('.')[1];
        const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
        const jsonPayload = decodeURIComponent(atob(base64).split('').map(function(c) {
            return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
        }).join(''));
        return JSON.parse(jsonPayload);
    }

    // =========================================================================
    // Direct Gmail Sign-In / Account Creation
    // =========================================================================
    function signInWithGmail(name, email, phone) {
        const cleanEmail = email.trim().toLowerCase();
        const cleanName = name.trim();
        const cleanPhone = (phone || '').trim();

        if (!cleanEmail.endsWith('@gmail.com') && !cleanEmail.includes('@')) {
            return { success: false, message: 'Please enter a valid Gmail address (e.g. yourname@gmail.com).' };
        }

        if (!cleanName) {
            return { success: false, message: 'Please enter your full name.' };
        }

        const user = {
            id: `gmail_${cleanEmail.replace(/[^a-zA-Z0-9]/g, '_')}`,
            name: cleanName,
            email: cleanEmail,
            phone: cleanPhone,
            avatar: generateFallbackAvatar(cleanName),
            authProvider: 'gmail',
            verified: true
        };

        saveUserToStorage(user);
        closeAuthModal();
        return { success: true, user: user };
    }

    function generateFallbackAvatar(name) {
        const initials = name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase() || 'U';
        // Generate SVG data URI with terracotta warm palette
        return `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64"><rect width="64" height="64" rx="32" fill="%23c05234"/><text x="50%" y="54%" font-family="sans-serif" font-size="24" font-weight="bold" fill="%23ffffff" text-anchor="middle" dominant-baseline="middle">${initials}</text></svg>`;
    }

    function signOut() {
        const oldName = currentUser ? currentUser.name : '';
        saveUserToStorage(null);

        // Sign out from Google Identity Services session if available
        if (window.google && window.google.accounts && window.google.accounts.id) {
            try {
                window.google.accounts.id.disableAutoSelect();
            } catch (e) {}
        }

        if (window.fuzionApp && window.fuzionApp.showToast) {
            window.fuzionApp.showToast('Signed out successfully.', 'info');
        }
    }

    function isCurrentUserOwner() {
        if (!currentUser || !currentUser.email) return false;
        const userEmail = currentUser.email.toLowerCase().trim();
        let ownerEmails = [];
        if (window.fuzionApp && typeof window.fuzionApp.getSalonConfig === 'function') {
            const config = window.fuzionApp.getSalonConfig();
            ownerEmails = config.ownerEmails || [];
        } else if (typeof DEFAULT_SALON_CONFIG !== 'undefined' && DEFAULT_SALON_CONFIG.ownerEmails) {
            ownerEmails = DEFAULT_SALON_CONFIG.ownerEmails;
        }
        return ownerEmails.some(email => email.toLowerCase().trim() === userEmail);
    }

    // =========================================================================
    // UI Renderers & Bindings
    // =========================================================================
    function renderAuthUI() {
        const navAuthContainer = document.getElementById('navbarAuthContainer');
        const isOwner = isCurrentUserOwner();

        if (navAuthContainer) {
            if (currentUser) {
                if (isOwner) {
                    // Owner Profile Dropdown: strictly owner-focused
                    navAuthContainer.innerHTML = `
                        <div class="dropdown">
                            <button class="user-profile-chip dropdown-toggle border border-warning" type="button" data-bs-toggle="dropdown" aria-expanded="false">
                                <img src="${currentUser.avatar}" alt="${currentUser.name}" class="user-avatar-img">
                                <span class="user-chip-name d-none d-sm-inline">${escapeHtml(currentUser.name.split(' ')[0])}</span>
                                <span class="badge bg-warning text-dark rounded-pill px-2 ms-1" style="font-size: 0.68rem; font-weight: 700;">Owner</span>
                            </button>
                            <ul class="dropdown-menu dropdown-menu-end shadow-sm border-0 user-dropdown-menu">
                                <li class="px-3 py-2 border-bottom" style="cursor: pointer;" onclick="window.fuzionAuth.openUserProfileModal()">
                                    <div class="d-flex align-items-center justify-content-between">
                                        <div class="fw-bold text-dark text-truncate me-2">${escapeHtml(currentUser.name)}</div>
                                        <span class="badge bg-warning text-dark border small">Salon Owner</span>
                                    </div>
                                    <div class="text-muted small text-truncate" style="max-width: 200px;">${escapeHtml(currentUser.email)}</div>
                                </li>
                                <li>
                                    <a class="dropdown-item py-2 fw-semibold" href="#" onclick="window.fuzionAuth.openUserProfileModal(); return false;">
                                        <i class="bi bi-person-badge me-2 text-primary"></i> My Google Profile Details
                                    </a>
                                </li>
                                <li>
                                    <a class="dropdown-item py-2" href="#ownerAppointmentsCard">
                                        <i class="bi bi-calendar2-check me-2 text-success"></i> Daily Bookings Queue
                                    </a>
                                </li>
                                <li>
                                    <a class="dropdown-item py-2" href="#salonSettingsForm">
                                        <i class="bi bi-gear me-2 text-secondary"></i> Salon & WhatsApp Settings
                                    </a>
                                </li>
                                <li><hr class="dropdown-divider my-1"></li>
                                <li>
                                    <a class="dropdown-item py-2 text-danger" href="#" onclick="window.fuzionAuth.signOut(); return false;">
                                        <i class="bi bi-box-arrow-right me-2"></i> Sign Out (Exit Desk)
                                    </a>
                                </li>
                            </ul>
                        </div>
                    `;
                } else {
                    // Customer Profile Dropdown: strictly customer-focused
                    navAuthContainer.innerHTML = `
                        <div class="dropdown">
                            <button class="user-profile-chip dropdown-toggle" type="button" data-bs-toggle="dropdown" aria-expanded="false">
                                <img src="${currentUser.avatar}" alt="${currentUser.name}" class="user-avatar-img">
                                <span class="user-chip-name d-none d-sm-inline">${escapeHtml(currentUser.name.split(' ')[0])}</span>
                                <span class="badge bg-light text-secondary rounded-pill px-1 ms-1 d-none d-md-inline" style="font-size: 0.65rem;">Customer</span>
                            </button>
                            <ul class="dropdown-menu dropdown-menu-end shadow-sm border-0 user-dropdown-menu">
                                <li class="px-3 py-2 border-bottom" style="cursor: pointer;" onclick="window.fuzionAuth.openUserProfileModal()">
                                    <div class="d-flex align-items-center justify-content-between">
                                        <div class="fw-bold text-dark text-truncate me-2">${escapeHtml(currentUser.name)}</div>
                                        <span class="badge bg-light text-secondary border small">Customer</span>
                                    </div>
                                    <div class="text-muted small text-truncate" style="max-width: 200px;">${escapeHtml(currentUser.email)}</div>
                                </li>
                                <li>
                                    <a class="dropdown-item py-2 fw-semibold" href="#" onclick="window.fuzionAuth.openUserProfileModal(); return false;">
                                        <i class="bi bi-person-badge me-2 text-primary"></i> My Google Profile Details
                                    </a>
                                </li>
                                <li>
                                    <a class="dropdown-item py-2" href="#" onclick="window.fuzionAuth.openMyAppointments(); return false;">
                                        <i class="bi bi-ticket-perforated me-2 text-danger"></i> My Appointments
                                    </a>
                                </li>
                                <li>
                                    <a class="dropdown-item py-2" href="#bookingSection">
                                        <i class="bi bi-calendar-check me-2 text-success"></i> Book New Chair
                                    </a>
                                </li>
                                <li><hr class="dropdown-divider my-1"></li>
                                <li>
                                    <a class="dropdown-item py-2 text-danger" href="#" onclick="window.fuzionAuth.signOut(); return false;">
                                        <i class="bi bi-box-arrow-right me-2"></i> Sign Out
                                    </a>
                                </li>
                            </ul>
                        </div>
                    `;
                }
            } else {
                // Not logged in button
                navAuthContainer.innerHTML = `
                    <button type="button" class="btn-signin-nav" onclick="window.fuzionAuth.openAuthModal()">
                        <i class="bi bi-google"></i>
                        <span>Sign In</span>
                    </button>
                `;
            }
        }

        // Auto fill form if elements are in DOM and user logged in
        autoFillBookingForm();

        // Booking form auth banner
        const bookingAuthBanner = document.getElementById('bookingAuthBanner');
        if (bookingAuthBanner) {
            if (currentUser && !isOwner) {
                const isGoogle = currentUser.authProvider === 'google';
                bookingAuthBanner.innerHTML = `
                    <div class="p-2 px-3 bg-white border border-secondary-subtle rounded-3 shadow-xs d-flex align-items-center justify-content-between mb-3" style="cursor: pointer; transition: all 0.2s ease;" onclick="window.fuzionAuth.openUserProfileModal()" title="Click to view full Google account details">
                        <div class="d-flex align-items-center gap-2">
                            <img src="${currentUser.avatar}" class="rounded-circle border" width="34" height="34" style="object-fit:cover; border-color: #c05234 !important;" alt="${escapeHtml(currentUser.name)}">
                            <div>
                                <div class="small fw-bold text-dark d-flex align-items-center gap-1">
                                    <span>${escapeHtml(currentUser.name)}</span>
                                    ${isGoogle ? '<i class="bi bi-patch-check-fill text-primary" title="Google Verified Account" style="font-size: 0.85rem;"></i>' : ''}
                                </div>
                                <div class="text-muted text-truncate" style="font-size: 0.75rem; max-width: 210px;">${escapeHtml(currentUser.email)}</div>
                            </div>
                        </div>
                        <div class="d-flex align-items-center gap-2">
                            <span class="badge ${isGoogle ? 'bg-primary-subtle text-primary border border-primary-subtle' : 'bg-success-subtle text-success border border-success-subtle'} rounded-pill px-2 py-1" style="font-size: 0.68rem; font-weight: 700;">
                                ${isGoogle ? '<i class="bi bi-google me-1"></i> Google' : '<i class="bi bi-check-circle-fill me-1"></i> Auto-filled'}
                            </span>
                            <i class="bi bi-chevron-right text-muted small"></i>
                        </div>
                    </div>
                `;
            } else if (!currentUser) {
                bookingAuthBanner.innerHTML = `
                    <div class="p-3 border rounded-3 d-flex align-items-center justify-content-between mb-3 shadow-xs" style="background-color: #fdf8ee; border-color: #eeddbb !important;">
                        <div class="d-flex align-items-center gap-2">
                            <i class="bi bi-shield-lock-fill text-warning fs-5"></i>
                            <div>
                                <div class="small fw-bold text-dark">Sign-in Required to Book</div>
                                <div class="text-muted" style="font-size: 0.76rem;">Please sign in with Google to reserve your appointment chair.</div>
                            </div>
                        </div>
                        <button type="button" class="btn btn-sm btn-dark rounded-pill py-1 px-3 fw-bold flex-shrink-0" onclick="window.fuzionAuth.openAuthModal()">
                            <i class="bi bi-google me-1 text-danger"></i> Sign In
                        </button>
                    </div>
                `;
            } else {
                bookingAuthBanner.innerHTML = '';
            }
        }

        // Mobile Bottom Tab Bar Profile update
        const tabNavProfile = document.getElementById('tabNavProfile');
        if (tabNavProfile) {
            if (currentUser && currentUser.avatar) {
                tabNavProfile.innerHTML = `
                    <img src="${currentUser.avatar}" class="rounded-circle" style="width: 22px; height: 22px; object-fit: cover; border: 1.5px solid #c05234;" alt="${escapeHtml(currentUser.name)}">
                    <span class="text-truncate" style="max-width: 60px;">${escapeHtml(currentUser.firstName || currentUser.name.split(' ')[0])}</span>
                `;
                tabNavProfile.onclick = () => window.fuzionAuth.openUserProfileModal();
            } else {
                tabNavProfile.innerHTML = `
                    <i class="bi bi-person-circle"></i>
                    <span>Account</span>
                `;
                tabNavProfile.onclick = () => window.fuzionAuth.openAuthModal();
            }
        }

        // Sync view based on role
        if (window.fuzionApp && typeof window.fuzionApp.syncRoleView === 'function') {
            window.fuzionApp.syncRoleView();
        }
    }

    function autoFillBookingForm() {
        if (!currentUser) return;

        const nameInput = document.getElementById('customerNameInput');
        if (nameInput && !nameInput.value.trim()) {
            nameInput.value = currentUser.name;
        }

        const phoneInput = document.getElementById('customerPhoneInput');
        if (phoneInput && currentUser.phone && !phoneInput.value.trim()) {
            phoneInput.value = currentUser.phone;
        }
    }

    function openAuthModal() {
        const modalEl = document.getElementById('authModal');
        if (!modalEl) return;
        const modal = new bootstrap.Modal(modalEl);
        modal.show();

        if (window.google && window.google.accounts && window.google.accounts.id) {
            setupGoogleSignIn();
        }
    }

    function closeAuthModal() {
        const modalEl = document.getElementById('authModal');
        if (!modalEl) return;
        const modal = bootstrap.Modal.getInstance(modalEl);
        if (modal) modal.hide();
    }

    function openMyAppointments() {
        const myBookingsModalEl = document.getElementById('myBookingsModal');
        if (myBookingsModalEl) {
            const modal = new bootstrap.Modal(myBookingsModalEl);
            modal.show();
        }
    }

    function openUserProfileModal() {
        if (!currentUser) {
            openAuthModal();
            return;
        }

        const modalEl = document.getElementById('userProfileModal');
        if (!modalEl) return;

        const isOwner = isCurrentUserOwner();
        const isGoogle = currentUser.authProvider === 'google';

        const avatarEl = document.getElementById('profileModalAvatar');
        if (avatarEl) avatarEl.src = currentUser.avatar || generateFallbackAvatar(currentUser.name || 'G');

        const nameEl = document.getElementById('profileModalName');
        if (nameEl) nameEl.textContent = currentUser.name;

        const emailEl = document.getElementById('profileModalEmail');
        if (emailEl) emailEl.textContent = currentUser.email;

        const firstNameEl = document.getElementById('profileModalFirstName');
        if (firstNameEl) firstNameEl.textContent = currentUser.firstName || currentUser.name.split(' ')[0] || '-';

        const lastNameEl = document.getElementById('profileModalLastName');
        if (lastNameEl) lastNameEl.textContent = currentUser.lastName || (currentUser.name.split(' ').length > 1 ? currentUser.name.split(' ').slice(1).join(' ') : '-');

        const verifiedEl = document.getElementById('profileModalVerifiedStatus');
        if (verifiedEl) {
            if (currentUser.emailVerified) {
                verifiedEl.innerHTML = '<i class="bi bi-patch-check-fill text-primary me-1"></i> Verified by Google';
                verifiedEl.className = 'fw-semibold small py-2 text-end text-primary';
            } else {
                verifiedEl.innerHTML = '<i class="bi bi-check-circle me-1"></i> Active';
                verifiedEl.className = 'fw-semibold small py-2 text-end text-success';
            }
        }

        const localeEl = document.getElementById('profileModalLocale');
        if (localeEl) localeEl.textContent = currentUser.locale ? `${currentUser.locale.toUpperCase()} (Standard)` : 'EN (English)';

        const googleIdEl = document.getElementById('profileModalGoogleId');
        if (googleIdEl) googleIdEl.textContent = currentUser.googleId || currentUser.id || 'N/A';

        const phoneEl = document.getElementById('profileModalPhone');
        if (phoneEl) phoneEl.textContent = currentUser.phone || 'Enter in booking form (saved to memory)';

        const roleBadge = document.getElementById('profileModalRoleBadge');
        if (roleBadge) {
            roleBadge.textContent = isOwner ? 'Salon Owner' : 'Customer';
            roleBadge.className = `badge rounded-pill px-3 py-1 ${isOwner ? 'bg-warning text-dark' : 'bg-dark text-white'}`;
        }

        const providerBadge = document.getElementById('profileModalProviderBadge');
        if (providerBadge) {
            providerBadge.innerHTML = isGoogle ? '<i class="bi bi-google me-1"></i> Google Sign-In' : '<i class="bi bi-envelope-check me-1"></i> Gmail Direct';
        }

        const rawJsonEl = document.getElementById('profileModalRawJson');
        if (rawJsonEl) {
            const rawData = {
                provider: currentUser.authProvider || 'google',
                google_id_sub: currentUser.googleId || currentUser.id,
                email: currentUser.email,
                email_verified: currentUser.emailVerified,
                full_name: currentUser.name,
                given_name: currentUser.firstName,
                family_name: currentUser.lastName,
                picture_url: currentUser.avatar || currentUser.picture,
                locale: currentUser.locale,
                role: isOwner ? 'owner' : 'customer',
                last_login: currentUser.lastLogin,
                ...(currentUser.rawGooglePayload ? { token_claims: currentUser.rawGooglePayload } : {})
            };
            rawJsonEl.textContent = JSON.stringify(rawData, null, 2);
        }

        const modal = new bootstrap.Modal(modalEl);
        modal.show();
    }

    function closeUserProfileModal() {
        const modalEl = document.getElementById('userProfileModal');
        if (!modalEl) return;
        const modal = bootstrap.Modal.getInstance(modalEl);
        if (modal) modal.hide();
    }

    function bindAuthEvents() {
        const gmailForm = document.getElementById('quickGmailLoginForm');
        if (gmailForm) {
            gmailForm.addEventListener('submit', (e) => {
                e.preventDefault();
                const name = document.getElementById('authGmailNameInput').value;
                const email = document.getElementById('authGmailEmailInput').value;
                const phone = document.getElementById('authGmailPhoneInput').value;

                const result = signInWithGmail(name, email, phone);
                if (!result.success) {
                    const errorEl = document.getElementById('authErrorMessage');
                    if (errorEl) {
                        errorEl.textContent = result.message;
                        errorEl.style.display = 'block';
                    }
                } else {
                    if (window.fuzionApp && window.fuzionApp.showToast) {
                        window.fuzionApp.showToast(`Welcome, ${result.user.name}! Account connected.`, 'success');
                    }
                }
            });
        }
    }

    function escapeHtml(str) {
        if (!str) return '';
        return str
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#039;");
    }

    // Expose to window
    window.fuzionAuth = {
        initAuth,
        signInWithGmail,
        signOut,
        getCurrentUser: () => currentUser,
        isCurrentUserOwner,
        openAuthModal,
        closeAuthModal,
        openMyAppointments,
        openUserProfileModal,
        closeUserProfileModal,
        handleGoogleCredentialResponse
    };

    document.addEventListener('DOMContentLoaded', initAuth);

})();
