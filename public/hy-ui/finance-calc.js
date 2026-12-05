/* 個人理財指標（與後端 core/personal_finance.py 同一套公式，tests/finance-calc.test.mjs 用同一組範例驗證）。
 * 金額：新台幣／月；比率回小數。缺資料回 null（畫面顯示「—」），不用 0 假裝：
 * - 清單是空的、或任一列數字沒填 → 該加總是 null
 * - 負債清單空的時，只有勾「目前沒有負債」(no_debt) 才算 0
 * - 分母是 0 或 null → 比率是 null
 * 只放公式，不放任何資料。 */
(function (root) {
  function num(v) { return typeof v === 'number' && isFinite(v) ? v : null; }
  function round(v, d) { var f = Math.pow(10, d); return Math.round(v * f) / f; }
  function sum(rows, key) {
    if (!rows || !rows.length) return null;
    var t = 0;
    for (var i = 0; i < rows.length; i++) { var v = num(rows[i][key]); if (v === null) return null; t += v; }
    return round(t, 2);
  }
  function add(a, b) { return a === null || b === null ? null : round(a + b, 2); }
  function ratio(n, d) { return n === null || d === null || d === 0 ? null : round(n / d, 4); }
  function computeMetrics(p) {
    p = p || {};
    var debts = p.debts || [], total = null, pay = null;
    if (debts.length) { total = sum(debts, 'balance'); pay = sum(debts, 'monthly_payment'); }
    else if (p.no_debt) { total = 0; pay = 0; }
    var incomes = p.incomes || [];
    var income = sum(incomes, 'monthly');
    var passive = null;
    if (income !== null) {
      passive = 0;
      incomes.forEach(function (i) { if (i.passive) passive += i.monthly; });
      passive = round(passive, 2);
    }
    var expense = sum(p.expenses || [], 'monthly');
    var outflow = add(expense, pay);
    var funds = num(p.available_funds);
    return {
      total_debt: total,
      monthly_debt_payment: pay,
      monthly_income: income,
      passive_income: passive,
      monthly_expense: expense,
      total_assets: sum(p.assets || [], 'value'),
      net_cash_flow: income === null || outflow === null ? null : round(income - outflow, 2),
      debt_payment_ratio: ratio(pay, income),
      emergency_months: ratio(funds, outflow),
      passive_coverage: ratio(passive, outflow)
    };
  }
  // 每個指標缺了哪些輸入（給畫面說「缺：…」）。
  function missingInputs(p) {
    p = p || {};
    var m = [];
    var debts = p.debts || [];
    if (!debts.length && !p.no_debt) m.push('debts');
    else if (debts.some(function (d) { return num(d.balance) === null || num(d.monthly_payment) === null; })) m.push('debts');
    if (sum(p.incomes || [], 'monthly') === null) m.push('incomes');
    if (sum(p.expenses || [], 'monthly') === null) m.push('expenses');
    if (num(p.available_funds) === null) m.push('available_funds');
    return m;
  }
  var api = { computeMetrics: computeMetrics, missingInputs: missingInputs };
  root.HYFinanceCalc = api;
})(typeof window !== 'undefined' ? window : globalThis);
