# HomeSpace finance

Select one branch in Finance → Financial overview. Cash flow measures recorded payments less paid expenses and commissions. Profit & loss uses invoice posting dates, independently of receipt dates. Pick the month or the April–March financial year containing that month. Hide demo records before reviewing actuals.

## Reporting policy

- Amounts are INR stored in integer paise. Invoice totals exclude recorded indirect tax. Issuing an invoice recognizes income. A receipt does not recognize it a second time.
- Rent billed for an owner is a pass-through. Only the recorded management fee contributes to income when settled.
- Expenses use posting dates. Approved commissions use approval dates with payment or creation dates as fallbacks for legacy paid records. Gross approved payroll uses the salary month. Do not enter payroll or commissions a second time as expenses.
- Bookings and refunds of booking deposits do not directly contribute to earnings. Invoice earned sales separately.
- Admins and accountants can post dated P&L adjustments. Use positive amounts for normal balances and negative values for reversals, with a fresh reference and reason. To reclassify an expense, reverse it in operating expenses and enter the same positive amount under direct costs. Review entries before printing.
- The P&L shares account postings with Books. Turn off demo data to compare both. Books excludes demo records. Recorded receipts and expenses use Bank by default. Reclassify cash transactions through a journal. Cash flow remains the operational receipts view and excludes manual journals.

## Books and closing

- In Finance → Financial overview → Books, select the branch and month. Enter opening balances with a journal using Capital or Opening reserves as appropriate. Each voucher needs a unique reference and 2–30 distinct accounts with equal debit and credit totals. Post a reversing journal to correct mistakes.
- The journal is derived from the current operational records plus saved vouchers. It is not an independent immutable event store. Month-end balances include all earlier entries. Cumulative income less expenses appears in equity. Payroll creates salary and deductions payable. Use manual journals to clear these liabilities on payment. Booking advances post to customer deposits and refunds reverse them.
- Clear unclassified GST and adjustment clearing before closure. Admins confirm YYYY-MM and a reason to close through a month. Closing the current month blocks new actual entries for its remaining days. Automatic rent creation skips locked months. Check missed invoices manually after reopening. The most recent boundary can be reopened with an audited reason. Locks survive operational restores. Restore is rejected if frozen entries would differ.
- Tax displays monthly GST account movements, including corrections. Enter the applicable invoice rate and intra-state or inter-state treatment. Input credits require a journal. There is no automatic eligibility, credit utilisation or filing. The ordinary-income 115BAA and single-payment 194-IA worksheets apply specifically to FY 2025–26. They do not post tax, determine applicability or cover other regimes or years.

## Optional RazorpayX statement feed

One company and branch per server configuration. Set these in the server secret manager, never as VITE variables or in source control.

| Variable | Value |
| --- | --- |
| HS_BANK_COMPANY | HomeSpace company UUID |
| HS_BANK_BRANCH | HomeSpace branch UUID |
| HS_BANK_ACCOUNT | RazorpayX account number or customer identifier for the selected mode |
| HS_BANK_KEY | RazorpayX key ID starting with rzp_test_ or rzp_live_ |
| HS_BANK_SECRET | Matching server-side secret |

Restart the company API. Select Bank feed → Load bank statement as the company admin or an assigned accountant. Test keys can reconcile demo rows only. Live keys can reconcile actual rows only. The integration issues GET requests only. Use the narrowest provider permissions available. No transfers are initiated.

Monthly pages use Indian time and hold 25 transactions. Review the bank reference, date and amount before confirmation. Bank transfers match paid receipts. Processed payouts match paid expenses or commissions. The full debit must match, including any provider fees. Split matches, other transaction types and mismatches require manual review. Confirmation fetches the page again and saves the bank ID, reference, bank date and audit entry. CSV receipt matching remains available separately.

Provider documentation: https://razorpay.com/docs/api/x/transactions/fetch-all/
