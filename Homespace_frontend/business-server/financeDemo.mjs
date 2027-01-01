import {today} from "./companyRules.mjs";

export function financeDemo(branch, month) {
  if (typeof month !== "string" || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return { rows: [], slips: [], journal: [] };

  const date = month === today().slice(0, 7) ? today() : month + "-01";
  const sample = (id, title, fields) => ({ id, title, branch, demo: true, created: date, ...fields });
  return {
    rows: [
      sample("demo-invoice", "Brokerage invoice", { kind: "Invoice", state: "Paid", cents: 11800000, taxCents: 1800000, taxScope: "local" }),
      sample("demo-receipt", "Brokerage receipt", { kind: "Payment", state: "Paid", cents: 11800000, invoice: "demo-invoice" }),
      sample("demo-project", "Project advisory invoice", { kind: "Invoice", state: "Due", cents: 4720000, taxCents: 720000, taxScope: "inter", project: "demo-project" }),
      sample("demo-expense", "Office and field expenses", { kind: "Expense", state: "Paid", cents: 2450000 }),
      sample("demo-commission", "Brokerage commission", { kind: "Commissions", state: "Paid", cents: 1250000, approvedOn: date, paidOn: date })
    ],
    slips: [sample("demo-payroll", "Monthly payroll", { month, issued: date, base: 3100000, allowance: 400000, deductions: 200000, net: 3300000 })],
    journal: [sample("demo-capital", "Opening capital", { date, lines: { Bank: 20000000, Capital: -20000000 } })]
  };
}
