const form = document.getElementById("farm-form");
const recordsBody = document.getElementById("records-body");
const clearBtn = document.getElementById("clear-btn");
const chartCanvas = document.getElementById("profitChart");

const totalRecordsEl = document.getElementById("total-records");
const totalCostEl = document.getElementById("total-cost");
const totalRevenueEl = document.getElementById("total-revenue");
const totalProfitEl = document.getElementById("total-profit");
const topCropEl = document.getElementById("top-crop");

const STORAGE_KEY = "farm-management-records";

let records = loadRecords();

function loadRecords() {
  const saved = localStorage.getItem(STORAGE_KEY);

  if (!saved) {
    return [];
  }

  try {
    const parsed = JSON.parse(saved);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    localStorage.removeItem(STORAGE_KEY);
    return [];
  }
}

function saveRecords() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
}

function formatCurrency(value) {
  return `Rs ${Number(value).toFixed(2)}`;
}

function createRecord(crop, cost, yieldAmount, price) {
  const revenue = yieldAmount * price;
  const profit = revenue - cost;

  return {
    crop,
    cost,
    yieldAmount,
    price,
    revenue,
    profit
  };
}

function clearTable() {
  recordsBody.innerHTML = "";
}

function showEmptyState() {
  clearTable();

  const row = document.createElement("tr");
  row.className = "empty-row";

  const cell = document.createElement("td");
  cell.colSpan = 6;
  cell.textContent = "No records added yet.";

  row.appendChild(cell);
  recordsBody.appendChild(row);
}

function renderTable() {
  if (records.length === 0) {
    showEmptyState();
    return;
  }

  clearTable();

  records.forEach((record) => {
    const row = document.createElement("tr");

    const values = [
      record.crop,
      formatCurrency(record.cost),
      record.yieldAmount,
      formatCurrency(record.price),
      formatCurrency(record.revenue),
      formatCurrency(record.profit)
    ];

    values.forEach((value, index) => {
      const cell = document.createElement("td");
      cell.textContent = value;

      if (index === 5) {
        cell.className = record.profit >= 0 ? "profit-text" : "loss-text";
      }

      row.appendChild(cell);
    });

    recordsBody.appendChild(row);
  });
}

function renderSummary() {
  const totals = records.reduce(
    (summary, record) => {
      summary.cost += record.cost;
      summary.revenue += record.revenue;
      summary.profit += record.profit;
      return summary;
    },
    { cost: 0, revenue: 0, profit: 0 }
  );

  totalRecordsEl.textContent = records.length;
  totalCostEl.textContent = formatCurrency(totals.cost);
  totalRevenueEl.textContent = formatCurrency(totals.revenue);
  totalProfitEl.textContent = formatCurrency(totals.profit);
  totalProfitEl.className = totals.profit >= 0 ? "profit-text" : "loss-text";

  if (records.length === 0) {
    topCropEl.textContent = "No data yet";
    return;
  }

  const cropProfits = getProfitByCrop();
  const topCrop = cropProfits.reduce((best, current) =>
    current.profit > best.profit ? current : best
  );

  topCropEl.textContent = `${topCrop.crop} (${formatCurrency(topCrop.profit)})`;
}

function getProfitByCrop() {
  const totals = {};

  records.forEach((record) => {
    if (!totals[record.crop]) {
      totals[record.crop] = 0;
    }

    totals[record.crop] += record.profit;
  });

  return Object.keys(totals).map((crop) => ({
    crop,
    profit: totals[crop]
  }));
}

function drawRoundedRect(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, Math.abs(height) / 2);

  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
  ctx.fill();
}

function renderChart() {
  const ctx = chartCanvas.getContext("2d");
  const data = getProfitByCrop().sort((a, b) => b.profit - a.profit);

  const cssWidth = chartCanvas.clientWidth;
  const cssHeight = chartCanvas.clientHeight;
  const dpr = window.devicePixelRatio || 1;

  chartCanvas.width = cssWidth * dpr;
  chartCanvas.height = cssHeight * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cssWidth, cssHeight);

  ctx.font = '14px "Segoe UI", Tahoma, sans-serif';
  ctx.fillStyle = "#647364";

  if (data.length === 0) {
    ctx.textAlign = "center";
    ctx.fillText("Add records to view the profit chart.", cssWidth / 2, cssHeight / 2);
    return;
  }

  const padding = {
    top: 24,
    right: 18,
    bottom: 62,
    left: 58
  };

  const chartWidth = cssWidth - padding.left - padding.right;
  const chartHeight = cssHeight - padding.top - padding.bottom;

  const maxProfit = Math.max(...data.map((item) => item.profit), 0);
  const minProfit = Math.min(...data.map((item) => item.profit), 0);
  const range = maxProfit - minProfit || 1;
  const zeroY = padding.top + (maxProfit / range) * chartHeight;

  ctx.strokeStyle = "#d9cfba";
  ctx.lineWidth = 1;

  for (let i = 0; i <= 4; i += 1) {
    const y = padding.top + (chartHeight / 4) * i;
    ctx.beginPath();
    ctx.moveTo(padding.left, y);
    ctx.lineTo(cssWidth - padding.right, y);
    ctx.stroke();
  }

  ctx.strokeStyle = "#8f9a8a";
  ctx.beginPath();
  ctx.moveTo(padding.left, zeroY);
  ctx.lineTo(cssWidth - padding.right, zeroY);
  ctx.stroke();

  const slotWidth = chartWidth / data.length;
  const barWidth = Math.min(58, slotWidth * 0.6);

  data.forEach((item, index) => {
    const barHeight = (Math.abs(item.profit) / range) * chartHeight;
    const x = padding.left + slotWidth * index + (slotWidth - barWidth) / 2;
    const y = item.profit >= 0 ? zeroY - barHeight : zeroY;

    ctx.fillStyle = item.profit >= 0 ? "#3d7a43" : "#b4493f";
    drawRoundedRect(ctx, x, y, barWidth, barHeight, 10);

    ctx.fillStyle = "#203126";
    ctx.textAlign = "center";
    ctx.font = '12px "Segoe UI", Tahoma, sans-serif';
    ctx.fillText(item.crop.slice(0, 10), x + barWidth / 2, cssHeight - 20);

    ctx.fillStyle = "#647364";
    ctx.font = '11px "Segoe UI", Tahoma, sans-serif';
    const valueY = item.profit >= 0 ? y - 8 : y + barHeight + 16;
    ctx.fillText(formatCurrency(item.profit), x + barWidth / 2, valueY);
  });
}

function renderApp() {
  renderTable();
  renderSummary();
  renderChart();
}

form.addEventListener("submit", (event) => {
  event.preventDefault();

  const cropInput = document.getElementById("crop");
  const costInput = document.getElementById("cost");
  const yieldInput = document.getElementById("yieldAmount");
  const priceInput = document.getElementById("price");

  const crop = cropInput.value.trim();
  const cost = Number(costInput.value);
  const yieldAmount = Number(yieldInput.value);
  const price = Number(priceInput.value);

  if (!crop) {
    cropInput.focus();
    return;
  }

  const newRecord = createRecord(crop, cost, yieldAmount, price);
  records.unshift(newRecord);

  saveRecords();
  renderApp();

  form.reset();
  cropInput.focus();
});

clearBtn.addEventListener("click", () => {
  records = [];
  saveRecords();
  renderApp();
});

window.addEventListener("resize", renderChart);

renderApp();