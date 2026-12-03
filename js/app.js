/**
 * Fuzion Salon & Grooming - Handcrafted Application Logic
 * Clean, lightweight, personal tone, native WhatsApp links & localStorage persistence
 */

(function () {
    'use strict';

    const STORAGE_KEYS = {
        CONFIG: 'fuzion_salon_config',
        SERVICES: 'fuzion_salon_services',
        BOOKINGS: 'fuzion_salon_bookings',
        BLOCKED_SLOTS: 'fuzion_salon_blocked_slots',
        AUDIO_CHIME: 'fuzion_salon_audio_chime'
    };

    let salonConfig = {};
    let servicesList = [];
    let bookingsList = [];
    let blockedSlotsList = [];
    let selectedServices = [];
    let activeCategory = 'all';
    let searchQuery = '';
    let selectedDate = '';
    let selectedTimeSlot = '';
    let selectedStylistId = 'any';
    let isOwnerMode = false;
    let ownerDateFilter = 'all';
    let ownerStatusFilter = 'all';
    let activeSlotPeriod = 'all';
    let isPrintingInvoice = false;
    let activeSlipBooking = null;
    let audioChimeEnabled = true;

    function init() {
        loadDataFromStorage();
        initDefaultDate();
        renderSalonInfo();
        renderCategoryTabs();
        renderServices();
        renderStylistOptions();
        renderTimeSlots();
        updateBookingSummary();
        renderWalkInServicesChecklist();
        renderBlockedSlotsList();
        renderStylistWorkloadMetrics();
        checkUpcomingAppointmentBanner();
        updateAudioChimeBtnUI();
        updateBreakPreview();
        renderOwnerDashboard();
        syncRoleView();
        bindEvents();
        checkUrlParams();
    }

    function loadDataFromStorage() {
        const savedConfig = localStorage.getItem(STORAGE_KEYS.CONFIG);
        salonConfig = savedConfig ? JSON.parse(savedConfig) : { ...DEFAULT_SALON_CONFIG };

        // Sync upiId if not in saved config
        if (!salonConfig.upiId) {
            salonConfig.upiId = DEFAULT_SALON_CONFIG.upiId || '8074761277@ybl';
            saveConfigToStorage();
        }

        // Sync to updated phone number if old placeholder was in localStorage
        if (!salonConfig.phone || salonConfig.phone.includes('94401') || salonConfig.phone.includes('98765') || !salonConfig.whatsappPhone || salonConfig.whatsappPhone.includes('94401') || salonConfig.whatsappPhone.includes('98765')) {
            salonConfig.phone = DEFAULT_SALON_CONFIG.phone;
            salonConfig.whatsappPhone = DEFAULT_SALON_CONFIG.whatsappPhone;
            saveConfigToStorage();
        }

        // Sync owner name to Sai Sandeep
        if (!salonConfig.ownerName || salonConfig.ownerName.includes('Vikram') || salonConfig.ownerName !== 'Sai Sandeep') {
            salonConfig.ownerName = DEFAULT_SALON_CONFIG.ownerName || 'Sai Sandeep';
            saveConfigToStorage();
        }

        // Initialize authorized owner emails and merge latest defaults
        if (!salonConfig.ownerEmails || !Array.isArray(salonConfig.ownerEmails)) {
            salonConfig.ownerEmails = [...(DEFAULT_SALON_CONFIG.ownerEmails || ["saivinay1306@gmail.com", "vinayvinu1306@gmail.com", "saivinay@gmail.com", "fuzionsalon@gmail.com"])];
            saveConfigToStorage();
        } else {
            let modified = false;
            (DEFAULT_SALON_CONFIG.ownerEmails || []).forEach(e => {
                if (!salonConfig.ownerEmails.map(x => x.toLowerCase().trim()).includes(e.toLowerCase().trim())) {
                    salonConfig.ownerEmails.push(e);
                    modified = true;
                }
            });
            if (modified) saveConfigToStorage();
        }

        const savedServices = localStorage.getItem(STORAGE_KEYS.SERVICES);
        servicesList = savedServices ? JSON.parse(savedServices) : [...DEFAULT_SERVICES];

        // Ensure removed services are purged from storage if previously cached
        const REMOVED_SERVICE_IDS = ['srv-5', 'srv-6', 'srv-8'];
        const REMOVED_SERVICE_NAMES = [
            'classic hot towel shave',
            'natural beard colour touch-up',
            'scalp dandruff wash & spa'
        ];
        const prevLen = servicesList.length;
        servicesList = servicesList.filter(s => 
            !REMOVED_SERVICE_IDS.includes(s.id) &&
            !REMOVED_SERVICE_NAMES.includes((s.name || '').toLowerCase().trim())
        );
        if (servicesList.length !== prevLen || !savedServices) {
            localStorage.setItem(STORAGE_KEYS.SERVICES, JSON.stringify(servicesList));
        }

        const savedBookings = localStorage.getItem(STORAGE_KEYS.BOOKINGS);
        bookingsList = savedBookings ? JSON.parse(savedBookings) : [];

        // Purge dummy/seed bookings (FZ-2026-101, FZ-2026-102, FZ-2026-103)
        const DUMMY_BOOKING_IDS = ['FZ-2026-101', 'FZ-2026-102', 'FZ-2026-103'];
        const prevBookingsCount = bookingsList.length;
        bookingsList = bookingsList.filter(b => !DUMMY_BOOKING_IDS.includes(b.id));
        if (bookingsList.length !== prevBookingsCount || !savedBookings) {
            saveBookingsToStorage();
        }

        // Migrate stylist names in existing stored bookings to Sai Sandeep, Vamsi, and Chakri
        if (bookingsList && bookingsList.length > 0) {
            let bookingsModified = false;
            bookingsList.forEach(b => {
                if (b.stylist && b.stylist.name) {
                    if (b.stylist.name.includes('Vikram')) {
                        b.stylist.name = 'Sai Sandeep (Owner & Master Stylist)';
                        b.stylist.id = 'stylist-1';
                        bookingsModified = true;
                    } else if (b.stylist.name.includes('Rahul')) {
                        b.stylist.name = 'Vamsi (Senior Stylist)';
                        b.stylist.id = 'stylist-2';
                        bookingsModified = true;
                    } else if (b.stylist.name.includes('Anand')) {
                        b.stylist.name = 'Chakri (Styling Specialist)';
                        b.stylist.id = 'stylist-3';
                        bookingsModified = true;
                    }
                }
            });
            if (bookingsModified) saveBookingsToStorage();
        }

        const savedBlocked = localStorage.getItem(STORAGE_KEYS.BLOCKED_SLOTS);
        blockedSlotsList = savedBlocked ? JSON.parse(savedBlocked) : [];

        // Purge dummy demo blocked slots
        const prevBlockedCount = blockedSlotsList.length;
        blockedSlotsList = blockedSlotsList.filter(b => b.id !== 'block-demo-1');
        if (blockedSlotsList.length !== prevBlockedCount || !savedBlocked) {
            saveBlockedSlotsToStorage();
        }

        const savedAudioChime = localStorage.getItem(STORAGE_KEYS.AUDIO_CHIME);
        audioChimeEnabled = savedAudioChime !== null ? JSON.parse(savedAudioChime) : true;

        saveBookingsToStorage();
    }

    function saveBookingsToStorage() {
        localStorage.setItem(STORAGE_KEYS.BOOKINGS, JSON.stringify(bookingsList));
    }

    function saveConfigToStorage() {
        localStorage.setItem(STORAGE_KEYS.CONFIG, JSON.stringify(salonConfig));
    }

    function saveBlockedSlotsToStorage() {
        localStorage.setItem(STORAGE_KEYS.BLOCKED_SLOTS, JSON.stringify(blockedSlotsList));
    }

    function renderSalonInfo() {
        document.querySelectorAll('.brand-salon-name').forEach(el => el.textContent = salonConfig.name);
        document.querySelectorAll('.salon-phone-display').forEach(el => el.textContent = salonConfig.phone);
        document.querySelectorAll('.salon-address-display').forEach(el => el.textContent = salonConfig.address);
        document.querySelectorAll('.salon-tagline-display').forEach(el => el.textContent = salonConfig.tagline);
        document.querySelectorAll('.salon-hours-display').forEach(el => {
            el.textContent = `${formatHour(salonConfig.openingHour)} - ${formatHour(salonConfig.closingHour)} (Daily)`;
        });

        const ownerNameInput = document.getElementById('settingOwnerName');
        if (ownerNameInput) ownerNameInput.value = salonConfig.ownerName || 'Sai Sandeep';
        const ownerPhoneInput = document.getElementById('settingWhatsappPhone');
        if (ownerPhoneInput) ownerPhoneInput.value = salonConfig.whatsappPhone || '';
        const ownerSalonNameInput = document.getElementById('settingSalonName');
        if (ownerSalonNameInput) ownerSalonNameInput.value = salonConfig.name || '';
        const ownerAddressInput = document.getElementById('settingAddress');
        if (ownerAddressInput) ownerAddressInput.value = salonConfig.address || '';
        const ownerEmailsInput = document.getElementById('settingOwnerEmails');
        if (ownerEmailsInput && salonConfig.ownerEmails) {
            ownerEmailsInput.value = salonConfig.ownerEmails.join(', ');
        }
    }

    function renderCategoryTabs() {
        const container = document.getElementById('categoryTabsContainer');
        if (!container) return;

        container.innerHTML = DEFAULT_CATEGORIES.map(cat => `
            <button type="button" class="cat-pill-btn ${cat.id === activeCategory ? 'active' : ''}" data-category="${cat.id}">
                <i class="bi ${cat.icon}"></i>
                <span>${cat.name}</span>
            </button>
        `).join('');

        container.querySelectorAll('.cat-pill-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const target = e.currentTarget;
                activeCategory = target.getAttribute('data-category');
                container.querySelectorAll('.cat-pill-btn').forEach(b => b.classList.remove('active'));
                target.classList.add('active');
                renderServices();
            });
        });
    }

    function renderServices() {
        const grid = document.getElementById('servicesGrid');
        if (!grid) return;

        let filtered = servicesList.filter(s => {
            const matchesCategory = (activeCategory === 'all' || s.category === activeCategory);
            const matchesSearch = s.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                                  s.description.toLowerCase().includes(searchQuery.toLowerCase());
            return matchesCategory && matchesSearch;
        });

        if (filtered.length === 0) {
            grid.innerHTML = `
                <div class="col-12 text-center py-5 bg-white rounded-3 border">
                    <i class="bi bi-search text-muted fs-2 mb-2 d-block"></i>
                    <h6 class="fw-bold">No services found for "${escapeHtml(searchQuery)}"</h6>
                    <p class="text-muted small">Try searching another term or select "All Services".</p>
                    <button class="btn btn-sm btn-outline-dark rounded-pill" onclick="window.fuzionApp.resetFilters()">Show All Services</button>
                </div>
            `;
            return;
        }

        grid.innerHTML = filtered.map(service => {
            const isSelected = selectedServices.some(s => s.id === service.id);
            return `
                <div class="col-12 col-md-6 col-lg-4">
                    <div class="service-card-clean ${isSelected ? 'selected' : ''}" id="card-${service.id}">
                        <div>
                            <span class="service-tag-badge">${escapeHtml(service.tag || 'Popular')}</span>
                            <h4 class="service-title-text">${escapeHtml(service.name)}</h4>
                            <p class="service-desc-text">${escapeHtml(service.description)}</p>
                        </div>
                        <div class="service-bottom-bar">
                            <div>
                                <div class="service-rate">${salonConfig.currency}${service.price}</div>
                                <div class="service-duration-label"><i class="bi bi-clock me-1"></i>${service.durationMinutes} mins</div>
                            </div>
                            <button type="button" class="btn-add-service ${isSelected ? 'selected' : ''}" onclick="window.fuzionApp.toggleService('${service.id}')">
                                <i class="bi ${isSelected ? 'bi-check2' : 'bi-plus-lg'}"></i>
                                <span>${isSelected ? 'Added' : 'Add to Booking'}</span>
                            </button>
                        </div>
                    </div>
                </div>
            `;
        }).join('');
    }

    function renderStylistOptions() {
        const select = document.getElementById('bookingStylistSelect');
        if (select) {
            select.innerHTML = DEFAULT_STYLISTS.map(stylist => `
                <option value="${stylist.id}" ${stylist.id === selectedStylistId ? 'selected' : ''}>
                    ${stylist.name} • ${stylist.experience}
                </option>
            `).join('');
        }

        const pillsContainer = document.getElementById('stylistPillsContainer');
        if (pillsContainer) {
            pillsContainer.innerHTML = DEFAULT_STYLISTS.map(stylist => {
                const isActive = stylist.id === selectedStylistId;
                const icon = stylist.id === 'any' ? '⚡' : '✂️';
                return `
                    <button type="button" 
                        class="stylist-pill-btn ${isActive ? 'active' : ''}" 
                        onclick="window.fuzionApp.selectStylist('${stylist.id}')">
                        <span>${icon}</span>
                        <span>${stylist.name.split('(')[0].trim()}</span>
                    </button>
                `;
            }).join('');
        }
    }

    function selectStylist(stylistId) {
        selectedStylistId = stylistId;
        const select = document.getElementById('bookingStylistSelect');
        if (select) select.value = stylistId;
        renderStylistOptions();
        renderTimeSlots();
        const stylist = DEFAULT_STYLISTS.find(s => s.id === stylistId);
        if (stylist) {
            showToast(`Barber: ${stylist.name.split('(')[0].trim()}`, 'info');
        }
    }

    function toggleService(serviceId) {
        const service = servicesList.find(s => s.id === serviceId);
        if (!service) return;

        const index = selectedServices.findIndex(s => s.id === serviceId);
        if (index > -1) {
            selectedServices.splice(index, 1);
            showToast(`Removed "${service.name}".`, 'info');
        } else {
            selectedServices.push(service);
            showToast(`Added "${service.name}" (${salonConfig.currency}${service.price})!`, 'success');
        }

        renderServices();
        updateBookingSummary();
    }

    function removeService(serviceId) {
        const index = selectedServices.findIndex(s => s.id === serviceId);
        if (index > -1) {
            const removed = selectedServices.splice(index, 1)[0];
            showToast(`Removed "${removed.name}".`, 'info');
            renderServices();
            updateBookingSummary();
        }
    }

    function updateBookingSummary() {
        const count = selectedServices.length;
        const totalAmount = selectedServices.reduce((sum, s) => sum + Number(s.price), 0);
        const totalDuration = selectedServices.reduce((sum, s) => sum + Number(s.durationMinutes), 0);

        const summaryListEl = document.getElementById('selectedServicesList');
        const emptyStateEl = document.getElementById('selectedServicesEmpty');
        const countBadge = document.getElementById('selectedServicesCountBadge');
        const totalAmountEls = document.querySelectorAll('.booking-total-amount');
        const totalDurationEls = document.querySelectorAll('.booking-total-duration');
        const bookBtn = document.getElementById('btnSubmitBooking');

        if (countBadge) countBadge.textContent = `${count} service${count === 1 ? '' : 's'}`;
        totalAmountEls.forEach(el => el.textContent = `${salonConfig.currency}${totalAmount}`);
        totalDurationEls.forEach(el => el.textContent = `${totalDuration} mins`);

        if (summaryListEl && emptyStateEl) {
            if (count === 0) {
                summaryListEl.innerHTML = '';
                emptyStateEl.style.display = 'block';
                if (bookBtn) {
                    bookBtn.disabled = true;
                    bookBtn.innerHTML = '<i class="bi bi-hand-index-thumb me-2"></i> Select a Service Above';
                }
            } else {
                emptyStateEl.style.display = 'none';
                summaryListEl.innerHTML = selectedServices.map(s => `
                    <div class="cart-item-clean">
                        <div>
                            <div class="fw-bold text-dark">${escapeHtml(s.name)}</div>
                            <div class="text-muted small">${s.durationMinutes} mins</div>
                        </div>
                        <div class="d-flex align-items-center gap-2">
                            <span class="fw-bold text-dark">${salonConfig.currency}${s.price}</span>
                            <button type="button" class="btn btn-sm btn-link text-danger p-0 ms-1 text-decoration-none" 
                                onclick="window.fuzionApp.removeService('${s.id}')" title="Remove">
                                <i class="bi bi-x-circle"></i>
                            </button>
                        </div>
                    </div>
                `).join('');
                if (bookBtn) {
                    const currentUser = (window.fuzionAuth && window.fuzionAuth.getCurrentUser) ? window.fuzionAuth.getCurrentUser() : null;
                    if (!currentUser) {
                        bookBtn.disabled = false;
                        bookBtn.className = 'btn btn-dark w-100 py-3 fs-5 shadow-sm';
                        bookBtn.innerHTML = `<i class="bi bi-google me-2 text-danger"></i> Sign In to Book Chair • ${salonConfig.currency}${totalAmount}`;
                    } else if (!selectedTimeSlot) {
                        bookBtn.disabled = true;
                        bookBtn.className = 'btn btn-terracotta w-100 py-3 fs-5 shadow-sm';
                        bookBtn.innerHTML = `<i class="bi bi-clock me-2"></i> Pick Time Slot Below • ${salonConfig.currency}${totalAmount}`;
                    } else {
                        bookBtn.disabled = false;
                        bookBtn.className = 'btn btn-terracotta w-100 py-3 fs-5 shadow-sm';
                        bookBtn.innerHTML = `<i class="bi bi-check-circle-fill me-2"></i> Confirm Booking • ${salonConfig.currency}${totalAmount} for ${selectedTimeSlot}`;
                    }
                }
            }
        }

        // Floating Mobile Bottom Drawer
        const mobileDrawer = document.getElementById('mobileBookingDrawer');
        if (mobileDrawer) {
            if (count > 0 && window.innerWidth < 992) {
                mobileDrawer.style.display = 'flex';
                document.getElementById('mobileDrawerCount').textContent = `${count} item${count > 1 ? 's' : ''}`;
                document.getElementById('mobileDrawerTotal').textContent = `${salonConfig.currency}${totalAmount}`;
            } else {
                mobileDrawer.style.display = 'none';
            }
        }
    }

    function initDefaultDate() {
        const today = new Date();
        const yyyy = today.getFullYear();
        const mm = String(today.getMonth() + 1).padStart(2, '0');
        const dd = String(today.getDate()).padStart(2, '0');
        const formattedToday = `${yyyy}-${mm}-${dd}`;

        selectedDate = formattedToday;

        const datePicker = document.getElementById('bookingDatePicker');
        if (datePicker) {
            datePicker.value = formattedToday;
            datePicker.min = formattedToday;
        }

        const blockSlotDateInput = document.getElementById('blockSlotDate');
        if (blockSlotDateInput) {
            blockSlotDateInput.value = formattedToday;
            blockSlotDateInput.min = formattedToday;
        }

        const tomorrow = new Date(Date.now() + 86400000);
        const dayAfter = new Date(Date.now() + 172800000);

        const btnToday = document.getElementById('btnDayToday');
        if (btnToday) btnToday.textContent = `Today (${today.getDate()} ${today.toLocaleDateString('en-US', { month: 'short' })})`;

        const btnTomorrow = document.getElementById('btnDayTomorrow');
        if (btnTomorrow) btnTomorrow.textContent = `Tomorrow (${tomorrow.getDate()} ${tomorrow.toLocaleDateString('en-US', { month: 'short' })})`;

        const btnDayAfter = document.getElementById('btnDayAfter');
        if (btnDayAfter) btnDayAfter.textContent = `${dayAfter.toLocaleDateString('en-US', { weekday: 'short' })} (${dayAfter.getDate()} ${dayAfter.toLocaleDateString('en-US', { month: 'short' })})`;
    }

    function setQuickDate(offsetDays) {
        const d = new Date();
        d.setDate(d.getDate() + offsetDays);
        const yyyy = d.getFullYear();
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        const dd = String(d.getDate()).padStart(2, '0');
        selectedDate = `${yyyy}-${mm}-${dd}`;

        const datePicker = document.getElementById('bookingDatePicker');
        if (datePicker) datePicker.value = selectedDate;

        document.querySelectorAll('.btn-day-shortcut').forEach(btn => {
            const val = parseInt(btn.getAttribute('data-offset'), 10);
            if (val === offsetDays) {
                btn.classList.add('active');
            } else {
                btn.classList.remove('active');
            }
        });

        renderTimeSlots();
    }

    function generateSlotList() {
        const slots = [];
        const startHour = salonConfig.openingHour || 8;
        const endHour = salonConfig.closingHour || 21;

        for (let hour = startHour; hour < endHour; hour++) {
            for (let min of [0, 30]) {
                const hour12 = hour % 12 === 0 ? 12 : hour % 12;
                const ampm = hour < 12 ? 'AM' : 'PM';
                const formattedHour = String(hour12).padStart(2, '0');
                const formattedMin = String(min).padStart(2, '0');
                const timeString = `${formattedHour}:${formattedMin} ${ampm}`;

                let period = 'morning';
                if (hour >= 13 && hour < 17) period = 'afternoon';
                else if (hour >= 17) period = 'evening';

                slots.push({
                    time: timeString,
                    rawHour: hour,
                    rawMinute: min,
                    period: period
                });
            }
        }
        return slots;
    }

    function isSlotBooked(date, timeString, stylistId) {
        return bookingsList.some(b => {
            if (b.status === 'cancelled') return false;
            if (b.date !== date) return false;
            if (b.time !== timeString) return false;

            if (stylistId === 'any' || b.stylist.id === 'any' || b.stylist.id === stylistId) {
                return true;
            }
            return false;
        });
    }

    function isSlotBlocked(date, timeString, stylistId) {
        return blockedSlotsList.some(b => {
            if (b.date !== date) return false;
            if (b.time !== timeString) return false;
            if (b.stylistId === 'any' || stylistId === 'any' || b.stylistId === stylistId) {
                return true;
            }
            return false;
        });
    }

    function getBlockedSlotDetails(date, timeString, stylistId) {
        return blockedSlotsList.find(b => {
            if (b.date !== date) return false;
            if (b.time !== timeString) return false;
            if (b.stylistId === 'any' || stylistId === 'any' || b.stylistId === stylistId) {
                return true;
            }
            return false;
        });
    }

    function isSlotInPast(date, rawHour, rawMinute) {
        const today = new Date();
        const dateObj = new Date(date + 'T00:00:00');
        const todayZero = new Date(today.getFullYear(), today.getMonth(), today.getDate());

        if (dateObj < todayZero) return true;

        if (dateObj.getTime() === todayZero.getTime()) {
            const currentHour = today.getHours();
            const currentMinute = today.getMinutes();
            if (rawHour < currentHour || (rawHour === currentHour && rawMinute <= currentMinute)) {
                return true;
            }
        }
        return false;
    }

    function setSlotPeriod(period) {
        activeSlotPeriod = period;
        document.querySelectorAll('.slot-period-tab').forEach(btn => {
            if (btn.getAttribute('data-period') === period) {
                btn.classList.add('active');
            } else {
                btn.classList.remove('active');
            }
        });
        renderTimeSlots();
    }

    function renderTimeSlots() {
        const allSlots = generateSlotList();
        
        let slotsToShow = allSlots;
        if (activeSlotPeriod === 'morning') slotsToShow = allSlots.filter(s => s.period === 'morning');
        else if (activeSlotPeriod === 'afternoon') slotsToShow = allSlots.filter(s => s.period === 'afternoon');
        else if (activeSlotPeriod === 'evening') slotsToShow = allSlots.filter(s => s.period === 'evening');

        const allSlotsGrid = document.getElementById('allSlotsGrid');
        if (allSlotsGrid) {
            allSlotsGrid.innerHTML = slotsToShow.map(slot => {
                const blocked = isSlotBlocked(selectedDate, slot.time, selectedStylistId);
                const blockedInfo = blocked ? getBlockedSlotDetails(selectedDate, slot.time, selectedStylistId) : null;
                const booked = !blocked && isSlotBooked(selectedDate, slot.time, selectedStylistId);
                const past = isSlotInPast(selectedDate, slot.rawHour, slot.rawMinute);
                const disabled = blocked || booked || past;
                const isSelected = selectedTimeSlot === slot.time && !disabled;

                let badgeHtml = '';
                if (blocked) {
                    badgeHtml = `<span class="d-block text-warning fw-semibold" style="font-size: 0.65rem;">🚫 ${escapeHtml(blockedInfo?.reason?.split(' ')[0] || 'Break')}</span>`;
                } else if (booked) {
                    badgeHtml = '<span class="d-block text-danger" style="font-size: 0.65rem;">Booked</span>';
                } else if (isSelected) {
                    badgeHtml = '<span class="d-block text-white" style="font-size: 0.65rem;">✓ Picked</span>';
                }

                return `
                    <button type="button" 
                        class="slot-token-btn ${blocked ? 'blocked disabled' : (disabled ? 'disabled' : '')} ${isSelected ? 'selected' : ''}" 
                        ${disabled ? 'disabled' : ''} 
                        onclick="window.fuzionApp.selectSlot('${slot.time}')"
                        title="${blocked ? `Slot Blocked: ${blockedInfo?.reason || 'Barber Break'}` : (disabled ? (booked ? 'Slot Already Booked' : 'Time Has Passed') : 'Available Chair Slot')}">
                        <span>${slot.time}</span>
                        ${badgeHtml}
                    </button>
                `;
            }).join('');
        }

        // Render Fast-Track Next Open Slot Banner
        const bannerContainer = document.getElementById('nextSlotBannerContainer');
        if (bannerContainer) {
            const nextSlot = allSlots.find(slot => !isSlotBlocked(selectedDate, slot.time, selectedStylistId) && !isSlotBooked(selectedDate, slot.time, selectedStylistId) && !isSlotInPast(selectedDate, slot.rawHour, slot.rawMinute));
            if (nextSlot && selectedTimeSlot !== nextSlot.time) {
                bannerContainer.innerHTML = `
                    <div class="next-slot-banner">
                        <div class="d-flex align-items-center gap-2">
                            <span class="badge bg-success text-white rounded-pill px-2 py-1">⚡ Fastest</span>
                            <span class="small">Next open chair: <strong class="text-dark">${nextSlot.time}</strong> (${formatDisplayDate(selectedDate).split(',')[0]})</span>
                        </div>
                        <button type="button" class="btn btn-sm btn-dark rounded-pill py-1 px-3 fw-bold" onclick="window.fuzionApp.selectSlot('${nextSlot.time}')">
                            Pick ${nextSlot.time}
                        </button>
                    </div>
                `;
            } else {
                bannerContainer.innerHTML = '';
            }
        }

        const slotTextEl = document.getElementById('bookingSelectedSlotSummary');
        if (slotTextEl) {
            slotTextEl.textContent = selectedTimeSlot ? `${formatDisplayDate(selectedDate)} at ${selectedTimeSlot}` : 'Please choose a slot';
        }
    }

    function selectSlot(timeString) {
        selectedTimeSlot = timeString;
        renderTimeSlots();
        updateBookingSummary();
        showToast(`Slot set: ${timeString}`, 'info');
    }

    function handleBookingSubmit(e) {
        e.preventDefault();

        // 1. Mandatory Sign-in Validation
        const currentUser = (window.fuzionAuth && window.fuzionAuth.getCurrentUser) ? window.fuzionAuth.getCurrentUser() : null;
        if (!currentUser) {
            showToast('Sign-in required: Please sign in with your Google account to book an appointment.', 'warning');
            if (window.fuzionAuth && window.fuzionAuth.openAuthModal) {
                window.fuzionAuth.openAuthModal();
            }
            const banner = document.getElementById('bookingAuthBanner');
            if (banner) banner.scrollIntoView({ behavior: 'smooth' });
            return;
        }

        if (selectedServices.length === 0) {
            showToast('Please select at least one service.', 'warning');
            const section = document.getElementById('servicesSection');
            if (section) section.scrollIntoView({ behavior: 'smooth' });
            return;
        }

        if (!selectedDate) {
            showToast('Please choose an appointment date.', 'warning');
            return;
        }

        if (!selectedTimeSlot) {
            showToast('Please pick an available time slot.', 'warning');
            const slotSection = document.getElementById('slotsContainer');
            if (slotSection) slotSection.scrollIntoView({ behavior: 'smooth' });
            return;
        }

        const nameInput = document.getElementById('customerNameInput');
        const phoneInput = document.getElementById('customerPhoneInput');
        const notesInput = document.getElementById('customerNotesInput');

        const customerName = nameInput ? nameInput.value.trim() : '';
        const customerPhone = phoneInput ? phoneInput.value.trim() : '';
        const notes = notesInput ? notesInput.value.trim() : '';

        if (!customerName) {
            showToast('Please enter your name.', 'warning');
            if (nameInput) nameInput.focus();
            return;
        }

        if (!customerPhone || customerPhone.replace(/\D/g, '').length < 10) {
            showToast('Please enter a valid 10-digit mobile number.', 'warning');
            if (phoneInput) phoneInput.focus();
            return;
        }

        if (isSlotBlocked(selectedDate, selectedTimeSlot, selectedStylistId)) {
            showToast('This slot is currently blocked for a break or maintenance. Please pick another time.', 'warning');
            renderTimeSlots();
            return;
        }

        if (isSlotBooked(selectedDate, selectedTimeSlot, selectedStylistId)) {
            showToast('This slot was just taken. Please pick another convenient time.', 'danger');
            renderTimeSlots();
            return;
        }

        const stylistObj = DEFAULT_STYLISTS.find(s => s.id === selectedStylistId) || DEFAULT_STYLISTS[0];
        const totalAmount = selectedServices.reduce((sum, s) => sum + Number(s.price), 0);
        const totalDuration = selectedServices.reduce((sum, s) => sum + Number(s.durationMinutes), 0);

        const randomNum = Math.floor(100 + Math.random() * 900);
        const bookingId = `FZ-${new Date().getFullYear()}-${randomNum}`;

        const newBooking = {
            id: bookingId,
            createdAt: new Date().toISOString(),
            customerName: customerName,
            customerPhone: customerPhone,
            customerEmail: currentUser ? currentUser.email : '',
            customerAvatar: currentUser ? (currentUser.avatar || currentUser.picture) : '',
            userId: currentUser ? currentUser.id : '',
            services: [...selectedServices],
            stylist: stylistObj,
            date: selectedDate,
            time: selectedTimeSlot,
            totalAmount: totalAmount,
            totalDurationMinutes: totalDuration,
            notes: notes,
            status: 'confirmed'
        };

        bookingsList.unshift(newBooking);
        saveBookingsToStorage();

        selectedServices = [];
        selectedTimeSlot = '';
        if (nameInput) nameInput.value = '';
        if (phoneInput) phoneInput.value = '';
        if (notesInput) notesInput.value = '';

        updateBookingSummary();
        renderServices();
        renderTimeSlots();
        renderOwnerDashboard();
        renderStylistWorkloadMetrics();
        checkUpcomingAppointmentBanner();
        playBookingChime();

        showBookingConfirmationModal(newBooking);

        // Auto-add to Google Calendar if option enabled
        const autoCalendarCheck = document.getElementById('autoAddToGoogleCalendarCheck');
        if (autoCalendarCheck && autoCalendarCheck.checked) {
            const calUrl = generateGoogleCalendarUrl(newBooking);
            window.open(calUrl, '_blank');
            showToast('Opening Google Calendar to add your appointment...', 'info');
        }
    }

    function generateGoogleCalendarUrl(booking) {
        try {
            const timeStr = (booking.time || '09:00 AM').trim();
            const parts = timeStr.split(' ');
            const timeParts = (parts[0] || '9:00').split(':');
            let hour = parseInt(timeParts[0], 10);
            const minute = parseInt(timeParts[1], 10) || 0;
            const isPM = parts[1] && parts[1].toUpperCase() === 'PM';
            if (isPM && hour < 12) hour += 12;
            if (!isPM && hour === 12) hour = 0;

            const dateParts = (booking.date || new Date().toISOString().split('T')[0]).split('-');
            const year = parseInt(dateParts[0], 10);
            const month = parseInt(dateParts[1], 10) - 1;
            const day = parseInt(dateParts[2], 10);

            const startDate = new Date(year, month, day, hour, minute, 0);
            const durationMin = Number(booking.totalDurationMinutes) || 30;
            const endDate = new Date(startDate.getTime() + durationMin * 60000);

            const pad = (n) => String(n).padStart(2, '0');
            const formatGCalDate = (d) => {
                return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;
            };

            const startIso = formatGCalDate(startDate);
            const endIso = formatGCalDate(endDate);

            const barberName = booking.stylist ? booking.stylist.name.split('•')[0].trim() : 'Barber';
            const serviceNames = (booking.services || []).map(s => s.name).join(', ');
            
            const title = `✂️ Fuzion Salon Appointment (${barberName})`;
            const details = [
                `Appointment at Fuzion Salon`,
                `Ticket ID: ${booking.id}`,
                `Barber: ${barberName}`,
                `Services: ${serviceNames}`,
                `Duration: ${durationMin} mins`,
                `Total: ${salonConfig.currency || '₹'}${booking.totalAmount} (Pay at counter)`,
                `Salon Phone: ${salonConfig.phone || '+91 80747 61277'}`,
                `Address: ${salonConfig.address || 'Opp. Clock Tower, Main Bazaar'}`
            ].join('\n');

            const location = `${salonConfig.name || 'Fuzion Salon'}, ${salonConfig.address || 'Opp. Clock Tower, Main Bazaar'}`;

            return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(title)}&dates=${startIso}/${endIso}&details=${encodeURIComponent(details)}&location=${encodeURIComponent(location)}`;
        } catch (err) {
            console.error('Error generating Google Calendar link:', err);
            return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent('Fuzion Salon Appointment')}`;
        }
    }

    function showBookingConfirmationModal(booking) {
        const modalEl = document.getElementById('bookingConfirmationModal');
        if (!modalEl) return;

        document.getElementById('slipRefId').textContent = booking.id;

        const customerNameEl = document.getElementById('slipCustomerName');
        if (customerNameEl) {
            if (booking.customerAvatar) {
                customerNameEl.innerHTML = `
                    <div class="d-flex align-items-center gap-2">
                        <img src="${booking.customerAvatar}" class="rounded-circle border" width="24" height="24" style="object-fit:cover; border-color: #c05234 !important;" alt="">
                        <span>${escapeHtml(booking.customerName)}</span>
                    </div>
                `;
            } else {
                customerNameEl.textContent = booking.customerName;
            }
        }

        document.getElementById('slipCustomerPhone').textContent = booking.customerPhone;
        document.getElementById('slipDate').textContent = formatDisplayDate(booking.date);
        document.getElementById('slipTime').textContent = booking.time;
        document.getElementById('slipStylist').textContent = booking.stylist.name.split('•')[0];
        document.getElementById('slipDuration').textContent = `${booking.totalDurationMinutes} mins`;
        document.getElementById('slipTotal').textContent = `${salonConfig.currency}${booking.totalAmount}`;
        document.getElementById('slipNotes').textContent = booking.notes || 'None';

        const servicesTable = document.getElementById('slipServicesItems');
        if (servicesTable) {
            servicesTable.innerHTML = booking.services.map(s => `
                <div class="d-flex justify-content-between py-1 small">
                    <span>${escapeHtml(s.name)}</span>
                    <span class="fw-bold">${salonConfig.currency}${s.price}</span>
                </div>
            `).join('');
        }

        const statusNotice = document.getElementById('slipStatusNoticeContainer');
        const cancelBtn = document.getElementById('btnCancelSlipAppointment');
        const waOwnerBtn = document.getElementById('btnNotifySalonWhatsApp');
        const gCalBtn = document.getElementById('btnAddToGoogleCalendar');

        if (booking.status === 'cancelled') {
            if (statusNotice) {
                statusNotice.innerHTML = `
                    <div class="alert alert-danger py-2 px-3 small mb-2 text-center rounded-3">
                        <i class="bi bi-x-octagon-fill me-1"></i> <strong>This appointment has been cancelled.</strong> The reserved slot is available again.
                    </div>
                `;
            }
            if (cancelBtn) cancelBtn.style.display = 'none';
            if (gCalBtn) gCalBtn.style.display = 'none';

            if (waOwnerBtn) {
                const cancelMsg = generateCustomerCancellationWhatsAppMessage(booking);
                const waUrl = `https://wa.me/${salonConfig.whatsappPhone}?text=${encodeURIComponent(cancelMsg)}`;
                waOwnerBtn.innerHTML = '<i class="bi bi-whatsapp"></i> Notify Salon of Cancellation';
                waOwnerBtn.className = 'btn btn-outline-danger w-100 justify-content-center';
                waOwnerBtn.setAttribute('href', waUrl);
                waOwnerBtn.setAttribute('target', '_blank');
            }
        } else {
            if (statusNotice) statusNotice.innerHTML = '';
            if (cancelBtn) {
                cancelBtn.style.display = 'inline-flex';
                cancelBtn.onclick = () => window.fuzionApp.cancelBookingByUser(booking.id);
            }
            if (gCalBtn) {
                gCalBtn.style.display = 'inline-flex';
                gCalBtn.href = generateGoogleCalendarUrl(booking);
            }
            if (waOwnerBtn) {
                const message = generateCustomerToOwnerWhatsAppMessage(booking);
                const waUrl = `https://wa.me/${salonConfig.whatsappPhone}?text=${encodeURIComponent(message)}`;
                waOwnerBtn.innerHTML = '<i class="bi bi-whatsapp"></i> Send Booking to Salon on WhatsApp';
                waOwnerBtn.className = 'btn btn-wa-green w-100 justify-content-center';
                waOwnerBtn.setAttribute('href', waUrl);
                waOwnerBtn.setAttribute('target', '_blank');
            }
        }

        const upiContainer = document.getElementById('slipUpiContainer');
        if (upiContainer) {
            if (booking.status === 'cancelled') {
                upiContainer.style.display = 'none';
            } else {
                upiContainer.style.display = 'block';
                const qrUrl = generateUpiQrCodeUrl(booking.totalAmount, booking.id);
                const upiId = salonConfig.upiId || '8074761277@ybl';
                upiContainer.innerHTML = `
                    <div class="d-flex align-items-center gap-3">
                        <img src="${qrUrl}" alt="UPI QR Code" class="upi-qr-img" width="80" height="80">
                        <div class="flex-grow-1">
                            <div class="d-flex align-items-center gap-2 mb-1">
                                <span class="badge bg-dark text-warning px-2 py-0.5 rounded-pill" style="font-size: 0.7rem;">⚡ Scan & Pay</span>
                                <span class="fw-bold text-dark small">${salonConfig.currency}${booking.totalAmount}</span>
                            </div>
                            <div class="text-muted" style="font-size: 0.75rem; line-height: 1.3;">
                                Scan with <strong>PhonePe / GPay / Paytm / BHIM</strong> at the counter.
                            </div>
                            <div class="mt-1 font-monospace text-secondary" style="font-size: 0.7rem;">
                                UPI: <strong class="text-dark">${escapeHtml(upiId)}</strong>
                            </div>
                        </div>
                    </div>
                `;
            }
        }

        activeSlipBooking = booking;

        const printBtn = document.getElementById('btnPrintSlip');
        if (printBtn) {
            printBtn.innerHTML = '<i class="bi bi-printer-fill me-1"></i> Print Tax Invoice';
            printBtn.onclick = (e) => {
                e.preventDefault();
                e.stopPropagation();
                printProfessionalInvoice(activeSlipBooking || booking);
            };
        }

        const bsModal = new bootstrap.Modal(modalEl);
        bsModal.show();
    }

    function getFallbackBookingFromSlipDOM() {
        const refId = document.getElementById('slipRefId')?.textContent?.trim() || 'FZ-1001';
        const name = document.getElementById('slipCustomerName')?.textContent?.trim() || 'Guest Client';
        const phone = document.getElementById('slipCustomerPhone')?.textContent?.trim() || salonConfig.phone || '+91 80747 61277';
        const dateStr = document.getElementById('slipDate')?.textContent?.trim() || new Date().toISOString().split('T')[0];
        const timeStr = document.getElementById('slipTime')?.textContent?.trim() || '10:00 AM';
        const stylistStr = document.getElementById('slipStylist')?.textContent?.trim() || 'Sai Sandeep (Owner & Master Stylist)';
        const durationStr = document.getElementById('slipDuration')?.textContent?.trim() || '30 mins';
        const totalStr = document.getElementById('slipTotal')?.textContent?.trim() || '₹200';
        const totalNum = parseInt(totalStr.replace(/\D/g, ''), 10) || 200;
        const notesStr = document.getElementById('slipNotes')?.textContent?.trim() || '';

        const serviceItems = [];
        const itemsContainer = document.getElementById('slipServicesItems');
        if (itemsContainer) {
            const rows = itemsContainer.querySelectorAll('div.d-flex');
            rows.forEach(r => {
                const spans = r.querySelectorAll('span');
                if (spans.length >= 2) {
                    const sName = spans[0].textContent.trim();
                    const sPrice = parseInt(spans[1].textContent.replace(/\D/g, ''), 10) || 100;
                    serviceItems.push({ name: sName, price: sPrice, duration: 25, category: 'General' });
                }
            });
        }

        if (serviceItems.length === 0) {
            serviceItems.push({ name: 'Haircut & Styling', price: totalNum, duration: 30, category: 'Hair Care' });
        }

        return {
            id: refId,
            customerName: name,
            customerPhone: phone,
            date: dateStr,
            time: timeStr,
            stylist: { name: stylistStr, specialty: 'Senior Stylist' },
            totalDurationMinutes: parseInt(durationStr.replace(/\D/g, ''), 10) || 30,
            totalAmount: totalNum,
            services: serviceItems,
            notes: notesStr === 'None' ? '' : notesStr
        };
    }

    function printProfessionalInvoice(booking) {
        if (!booking) {
            booking = activeSlipBooking || getFallbackBookingFromSlipDOM();
        }

        if (isPrintingInvoice) {
            console.warn('[Fuzion] Print already in progress, ignoring duplicate call.');
            return;
        }

        isPrintingInvoice = true;

        const printBtn = document.getElementById('btnPrintSlip');
        const originalBtnHtml = printBtn ? printBtn.innerHTML : '';
        if (printBtn) {
            printBtn.disabled = true;
            printBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-1" role="status" aria-hidden="true"></span> Preparing Invoice...';
        }

        const invoiceHtml = renderProfessionalInvoiceHTML(booking);

        // 1. Populate main-window container (for Cmd+P / full page print fallback)
        const printArea = document.getElementById('professionalInvoicePrintArea');
        if (printArea) {
            printArea.style.display = 'block';
            printArea.innerHTML = invoiceHtml;
        }

        const cleanupMutex = () => {
            if (printBtn) {
                printBtn.disabled = false;
                printBtn.innerHTML = originalBtnHtml || '<i class="bi bi-printer-fill me-1"></i> Print Tax Invoice';
            }
            if (printArea) {
                printArea.style.display = 'none';
            }
            isPrintingInvoice = false;
        };

        try {
            // 2. Use isolated print iframe to bypass modal and page overflow constraints completely
            let printFrame = document.getElementById('fuzionInvoicePrintFrame');
            if (printFrame) {
                printFrame.remove();
            }

            printFrame = document.createElement('iframe');
            printFrame.id = 'fuzionInvoicePrintFrame';
            printFrame.name = 'fuzionInvoicePrintFrame';
            printFrame.style.position = 'fixed';
            printFrame.style.right = '0';
            printFrame.style.bottom = '0';
            printFrame.style.width = '0';
            printFrame.style.height = '0';
            printFrame.style.border = '0';
            printFrame.style.visibility = 'hidden';
            document.body.appendChild(printFrame);

            const frameDoc = printFrame.contentWindow.document || printFrame.contentDocument;
            frameDoc.open();
            frameDoc.write(`
                <!DOCTYPE html>
                <html lang="en">
                <head>
                    <meta charset="UTF-8">
                    <title>Tax Invoice - ${escapeHtml(booking.id || 'FUZION')}</title>
                    <style>
                        @page {
                            size: A4 portrait;
                            margin: 8mm 10mm;
                        }
                        * {
                            box-sizing: border-box;
                        }
                        html, body {
                            margin: 0;
                            padding: 0;
                            background: #ffffff;
                            color: #0f172a;
                            font-family: 'Segoe UI', -apple-system, BlinkMacSystemFont, Roboto, Helvetica, Arial, sans-serif;
                            -webkit-print-color-adjust: exact !important;
                            print-color-adjust: exact !important;
                        }
                        .fuzion-invoice-sheet {
                            width: 100%;
                            max-width: 800px;
                            margin: 0 auto;
                            padding: 16px 20px;
                            background: #ffffff;
                            page-break-inside: avoid;
                            break-inside: avoid;
                        }
                    </style>
                </head>
                <body>
                    ${invoiceHtml}
                </body>
                </html>
            `);
            frameDoc.close();

            setTimeout(() => {
                try {
                    printFrame.contentWindow.focus();
                    printFrame.contentWindow.print();
                } catch (frameErr) {
                    console.warn('[Fuzion] Iframe print fallback to window.print():', frameErr);
                    window.print();
                } finally {
                    setTimeout(cleanupMutex, 800);
                }
            }, 300);

        } catch (err) {
            console.error('[Fuzion] Print error, falling back to window.print():', err);
            window.print();
            setTimeout(cleanupMutex, 800);
        }
    }

    function renderProfessionalInvoiceHTML(booking) {
        if (!booking) return '';

        const currency = salonConfig.currency || '₹';
        const formattedDate = formatDisplayDate(booking.date);
        const invNumber = 'INV-' + (booking.id || '').replace(/^FZ-/, '');
        const bookedAt = booking.createdAt ? new Date(booking.createdAt).toLocaleString('en-IN', {
            dateStyle: 'medium',
            timeStyle: 'short'
        }) : `${formattedDate}, ${booking.time}`;
        const stylistName = booking.stylist ? (booking.stylist.name || 'Sai Sandeep (Owner & Master Stylist)').split('•')[0].trim() : 'Sai Sandeep (Owner)';
        const stylistRole = booking.stylist && booking.stylist.specialty ? booking.stylist.specialty : (booking.stylist?.name?.includes('Owner') ? 'Owner & Master Stylist' : 'Senior Stylist');

        const subtotal = Number(booking.totalAmount) || 0;
        const grandTotal = subtotal;

        const servicesRows = (booking.services || []).map((s, idx) => {
            const price = Number(s.price) || 0;
            const duration = s.duration || 20;
            const category = s.category ? (s.category.charAt(0).toUpperCase() + s.category.slice(1)) : 'Hair Care';
            return `
                <tr style="border-bottom: 1px solid #e2e8f0;">
                    <td style="padding: 10px 12px; font-size: 13px; color: #475569; text-align: center;">${idx + 1}</td>
                    <td style="padding: 10px 12px;">
                        <div style="font-weight: 600; font-size: 13.5px; color: #0f172a;">${escapeHtml(s.name)}</div>
                        <div style="font-size: 11px; color: #64748b; margin-top: 2px;">Category: ${category} • Dedicated Station Service</div>
                    </td>
                    <td style="padding: 10px 12px; font-size: 12.5px; color: #475569; text-align: center;">${duration} mins</td>
                    <td style="padding: 10px 12px; font-size: 13px; color: #0f172a; text-align: right; font-variant-numeric: tabular-nums;">${currency}${price.toFixed(2)}</td>
                    <td style="padding: 10px 12px; font-size: 13px; color: #475569; text-align: center;">1</td>
                    <td style="padding: 10px 12px; font-size: 13.5px; font-weight: 700; color: #0f172a; text-align: right; font-variant-numeric: tabular-nums;">${currency}${price.toFixed(2)}</td>
                </tr>
            `;
        }).join('');

        return `
            <div class="fuzion-invoice-sheet" style="font-family: 'Segoe UI', -apple-system, BlinkMacSystemFont, Roboto, Helvetica, Arial, sans-serif; color: #0f172a; background: #ffffff; padding: 24px 28px; max-width: 800px; margin: 0 auto; box-sizing: border-box; page-break-inside: avoid; break-inside: avoid;">
                
                <!-- TOP BANNER & BRANDING -->
                <div style="display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0f172a; padding-bottom: 18px; margin-bottom: 18px;">
                    <div>
                        <div style="display: flex; align-items: center; gap: 10px;">
                            <div style="width: 38px; height: 38px; background: #0f172a; color: #f59e0b; border-radius: 8px; display: flex; align-items: center; justify-content: center; font-weight: 900; font-size: 18px; letter-spacing: -1px;">FZ</div>
                            <div>
                                <h1 style="margin: 0; font-size: 22px; font-weight: 800; letter-spacing: -0.5px; color: #0f172a; text-transform: uppercase;">${escapeHtml(salonConfig.name || 'FUZION SALON & GROOMING')}</h1>
                                <p style="margin: 2px 0 0 0; font-size: 11.5px; color: #64748b; font-weight: 500;">Premium Hair Studio • Beard Sculpting • Skin Rejuvenation</p>
                            </div>
                        </div>
                        <div style="margin-top: 10px; font-size: 11.5px; color: #475569; line-height: 1.45;">
                            <div>📍 ${escapeHtml(salonConfig.address || 'Opp. Clock Tower, Main Bazaar, Markapur - 523316')}</div>
                            <div>📞 Phone: <strong>${escapeHtml(salonConfig.phone || '+91 80747 61277')}</strong> | WhatsApp: <strong>${escapeHtml(salonConfig.whatsappPhone || '+91 80747 61277')}</strong></div>
                            <div style="color: #64748b; font-size: 10.5px; margin-top: 2px;">Reg No: <strong>FUZ-MKP-2024-AP</strong> | GSTIN: <strong>37AAACF8921M1Z5</strong> (Composite Service)</div>
                        </div>
                    </div>

                    <div style="text-align: right;">
                        <div style="display: inline-block; background: #0f172a; color: #ffffff; font-size: 11px; font-weight: 700; letter-spacing: 1px; padding: 5px 12px; border-radius: 4px; text-transform: uppercase;">
                            TAX INVOICE / RECEIPT
                        </div>
                        <div style="font-size: 10px; color: #64748b; text-transform: uppercase; margin-top: 4px; letter-spacing: 0.5px;">ORIGINAL FOR RECIPIENT</div>
                        <div style="margin-top: 8px; font-size: 12px; color: #334155; line-height: 1.5;">
                            <div>Invoice No: <strong style="color: #0f172a; font-family: monospace; font-size: 13px;">${invNumber}</strong></div>
                            <div>Ticket ID: <strong style="color: #0f172a; font-family: monospace; font-size: 13px;">${escapeHtml(booking.id)}</strong></div>
                            <div>Issued: <span>${bookedAt}</span></div>
                        </div>
                    </div>
                </div>

                <!-- CLIENT & APPOINTMENT META -->
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 20px;">
                    <!-- Customer Box -->
                    <div style="border: 1px solid #e2e8f0; border-radius: 6px; padding: 12px 14px; background: #f8fafc;">
                        <div style="font-size: 10px; font-weight: 700; color: #64748b; text-transform: uppercase; letter-spacing: 0.8px; margin-bottom: 6px; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px;">
                            Billed To (Customer Details)
                        </div>
                        <div style="font-size: 14px; font-weight: 700; color: #0f172a; margin-bottom: 3px;">
                            ${escapeHtml(booking.customerName || 'Walk-in Guest')}
                        </div>
                        <div style="font-size: 12px; color: #334155; margin-bottom: 2px;">
                            📱 Phone: <strong>${escapeHtml(booking.customerPhone || 'N/A')}</strong>
                        </div>
                        ${booking.customerEmail ? `<div style="font-size: 11.5px; color: #475569;">✉️ Email: ${escapeHtml(booking.customerEmail)}</div>` : ''}
                        <div style="margin-top: 6px; display: inline-flex; align-items: center; gap: 4px; font-size: 10.5px; padding: 2px 8px; border-radius: 999px; background: #ecfdf5; color: #065f46; font-weight: 600; border: 1px solid #a7f3d0;">
                            ✓ Verified Guest Booking
                        </div>
                    </div>

                    <!-- Appointment & Station Info -->
                    <div style="border: 1px solid #e2e8f0; border-radius: 6px; padding: 12px 14px; background: #f8fafc;">
                        <div style="font-size: 10px; font-weight: 700; color: #64748b; text-transform: uppercase; letter-spacing: 0.8px; margin-bottom: 6px; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px;">
                            Appointment Schedule & Station
                        </div>
                        <div style="font-size: 12.5px; color: #334155; line-height: 1.55;">
                            <div>📅 Date: <strong style="color: #0f172a;">${formattedDate}</strong></div>
                            <div>⏰ Time Slot: <strong style="color: #0f172a;">${escapeHtml(booking.time)}</strong> (${booking.totalDurationMinutes || 30} mins)</div>
                            <div>✂️ Stylist: <strong>${escapeHtml(stylistName)}</strong> <span style="font-size: 11px; color: #64748b;">(${escapeHtml(stylistRole)})</span></div>
                            <div>💳 Payment Mode: <span style="font-weight: 600; color: #0f172a;">Pay at Salon (Cash / UPI / Card)</span></div>
                        </div>
                    </div>
                </div>

                <!-- SERVICES TABLE -->
                <table style="width: 100%; border-collapse: collapse; margin-bottom: 18px; border: 1px solid #cbd5e1; border-radius: 6px; overflow: hidden;">
                    <thead>
                        <tr style="background: #0f172a; color: #ffffff;">
                            <th style="padding: 9px 12px; font-size: 11.5px; font-weight: 600; text-align: center; width: 40px;">#</th>
                            <th style="padding: 9px 12px; font-size: 11.5px; font-weight: 600; text-align: left;">Service Description</th>
                            <th style="padding: 9px 12px; font-size: 11.5px; font-weight: 600; text-align: center; width: 85px;">Duration</th>
                            <th style="padding: 9px 12px; font-size: 11.5px; font-weight: 600; text-align: right; width: 95px;">Rate</th>
                            <th style="padding: 9px 12px; font-size: 11.5px; font-weight: 600; text-align: center; width: 50px;">Qty</th>
                            <th style="padding: 9px 12px; font-size: 11.5px; font-weight: 600; text-align: right; width: 100px;">Amount</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${servicesRows}
                    </tbody>
                </table>

                <!-- TOTALS & TERMS SECTION -->
                <div style="display: grid; grid-template-columns: 1.25fr 1fr; gap: 20px; margin-bottom: 20px; align-items: start;">
                    <!-- Terms / Notes & UPI QR -->
                    <div style="font-size: 11px; color: #475569; line-height: 1.5; border: 1px dashed #cbd5e1; padding: 10px 12px; border-radius: 6px; background: #fafaf9;">
                        <div style="font-weight: 700; color: #1e293b; margin-bottom: 3px; text-transform: uppercase; font-size: 10px; letter-spacing: 0.5px;">
                            📌 Terms & Service Guidelines
                        </div>
                        <ul style="margin: 0; padding-left: 16px; color: #64748b; font-size: 10.5px;">
                            <li>Please arrive 5 minutes before scheduled slot to avoid service delay.</li>
                            <li>100% sterilized instruments & disposable fresh sheets for every client.</li>
                            ${booking.notes ? `<li style="color: #0f172a; margin-top: 2px;"><strong>Note:</strong> ${escapeHtml(booking.notes)}</li>` : ''}
                        </ul>
                        <div style="display: flex; gap: 10px; align-items: center; margin-top: 8px; padding-top: 8px; border-top: 1px dashed #cbd5e1;">
                            <img src="${generateUpiQrCodeUrl(grandTotal, booking.id)}" alt="UPI QR" style="width: 55px; height: 55px; border-radius: 4px; border: 1px solid #cbd5e1; flex-shrink: 0;" />
                            <div style="font-size: 9.5px; line-height: 1.35; color: #334155;">
                                <strong style="color: #0f172a;">Scan & Pay via UPI (PhonePe / GPay / Paytm)</strong><br/>
                                Counter UPI: <code style="font-size: 10px; color: #c05234; font-weight: bold;">${escapeHtml(salonConfig.upiId || '8074761277@ybl')}</code><br/>
                                Instant counter clearance for <strong>${currency}${grandTotal.toFixed(2)}</strong>
                            </div>
                        </div>
                    </div>

                    <!-- Financial Summary Box -->
                    <div style="border: 1px solid #e2e8f0; border-radius: 6px; background: #f8fafc; padding: 12px 16px;">
                        <div style="display: flex; justify-content: space-between; font-size: 12.5px; color: #475569; margin-bottom: 6px;">
                            <span>Subtotal:</span>
                            <span style="font-weight: 600; color: #0f172a;">${currency}${subtotal.toFixed(2)}</span>
                        </div>
                        <div style="display: flex; justify-content: space-between; font-size: 12.5px; color: #475569; margin-bottom: 6px;">
                            <span>Tax / GST (Nil):</span>
                            <span style="font-weight: 600; color: #0f172a;">${currency}0.00</span>
                        </div>
                        <div style="display: flex; justify-content: space-between; font-size: 12.5px; color: #475569; margin-bottom: 8px;">
                            <span>Discounts:</span>
                            <span style="font-weight: 600; color: #16a34a;">- ${currency}0.00</span>
                        </div>
                        <div style="border-top: 2px solid #0f172a; padding-top: 8px; display: flex; justify-content: space-between; align-items: baseline;">
                            <span style="font-size: 14px; font-weight: 800; color: #0f172a; text-transform: uppercase;">Total Due:</span>
                            <span style="font-size: 18px; font-weight: 800; color: #0f172a; font-variant-numeric: tabular-nums;">${currency}${grandTotal.toFixed(2)}</span>
                        </div>
                        <div style="font-size: 10.5px; color: #64748b; text-align: right; margin-top: 2px;">
                            Payable at salon counter after service
                        </div>
                    </div>
                </div>

                <!-- SIGN-OFF FOOTER -->
                <div style="display: flex; justify-content: space-between; align-items: flex-end; border-top: 1px solid #e2e8f0; padding-top: 16px; margin-top: 12px;">
                    <div style="font-size: 11px; color: #64748b; line-height: 1.4;">
                        <div style="font-weight: 700; color: #0f172a;">THANK YOU FOR CHOOSING FUZION SALON!</div>
                        <div>Your look is our signature. We look forward to grooming you.</div>
                        <div style="font-size: 10px; color: #94a3b8; margin-top: 4px;">This is a computer generated invoice and serves as an official service pass.</div>
                    </div>

                    <div style="text-align: center; min-width: 170px;">
                        <div style="font-family: 'Brush Script MT', cursive, Georgia, serif; font-size: 20px; color: #334155; margin-bottom: 4px;">Sai Sandeep</div>
                        <div style="border-top: 1px solid #475569; padding-top: 4px; font-size: 11px; font-weight: 700; color: #0f172a; text-transform: uppercase; letter-spacing: 0.5px;">
                            Authorized Signatory (Owner)
                        </div>
                        <div style="font-size: 9.5px; color: #64748b;">Sai Sandeep • Fuzion Salon & Grooming</div>
                    </div>
                </div>

            </div>
        `;
    }

    function generateCustomerToOwnerWhatsAppMessage(booking) {
        const servicesText = booking.services.map(s => `• ${s.name} (₹${s.price})`).join('\n');
        return `Namaste ${salonConfig.ownerName || 'Sai Sandeep'} Anna / ${salonConfig.name}! 👋\n\n` +
               `I have booked an appointment online:\n` +
               `🎟️ *Ticket ID:* ${booking.id}\n` +
               `👤 *Name:* ${booking.customerName}\n` +
               `📞 *Phone:* ${booking.customerPhone}\n` +
               `📅 *Date:* ${formatDisplayDate(booking.date)}\n` +
               `⏰ *Time Slot:* ${booking.time}\n` +
               `✂️ *Barber:* ${booking.stylist.name.split('•')[0]}\n\n` +
               `*Services:*\n${servicesText}\n\n` +
               `💰 *Total at Salon:* ₹${booking.totalAmount} (~${booking.totalDurationMinutes} mins)\n` +
               (booking.notes ? `📝 *Notes:* ${booking.notes}\n` : '') +
               `\nPlease keep my chair ready! 🙏`;
    }

    function generateCustomerCancellationWhatsAppMessage(booking) {
        return `Namaste ${salonConfig.ownerName || 'Sai Sandeep'} Anna / ${salonConfig.name}! 👋\n\n` +
               `Please note that I have *CANCELLED* my appointment:\n` +
               `🎟️ *Ticket ID:* ${booking.id}\n` +
               `👤 *Name:* ${booking.customerName}\n` +
               `📅 *Date:* ${formatDisplayDate(booking.date)}\n` +
               `⏰ *Time:* ${booking.time}\n\n` +
               `The chair slot can be offered to other customers. Sorry for the inconvenience! 🙏`;
    }

    function generateOwnerToCustomerWhatsAppMessage(booking) {
        return `Namaste *${booking.customerName}*! 🙏\n\n` +
               `Your appointment at *${salonConfig.name}* is *CONFIRMED*!\n\n` +
               `🎟️ *Ticket:* ${booking.id}\n` +
               `📅 *Date:* ${formatDisplayDate(booking.date)}\n` +
               `⏰ *Time:* ${booking.time}\n` +
               `✂️ *Barber:* ${booking.stylist.name.split('•')[0]}\n` +
               `💰 *Total:* ₹${booking.totalAmount}\n\n` +
               `📍 *Location:* ${salonConfig.address}\n` +
               `📞 *Phone:* ${salonConfig.phone}\n\n` +
               `Please visit 5 mins before your time. See you soon! 😊`;
    }

    function generateOwnerCancellationWhatsAppMessage(booking) {
        return `Namaste *${booking.customerName}*! 🙏\n\n` +
               `Your appointment at *${salonConfig.name}* has been *CANCELLED* by the salon desk.\n\n` +
               `🎟️ *Ticket ID:* ${booking.id}\n` +
               `📅 *Date:* ${formatDisplayDate(booking.date)}\n` +
               `⏰ *Slot:* ${booking.time}\n` +
               `✂️ *Barber:* ${booking.stylist.name.split('•')[0]}\n\n` +
               `We sincerely apologize for any inconvenience caused. Please feel free to reschedule anytime on our website!\n` +
               `📞 Call us: ${salonConfig.phone}`;
    }

    function syncRoleView() {
        const isOwner = window.fuzionAuth ? window.fuzionAuth.isCurrentUserOwner() : false;
        const customerView = document.getElementById('customerMainView');
        const ownerView = document.getElementById('ownerMainView');
        const customerLinks = document.querySelectorAll('.customer-nav-link');
        const ownerBadge = document.getElementById('navbarOwnerBadge');
        const customerTabBar = document.getElementById('mobileTabBar');
        const ownerTabBar = document.getElementById('ownerMobileTabBar');

        const banner = document.getElementById('upcomingBookingBanner');

        if (isOwner) {
            // STRICT OWNER MODE: Owner ONLY sees Owner View, NEVER Customer View
            isOwnerMode = true;
            if (customerView) customerView.style.display = 'none';
            if (ownerView) ownerView.style.display = 'block';
            if (banner) banner.classList.add('d-none');

            customerLinks.forEach(el => el.classList.add('owner-hidden'));
            if (ownerBadge) ownerBadge.classList.remove('d-none');
            if (customerTabBar) customerTabBar.classList.add('d-none');
            if (ownerTabBar) ownerTabBar.classList.remove('d-none');

            renderOwnerDashboard();
        } else {
            // STRICT CUSTOMER MODE: Normal user ONLY sees Customer View
            isOwnerMode = false;
            if (customerView) customerView.style.display = 'block';
            if (ownerView) ownerView.style.display = 'none';

            customerLinks.forEach(el => el.classList.remove('owner-hidden'));
            if (ownerBadge) ownerBadge.classList.add('d-none');
            if (customerTabBar) customerTabBar.classList.remove('d-none');
            if (ownerTabBar) ownerTabBar.classList.add('d-none');

            checkUpcomingAppointmentBanner();
        }
    }

    function handleBrandClick() {
        const isOwner = window.fuzionAuth ? window.fuzionAuth.isCurrentUserOwner() : false;
        if (isOwner) {
            const ownerEl = document.getElementById('ownerMainView');
            if (ownerEl) ownerEl.scrollIntoView({ behavior: 'smooth' });
            else window.scrollTo({ top: 0, behavior: 'smooth' });
        } else {
            const heroEl = document.getElementById('top');
            if (heroEl) heroEl.scrollIntoView({ behavior: 'smooth' });
            else window.scrollTo({ top: 0, behavior: 'smooth' });
        }
    }

    function toggleOwnerMode(enable) {
        const isOwner = window.fuzionAuth ? window.fuzionAuth.isCurrentUserOwner() : false;
        if (!isOwner) {
            const currentUser = window.fuzionAuth ? window.fuzionAuth.getCurrentUser() : null;
            if (!currentUser) {
                showToast('Owner Desk is restricted to salon management. Please sign in with an owner account.', 'warning');
                if (window.fuzionAuth) window.fuzionAuth.openAuthModal();
            } else {
                showToast(`Access Restricted: ${currentUser.email} is not authorized for the Owner Desk.`, 'danger');
            }
        }
        syncRoleView();
    }

    function renderOwnerDashboard() {
        const today = new Date().toISOString().split('T')[0];
        const tomorrow = new Date(Date.now() + 86400000).toISOString().split('T')[0];

        const totalCount = bookingsList.length;
        const todayBookings = bookingsList.filter(b => b.date === today);
        const todayCount = todayBookings.length;
        const pendingCount = bookingsList.filter(b => b.status === 'pending').length;
        const totalRevenue = bookingsList
            .filter(b => b.status === 'completed' || b.status === 'confirmed')
            .reduce((sum, b) => sum + (b.totalAmount || 0), 0);

        const totalEl = document.getElementById('adminStatTotal');
        const todayEl = document.getElementById('adminStatToday');
        const pendingEl = document.getElementById('adminStatPending');
        const revenueEl = document.getElementById('adminStatRevenue');

        if (totalEl) totalEl.textContent = totalCount;
        if (todayEl) todayEl.textContent = todayCount;
        if (pendingEl) pendingEl.textContent = pendingCount;
        if (revenueEl) revenueEl.textContent = `${salonConfig.currency}${totalRevenue.toLocaleString()}`;

        let filtered = [...bookingsList];

        if (ownerDateFilter === 'today') {
            filtered = filtered.filter(b => b.date === today);
        } else if (ownerDateFilter === 'tomorrow') {
            filtered = filtered.filter(b => b.date === tomorrow);
        }

        if (ownerStatusFilter !== 'all') {
            filtered = filtered.filter(b => b.status === ownerStatusFilter);
        }

        const tableBody = document.getElementById('adminAppointmentsTableBody');
        const mobileCards = document.getElementById('adminAppointmentsMobileCards');
        const emptyState = document.getElementById('adminTableEmpty');

        if (filtered.length === 0) {
            if (tableBody) tableBody.innerHTML = '';
            if (mobileCards) mobileCards.innerHTML = '';
            if (emptyState) emptyState.style.display = 'block';
            return;
        }

        if (emptyState) emptyState.style.display = 'none';

        // 1. Render Desktop Table Body
        if (tableBody) {
            tableBody.innerHTML = filtered.map(b => {
                const cleanPhone = b.customerPhone.replace(/\D/g, '');
                const customerWaMsg = generateOwnerToCustomerWhatsAppMessage(b);
                const waUrl = `https://wa.me/91${cleanPhone.slice(-10)}?text=${encodeURIComponent(customerWaMsg)}`;

                return `
                    <tr class="owner-table-row-clean">
                        <td>
                            <span class="fw-bold font-monospace">${b.id}</span>
                            <div class="text-muted small">${formatDisplayDate(b.date)}</div>
                        </td>
                        <td>
                            <div class="fw-bold text-dark">${escapeHtml(b.customerName)}</div>
                            <a href="tel:${b.customerPhone}" class="text-muted small text-decoration-none">
                                <i class="bi bi-telephone me-1"></i>${escapeHtml(b.customerPhone)}
                            </a>
                        </td>
                        <td>
                            <span class="badge bg-dark text-white"><i class="bi bi-clock"></i> ${b.time}</span>
                            <div class="small text-muted mt-1">${escapeHtml(b.stylist.name.split('•')[0])}</div>
                        </td>
                        <td>
                            <div class="small text-dark fw-medium">
                                ${b.services.map(s => escapeHtml(s.name)).join(', ')}
                            </div>
                            <div class="text-danger fw-bold small">${salonConfig.currency}${b.totalAmount} (${b.totalDurationMinutes}m)</div>
                        </td>
                        <td>
                            <span class="status-pill-badge ${b.status}">
                                ${b.status}
                            </span>
                        </td>
                        <td>
                            <div class="d-flex align-items-center gap-1 flex-wrap">
                                ${b.status === 'pending' ? `
                                    <button class="btn btn-sm btn-success rounded-pill" onclick="window.fuzionApp.updateBookingStatus('${b.id}', 'confirmed')">
                                        <i class="bi bi-check-lg"></i> Accept
                                    </button>
                                ` : ''}

                                ${b.status === 'confirmed' ? `
                                    <button class="btn btn-sm btn-outline-dark rounded-pill" onclick="window.fuzionApp.updateBookingStatus('${b.id}', 'completed')">
                                        <i class="bi bi-check2-all"></i> Done
                                    </button>
                                ` : ''}

                                ${b.status !== 'cancelled' ? `
                                    <button class="btn btn-sm btn-outline-danger rounded-pill" title="Cancel Appointment" onclick="window.fuzionApp.cancelBookingByOwner('${b.id}')">
                                        <i class="bi bi-x-circle"></i> Cancel
                                    </button>
                                ` : ''}

                                <a href="${waUrl}" target="_blank" class="btn btn-sm btn-wa-green rounded-pill" title="Send WhatsApp Confirmation">
                                    <i class="bi bi-whatsapp"></i> Notify
                                </a>

                                <div class="dropdown d-inline-block">
                                    <button class="btn btn-sm btn-light border rounded-pill dropdown-toggle" data-bs-toggle="dropdown">
                                        More
                                    </button>
                                    <ul class="dropdown-menu">
                                        <li><a class="dropdown-item" href="#" onclick="window.fuzionApp.viewSlip('${b.id}'); return false;"><i class="bi bi-receipt me-2"></i> View Ticket</a></li>
                                        <li><a class="dropdown-item text-danger" href="#" onclick="window.fuzionApp.cancelBookingByOwner('${b.id}'); return false;"><i class="bi bi-x-circle me-2"></i> Cancel Appointment</a></li>
                                        <li><hr class="dropdown-divider"></li>
                                        <li><a class="dropdown-item text-muted small" href="#" onclick="window.fuzionApp.deleteBooking('${b.id}'); return false;"><i class="bi bi-trash me-2"></i> Delete</a></li>
                                    </ul>
                                </div>
                            </div>
                        </td>
                    </tr>
                `;
            }).join('');
        }

        // 2. Render Mobile Cards View
        if (mobileCards) {
            mobileCards.innerHTML = filtered.map(b => {
                const cleanPhone = b.customerPhone.replace(/\D/g, '');
                const customerWaMsg = generateOwnerToCustomerWhatsAppMessage(b);
                const waUrl = `https://wa.me/91${cleanPhone.slice(-10)}?text=${encodeURIComponent(customerWaMsg)}`;

                return `
                    <div class="owner-card-mobile">
                        <div class="d-flex justify-content-between align-items-start mb-2">
                            <div>
                                <span class="badge bg-dark font-monospace">${b.id}</span>
                                <div class="fw-bold text-dark fs-6 mt-1">${escapeHtml(b.customerName)}</div>
                            </div>
                            <span class="status-pill-badge ${b.status}">${b.status}</span>
                        </div>
                        <div class="d-flex justify-content-between align-items-center py-2 border-top border-bottom my-2 small">
                            <div>
                                <span class="badge bg-light text-dark border me-1"><i class="bi bi-clock"></i> ${b.time}</span>
                                <span class="text-muted">${formatDisplayDate(b.date)}</span>
                            </div>
                            <span class="fw-bold text-dark">${salonConfig.currency}${b.totalAmount}</span>
                        </div>
                        <div class="small text-muted mb-2">
                            <i class="bi bi-scissors me-1"></i> ${b.services.map(s => escapeHtml(s.name)).join(', ')} • <strong>${escapeHtml(b.stylist.name.split('•')[0])}</strong>
                        </div>
                        ${b.notes ? `<div class="small bg-light p-2 rounded mb-2 text-muted"><i class="bi bi-chat-left-text me-1"></i> ${escapeHtml(b.notes)}</div>` : ''}
                        <div class="d-flex gap-2 pt-1 flex-wrap">
                            <a href="tel:${b.customerPhone}" class="btn btn-sm btn-outline-dark rounded-pill flex-fill">
                                <i class="bi bi-telephone"></i> Call
                            </a>
                            <a href="${waUrl}" target="_blank" class="btn btn-sm btn-wa-green rounded-pill flex-fill">
                                <i class="bi bi-whatsapp"></i> Notify
                            </a>
                            ${b.status === 'pending' ? `
                                <button class="btn btn-sm btn-success rounded-pill flex-fill" onclick="window.fuzionApp.updateBookingStatus('${b.id}', 'confirmed')">
                                    <i class="bi bi-check-lg"></i> Accept
                                </button>
                            ` : ''}
                            ${b.status === 'confirmed' ? `
                                <button class="btn btn-sm btn-dark rounded-pill flex-fill" onclick="window.fuzionApp.updateBookingStatus('${b.id}', 'completed')">
                                    <i class="bi bi-check2-all"></i> Done
                                </button>
                            ` : ''}
                            ${b.status !== 'cancelled' ? `
                                <button class="btn btn-sm btn-outline-danger rounded-pill flex-fill" title="Cancel Appointment" onclick="window.fuzionApp.cancelBookingByOwner('${b.id}')">
                                    <i class="bi bi-x-circle"></i> Cancel
                                </button>
                            ` : ''}
                            <button class="btn btn-sm btn-light border rounded-pill" onclick="window.fuzionApp.viewSlip('${b.id}')" title="View Ticket">
                                <i class="bi bi-receipt"></i>
                            </button>
                        </div>
                    </div>
                `;
            }).join('');
        }
    }

    function cancelBookingByUser(bookingId) {
        const booking = bookingsList.find(b => b.id === bookingId);
        if (!booking) return;

        if (booking.status === 'cancelled') {
            showToast('This appointment is already cancelled.', 'info');
            return;
        }

        const confirmMsg = `Cancel appointment ${booking.id} on ${formatDisplayDate(booking.date)} at ${booking.time}?\n\nYour chair slot will be released for other customers.`;
        if (!confirm(confirmMsg)) return;

        booking.status = 'cancelled';
        booking.cancelledBy = 'customer';
        booking.cancelledAt = new Date().toISOString();

        saveBookingsToStorage();
        renderTimeSlots();
        renderOwnerDashboard();
        renderAutoUserAppointments();
        updateBookingSummary();

        // Update modal ticket view
        showBookingConfirmationModal(booking);
        showToast(`Appointment ${booking.id} cancelled. Time slot freed up.`, 'info');

        setTimeout(() => {
            if (confirm('Would you like to notify the salon about your cancellation on WhatsApp?')) {
                const cancelMsg = generateCustomerCancellationWhatsAppMessage(booking);
                window.open(`https://wa.me/${salonConfig.whatsappPhone}?text=${encodeURIComponent(cancelMsg)}`, '_blank');
            }
        }, 300);
    }

    function cancelBookingByOwner(bookingId) {
        const booking = bookingsList.find(b => b.id === bookingId);
        if (!booking) return;

        if (booking.status === 'cancelled') {
            showToast('Appointment is already cancelled.', 'info');
            return;
        }

        const confirmMsg = `Cancel appointment ${booking.id} for ${booking.customerName} (${booking.time})?\n\nThe slot will be freed up on the website.`;
        if (!confirm(confirmMsg)) return;

        booking.status = 'cancelled';
        booking.cancelledBy = 'owner';
        booking.cancelledAt = new Date().toISOString();

        saveBookingsToStorage();
        renderOwnerDashboard();
        renderTimeSlots();
        renderAutoUserAppointments();

        showToast(`Appointment ${booking.id} cancelled. Slot is now available.`, 'warning');

        const cleanPhone = booking.customerPhone.replace(/\D/g, '');
        if (cleanPhone.length >= 10) {
            setTimeout(() => {
                if (confirm(`Send cancellation notification to ${booking.customerName} on WhatsApp?`)) {
                    const waMsg = generateOwnerCancellationWhatsAppMessage(booking);
                    window.open(`https://wa.me/91${cleanPhone.slice(-10)}?text=${encodeURIComponent(waMsg)}`, '_blank');
                }
            }, 300);
        }
    }

    function updateBookingStatus(bookingId, newStatus) {
        const booking = bookingsList.find(b => b.id === bookingId);
        if (!booking) return;

        booking.status = newStatus;
        saveBookingsToStorage();
        renderOwnerDashboard();
        renderTimeSlots();
        showToast(`Updated ticket ${bookingId} to ${newStatus.toUpperCase()}`, 'success');
    }

    function deleteBooking(bookingId) {
        if (!confirm(`Delete appointment ${bookingId}?`)) return;

        bookingsList = bookingsList.filter(b => b.id !== bookingId);
        saveBookingsToStorage();
        renderOwnerDashboard();
        renderTimeSlots();
        showToast(`Appointment ${bookingId} removed.`, 'info');
    }

    function viewSlip(bookingId) {
        const booking = bookingsList.find(b => b.id === bookingId);
        if (booking) {
            showBookingConfirmationModal(booking);
        }
    }

    function saveSalonSettings(e) {
        e.preventDefault();
        const name = document.getElementById('settingSalonName').value.trim();
        const waPhone = document.getElementById('settingWhatsappPhone').value.trim().replace(/\D/g, '');
        const address = document.getElementById('settingAddress').value.trim();

        if (!name || !waPhone) {
            showToast('Salon Name & WhatsApp number are required.', 'warning');
            return;
        }

        salonConfig.name = name;
        salonConfig.whatsappPhone = waPhone;
        salonConfig.address = address;

        const ownerNameInput = document.getElementById('settingOwnerName');
        if (ownerNameInput && ownerNameInput.value.trim()) {
            salonConfig.ownerName = ownerNameInput.value.trim();
        }

        const emailsInput = document.getElementById('settingOwnerEmails');
        if (emailsInput) {
            salonConfig.ownerEmails = emailsInput.value
                .split(',')
                .map(e => e.trim().toLowerCase())
                .filter(e => e.length > 0);
        }

        saveConfigToStorage();
        renderSalonInfo();
        syncRoleView();
        showToast('Salon settings & owner list updated!', 'success');
    }

    function resetToDemoData() {
        if (!confirm('Clear all bookings and reset salon settings to initial clean defaults?')) return;

        localStorage.removeItem(STORAGE_KEYS.CONFIG);
        localStorage.removeItem(STORAGE_KEYS.SERVICES);
        localStorage.removeItem(STORAGE_KEYS.BOOKINGS);
        localStorage.removeItem(STORAGE_KEYS.BLOCKED_SLOTS);

        salonConfig = { ...DEFAULT_SALON_CONFIG };
        servicesList = [...DEFAULT_SERVICES];
        bookingsList = [];
        blockedSlotsList = [];
        selectedServices = [];

        saveConfigToStorage();
        saveBookingsToStorage();
        saveBlockedSlotsToStorage();

        renderSalonInfo();
        renderServices();
        renderTimeSlots();
        updateBookingSummary();
        renderBlockedSlotsList();
        renderStylistWorkloadMetrics();
        renderOwnerDashboard();
        showToast('All data cleared and reset to clean defaults!', 'success');
    }

    function handleSearchMyBookings(e) {
        e.preventDefault();
        const phoneInput = document.getElementById('lookupPhoneInput');
        if (!phoneInput) return;

        const cleanQuery = phoneInput.value.trim().replace(/\D/g, '');
        if (cleanQuery.length < 4) {
            showToast('Please enter at least 4 digits of your phone number.', 'warning');
            return;
        }

        const resultsContainer = document.getElementById('myBookingsResults');
        if (!resultsContainer) return;

        const matched = bookingsList.filter(b => {
            const bPhone = b.customerPhone.replace(/\D/g, '');
            return bPhone.includes(cleanQuery);
        });

        if (matched.length === 0) {
            resultsContainer.innerHTML = `
                <div class="text-center py-4 text-muted">
                    <i class="bi bi-calendar-x fs-2 d-block mb-2"></i>
                    <p class="small mb-0">No appointments found for this mobile number.</p>
                </div>
            `;
            return;
        }

        resultsContainer.innerHTML = matched.map(b => {
            const calLink = generateGoogleCalendarUrl(b);
            return `
            <div class="card border mb-3 p-3 bg-light rounded-3 shadow-xs">
                <div class="d-flex justify-content-between align-items-start mb-2">
                    <div>
                        <span class="badge bg-dark font-monospace">${b.id}</span>
                        <h6 class="fw-bold mt-1 mb-0">${formatDisplayDate(b.date)} at ${b.time}</h6>
                    </div>
                    <span class="status-pill-badge ${b.status}">${b.status}</span>
                </div>
                <div class="text-muted small mb-2">
                    Barber: <strong class="text-dark">${escapeHtml(b.stylist.name.split('•')[0])}</strong>
                </div>
                <div class="small text-muted mb-3">
                    ${b.services.map(s => escapeHtml(s.name)).join(', ')} • 
                    <strong class="text-dark">${salonConfig.currency}${b.totalAmount}</strong>
                </div>
                <div class="d-flex gap-2 flex-wrap">
                    <button class="btn btn-sm btn-outline-dark rounded-pill" onclick="window.fuzionApp.viewSlip('${b.id}')">
                        <i class="bi bi-receipt"></i> View Ticket
                    </button>
                    ${b.status !== 'cancelled' ? `
                        <a href="${calLink}" target="_blank" class="btn btn-sm btn-outline-primary rounded-pill">
                            <i class="bi bi-calendar-plus"></i> Google Calendar
                        </a>
                        <button class="btn btn-sm btn-outline-danger rounded-pill" onclick="window.fuzionApp.cancelBookingByUser('${b.id}')">
                            <i class="bi bi-x-circle"></i> Cancel
                        </button>
                    ` : ''}
                    <a href="https://wa.me/${salonConfig.whatsappPhone}?text=${encodeURIComponent('Namaste! Checking status for ticket ' + b.id)}" 
                       target="_blank" class="btn btn-sm btn-wa-green rounded-pill">
                        <i class="bi bi-whatsapp"></i> Ask Salon
                    </a>
                </div>
            </div>
            `;
        }).join('');
    }

    function renderAutoUserAppointments() {
        const resultsContainer = document.getElementById('myBookingsResults');
        if (!resultsContainer) return;

        const currentUser = (window.fuzionAuth && window.fuzionAuth.getCurrentUser) ? window.fuzionAuth.getCurrentUser() : null;
        if (!currentUser) return;

        const matched = bookingsList.filter(b => {
            if (b.customerEmail && b.customerEmail.toLowerCase() === currentUser.email.toLowerCase()) return true;
            if (currentUser.phone && b.customerPhone && b.customerPhone.replace(/\D/g, '') === currentUser.phone.replace(/\D/g, '')) return true;
            return false;
        });

        if (matched.length > 0) {
            const isGoogle = currentUser.authProvider === 'google';
            resultsContainer.innerHTML = `
                <div class="mb-3 p-3 bg-white rounded-3 border d-flex align-items-center justify-content-between shadow-xs">
                    <div class="d-flex align-items-center gap-2">
                        <img src="${currentUser.avatar}" class="rounded-circle border" width="40" height="40" style="object-fit:cover; border-color: #c05234 !important;" alt="">
                        <div>
                            <div class="fw-bold text-dark d-flex align-items-center gap-1">
                                <span>${escapeHtml(currentUser.name)}</span>
                                ${isGoogle ? '<i class="bi bi-patch-check-fill text-primary" title="Google Verified Account"></i>' : ''}
                            </div>
                            <div class="text-muted small text-truncate" style="max-width: 200px;">${escapeHtml(currentUser.email)}</div>
                        </div>
                    </div>
                    <span class="badge bg-primary-subtle text-primary border border-primary-subtle rounded-pill px-2 py-1 small">
                        ${matched.length} ${matched.length === 1 ? 'Booking' : 'Bookings'}
                    </span>
                </div>
                ${matched.map(b => {
                    const calLink = generateGoogleCalendarUrl(b);
                    return `
                    <div class="card border mb-3 p-3 bg-light rounded-3 shadow-xs">
                        <div class="d-flex justify-content-between align-items-start mb-2">
                            <div>
                                <span class="badge bg-dark font-monospace">${b.id}</span>
                                <h6 class="fw-bold mt-1 mb-0">${formatDisplayDate(b.date)} at ${b.time}</h6>
                            </div>
                            <span class="status-pill-badge ${b.status}">${b.status}</span>
                        </div>
                        <div class="text-muted small mb-2">
                            Barber: <strong class="text-dark">${escapeHtml(b.stylist.name.split('•')[0])}</strong>
                        </div>
                        <div class="small text-muted mb-3">
                            ${b.services.map(s => escapeHtml(s.name)).join(', ')} • 
                            <strong class="text-dark">${salonConfig.currency}${b.totalAmount}</strong>
                        </div>
                        <div class="d-flex gap-2 flex-wrap">
                            <button class="btn btn-sm btn-outline-dark rounded-pill" onclick="window.fuzionApp.viewSlip('${b.id}')">
                                <i class="bi bi-receipt"></i> View Ticket
                            </button>
                            ${b.status !== 'cancelled' ? `
                                <a href="${calLink}" target="_blank" class="btn btn-sm btn-outline-primary rounded-pill">
                                    <i class="bi bi-calendar-plus"></i> Google Calendar
                                </a>
                                <button class="btn btn-sm btn-outline-danger rounded-pill" onclick="window.fuzionApp.cancelBookingByUser('${b.id}')">
                                    <i class="bi bi-x-circle"></i> Cancel
                                </button>
                            ` : ''}
                            <a href="https://wa.me/${salonConfig.whatsappPhone}?text=${encodeURIComponent('Namaste! Checking status for ticket ' + b.id)}" 
                               target="_blank" class="btn btn-sm btn-wa-green rounded-pill">
                                <i class="bi bi-whatsapp"></i> Ask Salon
                            </a>
                        </div>
                    </div>
                    `;
                }).join('')}
            `;
        }
    }

    function bindEvents() {
        const myBookingsModalEl = document.getElementById('myBookingsModal');
        if (myBookingsModalEl) {
            myBookingsModalEl.addEventListener('show.bs.modal', renderAutoUserAppointments);
        }

        window.addEventListener('fuzion:authChange', (e) => {
            const user = e.detail ? e.detail.user : null;
            if (user) {
                const nameInput = document.getElementById('customerNameInput');
                if (nameInput && !nameInput.value.trim()) nameInput.value = user.name;
                const phoneInput = document.getElementById('customerPhoneInput');
                if (phoneInput && user.phone && !phoneInput.value.trim()) phoneInput.value = user.phone;
            }
            renderAutoUserAppointments();
            syncRoleView();
            updateBookingSummary();
        });

        const searchInput = document.getElementById('serviceSearchInput');
        if (searchInput) {
            searchInput.addEventListener('input', (e) => {
                searchQuery = e.target.value.trim();
                renderServices();
            });
        }

        const datePicker = document.getElementById('bookingDatePicker');
        if (datePicker) {
            datePicker.addEventListener('change', (e) => {
                selectedDate = e.target.value;
                document.querySelectorAll('.btn-day-shortcut').forEach(b => b.classList.remove('active'));
                renderTimeSlots();
            });
        }

        const stylistSelect = document.getElementById('bookingStylistSelect');
        if (stylistSelect) {
            stylistSelect.addEventListener('change', (e) => {
                selectedStylistId = e.target.value;
                renderTimeSlots();
            });
        }

        const bookingForm = document.getElementById('appointmentBookingForm');
        if (bookingForm) {
            bookingForm.addEventListener('submit', handleBookingSubmit);
        }

        const settingsForm = document.getElementById('salonSettingsForm');
        if (settingsForm) {
            settingsForm.addEventListener('submit', saveSalonSettings);
        }

        const adminDateFilter = document.getElementById('adminFilterDate');
        if (adminDateFilter) {
            adminDateFilter.addEventListener('change', (e) => {
                ownerDateFilter = e.target.value;
                renderOwnerDashboard();
            });
        }

        const adminStatusFilter = document.getElementById('adminFilterStatus');
        if (adminStatusFilter) {
            adminStatusFilter.addEventListener('change', (e) => {
                ownerStatusFilter = e.target.value;
                renderOwnerDashboard();
            });
        }

        const printBtn = document.getElementById('btnPrintSlip');
        if (printBtn) {
            printBtn.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                let bookingToPrint = activeSlipBooking;
                if (!bookingToPrint) {
                    const refId = (document.getElementById('slipRefId')?.textContent || '').trim();
                    if (refId) {
                        bookingToPrint = bookingsList.find(b => b.id === refId);
                    }
                }
                if (!bookingToPrint && bookingsList.length > 0) {
                    bookingToPrint = bookingsList[0];
                }
                if (!bookingToPrint) {
                    bookingToPrint = getFallbackBookingFromSlipDOM();
                }
                printProfessionalInvoice(bookingToPrint);
            });
        }

        window.addEventListener('resize', () => {
            updateBookingSummary();
        });
    }

    function checkUrlParams() {
        const urlParams = new URLSearchParams(window.location.search);
        if (urlParams.get('mode') === 'admin' || urlParams.get('mode') === 'owner') {
            toggleOwnerMode(true);
        }
    }

    function resetFilters() {
        activeCategory = 'all';
        searchQuery = '';
        const searchInput = document.getElementById('serviceSearchInput');
        if (searchInput) searchInput.value = '';
        renderCategoryTabs();
        renderServices();
    }

    function showToast(message, type = 'info') {
        const toastEl = document.getElementById('appLiveToast');
        const toastBody = document.getElementById('appToastBody');
        const toastIcon = document.getElementById('appToastIcon');

        if (!toastEl || !toastBody) return;

        toastBody.textContent = message;

        const iconMap = {
            success: 'bi-check-circle-fill text-success',
            warning: 'bi-exclamation-triangle-fill text-warning',
            danger: 'bi-x-circle-fill text-danger',
            info: 'bi-info-circle-fill text-primary'
        };

        if (toastIcon) {
            toastIcon.className = `bi ${iconMap[type] || iconMap.info} me-2`;
        }

        const toast = new bootstrap.Toast(toastEl, { delay: 3500 });
        toast.show();
    }

    function formatHour(h) {
        const hour12 = h % 12 === 0 ? 12 : h % 12;
        const ampm = h < 12 ? 'AM' : 'PM';
        return `${hour12}:00 ${ampm}`;
    }

    function formatDisplayDate(dateStr) {
        if (!dateStr) return '';
        const [yyyy, mm, dd] = dateStr.split('-');
        const date = new Date(yyyy, mm - 1, dd);
        return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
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

    function generateUpiQrCodeUrl(amount, bookingId) {
        const upiId = salonConfig.upiId || '8074761277@ybl';
        const payeeName = salonConfig.name || 'Fuzion Salon';
        const cleanAmount = Number(amount) || 0;
        const note = `Fuzion Booking ${bookingId || ''}`.trim();
        const upiPayUri = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(payeeName)}&am=${cleanAmount.toFixed(2)}&cu=INR&tn=${encodeURIComponent(note)}`;
        return `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(upiPayUri)}`;
    }

    function renderWalkInServicesChecklist() {
        const container = document.getElementById('walkInServicesChecklist');
        if (!container) return;

        container.innerHTML = servicesList.slice(0, 8).map((svc, idx) => `
            <div class="form-check form-check-inline m-0">
                <input class="btn-check walk-in-svc-check" type="checkbox" id="walkInSvc-${svc.id}" value="${svc.id}" data-price="${svc.price}" onchange="window.fuzionApp.recalcWalkInTotal()" ${idx === 0 ? 'checked' : ''}>
                <label class="btn btn-sm btn-outline-secondary rounded-pill py-1 px-2.5 small" for="walkInSvc-${svc.id}">
                    ${escapeHtml(svc.name)} (${salonConfig.currency || '₹'}${svc.price})
                </label>
            </div>
        `).join('');

        recalcWalkInTotal();
    }

    function recalcWalkInTotal() {
        const checks = document.querySelectorAll('.walk-in-svc-check:checked');
        let total = 0;
        checks.forEach(c => {
            total += parseInt(c.getAttribute('data-price') || '0', 10);
        });
        const totalEl = document.getElementById('walkInTotalAmount');
        if (totalEl) totalEl.textContent = `${salonConfig.currency || '₹'}${total}`;
    }

    function handleWalkInSubmit(e) {
        if (e && e.preventDefault) e.preventDefault();

        const nameInput = document.getElementById('walkInCustomerName');
        const phoneInput = document.getElementById('walkInCustomerPhone');
        const stylistSelect = document.getElementById('walkInStylistSelect');
        const timeInput = document.getElementById('walkInTimeSlot');
        const paidCheck = document.getElementById('walkInPaidCheck');

        const custName = nameInput ? nameInput.value.trim() : 'Walk-In Guest';
        const custPhone = phoneInput ? phoneInput.value.trim() || salonConfig.phone : salonConfig.phone;
        const stylistId = stylistSelect ? stylistSelect.value : 'stylist-1';
        const timeSlot = timeInput ? timeInput.value.trim() : '11:00 AM';
        const isPaid = paidCheck ? paidCheck.checked : true;

        const checkedSvcs = [];
        document.querySelectorAll('.walk-in-svc-check:checked').forEach(c => {
            const svc = servicesList.find(s => s.id === c.value);
            if (svc) checkedSvcs.push(svc);
        });

        if (checkedSvcs.length === 0) {
            checkedSvcs.push(servicesList[0] || { id: 'srv-1', name: 'Signature Haircut', price: 150, durationMinutes: 30 });
        }

        const totalAmount = checkedSvcs.reduce((sum, s) => sum + Number(s.price), 0);
        const totalDuration = checkedSvcs.reduce((sum, s) => sum + Number(s.durationMinutes), 0);
        const stylistObj = DEFAULT_STYLISTS.find(s => s.id === stylistId) || DEFAULT_STYLISTS[0];

        const today = new Date().toISOString().split('T')[0];
        const randomNum = Math.floor(100 + Math.random() * 900);
        const bookingId = `FZ-WLK-${randomNum}`;

        const newBooking = {
            id: bookingId,
            createdAt: new Date().toISOString(),
            customerName: custName + ' (Walk-In)',
            customerPhone: custPhone,
            customerEmail: '',
            services: checkedSvcs,
            stylist: stylistObj,
            date: today,
            time: timeSlot,
            totalAmount: totalAmount,
            totalDurationMinutes: totalDuration,
            notes: 'Express Walk-in Counter Entry',
            status: isPaid ? 'completed' : 'confirmed',
            isWalkIn: true
        };

        bookingsList.unshift(newBooking);
        saveBookingsToStorage();
        playBookingChime();

        // Close modal
        const modalEl = document.getElementById('walkInEntryModal');
        if (modalEl) {
            const bsModal = bootstrap.Modal.getInstance(modalEl);
            if (bsModal) bsModal.hide();
        }

        renderOwnerDashboard();
        renderStylistWorkloadMetrics();
        renderTimeSlots();
        showToast(`Walk-in for ${custName} logged & chair reserved!`, 'success');
    }

    // =========================================================================
    // BARBER BREAKS & SHIFT ADJUSTMENTS SYSTEM
    // =========================================================================
    function timeToMinutes(str) {
        if (!str) return 0;
        const parts = str.trim().split(' ');
        if (parts.length < 2) return 0;
        const [time, ampm] = parts;
        let [h, m] = time.split(':').map(Number);
        if (ampm === 'PM' && h !== 12) h += 12;
        if (ampm === 'AM' && h === 12) h = 0;
        return h * 60 + (m || 0);
    }

    function minutesToTime(mins) {
        let h = Math.floor(mins / 60);
        const m = mins % 60;
        const ampm = h >= 12 ? 'PM' : 'AM';
        let h12 = h % 12;
        if (h12 === 0) h12 = 12;
        return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${ampm}`;
    }

    function getSlotsInRange(startTime, endTime) {
        const startMins = timeToMinutes(startTime);
        const endMins = timeToMinutes(endTime);
        const slots = [];
        for (let cur = startMins; cur < endMins; cur += 30) {
            slots.push(minutesToTime(cur));
        }
        return slots;
    }

    function applyBreakPreset(presetType) {
        const startSelect = document.getElementById('blockSlotStartTime');
        const endSelect = document.getElementById('blockSlotEndTime');
        const reasonSelect = document.getElementById('blockSlotReason');
        const noteInput = document.getElementById('blockSlotNote');

        if (presetType === 'tea30') {
            const now = new Date();
            const currentHour = now.getHours();
            let targetStart = '04:30 PM';
            let targetEnd = '05:00 PM';
            if (currentHour >= 8 && currentHour <= 19) {
                const nextSlot = generateSlotList().find(s => !isSlotInPast(selectedDate, s.rawHour, s.rawMinute));
                if (nextSlot) {
                    targetStart = nextSlot.time;
                    const endMins = timeToMinutes(nextSlot.time) + 30;
                    targetEnd = minutesToTime(endMins);
                }
            }
            if (startSelect) startSelect.value = targetStart;
            if (endSelect) endSelect.value = targetEnd;
            if (reasonSelect) reasonSelect.value = 'Tea & Rest Break';
            if (noteInput) noteInput.value = '30m Refreshment';
        } else if (presetType === 'lunch1') {
            if (startSelect) startSelect.value = '01:00 PM';
            if (endSelect) endSelect.value = '02:00 PM';
            if (reasonSelect) reasonSelect.value = 'Lunch Break';
            if (noteInput) noteInput.value = 'Regular Lunch';
        } else if (presetType === 'lunch130') {
            if (startSelect) startSelect.value = '01:30 PM';
            if (endSelect) endSelect.value = '02:30 PM';
            if (reasonSelect) reasonSelect.value = 'Lunch Break';
            if (noteInput) noteInput.value = 'Regular Lunch';
        } else if (presetType === 'lunch2') {
            if (startSelect) startSelect.value = '02:00 PM';
            if (endSelect) endSelect.value = '03:00 PM';
            if (reasonSelect) reasonSelect.value = 'Lunch Break';
            if (noteInput) noteInput.value = 'Late Lunch';
        } else if (presetType === 'lateIn') {
            if (startSelect) startSelect.value = '08:00 AM';
            if (endSelect) endSelect.value = '10:30 AM';
            if (reasonSelect) reasonSelect.value = 'Shift Adjustment';
            if (noteInput) noteInput.value = 'Morning Shift Adjustment / Late In';
        } else if (presetType === 'earlyOut') {
            if (startSelect) startSelect.value = '06:00 PM';
            if (endSelect) endSelect.value = '09:00 PM';
            if (reasonSelect) reasonSelect.value = 'Shift Adjustment';
            if (noteInput) noteInput.value = 'Evening Shift Adjustment / Early Out';
        } else if (presetType === 'fullDay') {
            if (startSelect) startSelect.value = '08:00 AM';
            if (endSelect) endSelect.value = '09:00 PM';
            if (reasonSelect) reasonSelect.value = 'Full Day Off';
            if (noteInput) noteInput.value = 'Full Day Off / Holiday';
        }

        updateBreakPreview();
    }

    function updateBreakPreview() {
        const startSelect = document.getElementById('blockSlotStartTime');
        const endSelect = document.getElementById('blockSlotEndTime');
        const previewText = document.getElementById('blockSlotPreviewText');
        const countBadge = document.getElementById('blockSlotCountBadge');
        const submitBtn = document.getElementById('btnSubmitBlockSlot');
        const stylistSelect = document.getElementById('blockSlotStylist');

        if (!startSelect || !endSelect || !previewText || !countBadge) return;

        const start = startSelect.value;
        const end = endSelect.value;
        const stylistId = stylistSelect ? stylistSelect.value : 'any';
        const stylistObj = DEFAULT_STYLISTS.find(s => s.id === stylistId);
        const workerName = stylistId === 'any' ? 'All Chairs' : (stylistObj ? stylistObj.name.split('•')[0].trim() : 'Worker');

        const startMins = timeToMinutes(start);
        const endMins = timeToMinutes(end);

        if (endMins <= startMins) {
            previewText.innerHTML = '<span class="text-danger fw-semibold">⚠️ End time must be later than start time.</span>';
            countBadge.textContent = 'Invalid';
            countBadge.className = 'badge bg-danger rounded-pill px-2.5 py-1';
            if (submitBtn) submitBtn.disabled = true;
            return;
        }

        const slots = getSlotsInRange(start, end);
        previewText.innerHTML = `<strong>${escapeHtml(workerName)}</strong>: ${slots.length} slot${slots.length > 1 ? 's' : ''} (${start} → ${end})`;
        countBadge.textContent = `${slots.length} slot${slots.length > 1 ? 's' : ''}`;
        countBadge.className = 'badge bg-dark rounded-pill px-2.5 py-1';
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.innerHTML = `<i class="bi bi-lock-fill me-1"></i> Apply ${slots.length} Slot${slots.length > 1 ? 's' : ''} for ${escapeHtml(workerName.split(' ')[0])}`;
        }
    }

    function setBreakModalDate(offsetStr) {
        const dateInput = document.getElementById('blockSlotDate');
        if (!dateInput) return;
        const today = new Date();
        if (offsetStr === 'tomorrow') {
            today.setDate(today.getDate() + 1);
        }
        const yyyy = today.getFullYear();
        const mm = String(today.getMonth() + 1).padStart(2, '0');
        const dd = String(today.getDate()).padStart(2, '0');
        dateInput.value = `${yyyy}-${mm}-${dd}`;
        updateBreakPreview();
    }

    function openWorkerBreakModal(stylistId) {
        const modalEl = document.getElementById('blockSlotModal');
        const stylistSelect = document.getElementById('blockSlotStylist');
        const dateInput = document.getElementById('blockSlotDate');
        const todayStr = new Date().toISOString().split('T')[0];

        if (dateInput && !dateInput.value) {
            dateInput.value = todayStr;
        }
        if (stylistSelect && stylistId) {
            stylistSelect.value = stylistId;
        }

        updateBreakPreview();

        if (modalEl) {
            const bsModal = bootstrap.Modal.getOrCreateInstance(modalEl);
            bsModal.show();
        }
    }

    function handleBlockSlotSubmit(e) {
        if (e && e.preventDefault) e.preventDefault();

        const dateInput = document.getElementById('blockSlotDate');
        const stylistSelect = document.getElementById('blockSlotStylist');
        const startSelect = document.getElementById('blockSlotStartTime');
        const endSelect = document.getElementById('blockSlotEndTime');
        const reasonSelect = document.getElementById('blockSlotReason');
        const noteInput = document.getElementById('blockSlotNote');

        const date = dateInput ? dateInput.value : new Date().toISOString().split('T')[0];
        const stylistId = stylistSelect ? stylistSelect.value : 'any';
        const startTime = startSelect ? startSelect.value : '01:30 PM';
        const endTime = endSelect ? endSelect.value : '02:30 PM';
        const reason = reasonSelect ? reasonSelect.value : 'Lunch Break';
        const note = noteInput ? noteInput.value.trim() : '';

        const startMins = timeToMinutes(startTime);
        const endMins = timeToMinutes(endTime);

        if (endMins <= startMins) {
            showToast('End time must be later than start time.', 'warning');
            return;
        }

        const slots = getSlotsInRange(startTime, endTime);
        if (slots.length === 0) {
            showToast('Please select a valid time range.', 'warning');
            return;
        }

        const groupId = 'grp-' + Date.now();

        // Filter out overlapping existing blocks for this stylist & date to avoid duplicates
        blockedSlotsList = blockedSlotsList.filter(b => {
            if (b.date !== date) return true;
            if (stylistId !== 'any' && b.stylistId !== 'any' && b.stylistId !== stylistId) return true;
            return !slots.includes(b.time);
        });

        // Add each slot in the range
        slots.forEach(slotTime => {
            blockedSlotsList.push({
                id: 'blk-' + Date.now() + '-' + Math.random().toString(36).substr(2, 5),
                groupId: groupId,
                date: date,
                stylistId: stylistId,
                time: slotTime,
                startTime: startTime,
                endTime: endTime,
                reason: reason,
                note: note,
                createdAt: new Date().toISOString()
            });
        });

        saveBlockedSlotsToStorage();
        renderBlockedSlotsList();
        renderTimeSlots();
        renderStylistWorkloadMetrics();

        const stylistObj = DEFAULT_STYLISTS.find(s => s.id === stylistId);
        const workerName = stylistId === 'any' ? 'All Chairs' : (stylistObj ? stylistObj.name.split('•')[0].trim() : 'Worker');

        showToast(`Locked ${slots.length} slots (${startTime} - ${endTime}) for ${workerName} (${reason}).`, 'success');

        // Close modal
        const modalEl = document.getElementById('blockSlotModal');
        if (modalEl) {
            const bsModal = bootstrap.Modal.getInstance(modalEl);
            if (bsModal) bsModal.hide();
        }
    }

    function extendBreakGroup(groupKey, deltaMinutes) {
        const matching = blockedSlotsList.filter(b => {
            const key = `${b.date}__${b.stylistId}__${b.groupId || b.reason}`;
            return key === groupKey;
        });

        if (matching.length === 0) return;

        matching.sort((a, b) => timeToMinutes(a.time) - timeToMinutes(b.time));
        const lastItem = matching[matching.length - 1];
        const nextSlotMinutes = timeToMinutes(lastItem.time) + 30;

        if (nextSlotMinutes >= 21 * 60) {
            showToast('Cannot extend past salon closing time (09:00 PM).', 'warning');
            return;
        }

        const nextSlotTime = minutesToTime(nextSlotMinutes);
        const newEndTime = minutesToTime(nextSlotMinutes + 30);

        const alreadyBlocked = blockedSlotsList.some(b => b.date === lastItem.date && b.time === nextSlotTime && (b.stylistId === lastItem.stylistId || b.stylistId === 'any'));
        if (alreadyBlocked) {
            showToast(`Slot ${nextSlotTime} is already blocked.`, 'info');
            return;
        }

        blockedSlotsList.push({
            id: 'blk-' + Date.now() + '-' + Math.random().toString(36).substr(2, 5),
            groupId: lastItem.groupId,
            date: lastItem.date,
            stylistId: lastItem.stylistId,
            time: nextSlotTime,
            startTime: lastItem.startTime || matching[0].time,
            endTime: newEndTime,
            reason: lastItem.reason,
            note: lastItem.note,
            createdAt: new Date().toISOString()
        });

        blockedSlotsList.forEach(b => {
            const key = `${b.date}__${b.stylistId}__${b.groupId || b.reason}`;
            if (key === groupKey) {
                b.endTime = newEndTime;
            }
        });

        saveBlockedSlotsToStorage();
        renderBlockedSlotsList();
        renderTimeSlots();
        renderStylistWorkloadMetrics();

        showToast(`Break extended by 30 mins (until ${newEndTime})! ☕`, 'success');
    }

    function reopenBreakGroup(groupKey) {
        blockedSlotsList = blockedSlotsList.filter(b => {
            const key = `${b.date}__${b.stylistId}__${b.groupId || b.reason}`;
            return key !== groupKey;
        });

        saveBlockedSlotsToStorage();
        renderBlockedSlotsList();
        renderTimeSlots();
        renderStylistWorkloadMetrics();

        showToast('Break cleared and slots reopened for customer booking! 🔓', 'success');
    }

    function quickEndWorkerBreak(stylistId) {
        const today = new Date().toISOString().split('T')[0];
        const stylistObj = DEFAULT_STYLISTS.find(s => s.id === stylistId);
        const name = stylistObj ? stylistObj.name.split('•')[0].trim() : 'Worker';

        blockedSlotsList = blockedSlotsList.filter(b => !(b.date === today && (b.stylistId === stylistId || b.stylistId === 'any')));

        saveBlockedSlotsToStorage();
        renderBlockedSlotsList();
        renderTimeSlots();
        renderStylistWorkloadMetrics();

        showToast(`${name}'s break ended early. Chair is now open for bookings! 💈`, 'success');
    }

    function reopenAllBreaksForToday() {
        const today = new Date().toISOString().split('T')[0];
        const count = blockedSlotsList.filter(b => b.date === today).length;
        if (count === 0) {
            showToast('No active breaks found for today.', 'info');
            return;
        }
        if (confirm(`Are you sure you want to clear all ${count} break slot(s) for today and reopen all chairs?`)) {
            blockedSlotsList = blockedSlotsList.filter(b => b.date !== today);
            saveBlockedSlotsToStorage();
            renderBlockedSlotsList();
            renderTimeSlots();
            renderStylistWorkloadMetrics();
            showToast('All breaks for today cleared. Chairs are open!', 'success');
        }
    }

    function unblockSlot(blockId) {
        blockedSlotsList = blockedSlotsList.filter(b => b.id !== blockId);
        saveBlockedSlotsToStorage();
        renderBlockedSlotsList();
        renderTimeSlots();
        renderStylistWorkloadMetrics();
        showToast('Slot unblocked and reopened for booking.', 'success');
    }

    function renderBlockedSlotsList() {
        const container = document.getElementById('activeBlockedSlotsList');
        if (!container) return;

        if (blockedSlotsList.length === 0) {
            container.innerHTML = '<div class="text-muted py-2">No active breaks or blocked hours. All chairs are open.</div>';
            return;
        }

        // Group blocks by date + stylistId + (groupId || reason)
        const groups = {};
        blockedSlotsList.forEach(b => {
            const key = `${b.date}__${b.stylistId}__${b.groupId || b.reason}`;
            if (!groups[key]) {
                groups[key] = {
                    key: key,
                    groupId: b.groupId,
                    date: b.date,
                    stylistId: b.stylistId,
                    reason: b.reason,
                    note: b.note,
                    slots: []
                };
            }
            groups[key].slots.push(b);
        });

        const sortedGroupKeys = Object.keys(groups).sort((a, b) => {
            return groups[b].date.localeCompare(groups[a].date);
        });

        container.innerHTML = sortedGroupKeys.map(key => {
            const g = groups[key];
            const stylistObj = DEFAULT_STYLISTS.find(s => s.id === g.stylistId);
            const stylistName = g.stylistId === 'any' ? 'All Chairs (Entire Salon)' : (stylistObj ? stylistObj.name.split('•')[0].trim() : g.stylistId);
            
            // Sort slots chronologically
            g.slots.sort((a, b) => timeToMinutes(a.time) - timeToMinutes(b.time));
            const firstSlot = g.slots[0].time;
            const lastSlot = g.slots[g.slots.length - 1].time;
            const endSlot = g.slots[0].endTime || minutesToTime(timeToMinutes(lastSlot) + 30);
            const timeRangeStr = g.slots.length === 1 ? firstSlot : `${firstSlot} - ${endSlot}`;

            const noteHtml = g.note ? `<span class="badge bg-secondary-subtle text-dark px-2 py-0.5 ms-1" style="font-size: 0.68rem;">${escapeHtml(g.note)}</span>` : '';

            return `
                <div class="p-2.5 mb-2 bg-light border rounded-3 d-flex flex-column gap-2">
                    <div class="d-flex justify-content-between align-items-start">
                        <div>
                            <div class="fw-bold text-dark d-flex align-items-center gap-1.5 flex-wrap">
                                <span>${escapeHtml(g.reason)}</span>
                                <span class="badge bg-warning text-dark px-2 py-0.5 rounded-pill" style="font-size: 0.7rem;">${escapeHtml(stylistName)}</span>
                                ${noteHtml}
                            </div>
                            <div class="text-secondary small mt-0.5">
                                <i class="bi bi-clock me-1"></i><strong>${timeRangeStr}</strong> • ${formatDisplayDate(g.date)} (${g.slots.length} slot${g.slots.length > 1 ? 's' : ''})
                            </div>
                        </div>
                        <div class="d-flex align-items-center gap-1">
                            <button type="button" class="btn btn-xs btn-outline-dark rounded-pill py-1 px-2" onclick="window.fuzionApp.extendBreakGroup('${g.key}', 30)" title="Extend break by 30 mins">
                                +30m
                            </button>
                            <button type="button" class="btn btn-xs btn-outline-danger rounded-pill py-1 px-2" onclick="window.fuzionApp.reopenBreakGroup('${g.key}')" title="End this break and reopen slots">
                                <i class="bi bi-unlock-fill me-1"></i> Reopen
                            </button>
                        </div>
                    </div>
                </div>
            `;
        }).join('');
    }

    function renderStylistWorkloadMetrics() {
        const container = document.getElementById('ownerWorkloadContainer');
        if (!container) return;

        const today = new Date().toISOString().split('T')[0];
        const dateLabel = document.getElementById('stylistWorkloadDateLabel');
        if (dateLabel) dateLabel.textContent = `Today (${formatDisplayDate(today).split(',')[0]})`;

        const todayBookings = bookingsList.filter(b => b.date === today && b.status !== 'cancelled');

        container.innerHTML = DEFAULT_STYLISTS.filter(s => s.id !== 'any').map(stylist => {
            const chairBookings = todayBookings.filter(b => b.stylist && (b.stylist.id === stylist.id || b.stylist.name.includes(stylist.name.split(' ')[0])));
            const completedCount = chairBookings.filter(b => b.status === 'completed').length;
            const revenue = chairBookings.reduce((sum, b) => sum + (Number(b.totalAmount) || 0), 0);
            const totalSlots = chairBookings.length;

            const chairBlockedToday = blockedSlotsList.filter(b => b.date === today && (b.stylistId === stylist.id || b.stylistId === 'any'));
            const isCurrentlyOnBreak = chairBlockedToday.length > 0;

            let breakSnippet = '';
            if (isCurrentlyOnBreak) {
                const sortedTimes = [...chairBlockedToday].sort((a, b) => timeToMinutes(a.time) - timeToMinutes(b.time));
                const firstTime = sortedTimes[0].time;
                const lastTime = sortedTimes[sortedTimes.length - 1].time;
                const endTime = sortedTimes[0].endTime || minutesToTime(timeToMinutes(lastTime) + 30);
                const reason = sortedTimes[0].reason || 'Break';

                breakSnippet = `
                    <div class="p-2 rounded-3 bg-warning-subtle border border-warning-subtle text-dark small d-flex justify-content-between align-items-center mb-2">
                        <div style="font-size: 0.74rem;">
                            <i class="bi bi-cup-hot-fill text-warning me-1"></i>
                            <strong>${escapeHtml(reason)}</strong>
                            <div class="text-muted" style="font-size: 0.68rem;">${firstTime} - ${endTime} (${chairBlockedToday.length} slots)</div>
                        </div>
                        <button type="button" class="btn btn-xs btn-outline-danger py-0 px-2 rounded-pill" style="font-size: 0.68rem;" onclick="window.fuzionApp.quickEndWorkerBreak('${stylist.id}')" title="End break and reopen chair">
                            End
                        </button>
                    </div>
                `;
            }

            return `
                <div class="stylist-metric-card">
                    <div>
                        <div class="d-flex justify-content-between align-items-start mb-2">
                            <div>
                                <div class="stylist-name">${escapeHtml(stylist.name.split('•')[0].trim())}</div>
                                <div class="stylist-role">${escapeHtml(stylist.experience || 'Master Stylist')}</div>
                            </div>
                            <span class="badge ${isCurrentlyOnBreak ? 'bg-warning text-dark border border-warning' : (totalSlots > 0 ? 'bg-success-subtle text-success border border-success-subtle' : 'bg-secondary-subtle text-muted')} rounded-pill px-2.5 py-1" style="font-size: 0.72rem;">
                                ${isCurrentlyOnBreak ? '☕ On Break' : (totalSlots > 0 ? '● ' + totalSlots + ' Active' : 'Available')}
                            </span>
                        </div>
                        ${breakSnippet}
                    </div>

                    <div>
                        <div class="row g-1 text-center py-2 border-top border-bottom my-1">
                            <div class="col-4">
                                <div class="metric-val text-dark">${totalSlots}</div>
                                <div class="metric-lbl">Booked</div>
                            </div>
                            <div class="col-4">
                                <div class="metric-val text-primary">${completedCount}</div>
                                <div class="metric-lbl">Done</div>
                            </div>
                            <div class="col-4">
                                <div class="metric-val text-danger">${salonConfig.currency || '₹'}${revenue}</div>
                                <div class="metric-lbl">Revenue</div>
                            </div>
                        </div>

                        <button type="button" class="btn btn-sm btn-outline-dark rounded-pill w-100 mt-2 fw-semibold" style="font-size: 0.78rem;" onclick="window.fuzionApp.openWorkerBreakModal('${stylist.id}')">
                            <i class="bi bi-clock-history me-1"></i> Set Break / Shift Hours
                        </button>
                    </div>
                </div>
            `;
        }).join('');
    }

    function exportBookingsToCSV() {
        if (bookingsList.length === 0) {
            showToast('No booking records to export.', 'warning');
            return;
        }

        const headers = ['Booking ID', 'Date', 'Time Slot', 'Customer Name', 'Phone', 'Email', 'Stylist', 'Services', 'Duration (Mins)', 'Total Amount (INR)', 'Status', 'Booked At', 'Notes'];

        const rows = bookingsList.map(b => {
            const servicesStr = (b.services || []).map(s => s.name).join(' + ');
            const stylistStr = b.stylist ? b.stylist.name.split('•')[0].trim() : 'Any Available';
            return [
                `"${b.id || ''}"`,
                `"${b.date || ''}"`,
                `"${b.time || ''}"`,
                `"${(b.customerName || '').replace(/"/g, '""')}"`,
                `"${b.customerPhone || ''}"`,
                `"${b.customerEmail || ''}"`,
                `"${stylistStr.replace(/"/g, '""')}"`,
                `"${servicesStr.replace(/"/g, '""')}"`,
                b.totalDurationMinutes || 30,
                b.totalAmount || 0,
                `"${b.status || ''}"`,
                `"${b.createdAt || ''}"`,
                `"${(b.notes || '').replace(/"/g, '""')}"`
            ].join(',');
        });

        const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\r\n');
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        const todayStr = new Date().toISOString().split('T')[0];
        link.setAttribute('href', url);
        link.setAttribute('download', `fuzion_daily_closeout_${todayStr}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);

        showToast('Daily Closeout CSV report exported successfully! 📊', 'success');
    }

    function checkUpcomingAppointmentBanner() {
        const banner = document.getElementById('upcomingBookingBanner');
        if (!banner) return;

        const isOwner = window.fuzionAuth ? window.fuzionAuth.isCurrentUserOwner() : false;
        if (isOwner) {
            banner.classList.add('d-none');
            return;
        }

        const currentUser = (window.fuzionAuth && window.fuzionAuth.getCurrentUser) ? window.fuzionAuth.getCurrentUser() : null;
        const today = new Date().toISOString().split('T')[0];

        let upcoming = null;
        if (currentUser) {
            upcoming = bookingsList.find(b => {
                const matchUser = (b.customerEmail && b.customerEmail.toLowerCase() === currentUser.email?.toLowerCase()) || (b.userId === currentUser.id);
                return matchUser && b.date >= today && b.status !== 'cancelled';
            });
        }

        // Only allow fallback to activeSlipBooking if it was created in this session by this visitor
        if (!upcoming && activeSlipBooking && activeSlipBooking.date >= today && activeSlipBooking.status !== 'cancelled') {
            upcoming = activeSlipBooking;
        }

        if (upcoming) {
            const timeEl = document.getElementById('upcomingBannerTime');
            const stylistEl = document.getElementById('upcomingBannerStylist');
            const viewBtn = document.getElementById('btnUpcomingBannerView');

            if (timeEl) timeEl.textContent = `${formatDisplayDate(upcoming.date).split(',')[0]} at ${upcoming.time}`;
            if (stylistEl) stylistEl.textContent = `with ${(upcoming.stylist && upcoming.stylist.name) ? upcoming.stylist.name.split('•')[0].trim() : 'Barber'}`;
            if (viewBtn) {
                viewBtn.onclick = () => showBookingConfirmationModal(upcoming);
            }
            banner.classList.remove('d-none');
        } else {
            banner.classList.add('d-none');
        }
    }

    function dismissUpcomingBanner() {
        const banner = document.getElementById('upcomingBookingBanner');
        if (banner) banner.classList.add('d-none');
    }

    function playBookingChime() {
        if (!audioChimeEnabled) return;
        try {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtx) return;
            const ctx = new AudioCtx();
            
            const now = ctx.currentTime;
            const osc1 = ctx.createOscillator();
            const gain1 = ctx.createGain();
            osc1.type = 'sine';
            osc1.frequency.setValueAtTime(523.25, now); // C5
            gain1.gain.setValueAtTime(0.2, now);
            gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
            osc1.connect(gain1);
            gain1.connect(ctx.destination);
            osc1.start(now);
            osc1.stop(now + 0.35);

            const osc2 = ctx.createOscillator();
            const gain2 = ctx.createGain();
            osc2.type = 'sine';
            osc2.frequency.setValueAtTime(783.99, now + 0.15); // G5
            gain2.gain.setValueAtTime(0.25, now + 0.15);
            gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
            osc2.connect(gain2);
            gain2.connect(ctx.destination);
            osc2.start(now + 0.15);
            osc2.stop(now + 0.6);
        } catch (e) {
            console.warn('[Fuzion] Audio chime playback bypassed:', e);
        }
    }

    function toggleAudioChime() {
        audioChimeEnabled = !audioChimeEnabled;
        localStorage.setItem(STORAGE_KEYS.AUDIO_CHIME, JSON.stringify(audioChimeEnabled));
        updateAudioChimeBtnUI();
        if (audioChimeEnabled) {
            playBookingChime();
            showToast('Booking sound chime enabled! 🔔', 'info');
        } else {
            showToast('Booking sound chime muted 🔕', 'info');
        }
    }

    function updateAudioChimeBtnUI() {
        const btn = document.getElementById('btnToggleAudioChime');
        if (!btn) return;
        if (audioChimeEnabled) {
            btn.innerHTML = '<i class="bi bi-bell-fill text-warning me-1"></i> Sound: ON';
            btn.className = 'btn btn-sm btn-outline-dark rounded-pill px-3';
        } else {
            btn.innerHTML = '<i class="bi bi-bell-slash text-muted me-1"></i> Sound: OFF';
            btn.className = 'btn btn-sm btn-outline-secondary rounded-pill px-3';
        }
    }

    window.fuzionApp = {
        init,
        toggleService,
        removeService,
        selectSlot,
        setQuickDate,
        toggleOwnerMode,
        updateBookingStatus,
        deleteBooking,
        cancelBookingByUser,
        cancelBookingByOwner,
        viewSlip,
        printProfessionalInvoice,
        printBookingInvoice: (bookingId) => {
            const b = bookingsList.find(x => x.id === bookingId);
            if (b) {
                printProfessionalInvoice(b);
            } else {
                showToast(`Booking ${bookingId} not found.`, 'warning');
            }
        },
        resetToDemoData,
        resetFilters,
        handleSearchMyBookings,
        showToast,
        getSalonConfig: () => salonConfig,
        syncRoleView,
        handleBrandClick,
        syncOwnerAccessUI: syncRoleView,
        selectStylist,
        setSlotPeriod,
        generateGoogleCalendarUrl,
        generateUpiQrCodeUrl,
        recalcWalkInTotal,
        handleWalkInSubmit,
        handleBlockSlotSubmit,
        applyBreakPreset,
        updateBreakPreview,
        setBreakModalDate,
        openWorkerBreakModal,
        extendBreakGroup,
        reopenBreakGroup,
        quickEndWorkerBreak,
        reopenAllBreaksForToday,
        unblockSlot,
        exportBookingsToCSV,
        dismissUpcomingBanner,
        toggleAudioChime,
        playBookingChime
    };

    document.addEventListener('DOMContentLoaded', init);

})();
