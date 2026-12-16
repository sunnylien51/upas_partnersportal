document.addEventListener('DOMContentLoaded', function () {
    if (typeof lucide !== 'undefined') {
        lucide.createIcons();
    }
});

const appSidebar = document.getElementById('app-sidebar');
const sidebarToggle = document.getElementById('sidebar-toggle');
const sidebarOverlay = document.getElementById('sidebar-overlay');

function openAppSidebar() {
    if (!appSidebar) {
        return;
    }

    appSidebar.classList.remove('-translate-x-full');
    if (sidebarOverlay) {
        sidebarOverlay.classList.remove('hidden');
    }
    document.body.classList.add('overflow-hidden');
}

function closeAppSidebar() {
    if (!appSidebar) {
        return;
    }

    appSidebar.classList.add('-translate-x-full');
    if (sidebarOverlay) {
        sidebarOverlay.classList.add('hidden');
    }
    document.body.classList.remove('overflow-hidden');
}

if (sidebarToggle && appSidebar) {
    sidebarToggle.addEventListener('click', openAppSidebar);
}

if (sidebarOverlay) {
    sidebarOverlay.addEventListener('click', closeAppSidebar);
}

const userMenu = document.querySelector('[data-user-menu]');
const userMenuTrigger = userMenu?.querySelector('[data-user-menu-trigger]');

function closeUserMenu() {
    if (!userMenu) {
        return;
    }

    userMenu.classList.remove('is-open');
    userMenuTrigger?.setAttribute('aria-expanded', 'false');
}

if (userMenu && userMenuTrigger) {
    userMenuTrigger.addEventListener('click', (event) => {
        event.stopPropagation();
        const open = !userMenu.classList.contains('is-open');
        userMenu.classList.toggle('is-open', open);
        userMenuTrigger.setAttribute('aria-expanded', open ? 'true' : 'false');
    });

    document.addEventListener('click', (event) => {
        if (!userMenu.contains(event.target)) {
            closeUserMenu();
        }
    });

    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') {
            closeUserMenu();
        }
    });
}

window.addEventListener('resize', () => {
    if (window.innerWidth >= 800) {
        if (sidebarOverlay) {
            sidebarOverlay.classList.add('hidden');
        }
        document.body.classList.remove('overflow-hidden');
        if (appSidebar) {
            appSidebar.classList.add('-translate-x-full');
        }
    }
});

/* ---------- 預覽語系：內容顯示語言（介面文字目前仍為中文） ---------- */
const LOCALE_STORAGE_KEY = 'upas-preview-locale';

function localeButtons() {
    return [...document.querySelectorAll('[data-locale]')];
}

function availableLocales() {
    const list = localeButtons().map((button) => button.dataset.locale).filter(Boolean);
    return list.length ? list : ['TW'];
}

function getPreviewLocale() {
    const list = availableLocales();
    const stored = localStorage.getItem(LOCALE_STORAGE_KEY);
    return stored && list.includes(stored) ? stored : list[0];
}

function applyPreviewLocale(locale, { persist = true } = {}) {
    const list = availableLocales();
    const next = list.includes(locale) ? locale : list[0];

    if (persist) {
        localStorage.setItem(LOCALE_STORAGE_KEY, next);
    }

    document.body.dataset.previewLocale = next;

    localeButtons().forEach((button) => {
        const active = button.dataset.locale === next;
        button.classList.toggle('is-active', active);
        button.setAttribute('aria-pressed', active ? 'true' : 'false');
    });

    document.dispatchEvent(new CustomEvent('upas:localechange', { detail: { locale: next } }));
}

localeButtons().forEach((button) => {
    button.addEventListener('click', () => {
        applyPreviewLocale(button.dataset.locale);
    });
});

applyPreviewLocale(getPreviewLocale(), { persist: false });

function refreshIcons(scope) {
    if (typeof lucide === 'undefined') {
        return;
    }

    lucide.createIcons({
        root: scope || document,
    });
}

function closeRowMoreMenus() {
    if (typeof window.closeRowMoreMenusImpl === 'function') {
        window.closeRowMoreMenusImpl();
    }
}

function closeStatusSelects(except) {
    document.querySelectorAll('[data-status-select].is-open').forEach((select) => {
        if (except && select === except) {
            return;
        }

        select.classList.remove('is-open');
        const trigger = select.querySelector('[data-status-trigger]');
        const menu = select._statusMenu;
        if (trigger) {
            trigger.setAttribute('aria-expanded', 'false');
        }
        if (menu) {
            menu.classList.remove('is-open');
            menu.hidden = true;
            menu.style.removeProperty('top');
            menu.style.removeProperty('left');
            menu.style.removeProperty('position');
            if (menu._statusOwner) {
                menu._statusOwner.appendChild(menu);
            }
        }
    });
}

function setStatusSelectValue(select, option) {
    const value = option.dataset.value;
    const label = option.dataset.label;
    const icon = option.dataset.icon;
    const trigger = select.querySelector('[data-status-trigger]');
    const labelEl = select.querySelector('[data-status-label]');
    const iconEl = select.querySelector('[data-status-icon]');

    if (!trigger || !labelEl || !iconEl) {
        return;
    }

    trigger.className = `status-trigger status-${value}`;
    labelEl.textContent = label;

    const nextIcon = document.createElement('i');
    nextIcon.setAttribute('data-lucide', icon);
    nextIcon.className = 'status-trigger-icon';
    nextIcon.setAttribute('data-status-icon', '');
    iconEl.replaceWith(nextIcon);

    const menu = select._statusMenu;
    if (menu) {
        menu.querySelectorAll('[data-status-option]').forEach((item) => {
            const selected = item === option;
            item.classList.toggle('is-selected', selected);
            item.setAttribute('aria-selected', selected ? 'true' : 'false');
        });
    }

    refreshIcons(select);
}

function positionStatusMenu(trigger, menu) {
    const rect = trigger.getBoundingClientRect();
    const gap = 6;
    const menuWidth = Math.max(menu.offsetWidth || 184, 184);
    const menuHeight = menu.offsetHeight || 280;
    let top = rect.bottom + gap;
    let left = rect.left;

    if (top + menuHeight > window.innerHeight - 12) {
        top = Math.max(12, rect.top - menuHeight - gap);
    }

    if (left + menuWidth > window.innerWidth - 12) {
        left = Math.max(12, rect.right - menuWidth);
    }

    menu.style.position = 'fixed';
    menu.style.top = `${Math.round(top)}px`;
    menu.style.left = `${Math.round(left)}px`;
}

document.querySelectorAll('[data-status-select]').forEach((select, index) => {
    const trigger = select.querySelector('[data-status-trigger]');
    const menu = select.querySelector('[data-status-menu]');

    if (!trigger || !menu) {
        return;
    }

    select.dataset.statusId = String(index);
    menu.dataset.owner = String(index);
    menu._statusOwner = select;
    select._statusMenu = menu;

    trigger.addEventListener('click', (event) => {
        event.preventDefault();
        event.stopPropagation();

        if (select.classList.contains('is-readonly')) {
            return;
        }

        const willOpen = !select.classList.contains('is-open');
        closeStatusSelects();
        closeFilterDropdown();
        closeFormSelects();

        if (!willOpen) {
            return;
        }

        document.body.appendChild(menu);
        menu.hidden = false;
        menu.classList.add('is-open');
        select.classList.add('is-open');
        trigger.setAttribute('aria-expanded', 'true');
        positionStatusMenu(trigger, menu);
        refreshIcons(menu);
    });

    menu.addEventListener('click', (event) => {
        event.stopPropagation();
    });

    menu.querySelectorAll('[data-status-option]').forEach((option) => {
        option.addEventListener('click', (event) => {
            event.preventDefault();
            event.stopPropagation();
            setStatusSelectValue(select, option);
            closeStatusSelects();

            const row = select.closest('[data-opp-row]');
            if (row && typeof window.persistOpportunityRowStatus === 'function') {
                window.persistOpportunityRowStatus(row, option.dataset.value, option.dataset.label);
            }
        });
    });
});

window.addEventListener('resize', () => {
    closeStatusSelects();
    closeFilterDropdown();
    closeFormSelects();
    closeRowMoreMenus();
});

document.addEventListener('click', () => {
    closeStatusSelects();
    closeFilterDropdown();
    closeFormSelects();
    closeRowMoreMenus();
});

document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
        closeStatusSelects();
        closeFilterDropdown();
        closeFormSelects();
        closeRowMoreMenus();
    }
});

/* ---------- 商機狀態下拉篩選 ---------- */
const filterEmpty = document.querySelector('[data-filter-empty]');
const searchInput = document.querySelector('[data-search-input]');
const statusFilter = document.querySelector('[data-opp-status-filter] [data-form-select-value]');
const salesFilter = document.querySelector('[data-opp-sales-filter] [data-form-select-value]');
const dealerFilter = document.querySelector('[data-opp-dealer-filter] [data-form-select-value]');
const countryFilter = document.querySelector('[data-opp-country-filter] [data-form-select-value]');
const dateFromFilter = document.querySelector('[data-opp-date-from]');
const dateToFilter = document.querySelector('[data-opp-date-to]');

function closeFilterDropdown() {
    if (!opportunityFilterPanel || opportunityFilterPanel.hidden) {
        return;
    }
    opportunityFilterPanel.hidden = true;
    opportunityFilterToggle?.classList.remove('is-open');
    opportunityFilterToggle?.setAttribute('aria-expanded', 'false');
}

function opportunityDateInRange(value, from, to) {
    if (!from && !to) {
        return true;
    }
    if (!value) {
        return false;
    }
    if (from && value < from) {
        return false;
    }
    if (to && value > to) {
        return false;
    }
    return true;
}

const opportunityChips = document.querySelector('[data-opp-filter-chips]');
const opportunityFilterPanel = document.querySelector('[data-opp-filter-panel]');
const opportunityFilterToggle = document.querySelector('[data-opp-filter-toggle]');
const opportunityListRoot = document.querySelector('[data-opp-list]');
const opportunitySummary = document.querySelector('[data-opp-summary]');
const opportunityPagination = document.querySelector('[data-opp-pagination]');
const opportunityPageSize = Number(opportunityListRoot?.dataset.pageSize || 10);
let opportunityPage = 1;
const appliedOpportunityQuery = {
    query: '',
    status: '',
    statusLabel: '',
    sales: '',
    salesLabel: '',
    dealer: '',
    dealerLabel: '',
    country: '',
    countryLabel: '',
    dateFrom: '',
    dateTo: '',
};

function opportunitySelectState(selector) {
    const select = document.querySelector(selector);
    const value = select?.querySelector('[data-form-select-value]')?.value || '';
    const label = select?.querySelector('[data-form-select-label]')?.textContent?.trim() || '';
    return { value, label: value ? label : '' };
}

function readDraftOpportunityQuery() {
    const status = opportunitySelectState('[data-opp-status-filter]');
    const sales = opportunitySelectState('[data-opp-sales-filter]');
    const dealer = opportunitySelectState('[data-opp-dealer-filter]');
    const country = opportunitySelectState('[data-opp-country-filter]');
    return {
        query: (searchInput?.value || '').trim(),
        status: status.value,
        statusLabel: status.label,
        sales: sales.value,
        salesLabel: sales.label,
        dealer: dealer.value,
        dealerLabel: dealer.label,
        country: country.value,
        countryLabel: country.label,
        dateFrom: dateFromFilter?.value || '',
        dateTo: dateToFilter?.value || '',
    };
}

function commitOpportunityQuery() {
    if (suppressOpportunityCommit) {
        return;
    }
    Object.assign(appliedOpportunityQuery, readDraftOpportunityQuery());
    opportunityPage = 1;
    renderOpportunityChips();
    applyOpportunityFilters();
}

function renderOpportunityPagination(current, pages) {
    if (!opportunityPagination) {
        return;
    }

    opportunityPagination.replaceChildren();

    const appendBtn = ({ label, icon, target, active, disabled, last, aria }) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `pagination-btn${active ? ' is-active' : ''}${!icon && !active ? ' text-gray3' : ''}${last ? ' border-r-0' : ''}`;
        if (aria) {
            btn.setAttribute('aria-label', aria);
        }
        if (disabled) {
            btn.disabled = true;
        }
        if (icon) {
            const iconEl = document.createElement('i');
            iconEl.setAttribute('data-lucide', icon);
            iconEl.className = 'w-4 h-4 text-gray4';
            btn.appendChild(iconEl);
        } else {
            btn.textContent = label;
        }
        if (!disabled && target != null) {
            btn.addEventListener('click', () => {
                opportunityPage = target;
                applyOpportunityFilters();
            });
        }
        opportunityPagination.appendChild(btn);
    };

    appendBtn({
        icon: 'chevron-left',
        target: current - 1,
        disabled: current <= 1,
        aria: '上一頁',
    });

    for (let index = 1; index <= pages; index += 1) {
        appendBtn({
            label: String(index),
            target: index,
            active: index === current,
        });
    }

    appendBtn({
        icon: 'chevron-right',
        target: current + 1,
        disabled: current >= pages,
        last: true,
        aria: '下一頁',
    });

    refreshIcons(opportunityPagination);
}

function resetOpportunitySelect(selector) {
    const select = document.querySelector(selector);
    const option = (select?._formMenu || select)?.querySelector('[data-form-select-option][data-value=""]');
    if (select && option) {
        setFormSelectValue(select, option);
    }
}

let suppressOpportunityCommit = false;

function clearOpportunityQuery() {
    closeFormSelects();
    suppressOpportunityCommit = true;
    if (searchInput) {
        searchInput.value = '';
        searchInput.dispatchEvent(new Event('input', { bubbles: true }));
    }
    resetOpportunitySelect('[data-opp-status-filter]');
    resetOpportunitySelect('[data-opp-sales-filter]');
    resetOpportunitySelect('[data-opp-dealer-filter]');
    resetOpportunitySelect('[data-opp-country-filter]');
    if (dateFromFilter) dateFromFilter.value = '';
    if (dateToFilter) dateToFilter.value = '';
    suppressOpportunityCommit = false;
    commitOpportunityQuery();
}

function removeOpportunityChip(key) {
    suppressOpportunityCommit = true;
    if (key === 'query' && searchInput) {
        searchInput.value = '';
        searchInput.dispatchEvent(new Event('input', { bubbles: true }));
    }
    if (key === 'status') resetOpportunitySelect('[data-opp-status-filter]');
    if (key === 'sales') resetOpportunitySelect('[data-opp-sales-filter]');
    if (key === 'dealer') resetOpportunitySelect('[data-opp-dealer-filter]');
    if (key === 'country') resetOpportunitySelect('[data-opp-country-filter]');
    if (key === 'date') {
        if (dateFromFilter) dateFromFilter.value = '';
        if (dateToFilter) dateToFilter.value = '';
    }
    suppressOpportunityCommit = false;
    commitOpportunityQuery();
}

function renderOpportunityChips() {
    if (!opportunityChips) {
        return;
    }

    const chips = [];
    if (appliedOpportunityQuery.query) {
        chips.push({ key: 'query', text: `關鍵字：${appliedOpportunityQuery.query}` });
    }
    if (appliedOpportunityQuery.status) {
        chips.push({ key: 'status', text: `狀態：${appliedOpportunityQuery.statusLabel}` });
    }
    if (appliedOpportunityQuery.sales) {
        chips.push({ key: 'sales', text: `承接業務：${appliedOpportunityQuery.salesLabel}` });
    }
    if (appliedOpportunityQuery.dealer) {
        chips.push({ key: 'dealer', text: `身份：${appliedOpportunityQuery.dealerLabel}` });
    }
    if (appliedOpportunityQuery.country) {
        chips.push({ key: 'country', text: `國家：${appliedOpportunityQuery.countryLabel}` });
    }
    if (appliedOpportunityQuery.dateFrom || appliedOpportunityQuery.dateTo) {
        const from = appliedOpportunityQuery.dateFrom || '…';
        const to = appliedOpportunityQuery.dateTo || '…';
        chips.push({ key: 'date', text: `建立日期：${from} – ${to}` });
    }

    const escapeChip = (value) => String(value).replace(/[&<>"']/g, (char) => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
    })[char]);
    opportunityChips.innerHTML = chips.map((chip) => (
        `<button type="button" class="filter-chip" data-opp-chip="${chip.key}">${escapeChip(chip.text)}<i data-lucide="x"></i></button>`
    )).join('');
    opportunityChips.hidden = chips.length === 0;
    const filtersActive = Boolean(
        appliedOpportunityQuery.status
        || appliedOpportunityQuery.sales
        || appliedOpportunityQuery.dealer
        || appliedOpportunityQuery.country
        || appliedOpportunityQuery.dateFrom
        || appliedOpportunityQuery.dateTo
    );
    opportunityFilterToggle?.classList.toggle('is-active', filtersActive);
    if (chips.length) {
        refreshIcons(opportunityChips);
    }
}

function applyOpportunityFilters() {
    const query = appliedOpportunityQuery.query.toLowerCase();
    const status = appliedOpportunityQuery.status;
    const sales = appliedOpportunityQuery.sales;
    const dealer = appliedOpportunityQuery.dealer;
    const country = appliedOpportunityQuery.country;
    const dateFrom = appliedOpportunityQuery.dateFrom;
    const dateTo = appliedOpportunityQuery.dateTo;
    const rows = [...document.querySelectorAll('[data-opp-row]')];
    const salesFilterAllowed = roleCan('opportunity.filter.sales');

    const matched = rows.filter((row) => {
        if (row.dataset.filterHide === '1') {
            return false;
        }
        const visibilityOk = row.dataset.visibilityAllowed !== '0';
        const statusOk = !status || row.dataset.status === status;
        const salesOk = !salesFilterAllowed || !sales || (row.dataset.salesName || '') === sales;
        const dealerOk = !dealer || (row.dataset.dealer || '') === dealer;
        const countryOk = !country || (row.dataset.country || '') === country;
        const dateOk = opportunityDateInRange(row.dataset.oppDate || '', dateFrom, dateTo);
        const searchOk = query.length === 0 || (row.dataset.search || '').toLowerCase().includes(query);
        return visibilityOk && statusOk && salesOk && dealerOk && countryOk && dateOk && searchOk;
    });

    const total = matched.length;
    const pageSize = Math.max(1, opportunityPageSize || 10);
    const pages = Math.max(1, Math.ceil(total / pageSize) || 1);
    if (opportunityPage > pages) {
        opportunityPage = pages;
    }
    if (opportunityPage < 1) {
        opportunityPage = 1;
    }

    const start = total === 0 ? 0 : (opportunityPage - 1) * pageSize;
    const end = start + pageSize;

    rows.forEach((row) => {
        row.hidden = true;
    });
    matched.forEach((row, index) => {
        row.hidden = !(index >= start && index < end);
    });

    if (filterEmpty) {
        filterEmpty.hidden = total > 0 || rows.length === 0;
    }

    if (opportunitySummary) {
        opportunitySummary.textContent = total === 0
            ? 'Showing 0 of 0 results'
            : `Showing ${start + 1}-${Math.min(end, total)} of ${total} results`;
    }

    renderOpportunityPagination(opportunityPage, pages);
}

document.querySelector('[data-opp-clear]')?.addEventListener('click', clearOpportunityQuery);
opportunityFilterToggle?.addEventListener('click', (event) => {
    event.stopPropagation();
    if (!opportunityFilterPanel) {
        return;
    }
    const open = opportunityFilterPanel.hidden;
    opportunityFilterPanel.hidden = !open;
    opportunityFilterToggle.classList.toggle('is-open', open);
    opportunityFilterToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
});
opportunityFilterPanel?.addEventListener('click', (event) => {
    event.stopPropagation();
});
opportunityChips?.addEventListener('click', (event) => {
    const chip = event.target.closest('[data-opp-chip]');
    if (!chip) {
        return;
    }
    removeOpportunityChip(chip.dataset.oppChip);
});
if (opportunityFilterPanel && searchInput) {
    searchInput.addEventListener('input', () => {
        commitOpportunityQuery();
    });
}
[statusFilter, salesFilter, dealerFilter, countryFilter, dateFromFilter, dateToFilter].forEach((input) => {
    input?.addEventListener('change', () => {
        commitOpportunityQuery();
    });
});

/* ---------- 預覽身分權限：客人看總管／非總管；工程師可開詳細身分 ---------- */
const ROLE_STORAGE_KEY = 'upas-preview-role';
const ROLE_MODE_KEY = 'upas-preview-role-mode';
const SYSADMIN_STORAGE_KEY = 'upas-system-admins';
const SYSADMIN_DELETED_KEY = 'upas-system-admins-deleted';
const SYSADMIN_PREVIEW_KEY = 'upas-preview-sysadmin-id';
const SIMPLE_NON_ADMIN_ROLE = 'dealer_tw';
const NAV_CAPABILITIES = {
    '/opportunities': ['opportunity.view', 'opportunity.create', 'opportunity.export', 'opportunity.actions', 'opportunity.notify'],
    '/products': ['product.manage'],
    '/training': ['training.manage'],
    '/marketing': ['marketing.manage'],
    '/support': ['support.create', 'support.manage', 'support.notify'],
    '/profile': ['profile.manage'],
    '/admins/products': ['opportunity.product.manage'],
};
const rolesConfigEl = document.getElementById('app-roles-config');
let rolesConfig = {
    defaultRole: 'admin',
    roles: {},
};

if (rolesConfigEl) {
    try {
        rolesConfig = JSON.parse(rolesConfigEl.textContent);
    } catch (error) {
        console.warn('Unable to parse roles config', error);
    }
}

function readRolePreviewMode() {
    const params = new URLSearchParams(window.location.search);
    const fromQuery = params.get('roles');
    if (fromQuery === 'full' || fromQuery === 'simple') {
        localStorage.setItem(ROLE_MODE_KEY, fromQuery);
        params.delete('roles');
        const query = params.toString();
        const nextUrl = `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`;
        window.history.replaceState({}, '', nextUrl);
        return fromQuery;
    }

    return localStorage.getItem(ROLE_MODE_KEY) === 'full' ? 'full' : 'simple';
}

function getRolePreviewMode() {
    return 'full';
}

function setRolePreviewMode() {
    localStorage.setItem(ROLE_MODE_KEY, 'full');
    document.body.dataset.previewRoleMode = 'full';
}

function getPreviewRole() {
    const stored = localStorage.getItem(ROLE_STORAGE_KEY);
    const legacyMap = { user: SIMPLE_NON_ADMIN_ROLE };
    const resolved = legacyMap[stored] || stored;
    if (resolved && rolesConfig.roles[resolved]) {
        if (resolved !== stored) {
            localStorage.setItem(ROLE_STORAGE_KEY, resolved);
        }
        return resolved;
    }

    return rolesConfig.defaultRole || 'admin';
}

function readJsonSeed(id) {
    const el = document.getElementById(id);
    if (!el) {
        return [];
    }
    try {
        const parsed = JSON.parse(el.textContent);
        return Array.isArray(parsed) ? parsed : [];
    } catch (error) {
        return [];
    }
}

function readStoredJson(key) {
    try {
        const parsed = JSON.parse(localStorage.getItem(key) || '[]');
        return Array.isArray(parsed) ? parsed : [];
    } catch (error) {
        return [];
    }
}

function capabilitiesFromNav(nav) {
    const can = [];
    (Array.isArray(nav) ? nav : []).forEach((path) => {
        (NAV_CAPABILITIES[path] || []).forEach((capability) => {
            if (!can.includes(capability)) {
                can.push(capability);
            }
        });
    });
    return can;
}

function sanitizeSysadminNav(nav) {
    const seen = new Set();
    const next = [];
    (Array.isArray(nav) ? nav : []).forEach((path) => {
        if (!path || path === '/admins' || seen.has(path)) {
            return;
        }
        seen.add(path);
        next.push(path);
    });
    return next;
}

function readMergedSystemAdmins() {
    const deleted = new Set(readStoredJson(SYSADMIN_DELETED_KEY).map(String));
    const byId = new Map();

    readJsonSeed('system-admins-seed').forEach((item) => {
        const id = String(item?.id || '');
        if (!id || deleted.has(id)) {
            return;
        }
        byId.set(id, item);
    });

    readStoredJson(SYSADMIN_STORAGE_KEY).forEach((item) => {
        const id = String(item?.id || '');
        if (!id || deleted.has(id)) {
            return;
        }
        byId.set(id, { ...(byId.get(id) || {}), ...item });
    });

    return [...byId.values()];
}

function getSysadminOverlay() {
    const admins = readMergedSystemAdmins().filter((item) => {
        return (item.status || 'active') !== 'disabled' && item.role !== 'admin';
    });
    const previewId = localStorage.getItem(SYSADMIN_PREVIEW_KEY);
    const chosen = admins.find((item) => item.id === previewId) || admins[0];
    if (!chosen) {
        return null;
    }

    const nav = sanitizeSysadminNav(chosen.nav);
    return {
        nav,
        can: capabilitiesFromNav(nav),
        label: chosen.name ? `${chosen.name}（一般帳號）` : '一般帳號',
    };
}

function getEffectiveRoleConfig(roleKey = getPreviewRole()) {
    const base = rolesConfig.roles[roleKey] || null;
    if (!base || roleKey !== 'sysadmin') {
        return base;
    }

    const overlay = getSysadminOverlay();
    return overlay ? { ...base, ...overlay } : base;
}

function getPreviewRoleConfig() {
    return getEffectiveRoleConfig();
}

function getPreviewActor() {
    const role = getPreviewRoleConfig() || {};
    return {
        roleKey: getPreviewRole(),
        label: role.label || '',
        identity: role.identity || getPreviewRole(),
        partnerId: String(role.partnerId || '').trim(),
    };
}

function roleCan(capability) {
    const role = getEffectiveRoleConfig();
    return Boolean(role && Array.isArray(role.can) && role.can.includes(capability));
}

function roleHasNav(path) {
    const role = getEffectiveRoleConfig();
    return Boolean(role && Array.isArray(role.nav) && role.nav.includes(path));
}

function getPreviewDisplayLabel(roleKey, role) {
    if (getRolePreviewMode() === 'simple') {
        return roleKey === 'admin' ? '總管理者' : '一般使用者';
    }

    return role.label || '';
}

function syncRoleSwitchButtons(roleKey) {
    const isAdmin = roleKey === 'admin';

    document.querySelectorAll('[data-role-switch]').forEach((button) => {
        const group = button.dataset.roleGroup;
        const active = group === 'admin'
            ? isAdmin
            : group === 'non_admin'
                ? !isAdmin
                : button.dataset.roleSwitch === roleKey;
        button.classList.toggle('is-active', active);
        button.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
}

function applyPreviewRole(roleKey) {
    if (!rolesConfig.roles[roleKey]) {
        return;
    }

    localStorage.setItem(ROLE_STORAGE_KEY, roleKey);
    document.body.dataset.previewRole = roleKey;

    const role = getEffectiveRoleConfig(roleKey) || rolesConfig.roles[roleKey];
    const displayLabel = getPreviewDisplayLabel(roleKey, role);

    syncRoleSwitchButtons(roleKey);

    document.querySelectorAll('[data-role-label]').forEach((label) => {
        if (label instanceof HTMLInputElement || label instanceof HTMLTextAreaElement) {
            label.value = displayLabel;
        } else {
            label.textContent = displayLabel;
        }
    });

    document.querySelectorAll('[data-requires]').forEach((element) => {
        const allowed = roleCan(element.dataset.requires);
        element.hidden = !allowed;
        element.classList.toggle('is-role-hidden', !allowed);
    });

    // 承接業務篩選僅總管；切換身分時清掉已選條件，避免其他人仍被舊篩選影響
    if (!roleCan('opportunity.filter.sales') && appliedOpportunityQuery.sales) {
        suppressOpportunityCommit = true;
        resetOpportunitySelect('[data-opp-sales-filter]');
        suppressOpportunityCommit = false;
        appliedOpportunityQuery.sales = '';
        appliedOpportunityQuery.salesLabel = '';
    }

    document.querySelectorAll('[data-nav-path]').forEach((element) => {
        const allowed = roleHasNav(element.dataset.navPath);
        element.hidden = !allowed;
        element.classList.toggle('is-role-hidden', !allowed);
    });

    const overviewCount = document.querySelectorAll('[data-overview-module]:not(.is-role-hidden)').length;
    document.querySelectorAll('[data-overview-count]').forEach((el) => {
        el.textContent = String(overviewCount);
    });

    document.querySelectorAll('[data-status-select]').forEach((select) => {
        const canEdit = roleCan('opportunity.status.edit');
        select.classList.toggle('is-readonly', !canEdit);
        const trigger = select.querySelector('[data-status-trigger]');
        if (trigger) {
            trigger.setAttribute('aria-disabled', canEdit ? 'false' : 'true');
            if (!canEdit) {
                trigger.setAttribute('aria-expanded', 'false');
            }
        }
    });

    closeStatusSelects();
    closeFilterDropdown();
    closeFormSelects();
    if (typeof closeRowMoreMenus === 'function') {
        closeRowMoreMenus();
    }
    if (typeof window.syncOpportunityListUi === 'function') {
        window.syncOpportunityListUi();
    }
    if (typeof window.syncOpportunityReviewUi === 'function') {
        window.syncOpportunityReviewUi();
    }

    document.dispatchEvent(new CustomEvent('upas:rolechange', { detail: { role: roleKey } }));
}

document.querySelectorAll('[data-role-switch]').forEach((button) => {
    button.addEventListener('click', () => {
        applyPreviewRole(button.dataset.roleSwitch);
    });
});

function previewSysadmin(adminId, options = {}) {
    if (adminId) {
        localStorage.setItem(SYSADMIN_PREVIEW_KEY, adminId);
    }
    localStorage.setItem(ROLE_MODE_KEY, 'full');
    localStorage.setItem(ROLE_STORAGE_KEY, 'sysadmin');
    if (options.applyNow === false) {
        return;
    }
    setRolePreviewMode('full');
    applyPreviewRole('sysadmin');
}

setRolePreviewMode(readRolePreviewMode());
applyPreviewRole(getPreviewRole());

document.querySelector('[data-account-form]')?.addEventListener('submit', (event) => {
    event.preventDefault();
    showAppToast('已儲存用戶資料（示意）');
});

document.querySelectorAll('[data-search-input]').forEach((input) => {
    const clearBtn = input.parentElement.querySelector('[data-search-clear]');
    if (!clearBtn) {
        return;
    }

    const syncSearchClear = () => {
        clearBtn.hidden = input.value.length === 0;
    };

    input.addEventListener('input', () => {
        syncSearchClear();
    });
    input.addEventListener('search', () => {
        syncSearchClear();
    });
    clearBtn.addEventListener('click', () => {
        input.value = '';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        input.focus();
    });
    syncSearchClear();
});

/* ---------- 新增商機：來源選項、自訂下拉、產品列、送出 ---------- */
function closeFormSelects(except) {
    document.querySelectorAll('[data-form-select].is-open').forEach((select) => {
        if (except && select === except) {
            return;
        }

        select.classList.remove('is-open');
        const trigger = select.querySelector('[data-form-select-trigger]');
        const menu = select._formMenu;
        if (trigger) {
            trigger.setAttribute('aria-expanded', 'false');
        }
        if (menu) {
            menu.classList.remove('is-open');
            menu.hidden = true;
            menu.style.removeProperty('top');
            menu.style.removeProperty('left');
            menu.style.removeProperty('width');
            menu.style.removeProperty('min-width');
            menu.style.removeProperty('max-width');
            menu.style.removeProperty('position');
            if (menu._formOwner) {
                menu._formOwner.appendChild(menu);
            }
        }
    });
}

function positionFormMenu(trigger, menu) {
    const rect = trigger.getBoundingClientRect();
    const gap = 6;
    const viewportPadding = 12;
    const menuWidth = Math.round(rect.width);

    menu.style.position = 'fixed';
    menu.style.width = `${menuWidth}px`;
    menu.style.minWidth = `${menuWidth}px`;
    menu.style.maxWidth = `${menuWidth}px`;
    menu.style.left = `${Math.round(rect.left)}px`;
    menu.style.top = '0px';

    const measured = menu.getBoundingClientRect();
    const menuHeight = measured.height || menu.offsetHeight || 200;

    let top = rect.bottom + gap;
    let left = rect.left;

    if (top + menuHeight > window.innerHeight - viewportPadding) {
        top = Math.max(viewportPadding, rect.top - menuHeight - gap);
    }

    if (left + menuWidth > window.innerWidth - viewportPadding) {
        left = Math.max(viewportPadding, window.innerWidth - menuWidth - viewportPadding);
    }

    if (left < viewportPadding) {
        left = viewportPadding;
    }

    menu.style.top = `${Math.round(top)}px`;
    menu.style.left = `${Math.round(left)}px`;
}

function setFormSelectValue(select, option) {
    const value = option.dataset.value || '';
    const label = option.dataset.label || value;
    const hidden = select.querySelector('[data-form-select-value]');
    const labelEl = select.querySelector('[data-form-select-label]');
    const trigger = select.querySelector('[data-form-select-trigger]');

    if (labelEl) {
        labelEl.textContent = label;
        labelEl.classList.toggle('is-placeholder', value === '');
    }

    if (hidden) {
        hidden.value = value;
        hidden.dispatchEvent(new Event('change', { bubbles: true }));
    }

    if (trigger) {
        trigger.classList.remove('form-error');
    }

    const menu = select._formMenu;
    if (menu) {
        menu.querySelectorAll('[data-form-select-option]').forEach((item) => {
            item.classList.toggle('is-selected', item === option);
        });
    }
}

function ensureFormSelectSearch(select, menu) {
    if (!select.hasAttribute('data-searchable')) {
        return null;
    }

    let searchInput = menu.querySelector('[data-form-select-search]');
    if (searchInput) {
        return searchInput;
    }

    let optionsWrap = menu.querySelector('[data-form-select-options]');
    if (!optionsWrap) {
        optionsWrap = document.createElement('div');
        optionsWrap.className = 'form-select-options';
        optionsWrap.setAttribute('data-form-select-options', '');

        const options = Array.from(menu.querySelectorAll('[data-form-select-option]'));
        options.forEach((option) => {
            optionsWrap.appendChild(option);
        });
        menu.appendChild(optionsWrap);
    }

    const searchWrap = document.createElement('div');
    searchWrap.className = 'form-select-search';
    searchWrap.innerHTML = '<input type="search" class="form-select-search-input" data-form-select-search placeholder="搜尋國家／地區" autocomplete="off">';
    menu.insertBefore(searchWrap, optionsWrap);

    const empty = document.createElement('div');
    empty.className = 'form-select-empty';
    empty.setAttribute('data-form-select-empty', '');
    empty.hidden = true;
    empty.textContent = '找不到符合的選項';
    optionsWrap.appendChild(empty);

    searchInput = searchWrap.querySelector('[data-form-select-search]');

    const filterOptions = () => {
        const query = (searchInput.value || '').trim().toLowerCase();
        let visibleCount = 0;

        optionsWrap.querySelectorAll('[data-form-select-option]').forEach((option) => {
            const label = (option.dataset.label || option.textContent || '').toLowerCase();
            const value = (option.dataset.value || '').toLowerCase();
            const code = (option.dataset.code || '').toLowerCase();
            const matched = !query || label.includes(query) || value.includes(query) || code.includes(query);
            option.hidden = !matched;
            if (matched) {
                visibleCount += 1;
            }
        });

        empty.hidden = visibleCount > 0;
    };

    searchInput.addEventListener('input', filterOptions);
    searchInput.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') {
            event.preventDefault();
            closeFormSelects();
            select.querySelector('[data-form-select-trigger]')?.focus();
            return;
        }

        if (event.key === 'Enter') {
            event.preventDefault();
            const firstVisible = optionsWrap.querySelector('[data-form-select-option]:not([hidden])');
            if (firstVisible) {
                setFormSelectValue(select, firstVisible);
                closeFormSelects();
            }
        }
    });

    searchInput.addEventListener('click', (event) => {
        event.stopPropagation();
    });

    select._formSelectFilter = filterOptions;
    select._formSelectSearch = searchInput;

    return searchInput;
}

function bindFormSelect(select) {
    if (select.dataset.bound === 'true') {
        return;
    }

    const trigger = select.querySelector('[data-form-select-trigger]');
    const menu = select.querySelector('[data-form-select-menu]');

    if (!trigger || !menu) {
        return;
    }

    select.dataset.bound = 'true';
    menu._formOwner = select;
    select._formMenu = menu;
    ensureFormSelectSearch(select, menu);

    trigger.addEventListener('click', (event) => {
        event.preventDefault();
        event.stopPropagation();

        if (select.classList.contains('is-readonly')) {
            return;
        }

        const willOpen = !select.classList.contains('is-open');
        closeFormSelects();
        closeStatusSelects();
        if (!select.closest('[data-opp-filter]')) {
            closeFilterDropdown();
        }

        if (!willOpen) {
            return;
        }

        document.body.appendChild(menu);
        menu.hidden = false;
        menu.classList.add('is-open');
        select.classList.add('is-open');
        trigger.setAttribute('aria-expanded', 'true');
        positionFormMenu(trigger, menu);

        if (select._formSelectSearch) {
            select._formSelectSearch.value = '';
            if (typeof select._formSelectFilter === 'function') {
                select._formSelectFilter();
            }
            requestAnimationFrame(() => {
                select._formSelectSearch.focus();
            });
        }
    });

    menu.addEventListener('click', (event) => {
        event.stopPropagation();
        const option = event.target.closest('[data-form-select-option]');
        if (!option || !menu.contains(option)) {
            return;
        }
        event.preventDefault();
        setFormSelectValue(select, option);
        closeFormSelects();
    });
}

function bindFormSelects(scope) {
    (scope || document).querySelectorAll('[data-form-select]').forEach(bindFormSelect);
}

document.querySelectorAll('[data-source-input]').forEach((input) => {
    const syncSource = () => {
        document.querySelectorAll('[data-source-input]').forEach((item) => {
            const option = item.closest('.source-option');
            if (option) {
                option.classList.toggle('is-selected', item.checked);
            }
        });
    };

    input.addEventListener('change', syncSource);
});

const productRows = document.querySelector('[data-product-rows]');
const productRowTemplate = document.querySelector('[data-product-row-template]');
const addProductBtn = document.querySelector('[data-add-product]');

function getOpportunityProductRows() {
    return productRows ? productRows.querySelectorAll('[data-product-row]') : [];
}

function syncProductRowRemoveButtons() {
    if (!productRows) {
        return;
    }

    const rows = getOpportunityProductRows();
    const canRemove = rows.length > 1;

    rows.forEach((row) => {
        const button = row.querySelector('[data-remove-product]');
        if (!button) {
            return;
        }

        button.hidden = !canRemove;
        button.disabled = !canRemove;
    });
}

if (addProductBtn && productRows && productRowTemplate) {
    addProductBtn.addEventListener('click', () => {
        const fragment = productRowTemplate.content.cloneNode(true);
        const row = fragment.querySelector('[data-product-row]');
        productRows.appendChild(fragment);
        if (row) {
            bindFormSelects(row);
            refreshIcons(row);
        }
        syncProductRowRemoveButtons();
    });

    productRows.addEventListener('click', (event) => {
        const button = event.target.closest('[data-remove-product]');
        if (!button || button.hidden || button.disabled) {
            return;
        }

        const row = button.closest('[data-product-row]');
        if (!row || getOpportunityProductRows().length <= 1) {
            return;
        }

        closeFormSelects();
        row.remove();
        syncProductRowRemoveButtons();
    });

    syncProductRowRemoveButtons();
}

bindFormSelects();

import('./opportunity-product-catalog.js').then((mod) => {
    if (typeof mod.syncOpportunityProductSelects === 'function') {
        mod.syncOpportunityProductSelects(document);
    }
}).catch(() => {});

/* ---------- 資源目錄：產品公告 / 行銷資源（分類、搜尋、分頁、下載回饋） ---------- */
function showAppToast(message, tone = 'default') {
    let host = document.querySelector('[data-app-toast-host]');
    if (!host) {
        host = document.createElement('div');
        host.className = 'app-toast-host';
        host.setAttribute('data-app-toast-host', '');
        document.body.appendChild(host);
    }

    const toast = document.createElement('div');
    toast.className = `app-toast app-toast--${tone}`;
    toast.setAttribute('role', 'status');
    toast.textContent = message;
    host.appendChild(toast);

    requestAnimationFrame(() => {
        toast.classList.add('is-visible');
    });

    window.setTimeout(() => {
        toast.classList.remove('is-visible');
        window.setTimeout(() => toast.remove(), 280);
    }, 2600);
}

function showAppConfirm({
    title = '確認操作',
    message = '',
    confirmLabel = '確認',
    cancelLabel = '取消',
    danger = false,
    hideCancel = false,
} = {}) {
    return new Promise((resolve) => {
        document.querySelector('[data-app-confirm-host]')?.remove();

        const host = document.createElement('div');
        host.className = 'app-confirm-host';
        host.setAttribute('data-app-confirm-host', '');
        host.setAttribute('role', 'dialog');
        host.setAttribute('aria-modal', 'true');
        host.setAttribute('aria-labelledby', 'app-confirm-title');

        host.innerHTML = `
            <div class="app-confirm-backdrop" data-app-confirm-dismiss></div>
            <div class="app-confirm-panel">
                <div class="flex flex-col gap-1.5">
                    <h3 id="app-confirm-title" class="app-confirm-title">${title}</h3>
                    ${message ? `<p class="app-confirm-message">${message}</p>` : ''}
                </div>
                <div class="app-confirm-actions">
                    ${hideCancel ? '' : `<button type="button" class="btn-secondary" data-app-confirm-dismiss>${cancelLabel}</button>`}
                    <button type="button" class="${danger ? 'btn-danger' : 'btn-primary'}" data-app-confirm-ok>${confirmLabel}</button>
                </div>
            </div>
        `;

        const finish = (result) => {
            host.classList.remove('is-open');
            window.setTimeout(() => host.remove(), 200);
            document.removeEventListener('keydown', onKeyDown);
            resolve(result);
        };

        const onKeyDown = (event) => {
            if (event.key === 'Escape') {
                event.preventDefault();
                finish(hideCancel);
            }
        };

        host.addEventListener('click', (event) => {
            if (event.target.closest('[data-app-confirm-ok]')) {
                finish(true);
                return;
            }
            if (event.target.closest('[data-app-confirm-dismiss]')) {
                finish(hideCancel);
            }
        });

        document.addEventListener('keydown', onKeyDown);
        document.body.appendChild(host);
        requestAnimationFrame(() => {
            host.classList.add('is-open');
            host.querySelector('[data-app-confirm-ok]')?.focus();
        });
    });
}

function bindResourceCatalog(root) {
    if (!root || root.dataset.catalogBound === 'true') {
        return;
    }

    root.dataset.catalogBound = 'true';

    const pageSize = Number(root.dataset.pageSize || 8);
    const empty = root.querySelector('[data-catalog-empty]');
    const summary = root.querySelector('[data-catalog-summary]');
    const pagination = root.querySelector('[data-catalog-pagination]');
    const search = root.querySelector('[data-catalog-search]');
    const searchClear = search?.closest('label')?.querySelector('[data-search-clear]');
    const tablist = root.querySelector('[data-catalog-tabs]') || root.querySelector('[role="tablist"]');
    let page = 1;

    function tabs() {
        return [...root.querySelectorAll('[data-catalog-tab]')];
    }

    function rows() {
        return [...root.querySelectorAll('[data-catalog-row]')];
    }

    function activeCategory() {
        return root.querySelector('[data-catalog-tab].is-active')?.dataset.catalogTab
            || tabs()[0]?.dataset.catalogTab
            || '';
    }

    function matchedRows() {
        const category = activeCategory();
        const query = (search?.value || '').trim().toLowerCase();

        return rows().filter((row) => {
            const categoryOk = !category || row.dataset.category === category;
            const haystack = (row.dataset.search || row.textContent || '').toLowerCase();
            const searchOk = !query || haystack.includes(query);
            return categoryOk && searchOk;
        });
    }

    function renderPagination(current, pages) {
        if (!pagination) {
            return;
        }

        pagination.replaceChildren();

        const appendBtn = ({ label, icon, target, active, disabled, last, aria }) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = `pagination-btn${active ? ' is-active' : ''}${!icon && !active ? ' text-gray3' : ''}${last ? ' border-r-0' : ''}`;
            if (aria) {
                btn.setAttribute('aria-label', aria);
            }
            if (disabled) {
                btn.disabled = true;
            }
            if (icon) {
                const iconEl = document.createElement('i');
                iconEl.setAttribute('data-lucide', icon);
                iconEl.className = 'w-4 h-4 text-gray4';
                btn.appendChild(iconEl);
            } else {
                btn.textContent = label;
            }
            if (!disabled && target != null) {
                btn.addEventListener('click', () => {
                    page = target;
                    render();
                });
            }
            pagination.appendChild(btn);
        };

        appendBtn({
            icon: 'chevron-left',
            target: current - 1,
            disabled: current <= 1,
            aria: '上一頁',
        });

        for (let index = 1; index <= pages; index += 1) {
            appendBtn({
                label: String(index),
                target: index,
                active: index === current,
            });
        }

        appendBtn({
            icon: 'chevron-right',
            target: current + 1,
            disabled: current >= pages,
            last: true,
            aria: '下一頁',
        });

        refreshIcons(pagination);
    }

    function render() {
        const matched = matchedRows();
        const total = matched.length;
        const pages = Math.max(1, Math.ceil(total / pageSize) || 1);
        if (page > pages) {
            page = pages;
        }

        const start = total === 0 ? 0 : (page - 1) * pageSize;
        const end = start + pageSize;

        rows().forEach((row) => {
            row.hidden = true;
        });
        matched.forEach((row, index) => {
            row.hidden = !(index >= start && index < end);
        });

        if (empty) {
            empty.hidden = total > 0;
        }

        if (summary) {
            summary.textContent = total === 0
                ? 'Showing 0 of 0 results'
                : `Showing ${start + 1}-${Math.min(end, total)} of ${total} results`;
        }

        renderPagination(page, pages);
    }

    tablist?.addEventListener('click', (event) => {
        const tab = event.target.closest('[data-catalog-tab]');
        if (!tab || !root.contains(tab)) {
            return;
        }

        tabs().forEach((item) => {
            const active = item === tab;
            item.classList.toggle('is-active', active);
            item.setAttribute('aria-selected', active ? 'true' : 'false');
        });
        page = 1;
        render();
    });

    if (search) {
        const syncClear = () => {
            if (searchClear) {
                searchClear.hidden = search.value.length === 0;
            }
        };

        search.addEventListener('input', () => {
            syncClear();
            page = 1;
            render();
        });
        search.addEventListener('search', () => {
            syncClear();
            page = 1;
            render();
        });
        searchClear?.addEventListener('click', () => {
            search.value = '';
            search.dispatchEvent(new Event('input', { bubbles: true }));
            search.focus();
        });
        syncClear();
    }

    root.addEventListener('click', (event) => {
        const action = event.target.closest('[data-resource-action]');
        if (!action || !root.contains(action)) {
            return;
        }

        event.preventDefault();
        const kind = action.dataset.resourceAction;
        showAppToast(kind === 'link' ? '已開啟連結（示意）' : '已開始下載（示意）');
    });

    root._catalogGoToPage = (nextPage) => {
        page = nextPage;
        render();
    };
    root._catalogRender = render;
    render();
}

function refreshResourceCatalog(root) {
    const targets = root
        ? [root]
        : [...document.querySelectorAll('[data-resource-catalog]')];

    targets.forEach((el) => {
        if (typeof el._catalogRender === 'function') {
            el._catalogRender();
        } else {
            bindResourceCatalog(el);
        }
    });
}

document.querySelectorAll('[data-resource-catalog]').forEach(bindResourceCatalog);

function bindTrainingCenter(root) {
    if (!root || root.dataset.trainingBound === 'true') {
        return;
    }
    root.dataset.trainingBound = 'true';

    const crumb = document.querySelector('[data-training-crumb]');
    const mobileLabel = root.querySelector('[data-training-mobile-label]');
    const mobileToggle = root.querySelector('[data-training-mobile-toggle]');
    const treePanel = root.querySelector('[data-training-tree-panel]');
    const articleShell = root.querySelector('[data-training-article]');

    function groups() {
        return [...root.querySelectorAll('[data-training-group]')];
    }

    function links() {
        return [...root.querySelectorAll('[data-training-link]')];
    }

    function panels() {
        return [...root.querySelectorAll('[data-training-panel]')];
    }

    function articleEntries() {
        return links().map((link) => ({
            id: link.dataset.trainingLink,
            group: link.closest('[data-training-group]'),
            label: link.textContent.trim(),
            link,
        }));
    }

    function syncGroupClip(group, open) {
        const clip = group.querySelector('.training-tree-children-clip');
        if (clip) {
            clip.inert = !open;
        }
    }

    function setOpenGroup(groupId) {
        groups().forEach((group) => {
            const open = group.dataset.trainingGroup === groupId;
            group.classList.toggle('is-open', open);
            syncGroupClip(group, open);
            const toggle = group.querySelector('[data-training-group-toggle]');
            if (toggle) {
                toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
            }
        });
    }

    function closeMobileTree() {
        treePanel?.classList.remove('is-mobile-open');
        mobileToggle?.setAttribute('aria-expanded', 'false');
    }

    function showArticle(id, { updateHash = true, scroll = false } = {}) {
        const articles = articleEntries();
        const article = articles.find((item) => item.id === id) || articles[0];
        if (!article) {
            return;
        }

        links().forEach((link) => {
            const active = link === article.link;
            link.classList.toggle('is-active', active);
            if (active) {
                link.setAttribute('aria-current', 'page');
            } else {
                link.removeAttribute('aria-current');
            }
        });

        panels().forEach((panel) => {
            panel.hidden = panel.dataset.trainingPanel !== article.id;
        });

        if (article.group) {
            setOpenGroup(article.group.dataset.trainingGroup);
        }

        if (crumb) {
            crumb.textContent = article.label;
        }

        if (mobileLabel) {
            mobileLabel.textContent = article.label;
        }

        closeMobileTree();

        if (updateHash) {
            history.replaceState(null, '', `#${article.id}`);
        }

        if (scroll && articleShell) {
            articleShell.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    }

    root._trainingShowArticle = showArticle;

    root.addEventListener('click', (event) => {
        const toggle = event.target.closest('[data-training-group-toggle]');
        if (toggle && root.contains(toggle)) {
            const group = toggle.closest('[data-training-group]');
            if (!group) {
                return;
            }
            const alreadyOpen = group.classList.contains('is-open');
            if (alreadyOpen) {
                group.classList.remove('is-open');
                syncGroupClip(group, false);
                toggle.setAttribute('aria-expanded', 'false');
                return;
            }
            setOpenGroup(group.dataset.trainingGroup);
            return;
        }

        const link = event.target.closest('[data-training-link]');
        if (link && root.contains(link)) {
            event.preventDefault();
            showArticle(link.dataset.trainingLink, { scroll: true });
        }
    });

    mobileToggle?.addEventListener('click', () => {
        const open = treePanel.classList.toggle('is-mobile-open');
        mobileToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });

    const initial = (location.hash || '').replace('#', '');
    showArticle(initial || articleEntries()[0]?.id, { updateHash: Boolean(initial) });

    window.addEventListener('hashchange', () => {
        const id = location.hash.replace('#', '');
        if (id) {
            showArticle(id, { updateHash: false });
        }
    });
}

document.querySelectorAll('[data-training-center]').forEach(bindTrainingCenter);

window.upasApp = {
    roleCan,
    getPreviewRole,
    getPreviewRoleConfig,
    getPreviewActor,
    applyPreviewRole,
    previewSysadmin,
    getPreviewLocale,
    applyPreviewLocale,
    availableLocales,
    refreshIcons,
    closeFormSelects,
    closeStatusSelects,
    closeFilterDropdown,
    setFormSelectValue,
    bindFormSelects,
    productRows,
    productRowTemplate,
    syncProductRowRemoveButtons,
    applyOpportunityFilters,
    showAppToast,
    showAppConfirm,
    bindResourceCatalog,
    refreshResourceCatalog,
    bindTrainingCenter,
};

import('./notify-mailbox.js');
import('./opportunity-flow.js');
import('./support-center.js');
import('./faq-admin.js');
import('./download-admin.js');
import('./partner-list.js');
import('./org-relations.js');
import('./admin-list.js');
import('./opportunity-products-admin.js');
import('./catalog-admin.js');
import('./training-admin.js');

