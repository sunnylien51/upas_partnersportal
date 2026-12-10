/* 系統管理：商機專案產品（中／英／日三語系）與 U 數級距維護 */

import {
    PRODUCT_LOCALES,
    createOpportunityProductId,
    createOpportunityUnitRangeId,
    listOpportunityProducts,
    listOpportunityUnitRanges,
    saveOpportunityProducts,
    saveOpportunityUnitRanges,
} from './opportunity-product-catalog.js';

function app() {
    return window.upasApp || {};
}

function refreshIcons(scope) {
    if (typeof app().refreshIcons === 'function') {
        app().refreshIcons(scope);
        return;
    }
    if (typeof lucide !== 'undefined') {
        lucide.createIcons({ root: scope || document });
    }
}

function showToast(message, tone = 'default') {
    if (typeof app().showAppToast === 'function') {
        app().showAppToast(message, tone);
        return;
    }
    window.alert(message);
}

function showConfirm(options) {
    if (typeof app().showAppConfirm === 'function') {
        return app().showAppConfirm(options);
    }
    return Promise.resolve(window.confirm(options.message || options.title || '確定？'));
}

function escapeHtml(value) {
    return String(value || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function canManage() {
    if (typeof app().roleCan === 'function') {
        return app().roleCan('opportunity.product.manage');
    }
    return true;
}

function syncGuard(root) {
    const allowed = canManage();
    root.querySelectorAll('[data-opp-products-allowed]').forEach((el) => {
        el.hidden = !allowed;
    });
    root.querySelectorAll('[data-opp-products-forbidden]').forEach((el) => {
        el.hidden = allowed;
    });
    return allowed;
}

function moveItem(list, from, to) {
    if (from < 0 || to < 0 || from >= list.length || to >= list.length || from === to) {
        return list;
    }
    const next = [...list];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    return next;
}

function initProductsSection(root) {
    const listEl = root.querySelector('[data-opp-products-list]');
    const emptyEl = root.querySelector('[data-opp-products-empty]');
    const addInput = root.querySelector('[data-opp-products-add-input]');
    const addBtn = root.querySelector('[data-opp-products-add]');
    const countEl = root.querySelector('[data-opp-products-count]');
    const localeTabs = root.querySelectorAll('[data-opp-products-locale]');

    let items = listOpportunityProducts();
    let activeLocale = 'zh';
    let dragIndex = -1;

    const toLocaleKey = (code) => {
        const raw = String(code || '').toLowerCase();
        if (raw === 'en') return 'en';
        if (raw === 'jp' || raw === 'ja') return 'ja';
        return 'zh';
    };

    const localeMeta = (key) => PRODUCT_LOCALES.find((l) => l.key === key) || PRODUCT_LOCALES[0];

    const syncLocaleTabs = () => {
        localeTabs.forEach((btn) => {
            const key = toLocaleKey(btn.dataset.oppProductsLocale);
            const selected = key === activeLocale;
            btn.classList.toggle('is-active', selected);
            btn.setAttribute('aria-selected', selected ? 'true' : 'false');
            const dot = btn.querySelector('[data-locale-incomplete]');
            if (dot) {
                const hasMissing = key !== 'zh' && items.some((item) => !String(item.names?.[key] || '').trim());
                dot.hidden = !hasMissing;
            }
        });
        if (addInput) {
            addInput.placeholder = localeMeta(activeLocale).placeholder;
        }
    };

    const persist = (next, message) => {
        items = saveOpportunityProducts(next);
        syncLocaleTabs();
        render();
        if (message) {
            showToast(message, 'success');
        }
    };

    const render = () => {
        if (!listEl) {
            return;
        }

        listEl.replaceChildren();
        if (countEl) {
            countEl.textContent = String(items.length);
        }
        if (emptyEl) {
            emptyEl.hidden = items.length > 0;
        }
        listEl.hidden = items.length === 0;

        items.forEach((item, index) => {
            const row = document.createElement('div');
            row.className = `category-manager-row${item.status === 'disabled' ? ' is-disabled' : ''}`;
            row.setAttribute('data-opp-product-row', '');
            row.dataset.id = item.id;
            row.dataset.index = String(index);
            row.draggable = true;

            const isFirst = index === 0;
            const isLast = index === items.length - 1;
            const isDisabled = item.status === 'disabled';
            const currentValue = String(item.names?.[activeLocale] || '').trim();
            const fallbackPlaceholder = activeLocale === 'zh'
                ? '輸入中文產品名稱'
                : `${localeMeta(activeLocale).label}（未填時顯示：${item.names?.zh || item.name}）`;

            row.innerHTML = `
                <button type="button" class="category-drag-handle" data-opp-product-drag aria-label="拖曳調整順序" title="拖曳調整順序">
                    <i data-lucide="grip-vertical" class="w-4 h-4"></i>
                </button>
                <div class="min-w-0 flex-1 flex items-center gap-2">
                    <input
                        type="text"
                        class="form-input h-9 text-cb3"
                        value="${escapeHtml(currentValue)}"
                        placeholder="${escapeHtml(fallbackPlaceholder)}"
                        maxlength="120"
                        data-opp-product-name
                        aria-label="產品名稱（${localeMeta(activeLocale).label}）"
                    >
                    ${isDisabled ? '<span class="status-pill status-invalid shrink-0">已停用</span>' : ''}
                </div>
                <div class="inline-flex items-center gap-1 shrink-0">
                    <button type="button" class="icon-action" data-opp-product-up ${isFirst ? 'disabled' : ''} aria-label="上移" title="上移">
                        <i data-lucide="chevron-up" class="w-4 h-4"></i>
                    </button>
                    <button type="button" class="icon-action" data-opp-product-down ${isLast ? 'disabled' : ''} aria-label="下移" title="下移">
                        <i data-lucide="chevron-down" class="w-4 h-4"></i>
                    </button>
                    <button type="button" class="icon-action" data-opp-product-toggle aria-label="${isDisabled ? '啟用' : '停用'}" title="${isDisabled ? '啟用（於商機表單顯示）' : '停用（商機表單隱藏）'}">
                        <i data-lucide="${isDisabled ? 'eye' : 'eye-off'}" class="w-4 h-4"></i>
                    </button>
                    <button type="button" class="icon-action" data-opp-product-delete aria-label="刪除" title="刪除">
                        <i data-lucide="trash-2" class="w-4 h-4"></i>
                    </button>
                </div>
            `;

            const nameInput = row.querySelector('[data-opp-product-name]');
            nameInput?.addEventListener('blur', () => {
                const value = String(nameInput.value || '').trim();
                const prev = String(item.names?.[activeLocale] || '').trim();
                if (value === prev) {
                    return;
                }
                if (activeLocale === 'zh' && !value) {
                    nameInput.value = prev;
                    showToast('中文產品名稱不可空白', 'error');
                    return;
                }
                const duplicate = value && items.some(
                    (other) => other.id !== item.id
                        && String(other.names?.[activeLocale] || '').trim().toLowerCase() === value.toLowerCase(),
                );
                if (duplicate) {
                    nameInput.value = prev;
                    showToast('已有相同名稱的產品', 'error');
                    return;
                }
                const next = items.map((other) => {
                    if (other.id !== item.id) {
                        return other;
                    }
                    const nextNames = { ...(other.names || {}), [activeLocale]: value };
                    return {
                        ...other,
                        name: nextNames.zh || other.name,
                        names: nextNames,
                    };
                });
                persist(next, `已更新 ${localeMeta(activeLocale).label} 產品名稱`);
            });

            nameInput?.addEventListener('keydown', (event) => {
                if (event.key === 'Enter') {
                    event.preventDefault();
                    nameInput.blur();
                }
            });

            row.querySelector('[data-opp-product-up]')?.addEventListener('click', () => {
                persist(moveItem(items, index, index - 1));
            });

            row.querySelector('[data-opp-product-down]')?.addEventListener('click', () => {
                persist(moveItem(items, index, index + 1));
            });

            row.querySelector('[data-opp-product-toggle]')?.addEventListener('click', () => {
                const nextStatus = item.status === 'disabled' ? 'active' : 'disabled';
                const next = items.map((other) => (
                    other.id === item.id ? { ...other, status: nextStatus } : other
                ));
                persist(next, nextStatus === 'active' ? '已啟用產品' : '已停用產品');
            });

            row.querySelector('[data-opp-product-delete]')?.addEventListener('click', async () => {
                const ok = await showConfirm({
                    title: '刪除產品',
                    message: `確定從清單刪除「${item.names?.zh || item.name}」？已送出的舊商機資料不會被改動。`,
                    confirmLabel: '刪除',
                    cancelLabel: '取消',
                    danger: true,
                });
                if (!ok) {
                    return;
                }
                persist(items.filter((other) => other.id !== item.id), '已刪除產品');
            });

            row.addEventListener('dragstart', (event) => {
                dragIndex = index;
                row.classList.add('is-dragging');
                event.dataTransfer?.setData('text/plain', String(index));
            });

            row.addEventListener('dragend', () => {
                dragIndex = -1;
                listEl.querySelectorAll('[data-opp-product-row]').forEach((el) => {
                    el.classList.remove('is-dragging', 'is-drag-over');
                });
            });

            row.addEventListener('dragover', (event) => {
                if (dragIndex < 0 || dragIndex === index) {
                    return;
                }
                event.preventDefault();
                row.classList.add('is-drag-over');
            });

            row.addEventListener('dragleave', () => {
                row.classList.remove('is-drag-over');
            });

            row.addEventListener('drop', (event) => {
                event.preventDefault();
                row.classList.remove('is-drag-over');
                if (dragIndex < 0 || dragIndex === index) {
                    return;
                }
                const from = dragIndex;
                dragIndex = -1;
                persist(moveItem(items, from, index), '已更新排序');
            });

            listEl.appendChild(row);
        });

        refreshIcons(listEl);
    };

    const handleAdd = () => {
        const value = String(addInput?.value || '').trim();
        if (!value) {
            showToast('請先輸入產品名稱', 'error');
            addInput?.focus();
            return;
        }
        if (items.some((item) => String(item.names?.[activeLocale] || '').trim().toLowerCase() === value.toLowerCase())) {
            showToast('清單已有相同產品', 'error');
            addInput?.focus();
            return;
        }
        const names = { zh: activeLocale === 'zh' ? value : value, en: '', ja: '' };
        names[activeLocale] = value;
        const next = [
            ...items,
            {
                id: createOpportunityProductId(items),
                name: names.zh,
                names,
                status: 'active',
            },
        ];
        if (addInput) {
            addInput.value = '';
        }
        persist(next, `已新增產品「${value}」`);
    };

    localeTabs.forEach((btn) => {
        btn.addEventListener('click', () => {
            const nextLocale = toLocaleKey(btn.dataset.oppProductsLocale);
            if (nextLocale === activeLocale) {
                return;
            }
            activeLocale = nextLocale;
            syncLocaleTabs();
            render();
        });
    });

    addBtn?.addEventListener('click', handleAdd);
    addInput?.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') {
            event.preventDefault();
            handleAdd();
        }
    });

    syncLocaleTabs();
    render();
    return render;
}

function initUnitRangesSection(root) {
    const listEl = root.querySelector('[data-opp-units-list]');
    const emptyEl = root.querySelector('[data-opp-units-empty]');
    const addInput = root.querySelector('[data-opp-units-add-input]');
    const addBtn = root.querySelector('[data-opp-units-add]');
    const countEl = root.querySelector('[data-opp-units-count]');

    let items = listOpportunityUnitRanges();
    let dragIndex = -1;

    const persist = (next, message) => {
        items = saveOpportunityUnitRanges(next);
        render();
        if (message) {
            showToast(message, 'success');
        }
    };

    const render = () => {
        if (!listEl) {
            return;
        }

        listEl.replaceChildren();
        if (countEl) {
            countEl.textContent = String(items.length);
        }
        if (emptyEl) {
            emptyEl.hidden = items.length > 0;
        }
        listEl.hidden = items.length === 0;

        items.forEach((item, index) => {
            const row = document.createElement('div');
            row.className = `category-manager-row${item.status === 'disabled' ? ' is-disabled' : ''}`;
            row.setAttribute('data-opp-unit-row', '');
            row.dataset.id = item.id;
            row.dataset.index = String(index);
            row.draggable = true;

            const isFirst = index === 0;
            const isLast = index === items.length - 1;
            const isDisabled = item.status === 'disabled';

            row.innerHTML = `
                <button type="button" class="category-drag-handle" aria-label="拖曳調整順序" title="拖曳調整順序">
                    <i data-lucide="grip-vertical" class="w-4 h-4"></i>
                </button>
                <div class="min-w-0 flex-1 flex items-center gap-2">
                    <input
                        type="text"
                        class="form-input h-9 text-cb3"
                        value="${escapeHtml(item.name)}"
                        maxlength="60"
                        data-opp-unit-name
                        aria-label="U 數級距"
                    >
                    ${isDisabled ? '<span class="status-pill status-invalid shrink-0">已停用</span>' : ''}
                </div>
                <div class="inline-flex items-center gap-1 shrink-0">
                    <button type="button" class="icon-action" data-opp-unit-up ${isFirst ? 'disabled' : ''} aria-label="上移" title="上移">
                        <i data-lucide="chevron-up" class="w-4 h-4"></i>
                    </button>
                    <button type="button" class="icon-action" data-opp-unit-down ${isLast ? 'disabled' : ''} aria-label="下移" title="下移">
                        <i data-lucide="chevron-down" class="w-4 h-4"></i>
                    </button>
                    <button type="button" class="icon-action" data-opp-unit-toggle aria-label="${isDisabled ? '啟用' : '停用'}" title="${isDisabled ? '啟用（於商機表單顯示）' : '停用（商機表單隱藏）'}">
                        <i data-lucide="${isDisabled ? 'eye' : 'eye-off'}" class="w-4 h-4"></i>
                    </button>
                    <button type="button" class="icon-action" data-opp-unit-delete aria-label="刪除" title="刪除">
                        <i data-lucide="trash-2" class="w-4 h-4"></i>
                    </button>
                </div>
            `;

            const nameInput = row.querySelector('[data-opp-unit-name]');
            nameInput?.addEventListener('blur', () => {
                const value = String(nameInput.value || '').trim();
                if (!value) {
                    nameInput.value = item.name;
                    showToast('級距不可空白', 'error');
                    return;
                }
                if (value === item.name) {
                    return;
                }
                if (items.some((other) => other.id !== item.id && other.name.toLowerCase() === value.toLowerCase())) {
                    nameInput.value = item.name;
                    showToast('已有相同級距', 'error');
                    return;
                }
                const next = items.map((other) => (
                    other.id === item.id ? { ...other, name: value } : other
                ));
                persist(next, '已更新 U 數級距');
            });

            nameInput?.addEventListener('keydown', (event) => {
                if (event.key === 'Enter') {
                    event.preventDefault();
                    nameInput.blur();
                }
            });

            row.querySelector('[data-opp-unit-up]')?.addEventListener('click', () => {
                persist(moveItem(items, index, index - 1));
            });

            row.querySelector('[data-opp-unit-down]')?.addEventListener('click', () => {
                persist(moveItem(items, index, index + 1));
            });

            row.querySelector('[data-opp-unit-toggle]')?.addEventListener('click', () => {
                const nextStatus = item.status === 'disabled' ? 'active' : 'disabled';
                const next = items.map((other) => (
                    other.id === item.id ? { ...other, status: nextStatus } : other
                ));
                persist(next, nextStatus === 'active' ? '已啟用級距' : '已停用級距');
            });

            row.querySelector('[data-opp-unit-delete]')?.addEventListener('click', async () => {
                const ok = await showConfirm({
                    title: '刪除級距',
                    message: `確定從清單刪除「${item.name}」？已送出的舊商機資料不會被改動。`,
                    confirmLabel: '刪除',
                    cancelLabel: '取消',
                    danger: true,
                });
                if (!ok) {
                    return;
                }
                persist(items.filter((other) => other.id !== item.id), '已刪除級距');
            });

            row.addEventListener('dragstart', (event) => {
                dragIndex = index;
                row.classList.add('is-dragging');
                event.dataTransfer?.setData('text/plain', String(index));
            });

            row.addEventListener('dragend', () => {
                dragIndex = -1;
                listEl.querySelectorAll('[data-opp-unit-row]').forEach((el) => {
                    el.classList.remove('is-dragging', 'is-drag-over');
                });
            });

            row.addEventListener('dragover', (event) => {
                if (dragIndex < 0 || dragIndex === index) {
                    return;
                }
                event.preventDefault();
                row.classList.add('is-drag-over');
            });

            row.addEventListener('dragleave', () => {
                row.classList.remove('is-drag-over');
            });

            row.addEventListener('drop', (event) => {
                event.preventDefault();
                row.classList.remove('is-drag-over');
                if (dragIndex < 0 || dragIndex === index) {
                    return;
                }
                const from = dragIndex;
                dragIndex = -1;
                persist(moveItem(items, from, index), '已更新排序');
            });

            listEl.appendChild(row);
        });

        refreshIcons(listEl);
    };

    const handleAdd = () => {
        const value = String(addInput?.value || '').trim();
        if (!value) {
            showToast('請先輸入 U 數級距', 'error');
            addInput?.focus();
            return;
        }
        if (items.some((item) => item.name.toLowerCase() === value.toLowerCase())) {
            showToast('清單已有相同級距', 'error');
            addInput?.focus();
            return;
        }
        const next = [
            ...items,
            {
                id: createOpportunityUnitRangeId(items),
                name: value,
                status: 'active',
            },
        ];
        if (addInput) {
            addInput.value = '';
        }
        persist(next, `已新增級距「${value}」`);
    };

    addBtn?.addEventListener('click', handleAdd);
    addInput?.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') {
            event.preventDefault();
            handleAdd();
        }
    });

    render();
    return render;
}

function initOpportunityProductsAdmin() {
    const root = document.querySelector('[data-opportunity-products-admin]');
    if (!root) {
        return;
    }

    if (!syncGuard(root)) {
        return;
    }

    const renderProducts = initProductsSection(root);
    const renderUnits = initUnitRangesSection(root);

    document.addEventListener('upas:rolechange', () => {
        if (syncGuard(root)) {
            renderProducts();
            renderUnits();
        }
    });
}

try { initOpportunityProductsAdmin(); } catch (error) { console.warn(error); }
