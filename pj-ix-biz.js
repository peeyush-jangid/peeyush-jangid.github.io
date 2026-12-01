/* ===== Business & Finance Intelligence (Invoice and GST tools already exist, so not repeated) ===== */
(function () {
  const X = IX, B = 'biz';
  const csv = async v => { const t = v.file ? await X.fileText(v.file) : v.data; const r = X.csv(String(t || '')); if (r.length < 2) throw new Error('Header row aur data chahiye.'); return r; };
  const series = s => { const a = String(s).split(/[\n,;]+/).map(X.num).filter(n => n != null); if (a.length < 3) throw new Error('Kam se kam 3 numbers daalein.'); return a; };
  const fit = y => { const n = y.length, mx = (n - 1) / 2, my = y.reduce((a, b) => a + b) / n; let u = 0, d = 0; y.forEach((v, i) => { u += (i - mx) * (v - my); d += (i - mx) ** 2; }); return { m: u / d, c: my - u / d * mx }; };

  X.tool(B, 'bi-dashboard', '📊', 'Business Intelligence Dashboard', 'Upload CSV or Excel, get KPIs and charts', el => {
    let data = null;
    X.form(el, {
      fields: [['file', 'CSV / Excel file', 'file', '.csv,.xlsx,.xls,.txt'], ['data', 'Or paste CSV', 'area', 'Month,Region,Sales\nJan,North,1200\nJan,South,900\nFeb,North,1500\nFeb,South,1100']], button: 'Build dashboard',
      run: async (v, out) => {
        data = await csv(v);
        const [head, ...rows] = data;
        const numeric = head.map((_, i) => rows.filter(r => X.num(r[i]) != null).length > rows.length * .7);
        const nums = head.map((_, i) => i).filter(i => numeric[i]), cats = head.map((_, i) => i).filter(i => !numeric[i]);
        if (!nums.length) throw new Error('Koi numeric column nahi mila.');
        let html = X.kpi([['Rows', String(rows.length)], ...nums.slice(0, 5).map(i => ['Total ' + head[i], inr(rows.reduce((a, r) => a + (X.num(r[i]) || 0), 0))])]);
        cats.slice(0, 4).forEach(c => nums.slice(0, 2).forEach(n => {
          const m = new Map(); rows.forEach(r => m.set(r[c], (m.get(r[c]) || 0) + (X.num(r[n]) || 0)));
          html += `<h4>${esc(head[n])} by ${esc(head[c])}</h4>` + X.bars([...m].slice(0, 15));
        }));
        out.innerHTML = html;
      }
    });
  });
  X.simple(B, 'revenue-forecast', '📈', 'Revenue Forecasting', 'Trend-based forecast from past values', {
    fields: [['data', 'Past monthly revenue (comma or line separated)', 'area', '100000, 112000, 118000, 131000, 140000, 152000'], ['n', 'Months to forecast', 'num', 6]], button: 'Forecast',
    note: 'Seedhi trend line (linear regression) hai; season ya market change shamil nahi.',
    run: (v, out) => {
      const y = series(v.data), { m, c } = fit(y), n = Math.max(1, Math.min(36, Math.round(v.n)));
      const f = Array.from({ length: n }, (_, i) => Math.max(0, m * (y.length + i) + c));
      const err = Math.sqrt(y.reduce((a, val, i) => a + (val - m * i - c) ** 2, 0) / y.length);
      out.innerHTML = X.kpi([['Trend per month', cur(m)], ['Typical error', '± ' + cur(err)], ['Forecast total', cur(f.reduce((a, b) => a + b))]]) + X.bars([...y.map((val, i) => ['Month ' + (i + 1), val]), ...f.map((val, i) => ['Forecast ' + (y.length + i + 1), Math.round(val)])]);
    }
  });
  X.simple(B, 'churn-analyzer', '🚪', 'Customer Churn Analyzer', 'Who is at risk of leaving', {
    fields: [['data', 'Name, days since last purchase, orders in last year', 'area', 'Asha, 12, 9\nRavi, 95, 2\nNeha, 200, 1'], ['start', 'Customers at period start', 'num', 200], ['lost', 'Customers lost in period', 'num', 14]], button: 'Analyze',
    run: (v, out) => {
      const r = X.pairs(v.data).filter(a => a.length >= 3 && X.num(a[1]) != null).map(([n, d, o]) => { const s = Math.min(100, Math.round(Math.min(+d, 180) / 180 * 70 + Math.max(0, 6 - +o) / 6 * 30)); return [n, +d, +o, s, s >= 60 ? 'High' : s >= 35 ? 'Medium' : 'Low']; }).sort((a, b) => b[3] - a[3]);
      const rate = v.start > 0 ? v.lost / v.start * 100 : 0;
      out.innerHTML = X.kpi([['Churn rate', rate.toFixed(1) + '%'], ['Retention', (100 - rate).toFixed(1) + '%'], ['High risk customers', String(r.filter(x => x[4] === 'High').length)]]) + X.table(['Customer', 'Days idle', 'Orders', 'Risk score', 'Risk'], r);
    }
  });
  X.simple(B, 'sales-funnel', '🔻', 'Sales Funnel Analyzer', 'Conversion and drop-off by stage', {
    fields: [['data', 'Stage, count (top to bottom)', 'area', 'Visitors, 10000\nLeads, 1200\nDemo, 300\nCustomers, 60']], button: 'Analyze',
    run: (v, out) => {
      const s = X.pairs(v.data).map(a => [a[0], X.num(a.slice(1).join(''))]).filter(a => a[1] != null);
      if (s.length < 2 || !s[0][1]) throw new Error('Kam se kam 2 stages daalein.');
      const rows = s.map(([n, c], i) => [n, c, i ? (s[i - 1][1] ? (c / s[i - 1][1] * 100).toFixed(1) : '0') + '%' : '—', (c / s[0][1] * 100).toFixed(1) + '%']);
      const worst = s.slice(1).map(([n, c], i) => [s[i][0] + ' → ' + n, s[i][1] ? c / s[i][1] : 0]).sort((a, b) => a[1] - b[1])[0];
      out.innerHTML = X.bars(s) + X.table(['Stage', 'Count', 'From previous', 'From top'], rows) + `<p class="note">Sabse bada drop: ${esc(worst[0])}</p>`;
    }
  });
  X.track(B, 'expense-intelligence', '💸', 'Expense Intelligence', 'Track spending by category and month', {
    fields: [['item', 'Expense'], ['amount', 'Amount', 'num'], ['cat', 'Category', 'select', ['Food', 'Travel', 'Rent', 'Bills', 'Shopping', 'Health', 'Business', 'Other']], ['date', 'Date', 'date', todayStr()]],
    summary: r => {
      const by = k => { const m = {}; r.forEach(x => { const key = k(x); m[key] = (m[key] || 0) + (+x.amount || 0); }); return Object.entries(m); };
      return X.kpi([['Total', cur(r.reduce((a, x) => a + (+x.amount || 0), 0))], ['This month', cur(r.filter(x => String(x.date).slice(0, 7) === todayStr().slice(0, 7)).reduce((a, x) => a + (+x.amount || 0), 0))]]) + '<h4>By category</h4>' + X.bars(by(x => x.cat).sort((a, b) => b[1] - a[1])) + '<h4>By month</h4>' + X.bars(by(x => String(x.date).slice(0, 7)).sort().slice(-12));
    }
  });
  X.simple(B, 'profitability', '💹', 'Profitability Analyzer', 'Margins and break-even by product', {
    fields: [['data', 'Product, selling price, unit cost, units sold', 'area', 'Pen, 20, 12, 1000\nBook, 150, 110, 200'], ['fixed', 'Fixed costs', 'num', 5000]], button: 'Analyze',
    run: (v, out) => {
      const r = X.pairs(v.data).filter(a => a.length >= 4).map(([n, p, c, q]) => ({ n, p: +p || 0, c: +c || 0, q: +q || 0 }));
      if (!r.length) throw new Error('Products daalein.');
      const rev = r.reduce((a, x) => a + x.p * x.q, 0), gross = r.reduce((a, x) => a + (x.p - x.c) * x.q, 0), cm = rev ? gross / rev : 0;
      out.innerHTML = X.kpi([['Revenue', cur(rev)], ['Gross profit', cur(gross)], ['Net profit', cur(gross - v.fixed)], ['Gross margin', (cm * 100).toFixed(1) + '%'], ['Break-even revenue', cm > 0 ? cur(v.fixed / cm) : 'Not reachable']]) + X.table(['Product', 'Margin per unit', 'Margin %', 'Total profit'], r.map(x => [x.n, cur(x.p - x.c), x.p ? ((x.p - x.c) / x.p * 100).toFixed(1) + '%' : '—', cur((x.p - x.c) * x.q)]));
    }
  });
  X.aiTool(B, 'business-plan', '📋', 'Business Plan Generator', 'Structured plan from your idea', {
    fields: [['idea', 'Business idea', 'area'], ['place', 'Location'], ['budget', 'Budget'], ['customers', 'Target customers']],
    task: 'Write a business plan: summary, problem, solution, market, competition, marketing, operations, costs, revenue assumptions (clearly labelled as assumptions), risks and 90-day plan.'
  });
  X.simple(B, 'inventory-forecast', '📦', 'Inventory Forecasting', 'Reorder point and stock-out date', {
    fields: [['data', 'Recent daily sales (units)', 'area', '12, 15, 11, 18, 14, 16, 13'], ['stock', 'Current stock', 'num', 120], ['lead', 'Supplier lead time (days)', 'num', 5], ['safety', 'Safety stock (days)', 'num', 3], ['cover', 'Order to cover (days)', 'num', 30]], button: 'Forecast',
    run: (v, out) => {
      const y = series(v.data), avg = y.reduce((a, b) => a + b) / y.length;
      if (!(avg > 0)) throw new Error('Sales zero se zyada honi chahiye.');
      const rop = Math.ceil(avg * (v.lead + v.safety)), left = v.stock / avg;
      out.innerHTML = X.kpi([['Average daily sales', avg.toFixed(1)], ['Stock lasts', left.toFixed(1) + ' days'], ['Stock-out around', left < 3650 ? X.addDays(todayStr(), Math.floor(left)) : '10+ years'], ['Reorder point', rop + ' units'], ['Order now?', v.stock <= rop ? 'Yes' : 'Not yet'], ['Suggested quantity', Math.max(0, Math.ceil(avg * (v.cover + v.safety) - v.stock)) + ' units']]);
    }
  });
  X.simple(B, 'marketing-roi', '📣', 'Marketing ROI Analyzer', 'ROI, CAC and ROAS per channel', {
    fields: [['data', 'Channel, spend, revenue, new customers', 'area', 'Google Ads, 20000, 64000, 40\nInstagram, 15000, 21000, 25'], ['margin', 'Gross margin %', 'num', 60]], button: 'Analyze',
    run: (v, out) => {
      const r = X.pairs(v.data).filter(a => a.length >= 4 && +a[1] > 0).map(([n, s, rev, c]) => [n, +s, +rev, +c]);
      if (!r.length) throw new Error('Channel data daalein.');
      const roi = x => (x[2] * v.margin / 100 - x[1]) / x[1] * 100;
      r.sort((a, b) => roi(b) - roi(a));
      out.innerHTML = X.bars(r.map(x => [x[0], Math.round(roi(x))]), '% ROI') + X.table(['Channel', 'ROAS', 'ROI (after margin)', 'Cost per customer'], r.map(x => [x[0], (x[2] / x[1]).toFixed(2) + 'x', roi(x).toFixed(1) + '%', x[3] ? cur(x[1] / x[3]) : '—']));
    }
  });
  X.simple(B, 'financial-simulator', '🧮', 'Financial Scenario Simulator', 'Best, base and worst case over months', {
    fields: [['rev', 'Monthly revenue now', 'num', 200000], ['g', 'Monthly growth % (base)', 'num', 5], ['var', 'Variable cost % of revenue', 'num', 45], ['fixed', 'Monthly fixed cost', 'num', 120000], ['cash', 'Cash in hand', 'num', 500000], ['m', 'Months', 'num', 12], ['swing', 'Best/worst growth swing (points)', 'num', 4]], button: 'Simulate',
    run: (v, out) => {
      const n = Math.max(1, Math.min(60, Math.round(v.m)));
      const rows = [['Worst', v.g - v.swing], ['Base', v.g], ['Best', v.g + v.swing]].map(([name, g]) => {
        let rev = v.rev, cash = v.cash, total = 0, low = cash, dead = '';
        for (let i = 1; i <= n; i++) { const p = rev * (1 - v.var / 100) - v.fixed; total += p; cash += p; low = Math.min(low, cash); if (cash < 0 && !dead) dead = 'Month ' + i; rev *= 1 + g / 100; }
        return [name, g + '%', cur(total), cur(cash), cur(low), dead || 'No'];
      });
      out.innerHTML = X.table(['Scenario', 'Growth', 'Total profit', 'Closing cash', 'Lowest cash', 'Cash runs out'], rows);
    }
  });
  X.track(B, 'risk-analyzer', '⚠️', 'Business Risk Analyzer', 'Risk register with scores', {
    fields: [['risk', 'Risk'], ['likely', 'Likelihood (1-5)', 'select', ['1', '2', '3', '4', '5']], ['impact', 'Impact (1-5)', 'select', ['1', '2', '3', '4', '5']], ['owner', 'Owner'], ['plan', 'Mitigation plan']],
    summary: r => '<h4>Priority (likelihood × impact)</h4>' + X.bars(r.map(x => [x.risk, x.likely * x.impact]).sort((a, b) => b[1] - a[1]).slice(0, 12))
  });
})();
