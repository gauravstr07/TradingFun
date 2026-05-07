// ============================================
// app.js - TradeX Options Trading Platform
// All functionality in vanilla JavaScript
// ============================================

// ============================================
// GLOBAL STATE
// ============================================
const state = {
    selectedSymbol: 'NIFTY',
    tradeType: 'buy', // 'buy' | 'sell'
    orderType: 'market', // 'market' | 'limit'
    positions: [],
    orderIdCounter: 1000,
    activeRowEl: null,
};

// Stock configurations
const stockConfig = {
    NIFTY: {
        basePrice: 22540,
        tickSize: 5,
        volatility: 0.0008,
        strikeStep: 50,
        strikesCount: 7,
        lotSize: 50,
        name: 'NIFTY 50',
    },
    BANKNIFTY: {
        basePrice: 48720,
        tickSize: 10,
        volatility: 0.001,
        strikeStep: 100,
        strikesCount: 7,
        lotSize: 25,
        name: 'BANK NIFTY',
    },
    RELIANCE: {
        basePrice: 2950,
        tickSize: 0.5,
        volatility: 0.0012,
        strikeStep: 20,
        strikesCount: 6,
        lotSize: 250,
        name: 'RELIANCE IND.',
    },
    TCS: {
        basePrice: 3950,
        tickSize: 0.5,
        volatility: 0.001,
        strikeStep: 20,
        strikesCount: 6,
        lotSize: 125,
        name: 'TCS LTD.',
    },
};

// Live price data for each symbol
const priceData = {};
Object.keys(stockConfig).forEach(sym => {
    priceData[sym] = {
        price: stockConfig[sym].basePrice,
        open: stockConfig[sym].basePrice,
        high: stockConfig[sym].basePrice,
        low: stockConfig[sym].basePrice,
        change: 0,
        changePercent: 0,
        prevPrice: stockConfig[sym].basePrice,
        candleHistory: [],
    };
    // Initialize candle history
    generateInitialCandles(sym);
});

// ============================================
// CANDLE DATA GENERATION
// ============================================
function generateInitialCandles(sym) {
    const cfg = stockConfig[sym];
    const candles = [];
    let price = cfg.basePrice * (1 - 0.02 + Math.random() * 0.01);
    const now = Date.now();
    for (let i = 44; i >= 0; i--) {
        const open = price;
        const volatilityFactor = cfg.volatility * price;
        const high = open + Math.random() * volatilityFactor * 1.5;
        const low = open - Math.random() * volatilityFactor * 1.5;
        const close = low + Math.random() * (high - low);
        candles.push({
            time: now - (i + 1) * 60000,
            open: parseFloat(open.toFixed(2)),
            high: parseFloat(Math.max(open, high).toFixed(2)),
            low: parseFloat(Math.min(open, low).toFixed(2)),
            close: parseFloat(close.toFixed(2)),
        });
        price = close;
    }
    priceData[sym].candleHistory = candles;
    priceData[sym].price = parseFloat(candles[candles.length - 1].close.toFixed(2));
    priceData[sym].open = parseFloat(candles[0].open.toFixed(2));
    priceData[sym].high = Math.max(...candles.map(c => c.high));
    priceData[sym].low = Math.min(...candles.map(c => c.low));
    priceData[sym].prevPrice = priceData[sym].price;
    priceData[sym].change = priceData[sym].price - priceData[sym].open;
    priceData[sym].changePercent = ((priceData[sym].change / priceData[sym].open) * 100);
}

function updateCandleData(sym) {
    const data = priceData[sym];
    const cfg = stockConfig[sym];
    const candles = data.candleHistory;
    const lastCandle = candles[candles.length - 1];
    const now = Date.now();

    // 30% chance to start a new candle (if last candle is older than ~8 seconds)
    const candleAge = now - lastCandle.time;
    if (candleAge > 8000 && Math.random() < 0.35) {
        // New candle
        const newOpen = lastCandle.close;
        const volFactor = cfg.volatility * newOpen;
        const newHigh = newOpen + Math.random() * volFactor;
        const newLow = newOpen - Math.random() * volFactor * 0.8;
        const newClose = newLow + Math.random() * (newHigh - newLow);
        candles.push({
            time: now,
            open: parseFloat(newOpen.toFixed(2)),
            high: parseFloat(Math.max(newOpen, newHigh).toFixed(2)),
            low: parseFloat(Math.min(newOpen, newLow).toFixed(2)),
            close: parseFloat(newClose.toFixed(2)),
        });
        if (candles.length > 50) candles.shift();
        data.price = parseFloat(newClose.toFixed(2));
    } else {
        // Update current candle
        const change = (Math.random() - 0.48) * cfg.volatility * lastCandle.close;
        const newClose = parseFloat((lastCandle.close + change).toFixed(2));
        lastCandle.close = newClose;
        if (newClose > lastCandle.high) lastCandle.high = newClose;
        if (newClose < lastCandle.low) lastCandle.low = newClose;
        data.price = newClose;
    }

    data.prevPrice = data.price;
    data.change = data.price - data.open;
    data.changePercent = (data.change / data.open) * 100;
    data.high = Math.max(...candles.map(c => c.high));
    data.low = Math.min(...candles.map(c => c.low));
}

// ============================================
// OPTION CHAIN CALCULATIONS
// ============================================
function calculateOptionPrices(sym) {
    const spot = priceData[sym].price;
    const cfg = stockConfig[sym];
    const strikes = [];
    const atmStrike = Math.round(spot / cfg.strikeStep) * cfg.strikeStep;

    for (let i = -cfg.strikesCount; i <= cfg.strikesCount; i++) {
        const strike = atmStrike + i * cfg.strikeStep;
        if (strike <= 0) continue;

        const distance = (spot - strike) / spot;
        const timeValue = spot * 0.015 * Math.exp(-Math.abs(distance) * 6);

        // Call price
        const callIntrinsic = Math.max(0, spot - strike);
        const callPrice = callIntrinsic + timeValue * (0.6 + Math.random() * 0.8);

        // Put price
        const putIntrinsic = Math.max(0, strike - spot);
        const putPrice = putIntrinsic + timeValue * (0.55 + Math.random() * 0.85);

        // Open Interest (higher near ATM and round strikes)
        const isRoundStrike = strike % (cfg.strikeStep * 5) === 0;
        const oiBase = 50000 + Math.floor(Math.random() * 120000);
        const oiMultiplier = Math.exp(-Math.abs(distance) * 3) * (isRoundStrike ? 1.6 : 1);
        const callOI = Math.floor(oiBase * oiMultiplier * (0.7 + Math.random() * 0.6));
        const putOI = Math.floor(oiBase * oiMultiplier * (0.7 + Math.random() * 0.6));

        strikes.push({
            strike,
            callLTP: parseFloat(callPrice.toFixed(2)),
            putLTP: parseFloat(putPrice.toFixed(2)),
            callOI,
            putOI,
            isATM: strike === atmStrike,
        });
    }
    return strikes;
}

// ============================================
// DOM REFERENCES
// ============================================
const watchlistBody = document.getElementById('watchlistBody');
const optionChainBody = document.getElementById('optionChainBody');
const candleCanvas = document.getElementById('candleCanvas');
const chartContainer = document.getElementById('chartContainer');
const chartTitle = document.getElementById('chartTitle');
const chartPrice = document.getElementById('chartPrice');
const chartChange = document.getElementById('chartChange');
const tradeSymbolBadge = document.getElementById('tradeSymbolBadge');
const estimatedValue = document.getElementById('estimatedValue');
const tradeLTP = document.getElementById('tradeLTP');
const qtyInput = document.getElementById('qtyInput');
const limitPriceInput = document.getElementById('limitPriceInput');
const limitPriceGroup = document.getElementById('limitPriceGroup');
const placeOrderBtn = document.getElementById('placeOrderBtn');
const positionsList = document.getElementById('positionsList');
const positionsFooter = document.getElementById('positionsFooter');
const totalPnl = document.getElementById('totalPnl');
const positionCount = document.getElementById('positionCount');
const orderModal = document.getElementById('orderModal');
const modalIcon = document.getElementById('modalIcon');
const modalTitle = document.getElementById('modalTitle');
const modalDetails = document.getElementById('modalDetails');
const modalOrderId = document.getElementById('modalOrderId');
const navTime = document.getElementById('navTime');
const updateIndicator = document.getElementById('updateIndicator');

// ============================================
// NAVBAR CLOCK
// ============================================
function updateNavClock() {
    const now = new Date();
    navTime.textContent = now.toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
        timeZone: 'Asia/Kolkata',
    });
}
updateNavClock();
setInterval(updateNavClock, 1000);

// ============================================
// WATCHLIST RENDERING
// ============================================
function renderWatchlist() {
    const symbols = ['NIFTY', 'BANKNIFTY', 'RELIANCE', 'TCS'];
    watchlistBody.innerHTML = symbols
        .map(sym => {
            const data = priceData[sym];
            const cfg = stockConfig[sym];
            const priceStr = cfg.tickSize < 1 ? data.price.toFixed(2) : data.price.toFixed(2);
            const chgClass = data.changePercent >= 0 ? 'positive' : 'negative';
            const chgSign = data.changePercent >= 0 ? '+' : '';
            const isActive = state.selectedSymbol === sym;
            return `
            <tr class="${isActive ? 'active-row' : ''}" data-symbol="${sym}" onclick="selectSymbol('${sym}')">
              <td>
                <span class="sym-name">${sym}</span>
                <span class="sym-exchange">NSE</span>
              </td>
              <td><span class="price-cell" id="price-${sym}">${priceStr}</span></td>
              <td><span class="change-cell ${chgClass}" id="change-${sym}">${chgSign}${data.changePercent.toFixed(2)}%</span></td>
            </tr>
          `;
        })
        .join('');
}
renderWatchlist();

function selectSymbol(sym) {
    const prevSym = state.selectedSymbol;
    state.selectedSymbol = sym;

    // Update active row
    document.querySelectorAll('.watchlist-table tbody tr').forEach(row => {
        row.classList.toggle('active-row', row.dataset.symbol === sym);
    });

    // Update trade badge
    tradeSymbolBadge.textContent = sym;

    // Update chart title
    chartTitle.textContent = stockConfig[sym].name;

    // Update trade LTP display
    updateTradeSummary();

    // Render option chain for new symbol
    renderOptionChain();

    // Redraw chart
    drawCandlestickChart();

    // Flash indicator
    updateIndicator.textContent = '● Live';
    updateIndicator.style.color = 'var(--green)';
    setTimeout(() => {
        updateIndicator.style.color = 'var(--green)';
    }, 300);
}

// ============================================
// OPTION CHAIN RENDERING
// ============================================
function renderOptionChain() {
    const sym = state.selectedSymbol;
    const strikes = calculateOptionPrices(sym);
    optionChainBody.innerHTML = strikes
        .map(s => {
            const atmClass = s.isATM ? 'atm-strike' : '';
            const strikeDisplay =
                stockConfig[sym].tickSize < 1 ? s.strike.toFixed(2) : s.strike.toFixed(0);
            return `
            <tr>
              <td class="oi-cell">${formatNumber(s.callOI)}</td>
              <td class="call-ltp">${s.callLTP.toFixed(2)}</td>
              <td class="strike-col ${atmClass}">${strikeDisplay}</td>
              <td class="put-ltp">${s.putLTP.toFixed(2)}</td>
              <td class="oi-cell">${formatNumber(s.putOI)}</td>
            </tr>
          `;
        })
        .join('');

    // Scroll ATM strike into view
    setTimeout(() => {
        const atmRow = optionChainBody.querySelector('.atm-strike');
        if (atmRow) {
            atmRow.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
    }, 100);
}

function formatNumber(num) {
    if (num >= 100000) return (num / 100000).toFixed(1) + 'L';
    if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
    return num.toString();
}

// ============================================
// CANDLESTICK CHART (Canvas)
// ============================================
function drawCandlestickChart() {
    const canvas = candleCanvas;
    const container = chartContainer;
    const rect = container.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;

    // Set canvas size
    const width = rect.width - 12;
    const height = rect.height - 8;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    canvas.style.width = width + 'px';
    canvas.style.height = height + 'px';

    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);

    // Clear
    ctx.clearRect(0, 0, width, height);

    const sym = state.selectedSymbol;
    const candles = priceData[sym].candleHistory;
    if (candles.length < 2) return;

    const margin = { top: 14, right: 58, bottom: 22, left: 8 };
    const chartW = width - margin.left - margin.right;
    const chartH = height - margin.top - margin.bottom;

    // Find min/max
    const allHighs = candles.map(c => c.high);
    const allLows = candles.map(c => c.low);
    const maxPrice = Math.max(...allHighs);
    const minPrice = Math.min(...allLows);
    const priceRange = maxPrice - minPrice || 1;
    const paddedMin = minPrice - priceRange * 0.08;
    const paddedMax = maxPrice + priceRange * 0.08;
    const paddedRange = paddedMax - paddedMin;

    // Background
    ctx.fillStyle = 'rgba(10, 14, 20, 0.3)';
    ctx.fillRect(margin.left, margin.top, chartW, chartH);

    // Grid lines
    const gridLines = 6;
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 8]);
    for (let i = 0; i <= gridLines; i++) {
        const y = margin.top + (chartH / gridLines) * i;
        ctx.beginPath();
        ctx.moveTo(margin.left, y);
        ctx.lineTo(margin.left + chartW, y);
        ctx.stroke();

        // Price labels
        const price = paddedMax - (paddedRange / gridLines) * i;
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        ctx.font = '10px "JetBrains Mono", monospace';
        ctx.textAlign = 'right';
        ctx.fillText(price.toFixed(1), width - 4, y + 4);
    }
    ctx.setLineDash([]);

    // Calculate candle dimensions
    const candleCount = candles.length;
    const candleSpacing = chartW / (candleCount + 1);
    const candleBodyWidth = Math.max(1.5, Math.min(candleSpacing * 0.6, 8));

    // Draw candles
    candles.forEach((candle, i) => {
        const x = margin.left + candleSpacing * (i + 0.5);
        const isBullish = candle.close >= candle.open;
        const bodyColor = isBullish ? '#00d4aa' : '#ff4757';
        const wickColor = isBullish ? 'rgba(0,212,170,0.8)' : 'rgba(255,71,87,0.8)';

        const openY = margin.top + ((paddedMax - candle.open) / paddedRange) * chartH;
        const closeY = margin.top + ((paddedMax - candle.close) / paddedRange) * chartH;
        const highY = margin.top + ((paddedMax - candle.high) / paddedRange) * chartH;
        const lowY = margin.top + ((paddedMax - candle.low) / paddedRange) * chartH;

        // Wick
        ctx.strokeStyle = wickColor;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x, highY);
        ctx.lineTo(x, lowY);
        ctx.stroke();

        // Body
        const bodyTop = Math.min(openY, closeY);
        const bodyHeight = Math.max(1, Math.abs(closeY - openY));
        ctx.fillStyle = bodyColor;
        ctx.fillRect(x - candleBodyWidth / 2, bodyTop, candleBodyWidth, bodyHeight);

        // Border on body for visibility
        if (bodyHeight < 2) {
            ctx.strokeStyle = bodyColor;
            ctx.lineWidth = 1;
            ctx.strokeRect(x - candleBodyWidth / 2, bodyTop, candleBodyWidth, Math.max(1, bodyHeight));
        }
    });

    // Current price line
    const currentPrice = priceData[sym].price;
    const priceY = margin.top + ((paddedMax - currentPrice) / paddedRange) * chartH;
    ctx.strokeStyle = 'rgba(255,255,255,0.3)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(margin.left, priceY);
    ctx.lineTo(margin.left + chartW, priceY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Current price label
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
    const priceLabelBgX = width - 62;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(priceLabelBgX, priceY - 9, 56, 18);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(currentPrice.toFixed(1), width - 8, priceY + 4);
}

// ============================================
// TRADE PANEL
// ============================================
function setTradeType(type) {
    state.tradeType = type;
    document.getElementById('btnBuy').classList.toggle('active', type === 'buy');
    document.getElementById('btnSell').classList.toggle('active', type === 'sell');
    if (type === 'sell') {
        placeOrderBtn.classList.add('sell-active');
    } else {
        placeOrderBtn.classList.remove('sell-active');
    }
    updateTradeSummary();
}

function setOrderType(type) {
    state.orderType = type;
    document.getElementById('btnMarket').classList.toggle('active', type === 'market');
    document.getElementById('btnLimit').classList.toggle('active', type === 'limit');
    limitPriceGroup.style.display = type === 'limit' ? 'flex' : 'none';
    updateTradeSummary();
}

function updateTradeSummary() {
    const sym = state.selectedSymbol;
    const price = priceData[sym].price;
    const cfg = stockConfig[sym];
    const qty = parseInt(qtyInput.value) || 1;
    const lotSize = cfg.lotSize;
    const totalQty = qty * lotSize;

    tradeLTP.textContent = price.toFixed(2);

    let estValue;
    if (state.orderType === 'limit') {
        const limitPrice = parseFloat(limitPriceInput.value) || price;
        estValue = limitPrice * totalQty;
    } else {
        estValue = price * totalQty;
    }
    estimatedValue.textContent = '₹' + estValue.toLocaleString('en-IN', { maximumFractionDigits: 2 });
}

qtyInput.addEventListener('input', updateTradeSummary);
limitPriceInput.addEventListener('input', updateTradeSummary);

// ============================================
// ORDER PLACEMENT
// ============================================
function placeOrder() {
    const sym = state.selectedSymbol;
    const cfg = stockConfig[sym];
    const price = priceData[sym].price;
    const qty = parseInt(qtyInput.value) || 1;
    const lotSize = cfg.lotSize;
    const totalQty = qty * lotSize;
    let execPrice = price;

    if (state.orderType === 'limit') {
        execPrice = parseFloat(limitPriceInput.value) || price;
    }

    const orderId = 'TX' + state.orderIdCounter++;
    const position = {
        id: orderId,
        symbol: sym,
        type: state.tradeType === 'buy' ? 'long' : 'short',
        entryPrice: execPrice,
        quantity: totalQty,
        lotSize: lotSize,
        lots: qty,
        timestamp: new Date(),
    };

    state.positions.push(position);

    // Show modal
    showOrderModal(position);

    // Update positions display
    renderPositions();
    updateTradeSummary();
}

function showOrderModal(position) {
    const sym = position.symbol;
    const typeLabel = position.type === 'long' ? 'BUY' : 'SELL';
    const typeColor = position.type === 'long' ? 'var(--green)' : 'var(--red)';

    modalIcon.className = 'modal-icon success';
    modalIcon.textContent = '✓';
    modalIcon.style.background = position.type === 'long' ? 'var(--green-bg)' : 'var(--red-bg)';
    modalIcon.style.color = typeColor;

    modalTitle.textContent = `${typeLabel} Order Executed`;
    modalDetails.innerHTML = `
      <div style="margin-bottom:4px;">${position.symbol} | ${position.lots} Lot(s) | ${position.quantity} Shares</div>
      <div style="font-weight:700;color:${typeColor};">@ ₹${position.entryPrice.toFixed(2)}</div>
      <div style="margin-top:4px;">Value: ₹${(position.entryPrice * position.quantity).toLocaleString('en-IN', {maximumFractionDigits:2})}</div>
    `;
    modalOrderId.innerHTML = 'Order ID: <span>#' + position.id + '</span>';

    orderModal.classList.add('active');

    // Auto close after 4 seconds
    clearTimeout(orderModal._timeout);
    orderModal._timeout = setTimeout(closeModal, 4000);
}

function closeModal() {
    orderModal.classList.remove('active');
}

// Close modal on overlay click
orderModal.addEventListener('click', function (e) {
    if (e.target === orderModal) closeModal();
});

// ============================================
// POSITIONS RENDERING
// ============================================
function renderPositions() {
    const positions = state.positions;

    if (positions.length === 0) {
        positionsList.innerHTML = '<div class="empty-positions">No active positions</div>';
        positionsFooter.style.display = 'none';
        positionCount.textContent = '0';
        return;
    }

    positionCount.textContent = positions.length;

    let totalPnlValue = 0;

    positionsList.innerHTML = positions
        .map(pos => {
            const currentPrice = priceData[pos.symbol].price;
            let pnl;
            if (pos.type === 'long') {
                pnl = (currentPrice - pos.entryPrice) * pos.quantity;
            } else {
                pnl = (pos.entryPrice - currentPrice) * pos.quantity;
            }
            const pnlPercent = ((pnl / (pos.entryPrice * pos.quantity)) * 100);
            const pnlClass = pnl >= 0 ? 'positive' : 'negative';
            const pnlSign = pnl >= 0 ? '+' : '';
            totalPnlValue += pnl;

            return `
            <div class="position-card">
              <div class="pos-header">
                <span class="pos-symbol">${pos.symbol} (${pos.quantity})</span>
                <span class="pos-type ${pos.type}">${pos.type.toUpperCase()}</span>
              </div>
              <div class="pos-details">
                <span>Entry: ₹${pos.entryPrice.toFixed(2)}</span>
                <span>LTP: ₹${currentPrice.toFixed(2)}</span>
              </div>
              <div class="pos-pnl ${pnlClass}">${pnlSign}₹${Math.abs(pnl).toFixed(2)} (${pnlSign}${pnlPercent.toFixed(2)}%)</div>
              <div class="pos-close" onclick="closePosition('${pos.id}')">✕ Close Position</div>
            </div>
          `;
        })
        .join('');

    // Footer
    positionsFooter.style.display = 'flex';
    const totalClass = totalPnlValue >= 0 ? 'positive' : 'negative';
    const totalSign = totalPnlValue >= 0 ? '+' : '';
    totalPnl.className = 'total-pnl ' + totalClass;
    totalPnl.textContent = totalSign + '₹' + Math.abs(totalPnlValue).toFixed(2);
}

function closePosition(positionId) {
    state.positions = state.positions.filter(p => p.id !== positionId);
    renderPositions();
}

// ============================================
// UPDATE WATCHLIST PRICE DISPLAY
// ============================================
function updateWatchlistDisplay(sym) {
    const data = priceData[sym];
    const cfg = stockConfig[sym];
    const priceStr = data.price.toFixed(2);
    const priceEl = document.getElementById('price-' + sym);
    const changeEl = document.getElementById('change-' + sym);

    if (priceEl) {
        const oldPrice = parseFloat(priceEl.textContent.replace(/,/g, '')) || data.price;
        priceEl.textContent = priceStr;

        // Flash animation
        priceEl.classList.remove('flash-green', 'flash-red');
        void priceEl.offsetWidth;
        if (data.price > oldPrice) {
            priceEl.classList.add('flash-green');
        } else if (data.price < oldPrice) {
            priceEl.classList.add('flash-red');
        }
    }

    if (changeEl) {
        const chgClass = data.changePercent >= 0 ? 'positive' : 'negative';
        const chgSign = data.changePercent >= 0 ? '+' : '';
        changeEl.className = 'change-cell ' + chgClass;
        changeEl.textContent = chgSign + data.changePercent.toFixed(2) + '%';
    }
}

function updateNavTickers() {
    ['NIFTY', 'BANKNIFTY'].forEach(sym => {
        const data = priceData[sym];
        const chgClass = data.changePercent >= 0 ? 'positive' : 'negative';
        const chgSign = data.changePercent >= 0 ? '+' : '';
        const idMap = { NIFTY: 'navNifty', BANKNIFTY: 'navBank' };
        const chgIdMap = { NIFTY: 'navNiftyChg', BANKNIFTY: 'navBankChg' };

        const valEl = document.getElementById(idMap[sym]);
        const chgEl = document.getElementById(chgIdMap[sym]);
        if (valEl) valEl.textContent = data.price.toFixed(2);
        if (chgEl) {
            chgEl.className = 'ticker-change ' + chgClass;
            chgEl.textContent = chgSign + data.changePercent.toFixed(2) + '%';
        }
    });
}

// ============================================
// MAIN UPDATE LOOP
// ============================================
function updateAllData() {
    // Update all symbols
    Object.keys(stockConfig).forEach(sym => {
        updateCandleData(sym);
        updateWatchlistDisplay(sym);
    });

    updateNavTickers();

    // Update selected symbol chart & option chain
    const selSym = state.selectedSymbol;
    const data = priceData[selSym];

    // Update chart header
    chartPrice.textContent = data.price.toFixed(2);
    const chgClass = data.changePercent >= 0 ? 'positive' : 'negative';
    const chgSign = data.changePercent >= 0 ? '+' : '';
    chartChange.className = 'chart-change ' + chgClass;
    chartChange.textContent = chgSign + data.change.toFixed(2) + ' (' + chgSign + data.changePercent.toFixed(2) + '%)';

    // Redraw chart
    drawCandlestickChart();

    // Update option chain
    renderOptionChain();

    // Update trade summary
    updateTradeSummary();

    // Update positions P&L
    if (state.positions.length > 0) {
        renderPositions();
    }

    // Flash update indicator
    updateIndicator.textContent = '● Live';
    updateIndicator.style.color = 'var(--green)';
}

// ============================================
// RESIZE HANDLER
// ============================================
let resizeTimeout;
window.addEventListener('resize', () => {
    clearTimeout(resizeTimeout);
    resizeTimeout = setTimeout(() => {
        drawCandlestickChart();
    }, 200);
});

// ============================================
// INITIALIZATION
// ============================================
function init() {
    renderWatchlist();
    renderOptionChain();
    updateTradeSummary();
    renderPositions();
    updateNavTickers();

    // Set initial active state
    document.getElementById('btnBuy').classList.add('active');
    document.getElementById('btnMarket').classList.add('active');
    placeOrderBtn.classList.remove('sell-active');

    // Draw initial chart (after layout settles)
    setTimeout(drawCandlestickChart, 150);

    // Start live updates
    setInterval(updateAllData, 1800);

    // Initial data update
    setTimeout(updateAllData, 800);

    console.log('🚀 TradeX Options Platform Initialized');
    console.log('📊 Selected:', state.selectedSymbol);
    console.log('💡 Click watchlist items to switch symbols');
    console.log('📈 Chart updates every ~1.8 seconds');
}

// Start the app
document.addEventListener('DOMContentLoaded', init);