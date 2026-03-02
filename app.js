/*
 * RytePay Payment Gateway - Frontend Integration
 *
 * API Endpoint:  https://rytepay.transactiongateway.com/api/transact.php
 * Query Endpoint: https://rytepay.transactiongateway.com/api/query.php
 * Collect.js URL: https://rytepay.transactiongateway.com/token/Collect.js
 */

// Use proxy endpoints to avoid CORS (server.js forwards to RytePay)
const API_URL = '/api/transact';
const QUERY_URL = '/api/query';
const SECURITY_KEY = ''; // TODO: Add security key

let collectJSReady = false;
let currentTab = 'inline';

// ============================================================
// TAB SWITCHING
// ============================================================

function switchTab(tabName) {
    currentTab = tabName;

    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));

    document.querySelector(`.tab[data-tab="${tabName}"]`).classList.add('active');
    document.getElementById(`panel-${tabName}`).classList.add('active');

    if (collectJSReady && (tabName === 'inline' || tabName === 'lightbox')) {
        configureCollectJS(tabName);
    }
}

// ============================================================
// AUTO-INITIALIZE COLLECT.JS ON PAGE LOAD
// Collect.js is loaded via <script> tag in the HTML <head>.
// We wait for it to be ready, then configure for the default tab.
// ============================================================

function waitForCollectJS() {
    if (typeof CollectJS !== 'undefined') {
        collectJSReady = true;
        configureCollectJS(currentTab);
    } else {
        setTimeout(waitForCollectJS, 200);
    }
}

document.addEventListener('DOMContentLoaded', function () {
    waitForCollectJS();
});

// ============================================================
// COLLECT.JS CONFIGURATION (INLINE / LIGHTBOX)
// ============================================================

function configureCollectJS(mode) {
    if (typeof CollectJS === 'undefined') return;

    if (mode === 'inline') {
        const amount = document.getElementById('inlineAmount').value || '1.00';
        CollectJS.configure({
            'variant': 'inline',
            'paymentSelector': '#inlineCollectTrigger',
            'price': amount,
            'country': 'US',
            'currency': 'USD',
            'styleSniffer': 'false',
            'customCss': {
                'color': '#1f2937',
                'background-color': '#ffffff',
                'border-style': 'none',
                'border-radius': '0',
                'padding': '10px 14px',
                'font-size': '15px',
                'font-family': 'Inter, -apple-system, BlinkMacSystemFont, sans-serif',
                'height': '44px'
            },
            'focusCss': {
                'outline-width': '0'
            },
            'invalidCss': {
                'color': '#dc2626'
            },
            'validCss': {
                'color': '#16a34a'
            },
            'placeholderCss': {
                'color': '#9ca3af'
            },
            'fields': {
                'ccnumber': {
                    'selector': '#ccnumber',
                    'placeholder': '0000 0000 0000 0000'
                },
                'ccexp': {
                    'selector': '#ccexp',
                    'placeholder': 'MM / YY'
                },
                'cvv': {
                    'selector': '#cvv',
                    'placeholder': 'CVV'
                }
            },
            'callback': function (response) {
                handleInlinePayment(response.token);
            }
        });
    } else if (mode === 'lightbox') {
        const amount = document.getElementById('lightboxAmount').value || '1.00';
        CollectJS.configure({
            'variant': 'lightbox',
            'paymentSelector': '#lightboxCollectTrigger',
            'price': amount,
            'country': 'US',
            'currency': 'USD',
            'theme': 'bootstrap',
            'primaryColor': '#4f46e5',
            'secondaryColor': '#1f2937',
            'buttonText': 'Submit Payment',
            'instructionText': 'Enter your card details',
            'paymentType': 'cc',
            'callback': function (response) {
                handleLightboxPayment(response.token);
            }
        });
    }
}

// ============================================================
// FORM VALIDATION + MANUAL COLLECT.JS TRIGGER
// Validate non-card fields BEFORE Collect.js tokenizes/opens lightbox.
// This prevents wasting a one-time-use payment token.
// ============================================================

function validatePaymentForm(prefix) {
    const amount = document.getElementById(prefix + 'Amount').value;
    const zip = document.getElementById(prefix + 'Zip').value;

    if (!amount || parseFloat(amount) <= 0) {
        showResult('error', 'Validation Error', { 'Error': 'Please enter a valid amount.' });
        return false;
    }
    if (!zip || !zip.trim()) {
        showResult('error', 'Validation Error', { 'Error': 'Zip code is required.' });
        return false;
    }
    return true;
}

document.addEventListener('DOMContentLoaded', function () {
    document.getElementById('inlinePayButton').addEventListener('click', function (e) {
        if (!validatePaymentForm('inline')) return;
        if (typeof CollectJS !== 'undefined') {
            CollectJS.startPaymentRequest(e);
        }
    });

    document.getElementById('lightboxPayButton').addEventListener('click', function (e) {
        if (!validatePaymentForm('lightbox')) return;
        if (typeof CollectJS !== 'undefined') {
            CollectJS.startPaymentRequest(e);
        }
    });
});

// ============================================================
// INLINE PAYMENT HANDLER (called after Collect.js tokenizes)
// ============================================================

function handleInlinePayment(paymentToken) {
    const amount = document.getElementById('inlineAmount').value;
    const firstName = document.getElementById('inlineFirstName').value;
    const lastName = document.getElementById('inlineLastName').value;
    const email = document.getElementById('inlineEmail').value;
    const address = document.getElementById('inlineAddress').value;
    const zip = document.getElementById('inlineZip').value;

    processSale(paymentToken, amount, firstName, lastName, email, address, zip);
}

// ============================================================
// LIGHTBOX PAYMENT HANDLER (called after Collect.js tokenizes)
// ============================================================

function handleLightboxPayment(paymentToken) {
    const amount = document.getElementById('lightboxAmount').value;
    const firstName = document.getElementById('lightboxFirstName').value;
    const lastName = document.getElementById('lightboxLastName').value;
    const email = document.getElementById('lightboxEmail').value;
    const address = document.getElementById('lightboxAddress').value;
    const zip = document.getElementById('lightboxZip').value;

    processSale(paymentToken, amount, firstName, lastName, email, address, zip);
}

// ============================================================
// PROCESS SALE (shared by inline and lightbox)
// ============================================================

async function processSale(paymentToken, amount, firstName, lastName, email, address, zip) {
    showLoading(true);

    const params = new URLSearchParams();
    params.append('security_key', SECURITY_KEY);
    params.append('type', 'sale');
    params.append('amount', parseFloat(amount).toFixed(2));
    params.append('payment_token', paymentToken);

    if (firstName) params.append('first_name', firstName);
    if (lastName) params.append('last_name', lastName);
    if (email) params.append('email', email);
    if (address) params.append('address1', address);
    if (zip) params.append('zip', zip);

    try {
        const response = await axios.post(API_URL, params, {
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
        });

        const result = parseQueryString(response.data);
        const responseCode = result.response;

        let statusType = 'error';
        let title = 'Transaction Error';

        if (responseCode === '1') {
            statusType = 'approved';
            title = 'Transaction Approved';
        } else if (responseCode === '2') {
            statusType = 'declined';
            title = 'Transaction Declined';
        }

        showResult(statusType, title, {
            'Response': getResponseLabel(responseCode),
            'Response Text': result.responsetext || '-',
            'Transaction ID': result.transactionid || '-',
            'Auth Code': result.authcode || '-',
            'AVS Response': result.avsresponse || '-',
            'CVV Response': result.cvvresponse || '-',
            'Order ID': result.orderid || '-',
            'Response Code': result.response_code || '-'
        });
    } catch (error) {
        showResult('error', 'Network Error', {
            'Error': error.message,
            'Hint': 'Make sure the proxy server is running: npm start'
        });
    } finally {
        showLoading(false);
    }
}

// ============================================================
// GET TRANSACTION STATUS
// ============================================================

async function getTransactionStatus() {
    const transactionId = document.getElementById('statusTransactionId').value.trim();

    if (!transactionId) {
        showResult('error', 'Validation Error', { 'Error': 'Please enter a Transaction ID.' });
        return;
    }

    showLoading(true);

    const params = new URLSearchParams();
    params.append('security_key', SECURITY_KEY);
    params.append('transaction_id', transactionId);

    try {
        const response = await axios.post(QUERY_URL, params, {
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
        });

        const data = response.data;

        // The query API returns XML; try to parse it
        if (typeof data === 'string' && data.trim().startsWith('<')) {
            const parsed = parseXMLResponse(data);
            showResult('info', 'Transaction Details', parsed);
        } else {
            // Might be query string format
            const result = parseQueryString(data);
            showResult('info', 'Transaction Details', result);
        }
    } catch (error) {
        showResult('error', 'Network Error', {
            'Error': error.message,
            'Hint': 'Make sure the proxy server is running: npm start'
        });
    } finally {
        showLoading(false);
    }
}

// ============================================================
// PROCESS REFUND
// ============================================================

async function processRefund() {
    const transactionId = document.getElementById('refundTransactionId').value.trim();
    const amount = document.getElementById('refundAmount').value;

    if (!transactionId) {
        showResult('error', 'Validation Error', { 'Error': 'Please enter a Transaction ID to refund.' });
        return;
    }

    showLoading(true);

    const params = new URLSearchParams();
    params.append('security_key', SECURITY_KEY);
    params.append('type', 'refund');
    params.append('transactionid', transactionId);

    // amount 0.00 or empty means full refund
    if (amount && parseFloat(amount) > 0) {
        params.append('amount', parseFloat(amount).toFixed(2));
    }

    try {
        const response = await axios.post(API_URL, params, {
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
        });

        const result = parseQueryString(response.data);
        const responseCode = result.response;

        let statusType = 'error';
        let title = 'Refund Error';

        if (responseCode === '1') {
            statusType = 'approved';
            title = 'Refund Approved';
        } else if (responseCode === '2') {
            statusType = 'declined';
            title = 'Refund Declined';
        }

        showResult(statusType, title, {
            'Response': getResponseLabel(responseCode),
            'Response Text': result.responsetext || '-',
            'Transaction ID': result.transactionid || '-',
            'Auth Code': result.authcode || '-',
            'Response Code': result.response_code || '-'
        });
    } catch (error) {
        showResult('error', 'Network Error', {
            'Error': error.message,
            'Hint': 'Make sure the proxy server is running: npm start'
        });
    } finally {
        showLoading(false);
    }
}

// ============================================================
// UI HELPERS
// ============================================================

function showResult(type, title, data) {
    const panel = document.getElementById('resultPanel');
    const header = document.getElementById('resultHeader');
    const titleEl = document.getElementById('resultTitle');
    const body = document.getElementById('resultBody');

    // type: approved, declined, error, info
    header.className = 'result-header ' + type;
    titleEl.textContent = title;

    let html = '<table class="result-table">';
    for (const [key, value] of Object.entries(data)) {
        html += `<tr><td>${escapeHtml(key)}</td><td>${escapeHtml(String(value))}</td></tr>`;
    }
    html += '</table>';

    body.innerHTML = html;
    panel.style.display = 'block';

    panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function closeResult() {
    document.getElementById('resultPanel').style.display = 'none';
}

function showLoading(show) {
    document.getElementById('loadingOverlay').style.display = show ? 'flex' : 'none';
}

function getResponseLabel(code) {
    switch (code) {
        case '1': return '1 - Approved';
        case '2': return '2 - Declined';
        case '3': return '3 - Error';
        default: return code || 'Unknown';
    }
}

function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
}

// ============================================================
// RESPONSE PARSERS
// ============================================================

function parseQueryString(str) {
    const result = {};
    if (!str) return result;

    const params = new URLSearchParams(str);
    params.forEach(function (value, key) {
        result[key] = value;
    });

    return result;
}

function parseXMLResponse(xmlString) {
    const result = {};
    try {
        const parser = new DOMParser();
        const doc = parser.parseFromString(xmlString, 'text/xml');

        const transaction = doc.querySelector('transaction');
        if (transaction) {
            extractXMLFields(transaction, result, '');
        } else {
            // Try to extract all top-level elements
            const root = doc.documentElement;
            extractXMLFields(root, result, '');
        }
    } catch (e) {
        result['Raw Response'] = xmlString;
    }
    return result;
}

function extractXMLFields(node, result, prefix) {
    for (let i = 0; i < node.children.length; i++) {
        const child = node.children[i];
        const tag = child.tagName;

        if (child.children.length > 0) {
            extractXMLFields(child, result, prefix + tag + ' > ');
        } else {
            const text = child.textContent.trim();
            if (text) {
                result[prefix + tag] = text;
            }
        }
    }
}
