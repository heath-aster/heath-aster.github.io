/**
 * Shared Financial & UI Utility Functions for FINA3020 (International Finance)
 * CUHK Business School - Prof. Henry Zhang
 */

const FINA3020Storage = {
    memory: Object.create(null),
    available: true,
    getItem(key) {
        if (!this.available && Object.prototype.hasOwnProperty.call(this.memory, key)) return this.memory[key];
        try {
            // A page restored from Back/Forward may have an older memory snapshot.
            const value = sessionStorage.getItem(key);
            this.memory[key] = value;
            return value;
        } catch (error) {
            this.available = false;
            return Object.prototype.hasOwnProperty.call(this.memory, key) ? this.memory[key] : null;
        }
    },
    setItem(key, value) {
        this.memory[key] = String(value);
        try { sessionStorage.setItem(key, String(value)); }
        catch (error) { this.available = false; }
    }
};

const FINA3020Utils = {
    /**
     * Format numbers as currency with symbol and commas
     */
    formatCurrency: function(amount, symbol = '$', decimals = 2) {
        if (isNaN(amount) || amount === null) return `${symbol}0.00`;
        const sign = amount < 0 ? '-' : '';
        const absVal = Math.abs(amount);
        return `${sign}${symbol}${absVal.toLocaleString('en-US', {
            minimumFractionDigits: decimals,
            maximumFractionDigits: decimals
        })}`;
    },

    /**
     * Format rates as percentages
     */
    formatPercent: function(rate, decimals = 2) {
        if (isNaN(rate) || rate === null) return '0.00%';
        return `${(rate * 100).toFixed(decimals)}%`;
    },

    /**
     * Format raw numbers with commas
     */
    formatNumber: function(num, decimals = 4) {
        if (isNaN(num) || num === null) return '0.0000';
        return num.toLocaleString('en-US', {
            minimumFractionDigits: decimals,
            maximumFractionDigits: decimals
        });
    },

    /**
     * Theoretical Forward Rate (No-Arbitrage CIP)
     * F = S * (1 + r_d * t) / (1 + r_f * t)
     * Money-market convention: 360-day year. Note priceFXOption uses 365 (option convention).
     */
    calculateTheoreticalForward: function(spot, r_d, r_f, days = 360) {
        const t = days / 360;
        return spot * (1 + r_d * t) / (1 + r_f * t);
    },

    /**
     * Covered Interest Parity Profit/Loss per Million Base Currency
     *
     * NOTE: strategy1 borrows `notional` of DOMESTIC currency while strategy2 borrows
     * `notional` of FOREIGN currency, so the two trades are not the same size and their
     * profit magnitudes are not directly comparable. The direction (sign) is still
     * correct. Used by the Week 2 game; left unchanged pending a Week 2 review.
     */
    calculateCIPProfit: function(spot, forward, r_d, r_f, days = 360, notional = 1000000) {
        const t = days / 360;
        // Strategy 1: Borrow Domestic, Convert Spot, Invest Foreign, Sell Forward
        const repayDomestic = notional * (1 + r_d * t);
        const foreignProceeds = (notional / spot) * (1 + r_f * t);
        const domesticFromForward = foreignProceeds * forward;
        const profit1 = domesticFromForward - repayDomestic;

        // Strategy 2: Borrow Foreign, Convert Spot, Invest Domestic, Buy Forward
        const foreignNotional = notional;
        const repayForeign = foreignNotional * (1 + r_f * t);
        const domesticProceeds = (foreignNotional * spot) * (1 + r_d * t);
        const foreignFromForward = domesticProceeds / forward;
        const profit2 = (foreignFromForward - repayForeign) * spot; // in domestic currency

        return {
            strategy1Profit: profit1,
            strategy2Profit: profit2,
            bestStrategy: profit1 > profit2 ? (profit1 > 0 ? 'Borrow Domestic -> Invest Foreign' : 'No Arbitrage') : (profit2 > 0 ? 'Borrow Foreign -> Invest Domestic' : 'No Arbitrage'),
            maxProfit: Math.max(0, profit1, profit2)
        };
    },

    /**
     * Standard Normal Cumulative Distribution Function (CDF) for Option Pricing
     */
    normCDF: function(x) {
        const t = 1 / (1 + 0.2316419 * Math.abs(x));
        const d = 0.3989423 * Math.exp(-x * x / 2);
        const prob = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
        return x > 0 ? 1 - prob : prob;
    },

    /**
     * Garman-Kohlhagen (Black-Scholes extension) FX Option Pricing
     * type: 'call' or 'put'
     */
    priceFXOption: function(type, spot, strike, days, r_d, r_f, vol) {
        const t = days / 365;
        if (t <= 0 || vol <= 0) {
            if (type === 'call') return Math.max(0, spot - strike);
            return Math.max(0, strike - spot);
        }
        const d1 = (Math.log(spot / strike) + (r_d - r_f + 0.5 * vol * vol) * t) / (vol * Math.sqrt(t));
        const d2 = d1 - vol * Math.sqrt(t);

        const discountD = Math.exp(-r_d * t);
        const discountF = Math.exp(-r_f * t);

        if (type === 'call') {
            return spot * discountF * this.normCDF(d1) - strike * discountD * this.normCDF(d2);
        } else {
            return strike * discountD * this.normCDF(-d2) - spot * discountF * this.normCDF(-d1);
        }
    },

    /**
     * Setup interactive tab switching
     */
    setupTabs: function() {
        const tabBtns = document.querySelectorAll('.tab-btn');
        tabBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                const target = btn.getAttribute('data-tab');
                const parent = btn.closest('.glass-panel') || document;

                parent.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
                parent.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));

                btn.classList.add('active');
                const targetContent = parent.querySelector(`#${target}`);
                if (targetContent) targetContent.classList.add('active');
            });
        });
    },

    /**
     * Default Chart.js Configuration for Dark Glassmorphic Theme
     */
    getChartDefaults: function() {
        return {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    labels: {
                        color: '#F8FAFC',
                        font: { family: 'Outfit', size: 12, weight: '600' }
                    }
                },
                tooltip: {
                    backgroundColor: 'rgba(19, 24, 34, 0.95)',
                    titleColor: '#DAA520',
                    bodyColor: '#F8FAFC',
                    borderColor: 'rgba(255, 255, 255, 0.1)',
                    borderWidth: 1,
                    padding: 12,
                    displayColors: true
                }
            },
            scales: {
                x: {
                    grid: { color: 'rgba(255, 255, 255, 0.05)' },
                    ticks: { color: '#94A3B8', font: { family: 'JetBrains Mono', size: 11 } }
                },
                y: {
                    grid: { color: 'rgba(255, 255, 255, 0.05)' },
                    ticks: { color: '#94A3B8', font: { family: 'JetBrains Mono', size: 11 } }
                }
            }
        };
    },

    escapeHTML: function(value) {
        return String(value === undefined || value === null ? '' : value)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    },

    /**
     * Projector / Large Screen Mode for Lecture Hall Visibility
     */
    initProjectorMode: function() {
        let isProjector = false;
        try {
            isProjector = localStorage.getItem('fina3020_projector_mode') === 'true';
        } catch (e) {}
        if (isProjector && typeof document !== 'undefined' && document.body) {
            document.body.classList.add('projector-mode');
        }
        this.updateProjectorButton(isProjector);
        if (typeof window !== 'undefined' && window.addEventListener) {
            window.addEventListener('keydown', (e) => {
                if ((e.key === 'P' || e.key === 'p') && !['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) {
                    this.toggleProjectorMode();
                }
            });
        }
    },

    toggleProjectorMode: function() {
        if (typeof document === 'undefined' || !document.body) return false;
        const active = document.body.classList.toggle('projector-mode');
        try {
            localStorage.setItem('fina3020_projector_mode', active ? 'true' : 'false');
        } catch (e) {}
        this.updateProjectorButton(active);
        return active;
    },

    updateProjectorButton: function(active) {
        if (typeof document === 'undefined') return;
        const btn = document.getElementById('btn-projector-toggle');
        if (btn) {
            btn.classList.toggle('btn-gold', active);
            btn.classList.toggle('btn-secondary', !active);
            btn.innerHTML = active ? '📽️ Big Screen: ON' : '📽️ Big Screen';
            btn.title = active ? 'Click or press "P" to return to standard view' : 'Click or press "P" to enlarge fonts for classroom projection';
        }
    }
};

document.addEventListener('DOMContentLoaded', () => {
    FINA3020Utils.setupTabs();
    FINA3020Utils.initProjectorMode();
});
