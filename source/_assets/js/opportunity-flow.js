/* ---------- 商機中心：暫存／送出／審核／列表動作 ---------- */

import { downloadXlsx } from './xlsx-download.js';
import { syncOpportunityProductSelects } from './opportunity-product-catalog.js';

const app = () => window.upasApp || {};

const OPPORTUNITY_DRAFTS_KEY = 'upas-opportunity-drafts';
const OPPORTUNITY_STORE_KEY = 'upas-opportunity-store';
const OPPORTUNITY_DELETED_KEY = 'upas-opportunity-deleted';

const DEFAULT_STATUS_LABELS = {
    draft: '暫存',
    approved: '已核准',
    reviewing: '審核中',
    renewing: '續期審核中',
    renewal_rejected: '續期退回補件',
    rejected: '退回補件',
    not_passed: '未通過',
    expiring: '即將到期',
    expired: '已到期',
    cancelled: '已取消',
    completed: '已結案',
    invalid: '已失效',
};

const DEFAULT_STATUS_ICONS = {
    draft: 'file-pen-line',
    approved: 'check-circle',
    reviewing: 'clock',
    renewing: 'refresh-cw',
    renewal_rejected: 'file-warning',
    rejected: 'file-warning',
    not_passed: 'x-circle',
    expiring: 'alert-circle',
    expired: 'circle-x',
    cancelled: 'ban',
    completed: 'circle-check',
    invalid: 'circle-off',
};

/** 審核選項 → 商機狀態（與 config opportunityReviewResults 對齊） */
const REVIEW_RESULT_STATUS = {
    approved: 'approved',
    insufficient: 'rejected',
    need_confirm: 'rejected',
    duplicate: 'invalid',
    not_eligible: 'invalid',
    no_demand: 'invalid',
    rejected: 'invalid',
    other: 'rejected',
};

const DEFAULT_DEALER_LABELS = {
    oem: '原廠業務',
    tw: '台灣經銷商',
    overseas: '海外經銷商',
    agent_tw: '台灣代理商',
    agent_overseas: '海外代理商',
};

const RENEWAL_DAYS = 90;
const SUBMIT_REVIEW_NOTICE = '原廠將於3天內於系統內通知審核結果，請登入系統查看。';

function showSubmitReviewNotice(title = '已送出，商機進入審核中') {
    try {
        const result = showAppConfirm({
            title,
            message: SUBMIT_REVIEW_NOTICE,
            confirmLabel: '確定',
            hideCancel: true,
        });
        if (result && typeof result.then === 'function') {
            return result.catch(() => {
                window.alert(SUBMIT_REVIEW_NOTICE);
            });
        }
    } catch (error) {
        window.alert(SUBMIT_REVIEW_NOTICE);
        return Promise.resolve();
    }

    window.alert(SUBMIT_REVIEW_NOTICE);
    return Promise.resolve();
}

function showAppToast(message, tone = 'default') {
    if (typeof app().showAppToast === 'function') {
        app().showAppToast(message, tone);
        return;
    }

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

function showAppConfirm(options = {}) {
    if (typeof app().showAppConfirm === 'function') {
        return app().showAppConfirm(options);
    }

    return Promise.resolve(window.confirm(options.message || options.title || '確認操作？'));
}

function parseJsonScript(id, fallback = {}) {
    const el = document.getElementById(id);
    if (!el) {
        return fallback;
    }

    try {
        return JSON.parse(el.textContent) || fallback;
    } catch (error) {
        return fallback;
    }
}

function getQueryParam(name) {
    return new URLSearchParams(window.location.search).get(name);
}

function opportunityCreatedAt(record, fallbackRecord = null) {
    const raw = String(
        record?.createdAt
        || record?.submittedAt
        || record?.created_at
        || fallbackRecord?.createdAt
        || fallbackRecord?.submittedAt
        || fallbackRecord?.created_at
        || ''
    ).trim();
    if (!raw || raw === '—') {
        return '';
    }
    const slashDate = raw.match(/^(\d{4}\/\d{2}\/\d{2})(?:[ T](\d{2}:\d{2}))?/);
    if (slashDate) {
        return slashDate[2] ? `${slashDate[1]} ${slashDate[2]}` : slashDate[1];
    }
    const isoDate = raw.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}:\d{2}))?/);
    if (isoDate) {
        const dateText = `${isoDate[1]}/${isoDate[2]}/${isoDate[3]}`;
        return isoDate[4] ? `${dateText} ${isoDate[4]}` : dateText;
    }
    const date = new Date(raw);
    if (Number.isNaN(date.getTime())) {
        return raw;
    }
    const pad = (n) => String(n).padStart(2, '0');
    return `${date.getFullYear()}/${pad(date.getMonth() + 1)}/${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function setRowCreatedUi(row, record, fallbackRecord = null) {
    const createdEl = row.querySelector('[data-opp-created]');
    if (!createdEl) {
        return;
    }
    const text = opportunityCreatedAt(record, fallbackRecord);
    if (text) {
        createdEl.textContent = text;
    }
}

function formatAmount(value) {
    const amount = Number(value || 0);
    if (!amount) {
        return '-';
    }

    return `$${amount.toLocaleString('en-US')}`;
}

function formatDateTime(date = new Date()) {
    const stamp = date instanceof Date ? date : new Date(date);
    if (Number.isNaN(stamp.getTime())) {
        return '';
    }
    const pad = (n) => String(n).padStart(2, '0');
    return `${stamp.getFullYear()}/${pad(stamp.getMonth() + 1)}/${pad(stamp.getDate())} ${pad(stamp.getHours())}:${pad(stamp.getMinutes())}`;
}

function addDaysIso(days, from = new Date()) {
    const date = new Date(from);
    date.setDate(date.getDate() + days);
    const pad = (n) => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function parseIsoDate(value) {
    const match = String(value || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!match) {
        return new Date();
    }

    return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

function protectionForStatus(status, protection) {
    if (status === 'completed') {
        return '-';
    }

    const value = protection == null ? '' : String(protection).trim();
    return value === '' ? '-' : value;
}

function readJsonMap(key) {
    try {
        const raw = localStorage.getItem(key);
        const parsed = raw ? JSON.parse(raw) : {};
        return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (error) {
        return {};
    }
}

function writeJsonMap(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
}

function readOpportunityDrafts() {
    return readJsonMap(OPPORTUNITY_DRAFTS_KEY);
}

function writeOpportunityDrafts(drafts) {
    writeJsonMap(OPPORTUNITY_DRAFTS_KEY, drafts);
}

function getOpportunityDraft(id) {
    return id ? readOpportunityDrafts()[id] || null : null;
}

function upsertOpportunityDraft(draft) {
    const drafts = readOpportunityDrafts();
    drafts[draft.id] = draft;
    writeOpportunityDrafts(drafts);
    return draft;
}

function removeOpportunityDraft(id) {
    if (!id) {
        return;
    }

    const drafts = readOpportunityDrafts();
    if (!(id in drafts)) {
        return;
    }

    delete drafts[id];
    writeOpportunityDrafts(drafts);
}

function readDeletedOpportunityIds() {
    try {
        const raw = localStorage.getItem(OPPORTUNITY_DELETED_KEY);
        const parsed = raw ? JSON.parse(raw) : [];
        return new Set(Array.isArray(parsed) ? parsed.map((id) => String(id)) : []);
    } catch (error) {
        return new Set();
    }
}

function writeDeletedOpportunityIds(ids) {
    localStorage.setItem(OPPORTUNITY_DELETED_KEY, JSON.stringify([...ids]));
}

function isOpportunityDeleted(id) {
    return Boolean(id) && readDeletedOpportunityIds().has(String(id));
}

/** 總管刪除商機：草稿走 draft store；正式／種子列記入 deleted 清單並自 store 移除 */
function removeOpportunityRecord(id) {
    const key = String(id || '').trim();
    if (!key) {
        return;
    }

    removeOpportunityDraft(key);

    const store = readOpportunityStore();
    Object.keys(store).forEach((storedId) => {
        if (storedId === key || store[storedId]?.replacedBy === key) {
            delete store[storedId];
        }
    });
    writeOpportunityStore(store);

    const deleted = readDeletedOpportunityIds();
    deleted.add(key);
    writeDeletedOpportunityIds(deleted);
}

/** 商機編號共用：開頭字母 + YYMMDD */
function opportunityIdDatePrefix(letter, date = new Date()) {
    const y = String(date.getFullYear()).slice(-2);
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${letter}${y}${m}${d}`;
}

function collectKnownOpportunityIds() {
    const ids = new Set();
    Object.keys(getSeedCatalog() || {}).forEach((id) => ids.add(id));
    Object.keys(readOpportunityStore() || {}).forEach((id) => ids.add(id));
    Object.keys(readOpportunityDrafts() || {}).forEach((id) => ids.add(id));
    return ids;
}

/** 暫存編號：D + YYMMDD + 當日流水號(3位) */
function createOpportunityDraftId(date = new Date()) {
    const prefix = opportunityIdDatePrefix('D', date);
    const next = maxSequenceForPrefix(prefix, collectKnownOpportunityIds()) + 1;
    return `${prefix}${String(next).padStart(3, '0')}`;
}

function maxSequenceForPrefix(prefix, knownIds) {
    let max = 0;
    const pattern = new RegExp(`^${prefix}(\\d{3})$`);
    knownIds.forEach((id) => {
        const match = String(id).match(pattern);
        if (match) {
            max = Math.max(max, Number(match[1]));
        }
    });
    return max;
}

/** 正式 Booking code：N + YYMMDD + 當日流水號(3位)；僅鏈上全員通過後產生 */
function createOpportunityId(date = new Date()) {
    const prefix = opportunityIdDatePrefix('N', date);
    const next = maxSequenceForPrefix(prefix, collectKnownOpportunityIds()) + 1;
    return `${prefix}${String(next).padStart(3, '0')}`;
}

/** 送審追蹤號：T + YYMMDD + 流水；正式編號尚未產生前使用 */
function createPendingOpportunityId(date = new Date()) {
    const prefix = opportunityIdDatePrefix('T', date);
    const next = maxSequenceForPrefix(prefix, collectKnownOpportunityIds()) + 1;
    return `${prefix}${String(next).padStart(3, '0')}`;
}

function hasOfficialBookingCode(record) {
    const code = String(record?.booking_code || '').trim();
    return /^N\d+/i.test(code);
}

/** 總表「編號」：僅正式 Booking code（全員通過後）才顯示；審核中一律 — */
function opportunityDisplayId(record) {
    if (!record) {
        return '—';
    }
    const status = getBaseOpportunityStatus(record) || record.status || '';
    const id = String(record.id || '').trim();
    if (status === 'draft' || /^D/i.test(id)) {
        return id || '—';
    }
    // 審核中／未通過：尚未正式產碼，即使舊資料誤用 N… id 也不顯示
    if (status === 'reviewing' || status === 'not_passed' || status === 'renewing') {
        return '—';
    }
    if (hasOfficialBookingCode(record)) {
        return String(record.booking_code).trim();
    }
    if (/^N\d+/i.test(id)) {
        return id;
    }
    return '—';
}

/**
 * 修正舊資料：審核中不應有 N…／booking_code。
 * 若內部 id 已是 N…，改寫成 T… 追蹤號並清掉 booking_code。
 */
function normalizeReviewingIdentity(record) {
    if (!record || record.status !== 'reviewing') {
        return record;
    }

    const id = String(record.id || '').trim();
    const hasBadCode = hasOfficialBookingCode(record) || /^N\d+/i.test(id);
    if (!hasBadCode) {
        if (record.booking_code) {
            const cleared = { ...record, booking_code: '' };
            upsertOpportunity(cleared);
            return cleared;
        }
        return record;
    }

    const pendingId = /^T\d+/i.test(id) ? id : createPendingOpportunityId();
    const next = {
        ...record,
        id: pendingId,
        booking_code: '',
    };
    upsertOpportunity(next, { replaceId: id !== pendingId ? id : '' });
    return getOpportunityById(pendingId) || next;
}

function opportunityIdSortValue(id) {
    const text = String(id || '');
    const official = text.match(/^N(\d+)/i);
    if (official) {
        return Number(official[1]);
    }
    const draft = text.match(/^(?:DRAFT-|D)(\d+)/i);
    if (draft) {
        return Number(draft[1]);
    }
    return 0;
}

function opportunityCreatedSortValue(row) {
    const text = row?.querySelector('[data-opp-created]')?.textContent?.trim() || '';
    if (!text || text === '—' || text === '-') {
        return 0;
    }
    // 支援 YYYY/MM/DD HH:mm、YYYY-MM-DD HH:mm 或僅日期
    const match = text.match(/^(\d{4})[\/-](\d{2})[\/-](\d{2})(?:\s+(\d{2}):(\d{2}))?/);
    if (match) {
        return new Date(
            Number(match[1]),
            Number(match[2]) - 1,
            Number(match[3]),
            Number(match[4] || 0),
            Number(match[5] || 0),
        ).getTime();
    }
    const parsed = Date.parse(text);
    return Number.isNaN(parsed) ? 0 : parsed;
}

function sortOpportunityListRows(list) {
    if (!list) {
        return;
    }

    const empty = list.querySelector('[data-filter-empty]');
    const rows = [...list.querySelectorAll('[data-opp-row]')];
    rows.sort((a, b) => {
        const byTime = opportunityCreatedSortValue(b) - opportunityCreatedSortValue(a);
        if (byTime !== 0) {
            return byTime;
        }
        const byId = opportunityIdSortValue(b.dataset.oppId) - opportunityIdSortValue(a.dataset.oppId);
        if (byId !== 0) {
            return byId;
        }
        return String(b.dataset.oppId || '').localeCompare(String(a.dataset.oppId || ''), 'en');
    });
    rows.forEach((row) => {
        if (empty) {
            list.insertBefore(row, empty);
        } else {
            list.appendChild(row);
        }
    });
}

function readOpportunityStore() {
    return readJsonMap(OPPORTUNITY_STORE_KEY);
}

function writeOpportunityStore(store) {
    writeJsonMap(OPPORTUNITY_STORE_KEY, store);
}

function getSeedCatalog() {
    return parseJsonScript('opportunity-catalog-data', {});
}

function getListMeta() {
    return parseJsonScript('opportunity-list-meta', {
        reviewUrl: '/opportunities/review/',
        createUrl: '/opportunities/create/',
        renewUrl: '/opportunities/renew/',
        partner: {},
        statusLabels: DEFAULT_STATUS_LABELS,
        statusIcons: DEFAULT_STATUS_ICONS,
        dealerLabels: DEFAULT_DEALER_LABELS,
    });
}

function getDealerLabels() {
    const meta = getListMeta();
    return meta.dealerLabels || DEFAULT_DEALER_LABELS;
}

function getDealerLabel(value) {
    const labels = getDealerLabels();
    return labels[value] || labels.tw || '台灣經銷商';
}

function getRowCustomerName(row) {
    return row.querySelector('[data-opp-customer]')?.textContent?.trim() || '';
}

function setRowDealerUi(row, dealer) {
    const key = dealer || 'tw';
    row.dataset.dealer = key;
    const label = getDealerLabel(key);
    const dealerEl = row.querySelector('[data-opp-dealer]');
    if (dealerEl) {
        dealerEl.textContent = label;
    }
}

function createdFilterDate(record, fallbackRecord = null) {
    const text = opportunityCreatedAt(record, fallbackRecord);
    const match = text.match(/^(\d{4})\/(\d{2})\/(\d{2})/);
    return match ? `${match[1]}-${match[2]}-${match[3]}` : '';
}

function setRowQueryMeta(row, record, fallbackRecord = null) {
    const createdBy = String(record?.created_by || row.dataset.createdBy || '').trim();
    const partner = createdBy && createdBy !== 'admin' ? getPartnersById().get(createdBy) : null;
    row.dataset.country = String(partner?.country || '').trim();
    row.dataset.oppDate = createdFilterDate(record, fallbackRecord);
}

function opportunitySearchText(id, customer, dealer, salesName = '', reporter = '') {
    return `${id} ${customer || ''} ${getDealerLabel(dealer)} ${reporter || ''} ${salesName || ''}`.trim();
}

function opportunityReporterName(record) {
    const createdBy = String(record?.created_by || '').trim();
    if (!createdBy) {
        return '';
    }
    if (createdBy === 'admin') {
        return '總管理者';
    }

    const partner = getPartnersById().get(createdBy);
    if (!partner) {
        return createdBy;
    }

    return String(partner.name || '').trim() || createdBy;
}

// 搜尋仍含公司名；列表顯示用 opportunityReporterLine
function opportunityReporterLabel(record) {
    const createdBy = String(record?.created_by || '').trim();
    const name = opportunityReporterName(record);
    if (!createdBy || createdBy === 'admin') {
        return name;
    }

    const company = String(getPartnersById().get(createdBy)?.company || '').trim();
    const identity = opportunityReporterIdentity(record);
    const base = company && name ? `${company}／${name}` : (name || company);
    return [base, identity].filter(Boolean).join(' ');
}

function opportunityReporterIdentity(record) {
    const createdBy = String(record?.created_by || '').trim();
    if (!createdBy || createdBy === 'admin') {
        return '';
    }

    const partner = getPartnersById().get(createdBy);
    if (!partner) {
        return '';
    }

    const meta = getListMeta();
    const identity = String(partner.identity || '').trim();
    const identityLabel = String(meta.identityLabels?.[identity] || '').trim();
    if (!identityLabel) {
        return '';
    }

    const level = String(partner.level || '').trim();
    const needsLevel = identity === 'dealer_tw' || identity === 'dealer_overseas';
    const levelLabel = partner.status === 'approved' && needsLevel && level
        ? String(meta.levelLabels?.[level] || level).trim()
        : '';
    return levelLabel ? `${identityLabel}/${levelLabel}` : identityLabel;
}

function opportunityReporterLine(record) {
    const name = opportunityReporterName(record);
    const identity = opportunityReporterIdentity(record);
    if (name && identity) {
        return `${name} / ${identity}`;
    }
    return name || identity || '';
}

/** 明細／表單「報備者經銷商／業務」：依 created_by 對夥伴，與列表同源 */
function opportunityReporterPartner(record) {
    const createdBy = String(record?.created_by || '').trim();
    if (!createdBy || createdBy === 'admin') {
        return null;
    }
    return getPartnersById().get(createdBy) || null;
}

function opportunityReporterCompanyLine(record) {
    const createdBy = String(record?.created_by || '').trim();
    if (!createdBy) {
        return '—';
    }
    if (createdBy === 'admin') {
        return '總管理者';
    }
    const partner = opportunityReporterPartner(record);
    if (!partner) {
        return opportunityReporterName(record) || createdBy || '—';
    }
    const company = String(partner.company || '').trim();
    const name = String(partner.name || '').trim();
    if (company && name) {
        return `${company}／${name}`;
    }
    return name || company || createdBy || '—';
}

function opportunityReporterPhoneValue(record) {
    const partner = opportunityReporterPartner(record);
    if (partner) {
        return String(partner.phone || '').trim() || '—';
    }
    if (String(record?.created_by || '').trim() === 'admin') {
        const meta = getListMeta();
        return String(meta.partner?.phone || '').trim() || '—';
    }
    return '—';
}

/** 新增表單：依目前預覽身分帶入報備者（等同登入會員自動帶入） */
function reporterFieldsFromActor(actor = getPreviewActor(), form = null) {
    const myId = previewActorKey(actor);
    if (myId && myId !== 'admin') {
        const partner = getPartnersById().get(myId);
        if (partner) {
            const company = String(partner.company || '').trim();
            const name = String(partner.name || '').trim();
            return {
                dealer: company && name ? `${company}／${name}` : (name || company || '—'),
                phone: String(partner.phone || '').trim() || '—',
            };
        }
    }

    const metaPartner = getListMeta().partner || {};
    const company = String(
        form?.dataset?.partnerCompany || metaPartner.company || '',
    ).trim();
    const contact = String(
        form?.dataset?.partnerContact || metaPartner.contact || '',
    ).trim();
    const phone = String(
        form?.dataset?.partnerPhone || metaPartner.phone || '',
    ).trim();

    if (myId === 'admin') {
        return {
            dealer: company && contact ? `${company}／${contact}` : '總管理者',
            phone: phone || '—',
        };
    }

    return {
        dealer: company && contact ? `${company}／${contact}` : '—',
        phone: phone || '—',
    };
}

function syncOpportunityReporterFields(form, record = null) {
    if (!form) {
        return;
    }
    const dealerInput = form.querySelector('[name="reporter_dealer"]');
    const phoneInput = form.querySelector('[name="reporter_phone"]');
    if (!dealerInput && !phoneInput) {
        return;
    }

    let dealer = '—';
    let phone = '—';
    if (record && String(record.created_by || '').trim()) {
        dealer = opportunityReporterCompanyLine(record);
        phone = opportunityReporterPhoneValue(record);
    } else {
        const fields = reporterFieldsFromActor(getPreviewActor(), form);
        dealer = fields.dealer;
        phone = fields.phone;
    }

    if (dealerInput) {
        dealerInput.value = dealer;
    }
    if (phoneInput) {
        phoneInput.value = phone;
    }
}

function setRowReporterUi(row, record) {
    const reporterEl = row.querySelector('[data-opp-reporter]');
    if (!reporterEl) {
        return;
    }

    const source = {
        ...(record || {}),
        created_by: String(record?.created_by || row.dataset.createdBy || '').trim(),
    };
    const name = opportunityReporterName(source);
    const identity = opportunityReporterIdentity(source);
    const line = name && identity ? `${name} / ${identity}` : (name || identity || '—');
    const nameEl = reporterEl.querySelector('[data-opp-reporter-name]');
    const identityEl = reporterEl.querySelector('[data-opp-reporter-identity]');

    if (!nameEl) {
        reporterEl.textContent = line;
        reporterEl.title = line === '—' ? '' : line;
        return;
    }

    nameEl.textContent = name || '—';
    if (identityEl) {
        identityEl.textContent = identity;
        identityEl.hidden = !identity;
    }
    reporterEl.title = name || identity ? line : '';
}

const UNASSIGNED_SALES_LABEL = '待指派';

// 承接業務以商機的 oem_sales_id 為準；未指派的送審商機顯示「待指派」
function opportunitySalesName(record) {
    if (!record) {
        return '';
    }

    const salesId = String(record.oem_sales_id || '').trim();
    if (salesId) {
        const name = String(getPartnersById().get(salesId)?.name || '').trim();
        return name || String(record.review?.salesLabel || '').trim() || salesId;
    }

    return record.status === 'draft' ? '' : UNASSIGNED_SALES_LABEL;
}

function canFilterBySales() {
    return typeof app().roleCan === 'function' && app().roleCan('opportunity.filter.sales');
}

function ensureSalesFilterOption(name) {
    const select = document.querySelector('[data-opp-sales-filter]');
    if (!select || !name || name === UNASSIGNED_SALES_LABEL) {
        return;
    }

    const menu = select._formMenu || select.querySelector('[data-form-select-menu]');
    if (!menu || menu.querySelector(`[data-form-select-option][data-value="${CSS.escape(name)}"]`)) {
        return;
    }

    const option = document.createElement('button');
    option.type = 'button';
    option.className = 'form-select-option';
    option.setAttribute('role', 'option');
    option.setAttribute('data-form-select-option', '');
    option.dataset.value = name;
    option.dataset.label = name;
    option.textContent = name;
    option.addEventListener('click', (event) => {
        event.preventDefault();
        event.stopPropagation();
        if (typeof app().setFormSelectValue === 'function') {
            app().setFormSelectValue(select, option);
        }
        if (typeof app().closeFormSelects === 'function') {
            app().closeFormSelects();
        }
    });
    menu.appendChild(option);
}

/** 篩選下拉：補齊全部已核准原廠業務／主管／高階（僅總管會看到此篩選） */
function syncSalesFilterOptionsFromPartners() {
    const select = document.querySelector('[data-opp-sales-filter]');
    if (!select) {
        return;
    }
    const allowed = new Set(['oem_sales', 'oem_manager', 'oem_director']);
    [...getPartnersById().values()]
        .filter((partner) => partner.status === 'approved' && allowed.has(String(partner.identity || '')))
        .map((partner) => String(partner.name || '').trim())
        .filter(Boolean)
        .sort((a, b) => a.localeCompare(b, 'zh-Hant'))
        .forEach((name) => ensureSalesFilterOption(name));
}

function setRowSalesUi(row, record) {
    const name = opportunitySalesName(record);
    row.dataset.salesName = name;

    const salesEl = row.querySelector('[data-opp-sales]');
    if (!salesEl) {
        return;
    }

    salesEl.textContent = name || '—';
}

function getStatusLabels() {
    const fromScript = parseJsonScript('opportunity-status-labels', null);
    if (fromScript && Object.keys(fromScript).length) {
        return fromScript;
    }

    const meta = getListMeta();
    return meta.statusLabels || DEFAULT_STATUS_LABELS;
}

function getStatusIcons() {
    const meta = getListMeta();
    return meta.statusIcons || DEFAULT_STATUS_ICONS;
}

function getStatusLabel(status) {
    return getStatusLabels()[status] || DEFAULT_STATUS_LABELS[status] || status;
}

function isPendingRenewal(record) {
    // 分開模型：以續期紀錄為準；兼容舊資料曾把商機 status 寫成 renewing
    return record?.renewal?.status === 'pending' || record?.status === 'renewing';
}

function isResubmittableStatus(status) {
    return status === 'rejected' || status === 'not_passed';
}

function isRejectedRenewal(record) {
    return record?.renewal?.status === 'rejected';
}

/** 退回補件／未通過／續期退回：僅報備者或承接業務可修改／再送 */
function isOpportunityReporterOrSales(record, actor = getPreviewActor()) {
    if (!record) {
        return false;
    }
    const myId = previewActorKey(actor);
    if (!myId) {
        return false;
    }
    const createdBy = String(record.created_by || '').trim();
    const oemSalesId = String(record.oem_sales_id || '').trim();
    return (Boolean(createdBy) && createdBy === myId)
        || (Boolean(oemSalesId) && oemSalesId === myId);
}

function canResubmitOpportunity(record, actor = getPreviewActor()) {
    if (!record) {
        return false;
    }
    const needsResubmit = isResubmittableStatus(getBaseOpportunityStatus(record))
        || isRejectedRenewal(record);
    if (!needsResubmit) {
        return false;
    }
    if (typeof app().roleCan === 'function' && !app().roleCan('opportunity.create')) {
        return false;
    }
    return isOpportunityReporterOrSales(record, actor);
}

function isRenewalReview(record) {
    return isPendingRenewal(record) || isRejectedRenewal(record);
}

function isReviewQueueStatus(status) {
    return status === 'reviewing' || status === 'renewing';
}

function reviewEntryStatus(entry) {
    if (!entry) {
        return '';
    }
    const explicit = String(entry.status || '').trim();
    if (explicit) {
        return explicit;
    }
    const result = String(entry.result || '').trim();
    return REVIEW_RESULT_STATUS[result] || '';
}

const REVIEW_ROLE_LABELS = {
    sales: '業務',
    manager: '業務主管',
    director: '高階業務主管',
    oem_sales: '業務',
    oem_manager: '業務主管',
    oem_director: '高階業務主管',
};

function reviewRoleLabel(entry) {
    const role = String(entry?.role || '').trim();
    if (!role) {
        return '';
    }
    return REVIEW_ROLE_LABELS[role] || role;
}

function collectReviewEntries(record, fallbackReview = null) {
    const fromList = Array.isArray(record?.reviews)
        ? record.reviews.filter((entry) => entry && (entry.result || entry.resultLabel || entry.status))
        : [];
    if (fromList.length) {
        return fromList;
    }
    const single = fallbackReview || record?.review || record?.renewal?.review || null;
    if (!single || !(single.result || single.resultLabel || single.status)) {
        return [];
    }
    return [single];
}

function renderReviewEntries(container, entries, dash = (value) => (String(value ?? '').trim() || '-')) {
    if (!container) {
        return;
    }
    const wrap = container.closest('.review-result-entries-wrap');
    container.replaceChildren();
    if (!entries.length) {
        if (wrap) {
            wrap.hidden = true;
        }
        return;
    }
    if (wrap) {
        wrap.hidden = false;
    }
    entries.forEach((entry) => {
        const role = reviewRoleLabel(entry) || '審核者';
        const result = dash(entry.resultLabel || getStatusLabel(reviewEntryStatus(entry)));
        const note = String(entry.note ?? '').trim();

        const block = document.createElement('div');
        block.className = 'review-result-entry';

        const roleEl = document.createElement('p');
        roleEl.className = 'review-result-entry-role';
        roleEl.textContent = role;
        block.appendChild(roleEl);

        const resultEl = document.createElement('p');
        resultEl.className = 'review-result-entry-result';
        resultEl.textContent = result;
        block.appendChild(resultEl);

        if (note) {
            const noteEl = document.createElement('p');
            noteEl.className = 'review-result-entry-note';
            noteEl.textContent = note;
            block.appendChild(noteEl);
        }

        container.appendChild(block);
    });
}

function getOpportunityReviewChain(record) {
    if (Array.isArray(record?.review_chain) && record.review_chain.length) {
        return record.review_chain
            .map((member) => ({
                partner_id: String(member?.partner_id || member?.id || '').trim(),
                role: String(member?.role || '').trim(),
                name: String(member?.name || '').trim(),
                email: String(member?.email || '').trim(),
            }))
            .filter((member) => member.partner_id);
    }
    return resolveOemReviewChain(record?.oem_sales_id);
}

function findReviewEntryForMember(record, partnerId) {
    const id = String(partnerId || '').trim();
    if (!id || !Array.isArray(record?.reviews)) {
        return null;
    }
    return record.reviews.find((entry) => String(entry?.reviewer_id || '').trim() === id) || null;
}

function allChainMembersReviewed(record) {
    const chain = getOpportunityReviewChain(record);
    if (!chain.length) {
        return false;
    }
    return chain.every((member) => {
        const entry = findReviewEntryForMember(record, member.partner_id);
        return Boolean(entry && (entry.result || entry.status));
    });
}

/** 鏈上全員已回覆才彙總：一致→共同狀態；不一致→未通過 */
function getAggregateReviewStatus(record) {
    const chain = getOpportunityReviewChain(record);
    if (!chain.length || !allChainMembersReviewed(record)) {
        return '';
    }
    const statuses = chain
        .map((member) => reviewEntryStatus(findReviewEntryForMember(record, member.partner_id)))
        .filter(Boolean);
    if (statuses.length < chain.length) {
        return '';
    }
    const unique = [...new Set(statuses)];
    if (unique.length === 1) {
        return unique[0];
    }
    return 'not_passed';
}

function canReviewOpportunity(record, actor = getPreviewActor()) {
    if (typeof app().roleCan === 'function' && !app().roleCan('opportunity.review')) {
        return false;
    }
    const myId = String(actor.partnerId || '').trim();
    if (!myId) {
        return false;
    }
    return getOpportunityReviewChain(record).some((member) => member.partner_id === myId);
}

function buildChainReviewEntriesForDisplay(record) {
    const chain = getOpportunityReviewChain(record);
    if (!chain.length) {
        return collectReviewEntries(record);
    }
    return chain.map((member) => {
        const entry = findReviewEntryForMember(record, member.partner_id);
        if (entry) {
            return {
                ...entry,
                role: entry.role || member.role,
                reviewer_id: member.partner_id,
            };
        }
        return {
            reviewer_id: member.partner_id,
            role: member.role,
            result: '',
            resultLabel: '尚未審核',
            status: '',
            note: '',
        };
    });
}

function findRenewalReviewEntryForMember(record, partnerId) {
    const id = String(partnerId || '').trim();
    const list = record?.renewal?.reviews;
    if (!id || !Array.isArray(list)) {
        return null;
    }
    return list.find((entry) => String(entry?.reviewer_id || '').trim() === id) || null;
}

function allChainMembersReviewedRenewal(record) {
    const chain = getOpportunityReviewChain(record);
    if (!chain.length) {
        return false;
    }
    return chain.every((member) => {
        const entry = findRenewalReviewEntryForMember(record, member.partner_id);
        return Boolean(entry && (entry.renewalStatus || entry.result));
    });
}

/** 續期鏈全員已回覆才彙總：一致→共同結果（approved／rejected／closed）；不一致→closed（未通過） */
function getAggregateRenewalOutcome(record) {
    const chain = getOpportunityReviewChain(record);
    if (!chain.length || !allChainMembersReviewedRenewal(record)) {
        return '';
    }
    const outcomes = chain
        .map((member) => {
            const entry = findRenewalReviewEntryForMember(record, member.partner_id);
            return String(entry?.renewalStatus || '').trim();
        })
        .filter(Boolean);
    if (outcomes.length < chain.length) {
        return '';
    }
    const unique = [...new Set(outcomes)];
    if (unique.length === 1) {
        return unique[0];
    }
    return 'closed';
}

function buildRenewalChainReviewEntriesForDisplay(record) {
    const chain = getOpportunityReviewChain(record);
    if (!chain.length) {
        return collectReviewEntries({
            reviews: record?.renewal?.reviews,
            review: record?.renewal?.review,
        });
    }
    return chain.map((member) => {
        const entry = findRenewalReviewEntryForMember(record, member.partner_id);
        if (entry) {
            return {
                ...entry,
                role: entry.role || member.role,
                reviewer_id: member.partner_id,
            };
        }
        return {
            reviewer_id: member.partner_id,
            role: member.role,
            result: '',
            resultLabel: '尚未審核',
            status: '',
            note: '',
        };
    });
}

/** 列表／篩選用顯示狀態（商機 status 與續期 status 分開；多人審核結果另彙總） */
function getDisplayStatus(record) {
    if (!record) {
        return '';
    }
    if (record.renewal?.status === 'pending' || record.status === 'renewing') {
        return 'renewing';
    }
    if (record.renewal?.status === 'rejected') {
        return 'renewal_rejected';
    }
    const aggregated = getAggregateReviewStatus(record);
    if (aggregated) {
        return aggregated;
    }
    return record.status || '';
}

function getBaseOpportunityStatus(record) {
    if (!record) {
        return '';
    }
    if (record.status === 'renewing') {
        return record.renewal?.previousStatus || 'approved';
    }
    return record.status || '';
}

function isInReviewQueue(record) {
    return record?.status === 'reviewing' || isPendingRenewal(record);
}

function canApplyRenewal(record) {
    if (!record || isPendingRenewal(record)) {
        return false;
    }

    const base = getBaseOpportunityStatus(record);
    if (base === 'approved' || base === 'expiring') {
        return true;
    }

    return isRejectedRenewal(record);
}

/** 續期申請：報備者與承接業務皆可送出（含續期退回後再送） */
function canSubmitRenewalApplication(record, actor = getPreviewActor()) {
    if (!canApplyRenewal(record)) {
        return false;
    }
    if (typeof app().roleCan === 'function' && !app().roleCan('opportunity.create')) {
        return false;
    }
    return isOpportunityReporterOrSales(record, actor);
}

function renewalPageUrl(id, meta = getListMeta()) {
    const renewUrl = meta.renewUrl || '/opportunities/renew/';
    return `${renewUrl}?id=${encodeURIComponent(id)}`;
}

function getOpportunityById(id) {
    if (!id) {
        return null;
    }

    if (isOpportunityDeleted(id)) {
        return null;
    }

    const store = readOpportunityStore();
    const stored = store[id] || null;
    if (stored?.replacedBy) {
        return getOpportunityById(stored.replacedBy);
    }
    if (stored?.status === '__replaced__') {
        return null;
    }

    const seed = getSeedCatalog()[id] || null;

    if (!seed && !stored) {
        return null;
    }

    const merged = {
        ...(seed || {}),
        ...(stored || {}),
        review: stored?.review !== undefined ? stored.review : seed?.review ?? null,
        form: stored?.form || seed?.form || null,
        renewal: stored?.renewal !== undefined ? stored.renewal : seed?.renewal ?? null,
    };
    // store 有寫入 reviews（含空陣列＝再送清空）就以 store 為準；否則回落 seed
    if (stored && Object.prototype.hasOwnProperty.call(stored, 'reviews')) {
        merged.reviews = Array.isArray(stored.reviews) ? stored.reviews : [];
    } else if (Array.isArray(seed?.reviews)) {
        merged.reviews = seed.reviews;
    } else {
        merged.reviews = [];
    }
    if (stored && Object.prototype.hasOwnProperty.call(stored, 'review_chain')) {
        merged.review_chain = Array.isArray(stored.review_chain) ? stored.review_chain : [];
    }
    return merged;
}

/* ---------- 商機可見範圍（清單／明細／搜尋／統計／匯出同一套） ---------- */

const PARTNERS_STORAGE_KEY = 'upas-partners';
const PARTNERS_DELETED_KEY = 'upas-partners-deleted';

function getPreviewActor() {
    if (typeof app().getPreviewActor === 'function') {
        return app().getPreviewActor();
    }
    return {
        roleKey: 'admin',
        label: '總管理者',
        identity: 'admin',
        partnerId: '',
    };
}

function previewActorKey(actor = getPreviewActor()) {
    const partnerId = String(actor?.partnerId || '').trim();
    if (partnerId) {
        return partnerId;
    }

    return (actor?.identity || actor?.roleKey) === 'admin' ? 'admin' : '';
}

function isDraftCreator(record, actor = getPreviewActor()) {
    const createdBy = String(record?.created_by || '').trim();
    const myId = previewActorKey(actor);
    if (createdBy) {
        return createdBy === myId;
    }

    // 舊暫存可能沒寫 created_by；僅總管自己存的才看得到
    return (actor?.identity || '') === 'admin';
}

function isDealerIdentity(identity) {
    return identity === 'dealer_tw'
        || identity === 'dealer_overseas'
        || identity === 'agent_tw'
        || identity === 'agent_overseas';
}

function isOverseasPartnerIdentity(identity) {
    return identity === 'dealer_overseas' || identity === 'agent_overseas';
}

/** 商機「身份」欄位：經銷／代理分開；原廠內部為 oem */
function dealerTypeForActor(actor = getPreviewActor()) {
    const identity = actor?.identity || '';
    if (identity === 'agent_tw') {
        return 'agent_tw';
    }
    if (identity === 'agent_overseas') {
        return 'agent_overseas';
    }
    if (identity === 'dealer_overseas') {
        return 'overseas';
    }
    if (identity === 'dealer_tw') {
        return 'tw';
    }
    if (isDealerIdentity(identity)) {
        return isOverseasPartnerIdentity(identity) ? 'overseas' : 'tw';
    }
    return 'oem';
}

function getPartnersById() {
    const seed = parseJsonScript('partners-seed-data', []);
    const byId = new Map();
    const deleted = new Set();

    try {
        const rawDeleted = localStorage.getItem(PARTNERS_DELETED_KEY);
        const parsedDeleted = rawDeleted ? JSON.parse(rawDeleted) : [];
        if (Array.isArray(parsedDeleted)) {
            parsedDeleted.forEach((id) => deleted.add(String(id)));
        }
    } catch (error) {
        /* ignore */
    }

    (Array.isArray(seed) ? seed : []).forEach((item) => {
        if (item?.id && !deleted.has(String(item.id))) {
            byId.set(String(item.id), item);
        }
    });

    try {
        const raw = localStorage.getItem(PARTNERS_STORAGE_KEY);
        const stored = raw ? JSON.parse(raw) : [];
        if (Array.isArray(stored)) {
            stored.forEach((item) => {
                if (!item?.id || deleted.has(String(item.id))) {
                    return;
                }
                byId.set(String(item.id), { ...(byId.get(String(item.id)) || {}), ...item });
            });
        }
    } catch (error) {
        /* ignore */
    }

    return byId;
}

function canViewOpportunity(record, actor = getPreviewActor(), partnersById = getPartnersById()) {
    if (!record) {
        return false;
    }

    // 暫存只留在新增者帳號；送出審核後才依身分權限可見
    if (record.status === 'draft') {
        return isDraftCreator(record, actor);
    }

    const identity = actor?.identity || 'admin';
    if (identity === 'admin') {
        return true;
    }

    const myId = previewActorKey(actor);
    if (!myId) {
        return false;
    }

    const createdBy = String(record.created_by || '').trim();
    const oemSalesId = String(record.oem_sales_id || '').trim();

    if (isDealerIdentity(identity)) {
        return createdBy === myId;
    }

    // 經銷與業務不綁定；內部人員只看自己新增的，或商機承接業務是自己的
    if (identity === 'oem_sales') {
        return oemSalesId === myId || createdBy === myId;
    }

    if (identity === 'oem_manager') {
        if (createdBy === myId || oemSalesId === myId) {
            return true;
        }

        const reports = [...partnersById.values()].filter((partner) => (
            partner.identity === 'oem_sales'
            && String(partner.manager_id || '') === myId
            && partner.status === 'approved'
        ));

        return reports.some((sales) => canViewOpportunity(
            record,
            { identity: 'oem_sales', partnerId: sales.id },
            partnersById
        ));
    }

    if (identity === 'oem_director') {
        if (createdBy === myId || oemSalesId === myId) {
            return true;
        }

        const reportManagers = [...partnersById.values()].filter((partner) => (
            partner.identity === 'oem_manager'
            && String(partner.manager_id || '') === myId
            && partner.status === 'approved'
        ));

        return reportManagers.some((manager) => canViewOpportunity(
            record,
            { identity: 'oem_manager', partnerId: manager.id },
            partnersById
        ));
    }

    return false;
}

function resolveListRecord(row) {
    const id = row.dataset.oppId || '';
    if (!id) {
        return null;
    }

    if (row.hidden || row.dataset.filterHide === '1') {
        return null;
    }

    const stored = readOpportunityStore()[id];
    if (isOpportunityDeleted(id) || stored?.replacedBy || stored?.status === '__replaced__') {
        return null;
    }

    if (row.dataset.status === 'draft') {
        const draft = getOpportunityDraft(id);
        return {
            id,
            status: 'draft',
            statusLabel: '暫存',
            customer_company: draftListLabel(draft) || getRowCustomerName(row),
            dealer: row.dataset.dealer || draft?.dealer || 'tw',
            protection: '-',
            amountValue: 0,
            created_by: draft?.created_by || row.dataset.createdBy || '',
            oem_sales_id: draft?.oem_sales_id || row.dataset.oemSalesId || '',
            createdAt: draft?.createdAt || row.querySelector('[data-opp-created]')?.textContent?.trim() || '',
            submittedAt: draft?.createdAt || '',
        };
    }

    const record = getOpportunityById(id);
    if (record) {
        return record;
    }

    return {
        id,
        status: row.dataset.status || '',
        customer_company: getRowCustomerName(row),
        dealer: row.dataset.dealer || 'tw',
        protection: row.querySelector('[data-opp-protection]')?.textContent?.trim() || '-',
        amountValue: Number(row.dataset.amount || 0),
        created_by: row.dataset.createdBy || '',
        oem_sales_id: row.dataset.oemSalesId || '',
        submittedAt: row.querySelector('[data-opp-created]')?.textContent?.trim() || '',
    };
}

function collectVisibleOpportunityRecords({ respectFilters = true } = {}) {
    const rows = document.querySelectorAll('[data-opp-row]');
    const actor = getPreviewActor();
    const partnersById = getPartnersById();
    const records = [];

    rows.forEach((row) => {
        const record = resolveListRecord(row);
        if (!record || !canViewOpportunity(record, actor, partnersById)) {
            return;
        }
        if (respectFilters && row.hidden) {
            return;
        }
        records.push(record);
    });

    return records;
}

function syncOpportunityVisibility() {
    const rows = document.querySelectorAll('[data-opp-row]');
    if (!rows.length) {
        return;
    }

    const actor = getPreviewActor();
    const partnersById = getPartnersById();

    rows.forEach((row) => {
        const record = resolveListRecord(row);
        const allowed = canViewOpportunity(record, actor, partnersById);
        row.dataset.visibilityAllowed = allowed ? '1' : '0';
        if (record?.created_by) {
            row.dataset.createdBy = record.created_by;
        }
        if (record?.oem_sales_id) {
            row.dataset.oemSalesId = record.oem_sales_id;
        }
    });
}

function syncOpportunityStats() {
    const cards = document.querySelectorAll('[data-opp-stat]');
    if (!cards.length) {
        return;
    }

    const actor = getPreviewActor();
    const partnersById = getPartnersById();
    const counts = {
        active: 0,
        reviewing: 0,
        draft: 0,
        expiring: 0,
    };

    document.querySelectorAll('[data-opp-row]').forEach((row) => {
        const record = resolveListRecord(row);
        if (!canViewOpportunity(record, actor, partnersById)) {
            return;
        }
        const displayStatus = record ? getDisplayStatus(record) : (row.dataset.status || '');
        if (
            displayStatus === 'approved'
            || isReviewQueueStatus(displayStatus)
            || displayStatus === 'expiring'
            || displayStatus === 'renewal_rejected'
        ) {
            counts.active += 1;
        }
        if (displayStatus === 'reviewing' || displayStatus === 'renewing') {
            counts.reviewing += 1;
        }
        if (displayStatus === 'draft') {
            counts.draft += 1;
        }
        if (displayStatus === 'expiring') {
            counts.expiring += 1;
        }
    });

    cards.forEach((card) => {
        const key = card.dataset.oppStat;
        const valueEl = card.querySelector('[data-opp-stat-count]');
        if (valueEl && key in counts) {
            valueEl.textContent = String(counts[key]);
        }
    });
}

function isOemStaffIdentity(identity) {
    return identity === 'oem_director' || identity === 'oem_sales' || identity === 'oem_manager';
}

function defaultOemSalesIdForActor(actor = getPreviewActor()) {
    const myId = String(actor.partnerId || '').trim();
    return myId && isOemStaffIdentity(actor.identity) ? myId : '';
}

/** 表單必選原廠人員：以選取值為準；補件／暫存可沿用既有 */
function resolveFormOemSalesId(formData, existing, actor = getPreviewActor()) {
    const selected = String(formData?.oem_sales_id || formData?.fields?.oem_sales_id || '').trim();
    if (selected) {
        return selected;
    }
    const existingId = String(existing?.oem_sales_id || '').trim();
    if (existingId) {
        return existingId;
    }
    return defaultOemSalesIdForActor(actor);
}

function opportunityRequestedSalesName(record) {
    if (!record) {
        return '';
    }
    const form = record.form || {};
    return String(form.oem_sales || form.fields?.oem_sales || '').trim();
}

function partnerNameById(id) {
    const key = String(id || '').trim();
    if (!key) {
        return '';
    }
    return String(getPartnersById().get(key)?.name || '').trim();
}

function partnerEmailById(id) {
    const key = String(id || '').trim();
    if (!key) {
        return '';
    }
    return String(getPartnersById().get(key)?.email || '').trim();
}

/** 依所選原廠人員往上展開審核鏈（本人 → manager_id…），1～3 人 */
function resolveOemReviewChain(startId, partnersById = getPartnersById()) {
    const start = String(startId || '').trim();
    if (!start) {
        return [];
    }

    const allowed = new Set(['oem_sales', 'oem_manager', 'oem_director']);
    const chain = [];
    const seen = new Set();
    let currentId = start;

    while (currentId && !seen.has(currentId)) {
        seen.add(currentId);
        const partner = partnersById.get(currentId);
        if (!partner) {
            break;
        }
        const identity = String(partner.identity || '').trim();
        if (!allowed.has(identity)) {
            break;
        }
        chain.push({
            partner_id: currentId,
            role: identity,
            name: String(partner.name || '').trim() || currentId,
            email: String(partner.email || '').trim(),
        });
        currentId = String(partner.manager_id || '').trim();
    }

    return chain;
}

function readSelectedOemSalesId(form) {
    return String(
        form?.querySelector('[name="oem_sales_id"], [data-opp-oem-sales-id]')?.value || '',
    ).trim();
}

// 新增／暫存／補件：email 下拉；assignedId 有值則帶入；null 為角色切換時嘗試預設自己
function syncOpportunityOemSalesField(form, assignedId) {
    const section = form?.querySelector('[data-opp-oem-section]');
    const select = form?.querySelector('[data-opp-oem-sales-select]');
    if (!section || !select) {
        return;
    }

    section.hidden = false;

    let nextId = '';
    if (assignedId === null) {
        nextId = readSelectedOemSalesId(form) || defaultOemSalesIdForActor();
    } else if (assignedId !== undefined) {
        nextId = String(assignedId || '').trim();
    } else {
        nextId = readSelectedOemSalesId(form) || defaultOemSalesIdForActor();
    }

    if (nextId || assignedId !== null) {
        setFormSelectByValue(select, nextId);
    }
}

function denyOpportunityAccess(listUrl) {
    showAppToast('找不到此商機資料', 'error');
    window.setTimeout(() => {
        window.location.href = listUrl || '/opportunities/';
    }, 700);
}

const OPPORTUNITY_SOURCE_LABELS = {
    self: '自行開發',
    oem: '原廠派發',
};

const OPPORTUNITY_RELATION_LABELS = {
    first: '第一次接洽',
    repeat: '多次接洽(未成交)',
    other: '其他',
};

function exportText(value) {
    return String(value ?? '').trim();
}

function recordForExport(record) {
    if (!record || record.form || record.status !== 'draft') {
        return record;
    }
    const draft = getOpportunityDraft(record.id);
    if (!draft?.data) {
        return record;
    }
    return { ...record, form: draft.data };
}

function exportReporterCompany(record) {
    const createdBy = exportText(record?.created_by);
    if (!createdBy) {
        return '';
    }
    if (createdBy === 'admin') {
        return '總管理者';
    }
    const partner = getPartnersById().get(createdBy);
    if (!partner) {
        return opportunityReporterName(record);
    }
    const company = exportText(partner.company);
    const name = exportText(partner.name);
    return company && name ? `${company}／${name}` : (name || company);
}

function exportProductLines(formData) {
    const products = Array.isArray(formData?.products) ? formData.products : [];
    const units = Array.isArray(formData?.units) ? formData.units : [];
    return products.map((product, index) => {
        const name = exportText(product);
        const unit = exportText(units[index]);
        if (!name && !unit) {
            return '';
        }
        return unit ? `${name} / ${unit}` : name;
    }).filter(Boolean).join('；');
}

function opportunityExportCells(record) {
    const source = recordForExport(record);
    const formData = catalogFormFallback(source);
    const fields = formData.fields || {};
    const field = (key) => exportText(fields[key]);
    const partner = getPartnersById().get(exportText(source.created_by));
    const attachment = formData.attachment || source.attachment || null;
    const review = source.review || {};
    const renewal = source.renewal || {};

    const displayStatus = getDisplayStatus(source) || source.status;
    return [
        // 對齊總表欄序：建立時間 → 客戶 → 報備者／身份 → 承接業務 → 狀態 → 編號 → 保護到期日
        opportunityCreatedAt(source),
        field('customer_company') || exportText(source.customer_company),
        exportReporterCompany(source),
        opportunityReporterIdentity(source),
        opportunitySalesName(source),
        getStatusLabel(displayStatus) || source.statusLabel || exportText(displayStatus),
        exportText(source.id),
        protectionForStatus(getBaseOpportunityStatus(source), source.protection),
        OPPORTUNITY_SOURCE_LABELS[formData.source] || exportText(formData.source),
        field('oem_sales') || exportText(formData.oem_sales),
        exportText(partner?.phone),
        field('customer_address'),
        field('contact_name'),
        field('contact_title'),
        field('contact_phone'),
        field('contact_email'),
        OPPORTUNITY_RELATION_LABELS[formData.customer_relation] || exportText(formData.customer_relation),
        field('keyman_name'),
        field('keyman_phone'),
        field('keyman_email'),
        exportProductLines(formData),
        field('poc_date'),
        field('decision_date'),
        field('delivery_date'),
        field('complete_date'),
        exportText(formData.competitors),
        exportText(attachment?.name),
        exportText(review.resultLabel),
        exportText(review.note),
        exportText(review.reviewedAt),
        renewal.days ? String(renewal.days) : '',
        exportText(renewal.oldProtection),
        exportText(renewal.newProtection),
        exportText(renewal.reason),
        exportText(formatAttachmentNames(renewal.attachments || renewal.attachment)),
    ];
}

function exportVisibleOpportunities() {
    if (typeof app().roleCan === 'function' && !app().roleCan('opportunity.export')) {
        showAppToast('目前身分權限無法匯出', 'error');
        return;
    }

    const records = collectVisibleOpportunityRecords({ respectFilters: false });
    if (!records.length) {
        showAppToast('目前沒有可匯出的商機', 'error');
        return;
    }

    const headers = [
        '建立時間',
        '客戶公司名稱',
        '報備者經銷商／業務',
        '身份',
        '承接業務',
        '狀態',
        '編號',
        '保護到期日',
        '商機來源',
        '原廠負責業務',
        '報備者聯絡電話',
        '客戶公司地址',
        '客戶主要聯絡人／承辦人',
        '客戶主要聯絡人 職稱／部門',
        '客戶主要聯絡人電話',
        '客戶主要聯絡人信箱',
        '客戶關係',
        '其他關係人資訊',
        '其他關係人聯絡電話',
        '其他關係人email',
        '專案產品／U數',
        '預計 POC 日',
        '預計決策日',
        '預計交貨日',
        '預計完成日',
        '備註',
        '附件',
        '審核結果',
        '審核備註',
        '審核時間',
        '續期天數',
        '原保護到期日',
        '新保護到期日',
        '續期原因',
        '續期附件',
    ];
    const rows = [headers, ...records.map((record) => opportunityExportCells(record))];
    const stamp = new Date().toISOString().slice(0, 10);
    downloadXlsx(`opportunities-${stamp}.xlsx`, '商機', rows);
    showAppToast(`已匯出 ${records.length} 筆商機`, 'success');
}

function bindOpportunityExport() {
    const btn = document.querySelector('[data-opportunity-export]');
    if (!btn || btn.dataset.boundExport === '1') {
        return;
    }
    btn.dataset.boundExport = '1';
    btn.addEventListener('click', () => exportVisibleOpportunities());
}

function upsertOpportunity(record, { replaceId = '' } = {}) {
    if (!record?.id) {
        return null;
    }

    const store = readOpportunityStore();
    const oldId = String(replaceId || '').trim();
    if (oldId && oldId !== record.id) {
        // 保留舊追蹤號指向正式編號，避免種子列與新列重複顯示
        store[oldId] = {
            id: oldId,
            replacedBy: record.id,
            status: '__replaced__',
            statusLabel: '',
            updatedAt: new Date().toISOString(),
        };
    }
    store[record.id] = {
        ...(store[record.id] || {}),
        ...record,
        replacedBy: undefined,
        updatedAt: new Date().toISOString(),
    };
    writeOpportunityStore(store);
    return store[record.id];
}

function setFormSelectByValue(select, value) {
    if (!select) {
        return;
    }

    const menu = select._formMenu || select.querySelector('[data-form-select-menu]');
    const option = menu
        ? menu.querySelector(`[data-form-select-option][data-value="${CSS.escape(String(value))}"]`)
        : null;

    if (option && typeof app().setFormSelectValue === 'function') {
        app().setFormSelectValue(select, option);
        return;
    }

    const hidden = select.querySelector('[data-form-select-value]');
    const labelEl = select.querySelector('[data-form-select-label]');
    if (hidden) {
        hidden.value = value || '';
    }
    if (labelEl) {
        labelEl.textContent = value || labelEl.textContent;
        labelEl.classList.toggle('is-placeholder', !value);
    }
}

function clearFormSelect(select, placeholder) {
    if (!select) {
        return;
    }

    const hidden = select.querySelector('[data-form-select-value]');
    const labelEl = select.querySelector('[data-form-select-label]');
    const trigger = select.querySelector('[data-form-select-trigger]');
    const menu = select._formMenu || select.querySelector('[data-form-select-menu]');

    if (hidden) {
        hidden.value = '';
    }
    if (labelEl) {
        labelEl.textContent = placeholder || '請選擇';
        labelEl.classList.add('is-placeholder');
    }
    if (trigger) {
        trigger.classList.remove('form-error');
    }
    if (menu) {
        menu.querySelectorAll('[data-form-select-option]').forEach((item) => {
            item.classList.remove('is-selected');
        });
    }
}

function formatFileSize(bytes) {
    const size = Number(bytes || 0);
    if (!size) {
        return '';
    }
    if (size < 1024) {
        return `${size} B`;
    }
    if (size < 1024 * 1024) {
        return `${(size / 1024).toFixed(1)} KB`;
    }
    return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

function getFileUploadRoot(scope = document) {
    if (scope?.matches?.('[data-file-upload]')) {
        return scope;
    }
    return scope?.querySelector?.('[data-file-upload]') || null;
}

function isMultipleFileUpload(root) {
    return Boolean(root?.hasAttribute('data-file-multiple'));
}

function normalizeAttachmentList(value) {
    if (Array.isArray(value)) {
        return value.filter((item) => item && item.name);
    }
    if (value && value.name) {
        return [value];
    }
    return [];
}

function formatAttachmentNames(value, emptyLabel = '') {
    const names = normalizeAttachmentList(value).map((item) => item.name).filter(Boolean);
    return names.length ? names.join('\n') : emptyLabel;
}

function attachmentFileKey(file) {
    return `${file?.name || ''}::${file?.size || 0}`;
}

function hasOpenableAttachmentUrl(url) {
    return Boolean(url) && url !== '#';
}

function readFileAsDataUrl(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(reader.error || new Error('讀取檔案失敗'));
        reader.readAsDataURL(file);
    });
}

function createAttachmentCard(attachment, { emptyUrlToast = '此檔案無法開啟，請重新上傳' } = {}) {
    const row = document.createElement('div');
    row.className = 'file-upload-item';

    const left = document.createElement('div');
    left.className = 'inline-flex items-center gap-3 min-w-0';

    const iconWrap = document.createElement('span');
    iconWrap.className = 'file-icon';
    iconWrap.innerHTML = '<i data-lucide="file-text" class="w-4 h-4 text-gray4"></i>';

    const textWrap = document.createElement('span');
    textWrap.className = 'min-w-0 flex flex-col items-start gap-0.5';

    const name = document.createElement('span');
    name.className = 'text-cb3 text-gray5 truncate max-w-full';
    name.textContent = attachment.name || '—';
    name.title = attachment.name || '';

    const meta = document.createElement('span');
    meta.className = 'text-[11px] font-medium text-gray3';
    meta.textContent = attachment.sizeLabel || formatFileSize(attachment.size) || attachment.type || '已上傳檔案';

    textWrap.append(name, meta);
    left.append(iconWrap, textWrap);

    const action = document.createElement('a');
    action.className = 'px-3 py-2 text-[12px] btn-secondary shrink-0';
    action.textContent = '查看／下載';
    action.rel = 'noopener noreferrer';

    if (hasOpenableAttachmentUrl(attachment.url)) {
        action.href = attachment.url;
        action.target = '_blank';
    } else {
        action.href = '#';
        action.addEventListener('click', (event) => {
            event.preventDefault();
            showAppToast(emptyUrlToast, 'error');
        });
    }

    row.append(left, action);
    return row;
}

function renderAttachmentLinks(container, attachments, emptyLabel = '未上傳') {
    if (!container) {
        return;
    }

    const list = normalizeAttachmentList(attachments);
    container.replaceChildren();

    if (!list.length) {
        const empty = document.createElement('p');
        empty.className = 'text-cb3 text-gray3';
        empty.textContent = emptyLabel;
        container.appendChild(empty);
        return;
    }

    list.forEach((attachment) => {
        container.appendChild(createAttachmentCard(attachment));
    });

    if (typeof app().refreshIcons === 'function') {
        app().refreshIcons(container);
    }
}

function readAttachmentsFromUpload(scope = document) {
    const root = getFileUploadRoot(scope);
    if (!root) {
        return [];
    }

    if (isMultipleFileUpload(root)) {
        const raw = root.querySelector('[data-file-list]')?.value || '[]';
        try {
            return normalizeAttachmentList(JSON.parse(raw));
        } catch (error) {
            return [];
        }
    }

    const single = readAttachmentFromUpload(scope);
    return single ? [single] : [];
}

function readAttachmentFromUpload(scope = document) {
    const root = getFileUploadRoot(scope);
    if (!root) {
        return null;
    }

    if (isMultipleFileUpload(root)) {
        return readAttachmentsFromUpload(scope)[0] || null;
    }

    const name = root.querySelector('[data-file-name]')?.value || '';
    if (!name) {
        return null;
    }

    const size = Number(root.querySelector('[data-file-size]')?.value || 0);
    const type = root.querySelector('[data-file-type]')?.value || '';

    const url = root.querySelector('[data-file-url]')?.value || '';

    return {
        name,
        size,
        type,
        sizeLabel: formatFileSize(size),
        url: url || '#',
    };
}

function setFileUploadValues(attachments, scope = document) {
    const root = getFileUploadRoot(scope);
    if (!root) {
        return;
    }

    if (!isMultipleFileUpload(root)) {
        setFileUploadValue(normalizeAttachmentList(attachments)[0] || null, scope);
        return;
    }

    const list = normalizeAttachmentList(attachments);
    const listInput = root.querySelector('[data-file-list]');
    const listUi = root.querySelector('[data-file-list-ui]');
    const template = root.querySelector('[data-file-item-template]');
    const fileInput = root.querySelector('[data-file-input]');

    if (listInput) {
        listInput.value = JSON.stringify(list);
    }
    if (fileInput) {
        fileInput.value = '';
    }
    if (!listUi || !template) {
        return;
    }

    listUi.replaceChildren();
    list.forEach((attachment, index) => {
        const node = template.content.firstElementChild.cloneNode(true);
        const nameEl = node.querySelector('[data-file-item-name]');
        const metaEl = node.querySelector('[data-file-item-meta]');
        const viewLink = node.querySelector('[data-file-view]');
        const removeBtn = node.querySelector('[data-file-remove]');

        if (nameEl) {
            nameEl.textContent = attachment.name;
        }
        if (metaEl) {
            metaEl.textContent = attachment.sizeLabel || formatFileSize(attachment.size) || attachment.type || '已選擇檔案';
        }
        if (viewLink) {
            if (hasOpenableAttachmentUrl(attachment.url)) {
                viewLink.href = attachment.url;
                viewLink.target = '_blank';
                viewLink.hidden = false;
            } else {
                viewLink.hidden = true;
            }
        }
        if (removeBtn) {
            removeBtn.addEventListener('click', () => {
                const next = readAttachmentsFromUpload(root).filter((_, itemIndex) => itemIndex !== index);
                setFileUploadValues(next, root);
            });
        }

        listUi.appendChild(node);
    });

    if (typeof app().refreshIcons === 'function') {
        app().refreshIcons(root);
    }
}

function setFileUploadValue(attachment, scope = document) {
    const root = getFileUploadRoot(scope);
    if (!root) {
        return;
    }

    if (isMultipleFileUpload(root)) {
        setFileUploadValues(attachment ? [attachment] : [], scope);
        return;
    }

    const dropzone = root.querySelector('[data-file-trigger]');
    const item = root.querySelector('[data-file-item]');
    const nameInput = root.querySelector('[data-file-name]');
    const sizeInput = root.querySelector('[data-file-size]');
    const typeInput = root.querySelector('[data-file-type]');
    const urlInput = root.querySelector('[data-file-url]');
    const nameEl = root.querySelector('[data-file-item-name]');
    const metaEl = root.querySelector('[data-file-item-meta]');
    const viewLink = root.querySelector('[data-file-view]');
    const fileInput = root.querySelector('[data-file-input]');

    if (!attachment || !attachment.name) {
        if (nameInput) nameInput.value = '';
        if (sizeInput) sizeInput.value = '';
        if (typeInput) typeInput.value = '';
        if (urlInput) urlInput.value = '';
        if (fileInput) fileInput.value = '';
        if (dropzone) dropzone.hidden = false;
        if (item) item.hidden = true;
        return;
    }

    if (nameInput) nameInput.value = attachment.name;
    if (sizeInput) sizeInput.value = String(attachment.size || '');
    if (typeInput) typeInput.value = attachment.type || '';
    if (urlInput) urlInput.value = hasOpenableAttachmentUrl(attachment.url) ? attachment.url : '';
    if (nameEl) nameEl.textContent = attachment.name;
    if (metaEl) {
        metaEl.textContent = attachment.sizeLabel || formatFileSize(attachment.size) || attachment.type || '已選擇檔案';
    }
    if (viewLink) {
        if (hasOpenableAttachmentUrl(attachment.url)) {
            viewLink.href = attachment.url;
            viewLink.target = '_blank';
            viewLink.hidden = false;
        } else {
            viewLink.hidden = true;
        }
    }
    if (dropzone) dropzone.hidden = true;
    if (item) item.hidden = false;

    if (typeof app().refreshIcons === 'function') {
        app().refreshIcons(root);
    }
}

function bindFileUpload(scope = document) {
    const root = getFileUploadRoot(scope);
    if (!root || root.dataset.bound === 'true') {
        return;
    }

    const fileInput = root.querySelector('[data-file-input]');
    const trigger = root.querySelector('[data-file-trigger]');
    const removeBtn = root.querySelector('[data-file-remove]');
    if (!fileInput || !trigger) {
        return;
    }

    root.dataset.bound = 'true';
    const maxBytes = 2 * 1024 * 1024;
    const multiple = isMultipleFileUpload(root);
    let applying = false;

    const toAttachment = async (file) => ({
        name: file.name,
        size: file.size,
        type: file.type || '',
        sizeLabel: formatFileSize(file.size),
        url: await readFileAsDataUrl(file),
    });

    const applyFiles = async (fileList) => {
        const files = Array.from(fileList || []).filter(Boolean);
        if (!files.length || applying) {
            return;
        }

        const oversized = files.find((file) => file.size > maxBytes);
        if (oversized) {
            showAppToast(`「${oversized.name}」超過 2MB，請重新選擇`, 'error');
            fileInput.value = '';
            return;
        }

        applying = true;
        try {
            if (!multiple) {
                setFileUploadValue(await toAttachment(files[0]), root);
                return;
            }

            const current = readAttachmentsFromUpload(root);
            const seen = new Set(current.map(attachmentFileKey));
            const next = [...current];

            for (const file of files) {
                const attachment = await toAttachment(file);
                const key = attachmentFileKey(attachment);
                if (seen.has(key)) {
                    continue;
                }
                seen.add(key);
                next.push(attachment);
            }

            setFileUploadValues(next, root);
        } catch (error) {
            console.warn(error);
            showAppToast('檔案讀取失敗，請再試一次', 'error');
            fileInput.value = '';
        } finally {
            applying = false;
        }
    };

    trigger.addEventListener('click', () => fileInput.click());

    fileInput.addEventListener('change', () => {
        applyFiles(fileInput.files);
    });

    ['dragenter', 'dragover'].forEach((type) => {
        trigger.addEventListener(type, (event) => {
            event.preventDefault();
            event.stopPropagation();
            trigger.classList.add('is-dragover');
        });
    });

    ['dragleave', 'drop'].forEach((type) => {
        trigger.addEventListener(type, (event) => {
            event.preventDefault();
            event.stopPropagation();
            trigger.classList.remove('is-dragover');
        });
    });

    trigger.addEventListener('drop', (event) => {
        applyFiles(event.dataTransfer?.files);
    });

    if (!multiple && removeBtn) {
        removeBtn.addEventListener('click', () => {
            setFileUploadValue(null, root);
        });
    }
}

function collectOpportunityFormData(form) {
    const data = {
        source: '',
        oem_sales: '',
        oem_sales_id: '',
        customer_relation: '',
        competitors: '',
        products: [],
        units: [],
        fields: {},
        attachment: null,
    };

    const sourceInput = form.querySelector('[data-source-input]:checked');
    data.source = sourceInput ? sourceInput.value : '';

    form.querySelectorAll('input[name], textarea[name]').forEach((field) => {
        const name = field.name;
        if (
            !name
            || name === 'source'
            || name === 'products[]'
            || name === 'units[]'
            || name === 'customer_relation'
            || name === 'attachment_name'
            || name === 'attachment_size'
            || name === 'attachment_type'
            || name === 'attachment_url'
            || name === 'attachments_json'
        ) {
            return;
        }

        if (field.classList.contains('is-readonly') || field.type === 'file') {
            return;
        }

        data.fields[name] = field.value;
        if (name === 'oem_sales') {
            data.oem_sales = field.value;
        }
        if (name === 'oem_sales_id') {
            data.oem_sales_id = String(field.value || '').trim();
        }
        if (name === 'competitors') {
            data.competitors = field.value;
        }
    });

    const oemSalesId = data.oem_sales_id || readSelectedOemSalesId(form);
    data.oem_sales_id = oemSalesId;
    data.fields.oem_sales_id = oemSalesId;
    if (oemSalesId) {
        const name = partnerNameById(oemSalesId);
        const email = partnerEmailById(oemSalesId);
        data.oem_sales = name || email || oemSalesId;
        data.fields.oem_sales = data.oem_sales;
    }

    const relation = form.querySelector('[name="customer_relation"]');
    data.customer_relation = relation ? relation.value : '';

    form.querySelectorAll('[data-product-row]').forEach((row) => {
        const product = row.querySelector('[name="products[]"]');
        const units = row.querySelector('[name="units[]"]');
        data.products.push(product ? product.value : '');
        data.units.push(units ? units.value : '50-300U');
    });

    data.attachment = readAttachmentFromUpload(form);

    return data;
}

function applyOpportunityFormData(form, payload) {
    if (!form || !payload) {
        return;
    }

    const data = payload.data || payload;

    if (data.source) {
        const sourceInput = form.querySelector(`[data-source-input][value="${CSS.escape(data.source)}"]`);
        if (sourceInput) {
            sourceInput.checked = true;
            sourceInput.dispatchEvent(new Event('change', { bubbles: true }));
        }
    }

    Object.entries(data.fields || {}).forEach(([name, value]) => {
        if (name === 'oem_sales' || name === 'oem_sales_id') {
            return;
        }
        const field = form.querySelector(`[name="${CSS.escape(name)}"]`);
        if (field && !field.classList.contains('is-readonly')) {
            field.value = value ?? '';
        }
    });

    const oemSalesId = String(
        data.oem_sales_id
        || data.fields?.oem_sales_id
        || '',
    ).trim();
    const oemSelect = form.querySelector('[data-opp-oem-sales-select]');
    if (oemSelect) {
        let resolvedId = oemSalesId;
        if (!resolvedId) {
            const legacyName = String(data.oem_sales || data.fields?.oem_sales || '').trim();
            if (legacyName) {
                const match = [...getPartnersById().values()].find((partner) => {
                    return String(partner.name || '').trim() === legacyName
                        || String(partner.email || '').trim() === legacyName;
                });
                resolvedId = match?.id || '';
            }
        }
        setFormSelectByValue(oemSelect, resolvedId);
    }

    const relationSelect = form.querySelector('[name="customer_relation"]')?.closest('[data-form-select]');
    if (relationSelect) {
        setFormSelectByValue(relationSelect, data.customer_relation || '');
    }

    const productRows = app().productRows;
    const productRowTemplate = app().productRowTemplate;
    if (productRows && productRowTemplate) {
        const products = Array.isArray(data.products) && data.products.length ? data.products : [''];
        const units = Array.isArray(data.units) ? data.units : [];

        if (typeof app().closeFormSelects === 'function') {
            app().closeFormSelects();
        }

        productRows.innerHTML = '';
        products.forEach((product, index) => {
            const fragment = productRowTemplate.content.cloneNode(true);
            const row = fragment.querySelector('[data-product-row]');
            productRows.appendChild(fragment);
            if (!row) {
                return;
            }

            if (typeof app().bindFormSelects === 'function') {
                app().bindFormSelects(row);
            }
            const productSelect = row.querySelector('[name="products[]"]')?.closest('[data-form-select]');
            const unitsSelect = row.querySelector('[name="units[]"]')?.closest('[data-form-select]');
            setFormSelectByValue(productSelect, product || '');
            setFormSelectByValue(unitsSelect, units[index] || '50-300U');
            if (typeof app().refreshIcons === 'function') {
                app().refreshIcons(row);
            }
        });

        syncOpportunityProductSelects(productRows);

        // 同步選項後再寫回已選值（停用項仍保留顯示）
        products.forEach((product, index) => {
            const row = productRows.querySelectorAll('[data-product-row]')[index];
            if (!row) {
                return;
            }
            const productSelect = row.querySelector('[name="products[]"]')?.closest('[data-form-select]');
            const unitsSelect = row.querySelector('[name="units[]"]')?.closest('[data-form-select]');
            setFormSelectByValue(productSelect, product || '');
            setFormSelectByValue(unitsSelect, units[index] || '50-300U');
        });

        if (typeof app().syncProductRowRemoveButtons === 'function') {
            app().syncProductRowRemoveButtons();
        }
    }

    setFileUploadValue(data.attachment || payload.attachment || null, form);
}

function isOpportunityFieldHidden(el) {
    if (!el) {
        return true;
    }

    if (el.closest('[data-create-review-edit], [data-create-review-result]')) {
        return true;
    }

    let node = el;
    while (node && node !== document.documentElement) {
        if (node.hasAttribute?.('hidden')) {
            return true;
        }

        if (node.nodeType === 1) {
            const style = window.getComputedStyle(node);
            if (style.display === 'none' || style.visibility === 'hidden') {
                return true;
            }
        }

        node = node.parentElement;
    }

    return false;
}

function opportunityFieldLabel(el) {
    const root = el.closest('.form-field')
        || el.closest('[data-product-row]')
        || el.closest('label')
        || el;
    const label = root.querySelector('.form-label');
    if (label) {
        return String(label.innerText || '').replace(/\*/g, '').replace(/\s+/g, ' ').trim();
    }
    if (el.closest('[data-product-row]')) {
        return '專案產品／U數';
    }
    return '';
}

function validateOpportunityForm(form) {
    const missing = [];
    form.querySelectorAll('.form-error').forEach((el) => el.classList.remove('form-error'));

    const addMissing = (el) => {
        const label = opportunityFieldLabel(el);
        if (label && !missing.includes(label)) {
            missing.push(label);
        }
    };

    form.querySelectorAll('input[required], textarea[required]').forEach((field) => {
        if (field.classList.contains('is-readonly') || field.type === 'hidden' || isOpportunityFieldHidden(field)) {
            return;
        }

        if (!String(field.value || '').trim()) {
            field.classList.add('form-error');
            addMissing(field);
        }
    });

    form.querySelectorAll('[data-form-select][data-required]').forEach((select) => {
        if (isOpportunityFieldHidden(select) || select.closest('[data-create-review-edit]')) {
            return;
        }

        const hidden = select.querySelector('[data-form-select-value]');
        const trigger = select.querySelector('[data-form-select-trigger]');
        if (hidden && !String(hidden.value || '').trim()) {
            if (trigger) {
                trigger.classList.add('form-error');
            }
            addMissing(select);
        }
    });

    form._opportunityMissing = missing;
    return missing.length === 0;
}

function focusFirstOpportunityError(form) {
    const firstError = [...form.querySelectorAll('.form-error')].find((el) => !isOpportunityFieldHidden(el));
    if (!firstError) {
        return;
    }

    firstError.scrollIntoView({ behavior: 'smooth', block: 'center' });
    if (typeof firstError.focus === 'function') {
        firstError.focus({ preventScroll: true });
    }
}

function draftListLabel(draft) {
    const customer = draft?.data?.fields?.customer_company;
    if (customer && String(customer).trim()) {
        return String(customer).trim();
    }

    return '（暫存）尚未填寫完整';
}

function formDataToRecord(formData, options = {}) {
    const meta = getListMeta();
    const partner = meta.partner || {};
    const actor = getPreviewActor();
    const fields = formData.fields || {};
    const products = (formData.products || []).filter(Boolean);
    const customer = String(fields.customer_company || '').trim() || '未命名客戶';
    const productLine = products.join('、') || '—';
    const id = options.id || createPendingOpportunityId();
    const status = options.status || 'reviewing';
    const bookingCode = options.booking_code !== undefined ? options.booking_code : '';

    return {
        id,
        status,
        statusLabel: getStatusLabel(status),
        title: `${customer} | 商機報備`,
        dealerName: partner.company || '經銷商',
        submittedAt: options.submittedAt || formatDateTime(),
        customer_company: customer,
        tax_id: fields.tax_id || '—',
        amount: options.amount || '-',
        amountValue: Number(options.amountValue || 0),
        close_date: fields.decision_date || fields.complete_date || '—',
        product_line: productLine,
        requirement: formData.competitors || `產品：${productLine}`,
        attachment: formData.attachment || options.attachment || null,
        booking_code: bookingCode,
        dealer: options.dealer || 'tw',
        protection: options.protection || '-',
        created_by: options.created_by || previewActorKey(actor),
        oem_sales_id: options.oem_sales_id !== undefined ? options.oem_sales_id : defaultOemSalesIdForActor(actor),
        review_chain: Array.isArray(options.review_chain)
            ? options.review_chain
            : resolveOemReviewChain(
                options.oem_sales_id !== undefined ? options.oem_sales_id : defaultOemSalesIdForActor(actor),
            ),
        review: options.review !== undefined ? options.review : null,
        reviews: Array.isArray(options.reviews) ? options.reviews : [],
        form: formData,
        local: true,
    };
}

function catalogFormFallback(record) {
    if (record?.form) {
        return {
            ...record.form,
            attachment: record.form.attachment || record.attachment || null,
        };
    }

    const productLine = record?.product_line ? String(record.product_line).split('、').map((s) => s.trim()).filter(Boolean) : [''];

    return {
        source: 'self',
        oem_sales: '',
        customer_relation: '',
        competitors: record?.requirement || '',
        products: productLine.length ? productLine : [''],
        units: productLine.map(() => '50-300U'),
        attachment: record?.attachment || null,
        fields: {
            oem_sales: '',
            customer_company: record?.customer_company || '',
            customer_address: '',
            contact_name: '',
            contact_title: '',
            contact_phone: '',
            contact_email: '',
            keyman_name: '',
            keyman_phone: '',
            keyman_email: '',
            poc_date: '',
            decision_date: record?.close_date ? String(record.close_date).replace(/\s+/g, '') : '',
            delivery_date: '',
            complete_date: '',
        },
    };
}

/* ---------- 列表更多選單 ---------- */

function closeRowMoreMenus(except) {
    document.querySelectorAll('[data-row-more].is-open').forEach((wrap) => {
        if (except && wrap === except) {
            return;
        }

        wrap.classList.remove('is-open');
        const trigger = wrap.querySelector('[data-row-more-trigger]');
        const menu = wrap._moreMenu || wrap.querySelector('[data-row-more-menu]');
        if (trigger) {
            trigger.setAttribute('aria-expanded', 'false');
        }
        if (menu) {
            menu.classList.remove('is-open');
            menu.hidden = true;
            menu.style.removeProperty('top');
            menu.style.removeProperty('left');
            menu.style.removeProperty('right');
            menu.style.removeProperty('width');
            menu.style.removeProperty('min-width');
            menu.style.removeProperty('position');
            if (menu._moreOwner) {
                menu._moreOwner.appendChild(menu);
            }
        }
    });
}

window.closeRowMoreMenusImpl = closeRowMoreMenus;

function positionRowMoreMenu(trigger, menu) {
    const rect = trigger.getBoundingClientRect();
    const gap = 6;
    const viewportWidth = document.documentElement.clientWidth;
    const viewportHeight = document.documentElement.clientHeight;

    menu.style.position = 'fixed';
    menu.style.width = 'max-content';
    menu.style.minWidth = '11rem';
    menu.style.left = 'auto';
    menu.style.right = `${Math.round(viewportWidth - rect.right)}px`;
    menu.style.top = '0px';

    const menuWidth = menu.getBoundingClientRect().width || 176;
    const menuHeight = menu.getBoundingClientRect().height || 160;
    let top = rect.bottom + gap;

    if (top + menuHeight > viewportHeight - 12) {
        top = Math.max(12, rect.top - menuHeight - gap);
    }

    if (rect.right - menuWidth < 12) {
        menu.style.right = 'auto';
        menu.style.left = '12px';
    }

    menu.style.top = `${Math.round(top)}px`;
}

function canCloseOpportunity() {
    return typeof app().roleCan === 'function' && app().roleCan('opportunity.close');
}

function canDeleteOpportunity() {
    return typeof app().roleCan === 'function' && app().roleCan('opportunity.delete');
}

function getRowMoreActions(row) {
    const record = row?.dataset?.oppId ? getOpportunityById(row.dataset.oppId) : null;
    const status = record ? getBaseOpportunityStatus(record) : (row?.dataset?.status || '');
    const canCreate = typeof app().roleCan === 'function' ? app().roleCan('opportunity.create') : false;
    const canActions = typeof app().roleCan === 'function' ? app().roleCan('opportunity.actions') : false;
    // 續期／取消：有建立權限的一般使用者也可；結案／刪除：僅總管理者可見
    const canManageOwn = canCreate || canActions;
    const canClose = canCloseOpportunity();
    const canDelete = canDeleteOpportunity();

    const actions = [
        {
            action: 'renew',
            label: '申請續期',
            icon: 'refresh-cw',
            enabled: canSubmitRenewalApplication(record),
        },
    ];

    if (canClose) {
        actions.push({
            action: 'close',
            label: '結案',
            icon: 'circle-check',
            enabled: status === 'expired',
        });
    }

    actions.push({
        action: 'cancel',
        label: '取消商機',
        icon: 'ban',
        danger: true,
        enabled: ['approved', 'expiring', 'reviewing', 'rejected'].includes(status)
            && !isPendingRenewal(record)
            && canManageOwn,
    });

    // 單一「刪除」入口：暫存＝建立者可刪；正式商機＝僅總管可刪整筆
    const isDraftRow = status === 'draft';
    const canDeleteThis = isDraftRow ? canCreate : canDelete;
    if (canDeleteThis && (isDraftRow || Boolean(row?.dataset?.oppId))) {
        actions.push({
            action: 'delete',
            label: '刪除',
            icon: 'trash-2',
            danger: true,
            enabled: true,
        });
    }

    return actions;
}

function buildRowMoreMenuHtml(row) {
    return getRowMoreActions(row).map((item) => {
        const disabled = !item.enabled;
        return `
        <button
            type="button"
            class="row-more-item ${item.danger && !disabled ? 'is-danger' : ''}${disabled ? ' is-disabled' : ''}"
            role="menuitem"
            data-row-more-action="${item.action}"
            ${disabled ? 'disabled aria-disabled="true"' : ''}
        >
            <i data-lucide="${item.icon}" class="w-3.5 h-3.5 shrink-0"></i>
            <span>${item.label}</span>
        </button>
    `;
    }).join('');
}

async function handleRowMoreAction(row, action) {
    const id = row.dataset.oppId;
    const meta = getListMeta();
    const reviewUrl = meta.reviewUrl || '/opportunities/review/';
    const createUrl = meta.createUrl || '/opportunities/create/';

    if (action === 'view' || action === 'review') {
        window.location.href = `${reviewUrl}?id=${encodeURIComponent(id)}`;
        return;
    }

    if (action === 'edit-draft') {
        window.location.href = `${createUrl}?draft=${encodeURIComponent(id)}`;
        return;
    }

    if (action === 'resubmit') {
        const record = getOpportunityById(id);
        if (!canResubmitOpportunity(record)) {
            showAppToast('僅報備者與承接業務可修改／再次送出', 'error');
            return;
        }
        if (isRejectedRenewal(record)) {
            window.location.href = renewalPageUrl(id, meta);
            return;
        }
        window.location.href = `${createUrl}?id=${encodeURIComponent(id)}`;
        return;
    }

    if (action === 'delete') {
        const isDraftRow = row.dataset.status === 'draft';

        if (isDraftRow) {
            // 暫存：只刪暫存檔，不影響任何正式商機
            const ok = await showAppConfirm({
                title: '刪除暫存',
                message: `確定刪除暫存 ${id}？僅刪除這份暫存草稿，此操作無法復原。`,
                confirmLabel: '刪除',
                cancelLabel: '取消',
                danger: true,
            });
            if (!ok) {
                return;
            }
            removeOpportunityDraft(id);
            row.remove();
            if (typeof app().applyOpportunityFilters === 'function') {
                app().applyOpportunityFilters();
            }
            showAppToast('已刪除暫存', 'success');
            return;
        }

        // 正式商機：整筆刪除（含審核紀錄、編號、續期資料）
        if (!canDeleteOpportunity()) {
            showAppToast('僅總管理者可刪除商機', 'error');
            return;
        }
        const current = getOpportunityById(id);
        const label = current
            ? (opportunityDisplayId(current) !== '—' ? opportunityDisplayId(current) : (current.customer_company || id))
            : (getRowCustomerName(row) || id);
        const ok = await showAppConfirm({
            title: '刪除商機',
            message: `確定刪除整筆商機「${label}」？包含審核紀錄、編號與續期資料，此操作無法復原。`,
            confirmLabel: '刪除',
            cancelLabel: '取消',
            danger: true,
        });
        if (!ok) {
            return;
        }
        removeOpportunityRecord(id);
        row.remove();
        syncOpportunityListUi();
        if (typeof app().applyOpportunityFilters === 'function') {
            app().applyOpportunityFilters();
        }
        showAppToast('已刪除商機', 'success');
        return;
    }

    if (action === 'renew') {
        const record = getOpportunityById(id);
        if (!canSubmitRenewalApplication(record)) {
            showAppToast('僅報備者與承接業務可申請續期', 'error');
            return;
        }
        const renewUrl = meta.renewUrl || '/opportunities/renew/';
        window.location.href = `${renewUrl}?id=${encodeURIComponent(id)}`;
        return;
    }

    if (action === 'close') {
        const canClose = canCloseOpportunity();
        if (!canClose || row.dataset.status !== 'expired') {
            showAppToast('僅總管理者可對已到期商機結案', 'error');
            return;
        }
        const ok = await showAppConfirm({
            title: '結案確認',
            message: `確定將商機 ${id} 結案？結案後將不再保留保護到期日。`,
            confirmLabel: '確認結案',
            cancelLabel: '取消',
        });
        if (!ok) {
            return;
        }
        const record = getOpportunityById(id) || {
            id,
            customer_company: getRowCustomerName(row) || id,
            amount: '-',
            amountValue: Number(row.dataset.amount || 0),
            dealer: row.dataset.dealer || 'tw',
        };
        upsertOpportunity({
            ...record,
            status: 'completed',
            statusLabel: getStatusLabel('completed'),
            protection: '-',
        });
        syncOpportunityListUi();
        showAppToast('已結案，不再保留保護到期日', 'success');
        return;
    }

    if (action === 'cancel') {
        const ok = await showAppConfirm({
            title: '取消商機',
            message: `確定取消商機 ${id}？`,
            confirmLabel: '確認取消',
            cancelLabel: '返回',
            danger: true,
        });
        if (!ok) {
            return;
        }
        const record = getOpportunityById(id) || {
            id,
            customer_company: getRowCustomerName(row) || id,
            amount: '-',
            amountValue: Number(row.dataset.amount || 0),
            dealer: row.dataset.dealer || 'tw',
        };
        upsertOpportunity({
            ...record,
            status: 'cancelled',
            statusLabel: getStatusLabel('cancelled'),
        });
        syncOpportunityListUi();
        showAppToast('商機已取消', 'success');
    }
}

function bindRowMore(wrap) {
    if (!wrap || wrap.dataset.bound === 'true') {
        return;
    }

    const trigger = wrap.querySelector('[data-row-more-trigger]');
    const menu = wrap.querySelector('[data-row-more-menu]');
    if (!trigger || !menu) {
        return;
    }

    wrap.dataset.bound = 'true';
    menu._moreOwner = wrap;
    wrap._moreMenu = menu;

    trigger.addEventListener('click', (event) => {
        event.preventDefault();
        event.stopPropagation();

        const willOpen = !wrap.classList.contains('is-open');
        closeRowMoreMenus();
        if (typeof app().closeStatusSelects === 'function') {
            app().closeStatusSelects();
        }
        if (typeof app().closeFilterDropdown === 'function') {
            app().closeFilterDropdown();
        }
        if (typeof app().closeFormSelects === 'function') {
            app().closeFormSelects();
        }

        if (!willOpen) {
            return;
        }

        const row = wrap.closest('[data-opp-row]');
        menu.innerHTML = buildRowMoreMenuHtml(row);
        document.body.appendChild(menu);
        menu.hidden = false;
        menu.classList.add('is-open');
        wrap.classList.add('is-open');
        trigger.setAttribute('aria-expanded', 'true');
        if (typeof app().refreshIcons === 'function') {
            app().refreshIcons(menu);
        }
        positionRowMoreMenu(trigger, menu);
    });

    menu.addEventListener('click', (event) => {
        event.stopPropagation();
        const button = event.target.closest('[data-row-more-action]');
        if (!button || button.disabled || button.getAttribute('aria-disabled') === 'true') {
            return;
        }

        const row = wrap.closest('[data-opp-row]');
        closeRowMoreMenus();
        if (row) {
            handleRowMoreAction(row, button.dataset.rowMoreAction);
        }
    });
}

function bindAllRowMoreMenus(scope = document) {
    scope.querySelectorAll('[data-row-more]').forEach(bindRowMore);
}

function updateRowActions(row) {
    const id = row.dataset.oppId;
    const record = getOpportunityById(id);
    const status = record ? getBaseOpportunityStatus(record) : row.dataset.status;
    const displayStatus = record ? getDisplayStatus(record) : status;
    const meta = getListMeta();
    const actions = row.querySelector('[data-opp-actions]');
    if (!actions || !id) {
        return;
    }

    const canCreate = typeof app().roleCan === 'function' && app().roleCan('opportunity.create');
    const canReview = typeof app().roleCan === 'function' && app().roleCan('opportunity.review');
    const reviewUrl = `${meta.reviewUrl || '/opportunities/review/'}?id=${encodeURIComponent(id)}`;
    const createUrl = `${meta.createUrl || '/opportunities/create/'}`;
    const more = actions.querySelector('[data-row-more]');

    actions.classList.add('justify-end');

    // remove legacy buttons
    actions.querySelectorAll('[data-opp-primary-action], [data-opp-review-action]').forEach((el) => el.remove());

    let editBtn = actions.querySelector('[data-opp-edit-action]');
    if (!editBtn) {
        editBtn = document.createElement('a');
        editBtn.className = 'icon-action';
        editBtn.setAttribute('data-opp-edit-action', '');
        editBtn.innerHTML = '<i data-lucide="square-pen" class="w-4 h-4"></i>';
        actions.insertBefore(editBtn, more || null);
    }

    if (status === 'draft') {
        editBtn.href = `${createUrl}?draft=${encodeURIComponent(id)}`;
        editBtn.setAttribute('data-requires', 'opportunity.create');
        editBtn.setAttribute('aria-label', `繼續編輯 ${id}`);
        editBtn.title = '繼續編輯暫存檔';
        editBtn.hidden = !canCreate;
        editBtn.classList.toggle('is-role-hidden', !canCreate);
    } else if (isRejectedRenewal(record)) {
        // 續期退回：有補件權限者進續期頁；其他人先進內容頁檢視
        if (canResubmitOpportunity(record)) {
            editBtn.href = renewalPageUrl(id, meta);
            editBtn.removeAttribute('data-requires');
            editBtn.setAttribute('aria-label', `續期補件 ${id}`);
            editBtn.title = '續期補件';
            editBtn.hidden = false;
            editBtn.classList.remove('is-role-hidden');
        } else {
            editBtn.href = reviewUrl;
            editBtn.removeAttribute('data-requires');
            editBtn.setAttribute('aria-label', `檢視 ${id}`);
            editBtn.title = '檢視商機／續期補件';
            editBtn.hidden = false;
            editBtn.classList.remove('is-role-hidden');
        }
    } else if (isResubmittableStatus(status) && canResubmitOpportunity(record)) {
        editBtn.href = `${createUrl}?id=${encodeURIComponent(id)}`;
        editBtn.removeAttribute('data-requires');
        editBtn.setAttribute('aria-label', `補件編輯 ${id}`);
        editBtn.title = '補件編輯';
        editBtn.hidden = false;
        editBtn.classList.remove('is-role-hidden');
    } else if (isResubmittableStatus(status)) {
        editBtn.href = reviewUrl;
        editBtn.removeAttribute('data-requires');
        editBtn.setAttribute('aria-label', `檢視 ${id}`);
        editBtn.title = '檢視商機';
        editBtn.hidden = false;
        editBtn.classList.remove('is-role-hidden');
    } else {
        editBtn.href = reviewUrl;
        editBtn.removeAttribute('data-requires');
        editBtn.setAttribute('aria-label', `編輯 ${id}`);
        editBtn.title = isPendingRenewal(record) && canReview
            ? '檢視／審核續期'
            : (status === 'reviewing' && canReview ? '檢視／審核商機' : '編輯商機');
        editBtn.hidden = false;
        editBtn.classList.remove('is-role-hidden');
    }

    editBtn.innerHTML = '<i data-lucide="square-pen" class="w-4 h-4"></i>';

    if (editBtn && more) {
        actions.insertBefore(editBtn, more);
    }

    if (typeof app().refreshIcons === 'function') {
        app().refreshIcons(actions);
    }
}

function updateRowPrimaryAction(row) {
    updateRowActions(row);
}

function setRowStatusUi(row, status, label) {
    row.dataset.status = status;
    const pill = row.querySelector('[data-opp-status]');
    if (pill) {
        pill.className = `status-pill status-${status}`;
        // 以 status 對應文案為準，避免 store 裡殘留舊的 statusLabel
        pill.textContent = getStatusLabel(status) || label || status;
    }
    updateRowPrimaryAction(row);
}

function persistOpportunityRowStatus(row, status, label) {
    const id = row.dataset.oppId;
    if (!id || status === 'draft') {
        return;
    }

    const existing = getOpportunityById(id) || {
        id,
        customer_company: getRowCustomerName(row) || id,
        amount: '-',
        amountValue: Number(row.dataset.amount || 0),
        dealer: row.dataset.dealer || 'tw',
        protection: row.querySelector('[data-opp-protection]')?.textContent?.trim() || '-',
    };
    const protection = protectionForStatus(status, existing.protection);

    upsertOpportunity({
        ...existing,
        status,
        statusLabel: label || getStatusLabel(status),
        protection,
    });

    const protectionEl = row.querySelector('[data-opp-protection]');
    if (protectionEl) {
        protectionEl.textContent = protection;
    }

    row.dataset.status = status;
    updateRowPrimaryAction(row);
}

window.persistOpportunityRowStatus = persistOpportunityRowStatus;

function ensureRowMoreShell(row) {
    const actions = row.querySelector('[data-opp-actions]');
    if (!actions) {
        return;
    }

    if (!actions.querySelector('[data-row-more]')) {
        const wrap = document.createElement('div');
        wrap.className = 'row-more';
        wrap.setAttribute('data-row-more', '');
        wrap.innerHTML = `
            <button type="button" class="icon-action" data-row-more-trigger aria-haspopup="menu" aria-expanded="false" aria-label="更多">
                <i data-lucide="more-vertical" class="w-4 h-4"></i>
            </button>
            <div class="row-more-menu" data-row-more-menu hidden role="menu"></div>
        `;
        actions.appendChild(wrap);
    }

    bindRowMore(actions.querySelector('[data-row-more]'));
}

function buildOpportunityListRow(record) {
    const meta = getListMeta();
    const status = getDisplayStatus(record) || record.status || 'reviewing';
    const label = getStatusLabel(status);
    const row = document.createElement('div');
    row.className = 'list-row opp-list-cols py-2';
    row.dataset.oppRow = '';
    row.dataset.oppId = record.id;
    row.dataset.dealer = record.dealer || 'tw';
    row.dataset.amount = String(record.amountValue || 0);
    row.dataset.status = status;
    row.dataset.search = opportunitySearchText(record.id, record.customer_company, record.dealer, opportunitySalesName(record), opportunityReporterLabel(record));
    row.dataset.createdBy = record.created_by || '';
    row.dataset.oemSalesId = record.oem_sales_id || '';
    row.dataset.localRecord = 'true';
    setRowQueryMeta(row, record);

    const reviewUrl = `${meta.reviewUrl || '/opportunities/review/'}?id=${encodeURIComponent(record.id)}`;

    row.innerHTML = `
        <div class="min-w-0 whitespace-nowrap text-eb2 text-gray5" data-opp-created>—</div>
        <div class="min-w-0 truncate text-cb3 text-gray5" data-opp-customer></div>
        <div class="min-w-0" data-opp-reporter>
            <p class="truncate text-cb3 text-gray5" data-opp-reporter-name>—</p>
            <p class="truncate text-[12px] font-medium tracking-[0.04em] text-gray3" data-opp-reporter-identity hidden></p>
        </div>
        <div class="min-w-0 truncate text-cb3 text-gray5" data-opp-sales>—</div>
        <div class="min-w-0">
            <span class="status-pill" data-opp-status></span>
        </div>
        <div class="min-w-0 truncate text-eb2 text-gray5 uppercase" data-opp-id-cell>${opportunityDisplayId(record)}</div>
        <div class="min-w-0 whitespace-nowrap text-eb2 text-gray5 uppercase" data-opp-protection>${protectionForStatus(getBaseOpportunityStatus(record), record.protection)}</div>
        <div class="min-w-0 inline-flex items-center justify-end gap-1" data-opp-actions>
            <a href="${reviewUrl}" class="icon-action" data-opp-edit-action aria-label="編輯 ${record.id}" title="編輯商機">
                <i data-lucide="square-pen" class="w-4 h-4"></i>
            </a>
            <div class="row-more" data-row-more>
                <button type="button" class="icon-action" data-row-more-trigger aria-haspopup="menu" aria-expanded="false" aria-label="更多 ${record.id}">
                    <i data-lucide="more-vertical" class="w-4 h-4"></i>
                </button>
                <div class="row-more-menu" data-row-more-menu hidden role="menu"></div>
            </div>
        </div>
    `;

    const customerEl = row.querySelector('[data-opp-customer]');
    if (customerEl) {
        customerEl.textContent = record.customer_company || record.id;
    }
    setRowSalesUi(row, record);
    setRowReporterUi(row, record);
    setRowCreatedUi(row, record);
    setRowStatusUi(row, status, label);

    return row;
}

function buildDraftOpportunityRow(draft) {
    const meta = getListMeta();
    const createUrl = `${meta.createUrl || '/opportunities/create/'}?draft=${encodeURIComponent(draft.id)}`;
    const label = draftListLabel(draft);
    const row = document.createElement('div');
    row.className = 'list-row opp-list-cols py-2';
    row.dataset.oppRow = '';
    row.dataset.oppId = draft.id;
    row.dataset.dealer = draft.dealer || 'tw';
    row.dataset.amount = '0';
    row.dataset.status = 'draft';
    row.dataset.search = opportunitySearchText(draft.id, label, draft.dealer || 'tw', opportunitySalesName(draft), opportunityReporterLabel(draft));
    row.dataset.createdBy = draft.created_by || '';
    row.dataset.oemSalesId = draft.oem_sales_id || '';
    row.dataset.localDraft = 'true';
    setRowQueryMeta(row, draft);

    row.innerHTML = `
        <div class="min-w-0 whitespace-nowrap text-eb2 text-gray5" data-opp-created>—</div>
        <div class="min-w-0 truncate text-cb3 text-gray5" data-opp-customer></div>
        <div class="min-w-0" data-opp-reporter>
            <p class="truncate text-cb3 text-gray5" data-opp-reporter-name>—</p>
            <p class="truncate text-[12px] font-medium tracking-[0.04em] text-gray3" data-opp-reporter-identity hidden></p>
        </div>
        <div class="min-w-0 truncate text-cb3 text-gray5" data-opp-sales>—</div>
        <div class="min-w-0">
            <span class="status-pill status-draft" data-opp-status>暫存</span>
        </div>
        <div class="min-w-0 truncate text-eb2 text-gray5 uppercase" data-opp-id-cell>${draft.id}</div>
        <div class="min-w-0 whitespace-nowrap text-eb2 text-gray5 uppercase" data-opp-protection>-</div>
        <div class="min-w-0 inline-flex items-center justify-end gap-1" data-opp-actions>
            <a href="${createUrl}" class="icon-action" data-requires="opportunity.create" data-opp-edit-action aria-label="繼續編輯 ${draft.id}" title="繼續編輯暫存檔">
                <i data-lucide="square-pen" class="w-4 h-4"></i>
            </a>
            <div class="row-more" data-row-more>
                <button type="button" class="icon-action" data-row-more-trigger aria-haspopup="menu" aria-expanded="false" aria-label="更多 ${draft.id}">
                    <i data-lucide="more-vertical" class="w-4 h-4"></i>
                </button>
                <div class="row-more-menu" data-row-more-menu hidden role="menu"></div>
            </div>
        </div>
    `;

    const customerEl = row.querySelector('[data-opp-customer]');
    if (customerEl) {
        customerEl.textContent = label;
    }
    setRowSalesUi(row, draft);
    setRowReporterUi(row, draft);
    setRowCreatedUi(row, draft);
    return row;
}

function syncOpportunityListUi() {
    const list = document.querySelector('[data-opp-row]')?.parentElement;
    if (!list) {
        return;
    }

    const drafts = readOpportunityDrafts();
    const store = readOpportunityStore();
    const seed = getSeedCatalog();

    list.querySelectorAll('[data-opp-row]').forEach((row) => {
        if (!row.dataset.oppId) {
            const idCell = row.querySelector('[data-opp-id-cell]') || row.children[5];
            if (idCell) {
                row.dataset.oppId = idCell.textContent.trim();
            }
        }

        const id = row.dataset.oppId;
        if (!id) {
            return;
        }

        if (isOpportunityDeleted(id)) {
            row.hidden = true;
            row.dataset.filterHide = '1';
            return;
        }
        let record = store[id] || seed[id];
        if (record?.status === '__replaced__' || record?.replacedBy) {
            row.hidden = true;
            row.dataset.filterHide = '1';
            return;
        }
        if (record && row.dataset.status !== 'draft') {
            // 舊送出資料可能誤用 N…；審核中改為 T… 並清 booking_code
            if (record.status === 'reviewing' && record.local !== false) {
                const normalized = normalizeReviewingIdentity(record);
                if (normalized && normalized.id !== id) {
                    row.dataset.oppId = normalized.id;
                }
                record = normalized || record;
            }
            row.hidden = false;
            delete row.dataset.filterHide;
            const rowId = row.dataset.oppId || id;
            const customerEl = row.querySelector('[data-opp-customer]');
            if (customerEl && record.customer_company) {
                customerEl.textContent = record.customer_company;
            }
            row.dataset.amount = String(record.amountValue || 0);
            setRowDealerUi(row, record.dealer || row.dataset.dealer || 'tw');
            setRowReporterUi(row, record);
            row.dataset.search = opportunitySearchText(rowId, record.customer_company, row.dataset.dealer, opportunitySalesName(record), opportunityReporterLabel(record));
            const protection = row.querySelector('[data-opp-protection]');
            if (protection) {
                protection.textContent = protectionForStatus(getBaseOpportunityStatus(record), record.protection);
            }
            const idCell = row.querySelector('[data-opp-id-cell]');
            if (idCell) {
                idCell.textContent = opportunityDisplayId(record);
            }
            const displayStatus = getDisplayStatus(record);
            setRowStatusUi(row, displayStatus, getStatusLabel(displayStatus));
            setRowSalesUi(row, record);
            setRowCreatedUi(row, record, seed[id] || seed[rowId]);
            setRowQueryMeta(row, record, seed[id] || seed[rowId]);
        }

        if (row.dataset.status === 'draft' && drafts[id]) {
            const customerEl = row.querySelector('[data-opp-customer]');
            const label = draftListLabel(drafts[id]);
            if (customerEl) {
                customerEl.textContent = label;
            }
            row.dataset.search = opportunitySearchText(id, label, row.dataset.dealer || 'tw', opportunitySalesName(drafts[id]), opportunityReporterLabel(drafts[id]));
            setRowSalesUi(row, drafts[id]);
            setRowReporterUi(row, drafts[id]);
            setRowCreatedUi(row, drafts[id]);
            setRowQueryMeta(row, drafts[id]);
        }

        ensureRowMoreShell(row);
        updateRowPrimaryAction(row);
    });

    Object.keys(drafts).forEach((id) => {
        if (list.querySelector(`[data-opp-row][data-opp-id="${CSS.escape(id)}"]`)) {
            return;
        }
        const empty = list.querySelector('[data-filter-empty]');
        const row = buildDraftOpportunityRow(drafts[id]);
        if (empty) {
            list.insertBefore(row, empty);
        } else {
            list.prepend(row);
        }
        ensureRowMoreShell(row);
        updateRowPrimaryAction(row);
        if (typeof app().refreshIcons === 'function') {
            app().refreshIcons(row);
        }
    });

    Object.keys(store).forEach((id) => {
        if (list.querySelector(`[data-opp-row][data-opp-id="${CSS.escape(id)}"]`)) {
            return;
        }
        if (
            isOpportunityDeleted(id)
            || store[id].status === 'draft'
            || store[id].status === '__replaced__'
            || store[id].replacedBy
        ) {
            return;
        }
        const empty = list.querySelector('[data-filter-empty]');
        const row = buildOpportunityListRow(store[id]);
        if (empty) {
            list.insertBefore(row, empty);
        } else {
            list.prepend(row);
        }
        ensureRowMoreShell(row);
        updateRowPrimaryAction(row);
        if (typeof app().refreshIcons === 'function') {
            app().refreshIcons(row);
        }
    });

    syncSalesFilterOptionsFromPartners();
    sortOpportunityListRows(list);
    bindAllRowMoreMenus(list);
    bindOpportunityExport();
    syncOpportunityVisibility();
    syncOpportunityStats();

    if (typeof app().applyPreviewRole === 'function') {
        // only re-apply capability visibility without recursion loops
        document.querySelectorAll('[data-requires]').forEach((element) => {
            const allowed = app().roleCan(element.dataset.requires);
            element.hidden = !allowed;
            element.classList.toggle('is-role-hidden', !allowed);
        });
    }

    if (typeof app().applyOpportunityFilters === 'function') {
        app().applyOpportunityFilters();
    }
}

window.syncOpportunityListUi = syncOpportunityListUi;

/* ---------- 審核頁 ---------- */

function setReviewField(name, value) {
    const field = document.querySelector(`[data-review-field="${name}"]`);
    if (!field) {
        return;
    }
    field.value = value && String(value).trim() !== '' ? value : '—';
}

function renderReviewProductRows(formData) {
    const host = document.querySelector('[data-review-product-rows]');
    if (!host) {
        return;
    }

    const products = Array.isArray(formData?.products) && formData.products.length
        ? formData.products
        : ['—'];
    const units = Array.isArray(formData?.units) ? formData.units : [];

    host.innerHTML = products.map((product, index) => `
        <div class="self-stretch flex flex-col md:flex-row md:items-center gap-3" data-review-product-row>
            <input type="text" class="form-input w-full min-w-0 md:flex-1 is-readonly" data-review-product value="${String(product || '—').replace(/"/g, '&quot;')}" readonly tabindex="-1">
            <input type="text" class="form-input w-full md:w-48 shrink-0 is-readonly" data-review-units value="${String(units[index] || '—').replace(/"/g, '&quot;')}" readonly tabindex="-1">
        </div>
    `).join('');
}

function renderReviewPage(record) {
    const page = document.querySelector('[data-review-page]');
    if (!page || !record) {
        return;
    }

    const setText = (selector, value) => {
        const el = page.querySelector(selector) || document.querySelector(selector);
        if (el) {
            el.textContent = value ?? '—';
        }
    };

    const formData = catalogFormFallback(record);
    const fields = formData.fields || {};
    const sourceLabels = parseJsonScript('opportunity-source-labels', {
        self: '自行開發',
        oem: '原廠派發',
    });
    const relationLabels = parseJsonScript('opportunity-relation-labels', {
        first: '第一次接洽',
        repeat: '多次接洽(未成交)',
        other: '其他',
    });

    // 審核中尚無正式 Booking code：標題編號顯示 —（與總表一致）；追蹤號仍用 record.id 做連結
    const displayCode = opportunityDisplayId(record);
    setText('[data-review-id]', displayCode);
    setText('[data-review-id-crumb]', displayCode);
    setText('[data-review-title]', fields.customer_company || record.customer_company || record.title || displayCode);

    const pill = page.querySelector('[data-review-status-pill]');
    if (pill) {
        const displayStatus = getDisplayStatus(record);
        pill.className = `status-pill status-${displayStatus}`;
        pill.textContent = getStatusLabel(displayStatus) || record.statusLabel || displayStatus;
    }

    const renewalBlock = page.querySelector('[data-review-renewal]');
    if (renewalBlock) {
        const renewal = record.renewal;
        renewalBlock.hidden = !renewal;
        if (renewal) {
            setText('[data-review-renewal-days]', `${renewal.days || RENEWAL_DAYS} 天`);
            setText('[data-review-renewal-old]', renewal.oldProtection || record.protection || '—');
            setText('[data-review-renewal-new]', renewal.newProtection || '—');
            setText('[data-review-renewal-reason]', renewal.reason || '—');
            renderAttachmentLinks(
                page.querySelector('[data-review-renewal-file]'),
                renewal.attachments || renewal.attachment,
                '未上傳',
            );
        }

        const renewalEdit = renewalBlock.querySelector('[data-review-renewal-edit]');
        if (renewalEdit) {
            const canResubmitRenewal = canResubmitOpportunity(record);
            renewalEdit.hidden = !canResubmitRenewal;
            if (canResubmitRenewal) {
                renewalEdit.href = `${page.dataset.renewUrl || '/opportunities/renew/'}?id=${encodeURIComponent(record.id)}`;
            }
        }
    }

    const crumbKind = document.querySelector('[data-review-crumb-kind]');
    if (crumbKind) {
        crumbKind.textContent = isRenewalReview(record) ? '續期審核' : '商機審核';
    }

    const asideTitle = page.querySelector('[data-review-aside-title]');
    if (asideTitle) {
        asideTitle.textContent = isPendingRenewal(record) ? '續期審核處理' : '審核處理';
    }

    setReviewField('source', sourceLabels[formData.source] || formData.source || '—');
    setReviewField('oem_sales', (() => {
        const assigned = opportunitySalesName(record);
        if (assigned && assigned !== UNASSIGNED_SALES_LABEL) {
            return assigned;
        }
        return opportunityRequestedSalesName(record) || assigned || '—';
    })());
    setReviewField('reporter_dealer', opportunityReporterCompanyLine(record));
    setReviewField('reporter_phone', opportunityReporterPhoneValue(record));
    setReviewField('customer_company', fields.customer_company || record.customer_company || '—');
    setReviewField('customer_address', fields.customer_address || '—');
    setReviewField('contact_name', fields.contact_name || '—');
    setReviewField('contact_title', fields.contact_title || '—');
    setReviewField('contact_phone', fields.contact_phone || '—');
    setReviewField('contact_email', fields.contact_email || '—');
    setReviewField(
        'customer_relation',
        relationLabels[formData.customer_relation] || formData.customer_relation || '—'
    );
    setReviewField('keyman_name', fields.keyman_name || '—');
    setReviewField('keyman_phone', fields.keyman_phone || '—');
    setReviewField('keyman_email', fields.keyman_email || '—');
    setReviewField('poc_date', fields.poc_date || '—');
    setReviewField('decision_date', fields.decision_date || '—');
    setReviewField('delivery_date', fields.delivery_date || '—');
    setReviewField('complete_date', fields.complete_date || '—');
    setReviewField('competitors', formData.competitors || '');

    renderReviewProductRows(formData);

    const attachment = formData.attachment || record.attachment || null;
    const attachmentWrap = page.querySelector('[data-review-attachment]');
    const attachmentEmpty = page.querySelector('[data-review-attachment-empty]');
    const attachmentName = page.querySelector('[data-review-attachment-name]');
    const attachmentMeta = page.querySelector('[data-review-attachment-meta]');
    const attachmentLink = page.querySelector('[data-review-attachment-link]');
    if (attachment && attachment.name) {
        if (attachmentWrap) {
            attachmentWrap.hidden = false;
        }
        if (attachmentEmpty) {
            attachmentEmpty.hidden = true;
        }
        if (attachmentName) {
            attachmentName.textContent = attachment.name;
        }
        if (attachmentMeta) {
            attachmentMeta.textContent = attachment.sizeLabel || formatFileSize(attachment.size) || attachment.type || '已上傳檔案';
        }
        if (attachmentLink) {
            if (hasOpenableAttachmentUrl(attachment.url)) {
                attachmentLink.href = attachment.url;
                attachmentLink.target = '_blank';
                attachmentLink.rel = 'noopener noreferrer';
            } else {
                attachmentLink.href = '#';
                attachmentLink.removeAttribute('target');
            }
        }
    } else {
        if (attachmentWrap) {
            attachmentWrap.hidden = true;
        }
        if (attachmentEmpty) {
            attachmentEmpty.hidden = false;
        }
    }

    const form = page.querySelector('[data-review-form]');
    const hint = page.querySelector('[data-review-hint]');
    const summary = page.querySelector('[data-review-summary]');
    const actions = page.querySelector('[data-review-actions]');
    const resubmitLink = page.querySelector('[data-review-resubmit-link]');
    const editBtn = page.querySelector('[data-review-edit-btn]');
    const cancelEditBtn = page.querySelector('[data-review-cancel-edit]');
    const cancelLink = page.querySelector('[data-review-cancel]');
    const actor = getPreviewActor();
    const canReview = canReviewOpportunity(record, actor);
    const myId = String(actor.partnerId || '').trim();
    const pendingRenewal = isPendingRenewal(record);
    const myEntry = pendingRenewal
        ? findRenewalReviewEntryForMember(record, myId)
        : findReviewEntryForMember(record, myId);
    const isReviewing = isInReviewQueue(record);
    const displayStatus = getDisplayStatus(record);
    const renewalReview = record.renewal?.review || null;
    const chainComplete = pendingRenewal
        ? allChainMembersReviewedRenewal(record)
        : allChainMembersReviewed(record);
    const hasReview = isRejectedRenewal(record)
        ? Boolean(renewalReview || record.review)
        : (chainComplete || Boolean(record.review) || (Array.isArray(record.reviews) && record.reviews.length > 0));

    if (isRejectedRenewal(record)) {
        delete page.dataset.reviewEditing;
    }

    // 商機審核中：鏈上成員可同時送出／更新自己的意見；總管可看不可裁
    const showForm = canReview && isReviewing && !isRejectedRenewal(record);
    const showSummary = true;
    const dash = (value) => {
        const text = value == null ? '' : String(value).trim();
        return text === '' ? '-' : text;
    };

    if (form) {
        form.hidden = false;
    }

    if (summary) {
        summary.hidden = !showSummary;
    }

    const entriesHost = page.querySelector('[data-review-done-entries]')
        || summary?.querySelector('[data-review-done-entries]');
    if (isReviewing) {
        const chain = getOpportunityReviewChain(record);
        const doneCount = chain.filter((member) => {
            const entry = pendingRenewal
                ? findRenewalReviewEntryForMember(record, member.partner_id)
                : findReviewEntryForMember(record, member.partner_id);
            return Boolean(entry && (entry.result || entry.status || entry.renewalStatus));
        }).length;
        const prefix = pendingRenewal ? '續期審核中' : '審核中';
        setText(
            '[data-review-summary-title]',
            chain.length ? `${prefix}（${doneCount}/${chain.length}）` : (getStatusLabel(displayStatus) || prefix),
        );
        setText('[data-review-done-status]', dash(getStatusLabel(displayStatus)));
        setText('[data-review-done-sales]', dash(opportunitySalesName(record) || '—'));
        renderReviewEntries(
            entriesHost,
            pendingRenewal
                ? buildRenewalChainReviewEntriesForDisplay(record)
                : buildChainReviewEntriesForDisplay(record),
            dash,
        );
    } else if (isRejectedRenewal(record)) {
        setText('[data-review-summary-title]', getStatusLabel('renewal_rejected'));
        setText('[data-review-done-status]', dash(getStatusLabel('renewal_rejected')));
        setText('[data-review-done-sales]', dash(renewalReview?.salesLabel || record.review?.salesLabel || opportunitySalesName(record)));
        renderReviewEntries(
            entriesHost,
            collectReviewEntries({
                reviews: record.renewal?.reviews || record.reviews,
                review: renewalReview || record.review,
            }),
            dash,
        );
    } else {
        const recordedEntries = collectReviewEntries(record);
        setText(
            '[data-review-summary-title]',
            hasReview || recordedEntries.length ? '已完成審核' : (getStatusLabel(displayStatus) || '-'),
        );
        setText('[data-review-done-status]', dash(getStatusLabel(displayStatus)));
        setText('[data-review-done-sales]', dash(opportunitySalesName(record) || record.review?.salesLabel));
        renderReviewEntries(
            entriesHost,
            recordedEntries.length
                ? (getOpportunityReviewChain(record).length
                    ? buildChainReviewEntriesForDisplay(record)
                    : recordedEntries)
                : [],
            dash,
        );
    }

    // 續期審核用專用下拉；一般商機審核用原本 8 項
    page.querySelectorAll('[data-review-result-scope="opportunity"]').forEach((el) => {
        el.hidden = isPendingRenewal(record);
    });
    page.querySelectorAll('[data-review-result-scope="renewal"]').forEach((el) => {
        el.hidden = !isPendingRenewal(record);
    });

    if (hint) {
        if (showForm) {
            hint.hidden = false;
            if (pendingRenewal) {
                hint.textContent = myEntry
                    ? '您已送出續期意見，可再修改後更新。鏈上全員審核通過後才會延長保護期，原有編號不變。'
                    : '您是審核鏈成員，請填寫續期審核結果。鏈上全員通過後延長保護期，原有編號不變。';
            } else {
                hint.textContent = myEntry
                    ? '您已送出意見，可再修改後更新。鏈上全員審核後才彙總狀態；全員通過才產生正式編號。'
                    : '您是審核鏈成員，請填寫審核結果。鏈上成員可同時審核；全員通過後才產生正式編號。';
            }
        } else if (isReviewing && !canReview) {
            hint.hidden = false;
            hint.textContent = typeof app().roleCan === 'function' && app().roleCan('opportunity.review')
                ? '此商機的審核鏈未包含您，僅可檢視。'
                : '總管理者可檢視進度，核決由審核鏈成員處理。';
        } else {
            hint.hidden = true;
        }
    }

    page.querySelectorAll('[data-review-result-field], [data-review-note-field]').forEach((el) => {
        el.hidden = !showForm;
    });

    // 承接業務於送審時已選定；審核頁不再指派
    const salesField = page.querySelector('[data-review-sales-field]');
    if (salesField) {
        salesField.hidden = true;
    }

    if (showForm && form) {
        const resultSelect = form.querySelector('[name="review_result"]')?.closest('[data-form-select]');
        const note = form.querySelector('[data-review-note]');

        if (myEntry?.result) {
            setFormSelectByValue(resultSelect, myEntry.result);
            if (note) {
                note.value = myEntry.note || '';
            }
        } else {
            clearFormSelect(resultSelect, '請選擇審核結果');
            if (note) {
                note.value = '';
            }
        }
    }

    if (actions) {
        const submitBtn = actions.querySelector('[data-review-submit]') || actions.querySelector('button[type="submit"]');
        if (submitBtn) {
            submitBtn.hidden = !showForm;
            submitBtn.textContent = myEntry ? '更新我的審核' : '送出審核結果';
        }
    }

    // 鏈上同時審，不再用總管「修改審核」
    if (editBtn) {
        editBtn.hidden = true;
    }
    if (cancelEditBtn) {
        cancelEditBtn.hidden = true;
    }
    if (cancelLink) {
        cancelLink.hidden = false;
        cancelLink.textContent = '返回列表';
    }

    if (resubmitLink) {
        const canResubmit = canResubmitOpportunity(record);
        resubmitLink.hidden = !canResubmit;
        if (isRejectedRenewal(record)) {
            resubmitLink.href = `${page.dataset.renewUrl || '/opportunities/renew/'}?id=${encodeURIComponent(record.id)}`;
            resubmitLink.textContent = '前往續期補件';
        } else {
            resubmitLink.href = `${page.dataset.createUrl || '/opportunities/create/'}?id=${encodeURIComponent(record.id)}`;
            resubmitLink.textContent = '前往補件編輯';
        }
    }

    if (typeof app().refreshIcons === 'function') {
        app().refreshIcons(page);
    }
}

window.syncOpportunityReviewUi = function syncOpportunityReviewUi() {
    const page = document.querySelector('[data-review-page]');
    if (page) {
        const id = getQueryParam('id');
        const record = getOpportunityById(id);
        if (!record || !canViewOpportunity(record)) {
            denyOpportunityAccess(page.dataset.listUrl || '/opportunities/');
            return;
        }
        renderReviewPage(record);
    }

    // 補件／暫存頁：角色切換時重算「修改審核」顯示
    const createForm = document.querySelector('[data-opportunity-form]');
    if (createForm) {
        const draftId = getQueryParam('draft') || '';
        if (draftId) {
            const draft = getOpportunityDraft(draftId);
            const draftRecord = {
                id: draftId,
                status: 'draft',
                created_by: draft?.created_by || '',
                oem_sales_id: draft?.oem_sales_id || '',
            };
            if (draft && !canViewOpportunity(draftRecord)) {
                denyOpportunityAccess(createForm.dataset.listUrl || '/opportunities/');
                return;
            }
        }

        const recordId = getQueryParam('id') || '';
        const record = recordId ? getOpportunityById(recordId) : null;
        if (recordId && (!record || !canViewOpportunity(record))) {
            denyOpportunityAccess(createForm.dataset.listUrl || '/opportunities/');
            return;
        }
        if (recordId && isResubmittableStatus(record?.status) && !canResubmitOpportunity(record)) {
            showAppToast('僅報備者與承接業務可修改／再次送出', 'error');
            const fallbackUrl = createForm.dataset.reviewUrl
                ? `${createForm.dataset.reviewUrl}?id=${encodeURIComponent(recordId)}`
                : (createForm.dataset.listUrl || '/opportunities/');
            window.setTimeout(() => {
                window.location.href = fallbackUrl;
            }, 700);
            return;
        }
        if (isResubmittableStatus(record?.status) && record.review) {
            showCreateReviewResult(record.review, record.status, recordId);
        } else {
            const editReviewLink = document.querySelector('[data-create-edit-review]');
            if (editReviewLink) {
                editReviewLink.hidden = true;
            }
        }
    }

    const renewPage = document.querySelector('[data-renew-page]');
    if (renewPage) {
        const id = getQueryParam('id');
        const record = getOpportunityById(id);
        if (!record || !canViewOpportunity(record)) {
            denyOpportunityAccess(renewPage.dataset.listUrl || '/opportunities/');
            return;
        }
        if (!canSubmitRenewalApplication(record)) {
            showAppToast(
                isRejectedRenewal(record)
                    ? '僅報備者與承接業務可修改／再次送出'
                    : '僅報備者與承接業務可申請續期',
                'error',
            );
            const fallbackUrl = renewPage.dataset.reviewUrl
                ? `${renewPage.dataset.reviewUrl}?id=${encodeURIComponent(id)}`
                : (renewPage.dataset.listUrl || '/opportunities/');
            window.setTimeout(() => {
                window.location.href = fallbackUrl;
            }, 700);
        }
    }
};

function initReviewPage() {
    const page = document.querySelector('[data-review-page]');
    if (!page) {
        return;
    }

    const id = getQueryParam('id');
    const record = getOpportunityById(id);
    if (!record || !canViewOpportunity(record)) {
        denyOpportunityAccess(page.dataset.listUrl || '/opportunities/');
        return;
    }

    renderReviewPage(record);

    const form = page.querySelector('[data-review-form]');
    if (!form) {
        return;
    }

    form.addEventListener('submit', (event) => {
        event.preventDefault();

        const current = getOpportunityById(id) || record;
        const actor = getPreviewActor();

        if (!canReviewOpportunity(current, actor)) {
            showAppToast('目前身分無法送出審核（僅審核鏈成員可核決）', 'error');
            return;
        }

        if (['draft', 'completed'].includes(getBaseOpportunityStatus(current))) {
            showAppToast('此商機狀態目前無法變更審核結果', 'error');
            return;
        }

        if (isRejectedRenewal(current)) {
            showAppToast('續期退回補件中，請待經銷商補件再送後再審核', 'error');
            return;
        }

        if (!isInReviewQueue(current)) {
            showAppToast('此商機不在審核中，無法送出意見', 'error');
            return;
        }

        form.querySelectorAll('.form-error').forEach((el) => el.classList.remove('form-error'));

        const resultSelect = form.querySelector('[name="review_result"]')?.closest('[data-form-select]');
        const note = form.querySelector('[name="review_note"]');
        const resultValue = resultSelect?.querySelector('[data-form-select-value]')?.value || '';
        const resultOption = (resultSelect?._formMenu || resultSelect?.querySelector('[data-form-select-menu]'))
            ?.querySelector(`[data-form-select-option][data-value="${CSS.escape(resultValue)}"]`);

        if (!resultValue) {
            resultSelect?.querySelector('[data-form-select-trigger]')?.classList.add('form-error');
            showAppToast('請選擇審核結果', 'error');
            focusFirstOpportunityError(form);
            return;
        }

        const myId = String(actor.partnerId || '').trim();
        const chain = getOpportunityReviewChain(current);
        const myMember = chain.find((member) => member.partner_id === myId);
        const resultLabel = resultOption?.dataset.label || resultValue;
        const entryStatus = resultOption?.dataset.status || REVIEW_RESULT_STATUS[resultValue] || '';
        const entry = {
            reviewer_id: myId,
            reviewer_name: String(getPartnersById().get(myId)?.name || '').trim(),
            role: myMember?.role || actor.identity || '',
            result: resultValue,
            resultLabel,
            status: entryStatus,
            note: String(note?.value || '').trim(),
            reviewedAt: formatDateTime(),
        };

        const pendingRenewal = isPendingRenewal(current) ? current.renewal : null;

        // 續期：與商機同一套鏈上全員同時核決；通過延長保護期，不重產 Booking code
        if (pendingRenewal) {
            const renewalOutcome = resultOption?.dataset.renewalStatus || '';
            const renewalEntry = {
                ...entry,
                renewalStatus: renewalOutcome,
            };
            const prevRenewalReviews = Array.isArray(pendingRenewal.reviews) ? [...pendingRenewal.reviews] : [];
            const nextRenewalReviews = prevRenewalReviews.filter(
                (item) => String(item?.reviewer_id || '').trim() !== myId,
            );
            nextRenewalReviews.push(renewalEntry);

            const baseStatus = pendingRenewal.previousStatus || getBaseOpportunityStatus(current) || 'approved';
            let nextStatus = baseStatus;
            let nextProtection = pendingRenewal.oldProtection || current.protection;
            let nextRenewal = {
                ...pendingRenewal,
                status: 'pending',
                reviews: nextRenewalReviews,
                review: null,
            };

            const draftRecord = {
                ...current,
                renewal: nextRenewal,
            };
            const renewalFinalized = allChainMembersReviewedRenewal(draftRecord);
            if (renewalFinalized) {
                const aggregatedOutcome = getAggregateRenewalOutcome(draftRecord) || 'closed';
                const summaryReview = {
                    result: aggregatedOutcome === 'approved' ? 'renewal_approved' : resultValue,
                    resultLabel: aggregatedOutcome === 'approved'
                        ? '續期通過'
                        : (aggregatedOutcome === 'rejected' ? '續期退回補件' : '不同意續期'),
                    sales: current.oem_sales_id || '',
                    salesLabel: opportunitySalesName(current),
                    note: '',
                    reviewedAt: formatDateTime(),
                };
                if (aggregatedOutcome === 'approved') {
                    nextStatus = 'approved';
                    // 續期：原到期日再 +90 天
                    nextProtection = pendingRenewal.newProtection
                        || addDaysIso(
                            RENEWAL_DAYS,
                            parseIsoDate(pendingRenewal.oldProtection || current.protection),
                        );
                    nextRenewal = { ...nextRenewal, status: 'approved', review: summaryReview };
                } else if (aggregatedOutcome === 'rejected') {
                    nextRenewal = { ...nextRenewal, status: 'rejected', review: summaryReview };
                } else {
                    nextRenewal = { ...nextRenewal, status: 'closed', review: summaryReview };
                }
            }

            // 不改動 id 與 booking_code
            const updatedRecord = {
                ...current,
                status: nextStatus,
                statusLabel: getStatusLabel(nextStatus),
                protection: protectionForStatus(nextStatus, nextProtection),
                renewal: nextRenewal,
            };
            upsertOpportunity(updatedRecord);

            const toast = renewalFinalized
                ? (nextRenewal.status === 'approved'
                    ? `鏈上全員通過續期，保護到期日已延長至 ${updatedRecord.protection}`
                    : (nextRenewal.status === 'rejected'
                        ? '續期鏈上審核已彙總：續期退回補件'
                        : '續期鏈上審核已彙總：未通過續期，維持原狀態'))
                : (prevRenewalReviews.some((item) => String(item?.reviewer_id || '').trim() === myId)
                    ? `已更新我的續期審核：${resultLabel}`
                    : `已送出我的續期審核：${resultLabel}`);
            showAppToast(toast, 'success');
            window.setTimeout(() => {
                if (renewalFinalized) {
                    window.location.href = page.dataset.listUrl || '/opportunities/';
                    return;
                }
                renderReviewPage(getOpportunityById(current.id) || updatedRecord);
            }, 550);
            return;
        }

        const previousReviews = Array.isArray(current.reviews) ? [...current.reviews] : [];
        const nextReviews = previousReviews.filter((item) => String(item?.reviewer_id || '').trim() !== myId);
        nextReviews.push(entry);

        let nextRecord = {
            ...current,
            reviews: nextReviews,
            review: null,
            status: 'reviewing',
            statusLabel: getStatusLabel('reviewing'),
        };

        const finalized = allChainMembersReviewed(nextRecord);
        let replaceId = '';
        if (finalized) {
            const aggregated = getAggregateReviewStatus(nextRecord);
            nextRecord.status = aggregated || 'not_passed';
            nextRecord.statusLabel = getStatusLabel(nextRecord.status);
            nextRecord.review = {
                result: aggregated === 'approved' ? 'approved' : (entry.result || ''),
                resultLabel: aggregated === 'approved' ? '審核通過' : (getStatusLabel(nextRecord.status) || entry.resultLabel),
                sales: current.oem_sales_id || '',
                salesLabel: opportunitySalesName(current),
                note: '',
                reviewedAt: formatDateTime(),
                bookingCode: '',
            };

            if (aggregated === 'approved') {
                // 原商機：審核成功當日 +90 天
                nextRecord.protection = protectionForStatus('approved', addDaysIso(RENEWAL_DAYS));
                if (!hasOfficialBookingCode(nextRecord)) {
                    const bookingCode = createOpportunityId();
                    replaceId = nextRecord.id;
                    nextRecord = {
                        ...nextRecord,
                        id: bookingCode,
                        booking_code: bookingCode,
                        review: {
                            ...nextRecord.review,
                            bookingCode,
                        },
                    };
                }
            } else {
                nextRecord.protection = '-';
                // 未全員通過：不產正式編號；保留追蹤號
                if (!hasOfficialBookingCode(nextRecord)) {
                    nextRecord.booking_code = '';
                }
            }
        }

        upsertOpportunity(nextRecord, { replaceId });
        const toast = finalized
            ? (nextRecord.status === 'approved'
                ? `鏈上全員通過，已產生編號 ${nextRecord.booking_code || nextRecord.id}`
                : `鏈上審核已彙總：${nextRecord.statusLabel}`)
            : (previousReviews.some((item) => String(item?.reviewer_id || '').trim() === myId)
                ? `已更新我的審核：${resultLabel}`
                : `已送出我的審核：${resultLabel}`);
        showAppToast(toast, 'success');
        window.setTimeout(() => {
            const listUrl = page.dataset.listUrl || '/opportunities/';
            if (finalized) {
                window.location.href = listUrl;
                return;
            }
            // 尚未全員審完：留在頁面刷新進度；若 id 未變則重繪
            renderReviewPage(getOpportunityById(nextRecord.id) || nextRecord);
        }, 550);
    });
}

/* ---------- 新增／補件表單 ---------- */

function showCreateReviewResult(review, status, recordId = '') {
    const panel = document.querySelector('[data-create-review-result]');
    const divider = document.querySelector('[data-create-review-divider]');
    const editPanel = document.querySelector('[data-create-review-edit]');
    const editReviewBtn = document.querySelector('[data-create-edit-review]');
    const updateReviewBtn = document.querySelector('[data-create-update-review]');
    const cancelEditBtn = document.querySelector('[data-create-cancel-edit-review]');
    const submitBtn = document.querySelector('[data-create-submit-label]');
    const saveDraftBtn = document.querySelector('[data-save-draft]');
    const cancelLink = document.querySelector('[data-create-cancel]');
    const asideHint = document.querySelector('[data-create-aside-hint]');
    const form = document.querySelector('[data-opportunity-form]');
    const isEditing = form?.dataset.createReviewEditing === '1';

    if (!panel) {
        return;
    }

    if (!review) {
        panel.hidden = true;
        if (divider) {
            divider.hidden = true;
        }
        if (editPanel) {
            editPanel.hidden = true;
        }
        if (editReviewBtn) {
            editReviewBtn.hidden = true;
        }
        if (updateReviewBtn) {
            updateReviewBtn.hidden = true;
        }
        if (cancelEditBtn) {
            cancelEditBtn.hidden = true;
        }
        return;
    }

    if (divider) {
        divider.hidden = false;
    }

    const setText = (selector, value) => {
        const el = panel.querySelector(selector);
        if (el) {
            el.textContent = value || '-';
        }
    };

    const id = recordId || getQueryParam('id') || '';
    const record = id ? getOpportunityById(id) : null;
    const displayStatus = record ? getDisplayStatus(record) : status;
    setText('[data-create-review-status-label]', getStatusLabel(displayStatus || status));
    setText('[data-create-review-sales-label]', review.salesLabel || opportunitySalesName(record));
    renderReviewEntries(
        panel.querySelector('[data-create-review-entries]'),
        collectReviewEntries(record, review),
    );

    const hint = panel.querySelector('[data-create-review-resubmit-hint]');
    // 核決改在 /opportunities/review 由鏈上成員處理；補件頁只顯示結果、不提供修改審核
    const showEditReview = false;

    if (isEditing && showEditReview) {
        panel.hidden = true;
        if (hint) {
            hint.hidden = true;
        }
        if (editPanel) {
            editPanel.hidden = false;
        }
        if (asideHint) {
            asideHint.hidden = true;
        }
        if (submitBtn) {
            submitBtn.hidden = true;
        }
        if (saveDraftBtn) {
            saveDraftBtn.hidden = true;
        }
        if (editReviewBtn) {
            editReviewBtn.hidden = true;
        }
        if (updateReviewBtn) {
            updateReviewBtn.hidden = false;
        }
        if (cancelEditBtn) {
            cancelEditBtn.hidden = false;
        }
        if (cancelLink) {
            cancelLink.hidden = true;
        }

        const resultSelect = document.querySelector('[data-create-review-result-select]');
        const salesSelect = document.querySelector('[data-create-review-sales-select]');
        const noteInput = document.querySelector('[data-create-review-note-input]');
        if (typeof app().bindFormSelects === 'function') {
            app().bindFormSelects(editPanel);
        }
        if (review.result) {
            setFormSelectByValue(resultSelect, review.result);
        }
        const assignedSalesId = getOpportunityById(id)?.oem_sales_id || '';
        if (assignedSalesId) {
            setFormSelectByValue(salesSelect, assignedSalesId);
        }
        if (noteInput) {
            noteInput.value = review.note || '';
        }
        if (typeof app().refreshIcons === 'function') {
            app().refreshIcons(editPanel);
        }
        return;
    }

    panel.hidden = false;
    const isResubmit = isResubmittableStatus(status);
    if (hint) {
        hint.hidden = !isResubmit || showEditReview;
    }
    if (editPanel) {
        editPanel.hidden = true;
    }
    if (asideHint) {
        asideHint.hidden = false;
        if (isResubmit) {
            asideHint.textContent = '請依審核備註修正資料後再次確認送出，送出後會回到「審核中」。';
        }
    }
    if (submitBtn) {
        submitBtn.hidden = showEditReview;
    }
    if (saveDraftBtn) {
        saveDraftBtn.hidden = isResubmit;
    }
    if (updateReviewBtn) {
        updateReviewBtn.hidden = true;
    }
    if (cancelEditBtn) {
        cancelEditBtn.hidden = true;
    }
    if (cancelLink) {
        cancelLink.hidden = false;
    }
    if (editReviewBtn) {
        editReviewBtn.hidden = !showEditReview;
    }
}

function applyCreateReviewUpdate(recordId) {
    const form = document.querySelector('[data-opportunity-form]');
    if (!form) {
        return;
    }
    showAppToast('請至商機審核頁由審核鏈成員處理', 'error');
    window.setTimeout(() => {
        window.location.href = `${form.dataset.reviewUrl || '/opportunities/review/'}?id=${encodeURIComponent(recordId)}`;
    }, 500);
}

function initOpportunityForm() {
    const opportunityForm = document.querySelector('[data-opportunity-form]');
    if (!opportunityForm) {
        return;
    }

    bindFileUpload(opportunityForm);

    let activeDraftId = getQueryParam('draft') || '';
    let activeRecordId = getQueryParam('id') || '';
    const breadcrumbTitleEl = document.querySelector('nav [data-page-title]');
    const headingEl = document.querySelector('[data-page-heading]');
    const asideTitle = document.querySelector('[data-create-aside-title]');
    const asideHint = document.querySelector('[data-create-aside-hint]');
    const saveDraftBtn = opportunityForm.querySelector('[data-save-draft]');
    const submitLabel = opportunityForm.querySelector('[data-create-submit-label]');
    const cancelLink = opportunityForm.querySelector('[data-create-cancel]');

    function syncTitles(mode, id) {
        if (mode === 'draft') {
            if (breadcrumbTitleEl) {
                breadcrumbTitleEl.textContent = '編輯暫存商機';
            }
            if (headingEl) {
                headingEl.textContent = `${id} · 編輯暫存商機`;
            }
            if (asideTitle) {
                asideTitle.textContent = '送出與暫存';
            }
            if (asideHint) {
                asideHint.textContent = '確認送出後即進入「審核中」，便無法再修改。送出前請確認資料完整，或可先儲存暫存檔。';
            }
            const editReviewBtn = document.querySelector('[data-create-edit-review]');
            if (editReviewBtn) {
                editReviewBtn.hidden = true;
            }
            const editPanel = document.querySelector('[data-create-review-edit]');
            if (editPanel) {
                editPanel.hidden = true;
            }
            document.querySelector('[data-create-update-review]')?.setAttribute('hidden', '');
            document.querySelector('[data-create-cancel-edit-review]')?.setAttribute('hidden', '');
            if (cancelLink) {
                cancelLink.textContent = '取消編輯';
            }
            return;
        }

        if (mode === 'resubmit') {
            if (breadcrumbTitleEl) {
                breadcrumbTitleEl.textContent = '補件編輯';
            }
            if (headingEl) {
                headingEl.textContent = `${id} · 補件編輯`;
            }
            if (asideTitle) {
                asideTitle.textContent = '退回補件';
            }
            if (asideHint) {
                asideHint.textContent = '請依審核備註修正資料後再次確認送出，送出後會回到「審核中」。';
            }
            if (submitLabel) {
                submitLabel.textContent = '再次送出';
                submitLabel.hidden = false;
            }
            if (saveDraftBtn) {
                saveDraftBtn.hidden = true;
            }
            if (cancelLink) {
                cancelLink.textContent = '取消編輯';
            }
        }
    }

    if (activeDraftId) {
        const existing = getOpportunityDraft(activeDraftId);
        if (existing && !canViewOpportunity({
            id: activeDraftId,
            status: 'draft',
            created_by: existing.created_by || '',
            oem_sales_id: existing.oem_sales_id || '',
        })) {
            denyOpportunityAccess(opportunityForm.dataset.listUrl || '/opportunities/');
            return;
        }
        if (existing) {
            applyOpportunityFormData(opportunityForm, existing);
        }
        syncOpportunityOemSalesField(opportunityForm, existing ? existing.oem_sales_id || '' : undefined);
        syncOpportunityReporterFields(opportunityForm, existing
            ? { created_by: existing.created_by || previewActorKey(getPreviewActor()) }
            : null);
        syncTitles('draft', activeDraftId);
    } else if (activeRecordId) {
        const record = getOpportunityById(activeRecordId);
        if (!record || !canViewOpportunity(record)) {
            denyOpportunityAccess(opportunityForm.dataset.listUrl || '/opportunities/');
            return;
        }

        if (isRejectedRenewal(record)) {
            window.location.href = `${opportunityForm.dataset.renewUrl || '/opportunities/renew/'}?id=${encodeURIComponent(activeRecordId)}`;
            return;
        }

        if (!isResubmittableStatus(record.status)) {
            showAppToast('僅退回補件或未通過的商機可由此編輯', 'error');
            const reviewUrl = opportunityForm.dataset.reviewUrl || '/opportunities/review/';
            window.setTimeout(() => {
                window.location.href = `${reviewUrl}?id=${encodeURIComponent(activeRecordId)}`;
            }, 600);
            return;
        }

        if (!canResubmitOpportunity(record)) {
            showAppToast('僅報備者與承接業務可修改／再次送出', 'error');
            const reviewUrl = opportunityForm.dataset.reviewUrl || '/opportunities/review/';
            window.setTimeout(() => {
                window.location.href = `${reviewUrl}?id=${encodeURIComponent(activeRecordId)}`;
            }, 600);
            return;
        }

        applyOpportunityFormData(opportunityForm, catalogFormFallback(record));
        syncOpportunityOemSalesField(opportunityForm, record.oem_sales_id || '');
        syncOpportunityReporterFields(opportunityForm, record);
        showCreateReviewResult(record.review, record.status, activeRecordId);
        syncTitles('resubmit', activeRecordId);

        const editReviewBtn = document.querySelector('[data-create-edit-review]');
        const updateReviewBtn = document.querySelector('[data-create-update-review]');
        const cancelEditReviewBtn = document.querySelector('[data-create-cancel-edit-review]');

        editReviewBtn?.addEventListener('click', () => {
            opportunityForm.dataset.createReviewEditing = '1';
            const latest = getOpportunityById(activeRecordId);
            showCreateReviewResult(latest?.review, latest?.status || 'rejected', activeRecordId);
        });

        cancelEditReviewBtn?.addEventListener('click', () => {
            delete opportunityForm.dataset.createReviewEditing;
            const latest = getOpportunityById(activeRecordId);
            showCreateReviewResult(latest?.review, latest?.status || 'rejected', activeRecordId);
        });

        updateReviewBtn?.addEventListener('click', () => {
            applyCreateReviewUpdate(activeRecordId);
        });
    } else {
        const editReviewBtn = document.querySelector('[data-create-edit-review]');
        if (editReviewBtn) {
            editReviewBtn.hidden = true;
        }
        const editPanel = document.querySelector('[data-create-review-edit]');
        if (editPanel) {
            editPanel.hidden = true;
        }
        document.querySelector('[data-create-update-review]')?.setAttribute('hidden', '');
        document.querySelector('[data-create-cancel-edit-review]')?.setAttribute('hidden', '');
        syncOpportunityOemSalesField(opportunityForm);
        syncOpportunityReporterFields(opportunityForm, null);
    }

    document.addEventListener('upas:rolechange', () => {
        syncOpportunityOemSalesField(opportunityForm, null);
        const lockedRecord = activeRecordId ? getOpportunityById(activeRecordId) : null;
        const lockedDraft = activeDraftId ? getOpportunityDraft(activeDraftId) : null;
        if (lockedRecord?.created_by) {
            syncOpportunityReporterFields(opportunityForm, lockedRecord);
            return;
        }
        if (lockedDraft?.created_by) {
            syncOpportunityReporterFields(opportunityForm, {
                created_by: lockedDraft.created_by,
            });
            return;
        }
        syncOpportunityReporterFields(opportunityForm, null);
    });

    if (saveDraftBtn) {
        saveDraftBtn.addEventListener('click', () => {
            const data = collectOpportunityFormData(opportunityForm);
            if (!activeDraftId) {
                activeDraftId = createOpportunityDraftId();
            }

            const actor = getPreviewActor();
            const existingDraft = getOpportunityDraft(activeDraftId);
            const oemSalesId = resolveFormOemSalesId(data, existingDraft, actor);
            upsertOpportunityDraft({
                id: activeDraftId,
                status: 'draft',
                updatedAt: new Date().toISOString(),
                createdAt: existingDraft?.createdAt || formatDateTime(),
                created_by: existingDraft?.created_by || previewActorKey(actor),
                oem_sales_id: oemSalesId,
                review_chain: resolveOemReviewChain(oemSalesId),
                dealer: existingDraft?.dealer || dealerTypeForActor(actor),
                data,
            });

            const url = new URL(window.location.href);
            url.searchParams.delete('id');
            url.searchParams.set('draft', activeDraftId);
            window.history.replaceState({}, '', url);
            activeRecordId = '';

            syncTitles('draft', activeDraftId);
            showAppToast('已儲存暫存檔，可稍後再繼續編輯', 'success');
        });
    }

    opportunityForm.noValidate = true;

    async function submitOpportunityWithoutValidation() {
        try {
            const data = collectOpportunityFormData(opportunityForm);
            const existing = activeRecordId ? getOpportunityById(activeRecordId) : null;
            const existingDraft = activeDraftId ? getOpportunityDraft(activeDraftId) : null;
            const actor = getPreviewActor();
            if (existing && isResubmittableStatus(existing.status) && !canResubmitOpportunity(existing, actor)) {
                showAppToast('僅報備者與承接業務可修改／再次送出', 'error');
                return;
            }
            const createdAt = existing?.submittedAt || existing?.createdAt || existingDraft?.createdAt || formatDateTime();
            const oemSalesId = resolveFormOemSalesId(data, existing, actor);
            if (!oemSalesId) {
                validateOpportunityForm(opportunityForm);
                focusFirstOpportunityError(opportunityForm);
                showAppToast('請先選擇原廠業務 Email', 'error');
                return;
            }
            const reviewChain = resolveOemReviewChain(oemSalesId);
            if (!reviewChain.length) {
                showAppToast('找不到對應的審核鏈成員，請重新選擇原廠業務', 'error');
                return;
            }
            // 送出／再送：強制 T 追蹤號；正式 Booking code 等鏈上全員通過後才產
            const existingId = String(activeRecordId || existing?.id || '').trim();
            const reusePendingId = /^T\d+/i.test(existingId) ? existingId : undefined;
            const record = formDataToRecord(data, {
                id: reusePendingId,
                status: 'reviewing',
                amount: existing?.amount || '-',
                amountValue: existing?.amountValue || 0,
                dealer: existing?.dealer || dealerTypeForActor(actor),
                protection: '-',
                booking_code: '',
                review: null,
                reviews: [],
                submittedAt: createdAt,
                created_by: existing?.created_by || previewActorKey(actor),
                oem_sales_id: oemSalesId,
                review_chain: reviewChain,
            });

            const replaceId = existingId && existingId !== record.id ? existingId : '';
            upsertOpportunity(record, { replaceId });
            activeRecordId = record.id;

            if (activeDraftId) {
                removeOpportunityDraft(activeDraftId);
            }
        } catch (error) {
            console.warn(error);
        }

        await showSubmitReviewNotice(
            activeRecordId ? '已再次送出，商機回到審核中' : '已送出，商機進入審核中',
        );
        window.location.href = opportunityForm.dataset.listUrl
            || opportunityForm.dataset.cancelUrl
            || '/opportunities/';
    }

    opportunityForm.addEventListener('submit', (event) => {
        event.preventDefault();
        event.stopPropagation();
        submitOpportunityWithoutValidation();
    });

    submitLabel?.addEventListener('click', (event) => {
        if (window.__upasSubmitNoticeShown) {
            return;
        }
        event.preventDefault();
        event.stopPropagation();
        submitOpportunityWithoutValidation();
    });
}

/* ---------- 續期申請 ---------- */

function initRenewPage() {
    const page = document.querySelector('[data-renew-page]');
    if (!page) {
        return;
    }

    const listUrl = page.dataset.listUrl || '/opportunities/';
    const id = getQueryParam('id');
    const record = getOpportunityById(id);

    if (!record || !canViewOpportunity(record)) {
        denyOpportunityAccess(listUrl);
        return;
    }

    if (!canApplyRenewal(record)) {
        showAppToast('此商機目前無法申請續期', 'error');
        window.setTimeout(() => {
            window.location.href = listUrl;
        }, 700);
        return;
    }

    if (!canSubmitRenewalApplication(record)) {
        showAppToast(
            isRejectedRenewal(record)
                ? '僅報備者與承接業務可修改／再次送出'
                : '僅報備者與承接業務可申請續期',
            'error',
        );
        const reviewUrl = page.dataset.reviewUrl || '/opportunities/review/';
        window.setTimeout(() => {
            window.location.href = `${reviewUrl}?id=${encodeURIComponent(id)}`;
        }, 700);
        return;
    }

    const form = page.querySelector('[data-renew-form]');
    const newProtectionInput = page.querySelector('[data-renew-new-protection]');
    const reasonInput = page.querySelector('[data-renew-reason]');
    const nextBtn = page.querySelector('[data-renew-next]');
    const backBtn = page.querySelector('[data-renew-back]');
    const submitBtn = page.querySelector('[data-renew-submit]');
    const cancelLink = page.querySelector('[data-renew-cancel]');
    const oldProtection = record.renewal?.oldProtection
        || (record.protection && record.protection !== '-' ? record.protection : addDaysIso(0));

    const setText = (selector, value) => {
        const el = page.querySelector(selector);
        if (el) {
            el.textContent = value ?? '—';
        }
    };

    setText('[data-renew-id]', record.id);
    setText('[data-renew-title]', record.title || record.customer_company || record.id);
    setText('[data-renew-old-protection]', oldProtection);

    const pill = page.querySelector('[data-renew-status-pill]');
    if (pill) {
        const displayStatus = getDisplayStatus(record);
        pill.className = `status-pill status-${displayStatus}`;
        pill.textContent = getStatusLabel(displayStatus) || record.statusLabel || displayStatus;
    }

    const oldProtectionEl = page.querySelector('[data-renew-old-protection]');
    if (oldProtectionEl) {
        oldProtectionEl.classList.toggle('text-brand2', record.status === 'expiring');
        oldProtectionEl.classList.toggle('text-gray5', record.status !== 'expiring');
    }

    if (reasonInput && record.renewal?.reason && isRejectedRenewal(record)) {
        reasonInput.value = record.renewal.reason;
    }

    bindFileUpload(form);

    if (isRejectedRenewal(record)) {
        setFileUploadValues(record.renewal?.attachments || record.renewal?.attachment || [], form);
    }

    function selectedDays() {
        return RENEWAL_DAYS;
    }

    function selectedDaysLabel() {
        return `${RENEWAL_DAYS} 天`;
    }

    function updateNewProtection() {
        const next = addDaysIso(selectedDays(), parseIsoDate(oldProtection));
        if (newProtectionInput) {
            newProtectionInput.value = next;
        }
        return next;
    }

    updateNewProtection();

    function setStep(step) {
        page.querySelectorAll('[data-renew-step]').forEach((el) => {
            const index = Number(el.dataset.renewStep);
            el.classList.toggle('is-active', index === step);
            el.classList.toggle('is-done', index < step);
        });
        page.querySelectorAll('[data-renew-step-panel]').forEach((panel) => {
            panel.hidden = Number(panel.dataset.renewStepPanel) !== step;
        });
        if (nextBtn) {
            nextBtn.hidden = step !== 1;
        }
        if (backBtn) {
            backBtn.hidden = step !== 2;
        }
        if (submitBtn) {
            submitBtn.hidden = step !== 2;
        }
        if (cancelLink) {
            cancelLink.hidden = step !== 1;
        }
    }

    function validateStepOne() {
        form.querySelectorAll('.form-error').forEach((el) => el.classList.remove('form-error'));
        const reason = String(reasonInput?.value || '').trim();

        if (!reason) {
            reasonInput?.classList.add('form-error');
            showAppToast('請先完成必填欄位', 'error');
            focusFirstOpportunityError(form);
            return false;
        }

        return true;
    }

    function fillConfirm() {
        const attachments = readAttachmentsFromUpload(form);
        setText('[data-renew-confirm-days]', selectedDaysLabel());
        setText('[data-renew-confirm-protection]', updateNewProtection());
        setText('[data-renew-confirm-reason]', String(reasonInput?.value || '').trim() || '—');
        renderAttachmentLinks(
            page.querySelector('[data-renew-confirm-file]'),
            attachments,
            '未上傳',
        );
    }

    nextBtn?.addEventListener('click', () => {
        if (!validateStepOne()) {
            return;
        }
        fillConfirm();
        setStep(2);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    backBtn?.addEventListener('click', () => {
        setStep(1);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    form.addEventListener('submit', async (event) => {
        event.preventDefault();
        if (!validateStepOne()) {
            setStep(1);
            return;
        }

        const current = getOpportunityById(id) || record;
        if (!canSubmitRenewalApplication(current)) {
            showAppToast(
                isRejectedRenewal(current)
                    ? '僅報備者與承接業務可修改／再次送出'
                    : '僅報備者與承接業務可申請續期',
                'error',
            );
            return;
        }

        const nextProtection = updateNewProtection();
        const baseStatus = getBaseOpportunityStatus(current) || current.status || 'approved';
        const chain = getOpportunityReviewChain(current);
        upsertOpportunity({
            ...current,
            // 商機狀態與續期狀態分開：不改寫為 renewing；保留原 id 與 booking_code
            status: baseStatus,
            statusLabel: getStatusLabel(baseStatus),
            protection: oldProtection,
            review_chain: chain,
            renewal: (() => {
                const attachments = readAttachmentsFromUpload(form);
                return {
                    days: selectedDays(),
                    oldProtection,
                    newProtection: nextProtection,
                    previousStatus: baseStatus,
                    reason: String(reasonInput?.value || '').trim(),
                    attachments,
                    attachment: attachments[0] || null,
                    submittedAt: formatDateTime(),
                    status: 'pending',
                    reviews: [],
                    review: null,
                };
            })(),
        });

        await showSubmitReviewNotice('已送出續期申請，進入續期審核中');
        window.location.href = listUrl;
    });
}

document.querySelectorAll('[data-opp-row]').forEach((row) => {
    if (!row.dataset.oppId) {
        const idCell = row.querySelector('[data-opp-id-cell]') || row.children[5];
        if (idCell) {
            row.dataset.oppId = idCell.textContent.trim();
        }
    }
});

try { syncOpportunityListUi(); } catch (error) { console.warn(error); }
try { initReviewPage(); } catch (error) { console.warn(error); }
try { initOpportunityForm(); } catch (error) { console.warn(error); }
try { initRenewPage(); } catch (error) { console.warn(error); }
