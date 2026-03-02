/**
 * RytePay Proxy Server
 * Bypasses CORS by forwarding API requests from the frontend to RytePay.
 * Run: node server.js
 * Then open: http://localhost:3000
 */

const express = require('express');
const axios = require('axios');

const app = express();
const PORT = 3000;

const RYTEPAY_TRANSACT = 'https://rytepay.transactiongateway.com/api/transact.php';
const RYTEPAY_QUERY = 'https://rytepay.transactiongateway.com/api/query.php';

// Serve static files (index.html, style.css, app.js)
app.use(express.static(__dirname));

// Parse URL-encoded bodies (for form data)
app.use(express.urlencoded({ extended: true }));

// Proxy: Sale, Refund, and other transact.php requests
app.post('/api/transact', async (req, res) => {
    try {
        const response = await axios.post(RYTEPAY_TRANSACT, new URLSearchParams(req.body).toString(), {
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
        });
        res.set('Content-Type', 'text/plain');
        res.send(response.data);
    } catch (error) {
        res.status(error.response?.status || 500).send(error.response?.data || error.message);
    }
});

// Proxy: Query API (get transaction status)
app.post('/api/query', async (req, res) => {
    try {
        const response = await axios.post(RYTEPAY_QUERY, new URLSearchParams(req.body).toString(), {
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
        });
        res.set('Content-Type', 'text/plain');
        res.send(response.data);
    } catch (error) {
        res.status(error.response?.status || 500).send(error.response?.data || error.message);
    }
});

app.listen(PORT, () => {
    console.log(`RytePay proxy running at http://localhost:${PORT}`);
});
