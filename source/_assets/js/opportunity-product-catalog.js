/* 商機專案產品（中／英／日）與 U 數級距清單：seed + localStorage；表單下拉只讀此清單 */

const STORE_KEY = 'upas-opportunity-products';
const SEED_ID = 'opportunity-products-seed';
const UNIT_STORE_KEY = 'upas-opportunity-unit-ranges';
const UNIT_SEED_ID = 'opportunity-unit-ranges-seed';

export const PRODUCT_LOCALES = [
    { key: 'zh', label: '中文', placeholder: '輸入中文產品名稱後新增' },
    { key: 'en', label: 'English', placeholder: 'Enter English product name' },
    { key: 'ja', label: '日本語', placeholder: '日本語の製品名を入力' },
];

function app() {
    return window.upasApp || {};
}

function readJson(id) {
    const el = document.getElementById(id);
    if (!el) {
        return null;
    }
    try {
        return JSON.parse(el.textContent);
    } catch (error) {
        console.warn(`Unable to parse ${id}`, error);
        return null;
    }
}

function readStoredList(key) {
    try {
        const raw = localStorage.getItem(key);
        if (!raw) {
            return null;
        }
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : null;
    } catch (error) {
        return null;
    }
}

export function getCurrentLocale() {
    const activeBtn = document.querySelector('[data-locale].is-active');
    const raw = String(activeBtn?.dataset?.locale || document.documentElement.lang || 'zh').toLowerCase();
    if (raw.startsWith('en')) {
        return 'en';
    }
    if (raw.startsWith('ja') || raw.startsWith('jp')) {
        return 'ja';
    }
    return 'zh';
}

function normalizeProductItem(item, index = 0) {
    if (!item || typeof item !== 'object') {
        const name = String(item || '').trim();
        if (!name) {
            return null;
        }
        return {
            id: `oprod-legacy-${index + 1}`,
            name,
            names: { zh: name, en: '', ja: '' },
            status: 'active',
        };
    }

    const rawNames = item.names && typeof item.names === 'object' ? item.names : {};
    const zh = String(rawNames.zh ?? item.name ?? '').trim();
    const en = String(rawNames.en ?? '').trim();
    const ja = String(rawNames.ja ?? '').trim();
    const primary = zh || en || ja;
    if (!primary) {
        return null;
    }

    return {
        id: String(item.id || `oprod-${index + 1}`),
        name: primary,
        names: { zh: zh || primary, en, ja },
        status: item.status === 'disabled' ? 'disabled' : 'active',
    };
}

export function productDisplayName(item, locale = 'zh') {
    if (!item) {
        return '';
    }
    const names = item.names || {};
    return String(names[locale] || names.zh || item.name || names.en || names.ja || '').trim();
}

function seedProducts() {
    const seed = readJson(SEED_ID);
    if (!Array.isArray(seed)) {
        return [];
    }
    return seed.map((item, index) => normalizeProductItem(item, index)).filter(Boolean);
}

export function listOpportunityProducts() {
    const stored = readStoredList(STORE_KEY);
    if (stored) {
        return stored.map((item, index) => normalizeProductItem(item, index)).filter(Boolean);
    }
    return seedProducts();
}

export function saveOpportunityProducts(items) {
    const next = (Array.isArray(items) ? items : [])
        .map((item, index) => normalizeProductItem(item, index))
        .filter(Boolean);
    localStorage.setItem(STORE_KEY, JSON.stringify(next));
    return next;
}

export function activeOpportunityProductNames({ includeName = '', locale = getCurrentLocale() } = {}) {
    const keep = String(includeName || '').trim();
    const result = [];
    listOpportunityProducts().forEach((item) => {
        const label = productDisplayName(item, locale);
        if (!label) {
            return;
        }
        if (item.status === 'active' || label === keep || item.name === keep) {
            result.push(label);
        }
    });
    if (keep && !result.includes(keep)) {
        result.push(keep);
    }
    return result;
}

export function createOpportunityProductId(existing = listOpportunityProducts()) {
    const used = new Set(existing.map((item) => item.id));
    let n = existing.length + 1;
    let id = `oprod-${String(n).padStart(2, '0')}`;
    while (used.has(id)) {
        n += 1;
        id = `oprod-${String(n).padStart(2, '0')}`;
    }
    return id;
}

/* ---------- U 數級距 ---------- */

function normalizeUnitRangeItem(item, index = 0) {
    if (!item || typeof item !== 'object') {
        const name = String(item || '').trim();
        if (!name) {
            return null;
        }
        return {
            id: `ounit-${String(index + 1).padStart(2, '0')}`,
            name,
            status: 'active',
        };
    }

    const name = String(item.name || '').trim();
    if (!name) {
        return null;
    }

    return {
        id: String(item.id || `ounit-${String(index + 1).padStart(2, '0')}`),
        name,
        status: item.status === 'disabled' ? 'disabled' : 'active',
    };
}

function seedUnitRanges() {
    const seed = readJson(UNIT_SEED_ID);
    if (!Array.isArray(seed)) {
        return [];
    }
    return seed.map((item, index) => normalizeUnitRangeItem(item, index)).filter(Boolean);
}

export function listOpportunityUnitRanges() {
    const stored = readStoredList(UNIT_STORE_KEY);
    if (stored) {
        return stored.map((item, index) => normalizeUnitRangeItem(item, index)).filter(Boolean);
    }
    return seedUnitRanges();
}

export function saveOpportunityUnitRanges(items) {
    const next = (Array.isArray(items) ? items : [])
        .map((item, index) => normalizeUnitRangeItem(item, index))
        .filter(Boolean);
    localStorage.setItem(UNIT_STORE_KEY, JSON.stringify(next));
    return next;
}

export function activeOpportunityUnitRanges({ includeName = '' } = {}) {
    const keep = String(includeName || '').trim();
    const result = listOpportunityUnitRanges()
        .filter((item) => item.status === 'active' || item.name === keep)
        .map((item) => item.name);
    if (keep && !result.includes(keep)) {
        result.push(keep);
    }
    return result;
}

export function createOpportunityUnitRangeId(existing = listOpportunityUnitRanges()) {
    const used = new Set(existing.map((item) => item.id));
    let n = existing.length + 1;
    let id = `ounit-${String(n).padStart(2, '0')}`;
    while (used.has(id)) {
        n += 1;
        id = `ounit-${String(n).padStart(2, '0')}`;
    }
    return id;
}

/* ---------- 同步商機表單下拉 ---------- */

function rebuildSelectOptions(select, options, { placeholder = '請選擇', keepCurrent = true } = {}) {
    const hidden = select.querySelector('[data-form-select-value]');
    const label = select.querySelector('[data-form-select-label]');
    const menu = select.querySelector('[data-opportunity-product-options]')
        || select.querySelector('[data-opportunity-unit-options]')
        || select.querySelector('[data-form-select-menu]');
    if (!hidden || !menu) {
        return;
    }

    const current = keepCurrent ? String(hidden.value || '').trim() : '';
    const stillValid = Boolean(current) && options.includes(current);

    menu.replaceChildren();
    options.forEach((name) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = `form-select-option${name === current ? ' is-selected' : ''}`;
        button.setAttribute('role', 'option');
        button.setAttribute('data-form-select-option', '');
        button.dataset.value = name;
        button.dataset.label = name;
        button.textContent = name;
        menu.appendChild(button);
    });

    if (!stillValid) {
        if (keepCurrent && options.length && placeholder === '') {
            hidden.value = options[0];
            if (label) {
                label.textContent = options[0];
                label.classList.remove('is-placeholder');
            }
            menu.querySelector('[data-form-select-option]')?.classList.add('is-selected');
        } else {
            hidden.value = '';
            if (label) {
                label.textContent = placeholder;
                label.classList.add('is-placeholder');
            }
        }
    }

    if (select.dataset.bound !== 'true' && typeof app().bindFormSelects === 'function') {
        app().bindFormSelects(select);
    }
}

/** 重建表單內產品與 U 數級距下拉選項（不可自由輸入新品項） */
export function syncOpportunityProductSelects(scope = document) {
    const locale = getCurrentLocale();
    const productNames = activeOpportunityProductNames({ locale });
    const unitNames = activeOpportunityUnitRanges();

    const productSelects = scope.querySelectorAll
        ? scope.querySelectorAll('[data-opportunity-product-select]')
        : [];
    productSelects.forEach((select) => {
        const current = String(select.querySelector('[data-form-select-value]')?.value || '').trim();
        const options = activeOpportunityProductNames({ includeName: current, locale });
        rebuildSelectOptions(select, options, { placeholder: '請選擇產品' });
    });

    const unitSelects = scope.querySelectorAll
        ? scope.querySelectorAll('[data-opportunity-unit-select]')
        : [];
    unitSelects.forEach((select) => {
        const current = String(select.querySelector('[data-form-select-value]')?.value || '').trim();
        const options = activeOpportunityUnitRanges({ includeName: current });
        rebuildSelectOptions(select, options, { placeholder: '' });
    });

    // template 內選項也同步，之後「新增其他展品」列才會吃到最新清單
    document.querySelectorAll('[data-product-row-template]').forEach((template) => {
        const pSelect = template.content?.querySelector?.('[data-opportunity-product-select]');
        if (pSelect) {
            rebuildSelectOptions(pSelect, productNames, { placeholder: '請選擇產品', keepCurrent: false });
        }
        const uSelect = template.content?.querySelector?.('[data-opportunity-unit-select]');
        if (uSelect) {
            rebuildSelectOptions(uSelect, unitNames, { placeholder: '', keepCurrent: false });
            const hidden = uSelect.querySelector('[data-form-select-value]');
            const label = uSelect.querySelector('[data-form-select-label]');
            if (unitNames.length) {
                if (hidden) hidden.value = unitNames[0];
                if (label) {
                    label.textContent = unitNames[0];
                    label.classList.remove('is-placeholder');
                }
                uSelect.querySelector('[data-form-select-option]')?.classList.add('is-selected');
            }
        }
    });
}

if (typeof window !== 'undefined') {
    window.upasOpportunityProductCatalog = {
        list: listOpportunityProducts,
        save: saveOpportunityProducts,
        activeNames: activeOpportunityProductNames,
        listUnitRanges: listOpportunityUnitRanges,
        saveUnitRanges: saveOpportunityUnitRanges,
        activeUnitRanges: activeOpportunityUnitRanges,
        syncSelects: syncOpportunityProductSelects,
    };
}
