/**
 * Espejo del catálogo real de permisos que expone el backend en
 * GET /v1/identity/modules (consumido en /api/roles/modules).
 * Los valores deben coincidir EXACTAMENTE con `permissionName` tal cual
 * viene en ese endpoint, porque son los mismos strings que llegan en el
 * claim `PermissionClaim` del JWT y contra los que compara `useUserStore.can`.
 * La mayoría llevan el módulo repetido dos veces (ej. "Bank.Bank.View"),
 * pero Identity usa un solo nivel de submódulo (ej. "Identity.User.View",
 * "Identity.Role.View") y Reward.Ledger no sigue el patrón de su hermano
 * (es "Reward.Ledger.View", no "Reward.Reward.View"). Confirmado contra el
 * PermissionClaim real de un usuario en 2026-08-04.
 */
export const PERMISSIONS = {
  // Módulo: Identity
  USER_VIEW: 'Identity.User.View',
  USER_CREATE: 'Identity.User.Create',
  USER_EDIT: 'Identity.User.Edit',
  USER_DELETE: 'Identity.User.Delete',

  ROLE_VIEW: 'Identity.Role.View',
  ROLE_CREATE: 'Identity.Role.Create',
  ROLE_EDIT: 'Identity.Role.Edit',
  ROLE_DELETE: 'Identity.Role.Delete',

  // Módulo: Bank
  BANK_VIEW: 'Bank.Bank.View',
  BANK_CREATE: 'Bank.Bank.Create',
  BANK_EDIT: 'Bank.Bank.Edit',
  BANK_DELETE: 'Bank.Bank.Delete',

  // Módulo: Company
  ACCOUNTING_CONCEPT_VIEW: 'Company.AccountingConcept.View',
  ACCOUNTING_CONCEPT_CREATE: 'Company.AccountingConcept.Create',
  ACCOUNTING_CONCEPT_EDIT: 'Company.AccountingConcept.Edit',
  ACCOUNTING_CONCEPT_DELETE: 'Company.AccountingConcept.Delete',

  BRANCH_VIEW: 'Company.Branch.View',
  BRANCH_CREATE: 'Company.Branch.Create',
  BRANCH_EDIT: 'Company.Branch.Edit',
  BRANCH_DELETE: 'Company.Branch.Delete',

  JOB_ROLE_VIEW: 'Company.JobRole.View',
  JOB_ROLE_CREATE: 'Company.JobRole.Create',
  JOB_ROLE_EDIT: 'Company.JobRole.Edit',
  JOB_ROLE_DELETE: 'Company.JobRole.Delete',

  ACCOUNT_BANK_VIEW: 'Company.AccountBank.View',
  ACCOUNT_BANK_CREATE: 'Company.AccountBank.Create',
  ACCOUNT_BANK_EDIT: 'Company.AccountBank.Edit',
  ACCOUNT_BANK_DELETE: 'Company.AccountBank.Delete',

  // El backend no tiene un permiso propio para el acceso de empleados a sucursales:
  // GET /identity/branches/employees-access y /identity/user/{id}/branches exigen
  // Identity.User.View, y PUT /identity/user/{id}/branches exige Identity.User.Edit.
  BRANCH_EMPLOYEE_ACCESS_VIEW: 'Identity.User.View',
  BRANCH_EMPLOYEE_ACCESS_EDIT: 'Identity.User.Edit',

  // Módulo: Employee
  EMPLOYEE_VIEW: 'Employee.Employee.View',
  EMPLOYEE_CREATE: 'Employee.Employee.Create',
  EMPLOYEE_EDIT: 'Employee.Employee.Edit',
  EMPLOYEE_DELETE: 'Employee.Employee.Delete',

  // Módulo: Client
  CLIENT_VIEW: 'Client.Client.View',
  CLIENT_CREATE: 'Client.Client.Create',
  CLIENT_EDIT: 'Client.Client.Edit',
  CLIENT_DELETE: 'Client.Client.Delete',

  // Módulo: Article
  ARTICLE_VIEW: 'Article.Article.View',
  ARTICLE_CREATE: 'Article.Article.Create',
  ARTICLE_EDIT: 'Article.Article.Edit',
  ARTICLE_DELETE: 'Article.Article.Delete',
  ARTICLE_PRICE_CATEGORY_VIEW: 'Article.PriceCategory.View',
  ARTICLE_PRICE_CATEGORY_CREATE: 'Article.PriceCategory.Create',
  ARTICLE_PRICE_CATEGORY_EDIT: 'Article.PriceCategory.Edit',

  // Módulo: Invoice
  INVOICE_VIEW: 'Invoice.Invoice.View',
  INVOICE_CREATE: 'Invoice.Invoice.Create',
  INVOICE_EDIT: 'Invoice.Invoice.Edit',
  INVOICE_VOID: 'Invoice.Invoice.Void',
  INVOICE_IMPORT_HISTORICAL: 'Invoice.Invoice.ImportHistorical',

  // Módulo: Reward
  INCENTIVE_RULE_VIEW: 'Reward.IncentiveRule.View',
  INCENTIVE_RULE_CREATE: 'Reward.IncentiveRule.Create',
  INCENTIVE_RULE_EDIT: 'Reward.IncentiveRule.Edit',
  INCENTIVE_RULE_DELETE: 'Reward.IncentiveRule.Delete',

  LEDGER_VIEW: 'Reward.Ledger.View',
  LEDGER_RECALCULATE: 'Reward.Ledger.Recalculate',
  LEDGER_CLOSE: 'Reward.Ledger.Close',
  LEDGER_EDIT: 'Reward.Ledger.Edit',
  LEDGER_DELIVER: 'Reward.Ledger.Deliver',

  MONTHLY_COUPON_ACCRUAL_VIEW: 'Reward.MonthlyCouponAccrual.View',
  MONTHLY_COUPON_ACCRUAL_EDIT: 'Reward.MonthlyCouponAccrual.Edit',
  MONTHLY_COUPON_ACCRUAL_RUN: 'Reward.MonthlyCouponAccrual.Run',

  // Módulo: Billing
  CASH_REGISTER_VIEW: 'Billing.CashRegister.View',
  CASH_REGISTER_CREATE: 'Billing.CashRegister.Create',
  CASH_REGISTER_EDIT: 'Billing.CashRegister.Edit',
  CASH_REGISTER_DELETE: 'Billing.CashRegister.Delete',

  CASH_OUTFLOW_VIEW: 'Billing.CashOutflow.View',
  CASH_OUTFLOW_CREATE: 'Billing.CashOutflow.Create',
  CASH_OUTFLOW_VOID: 'Billing.CashOutflow.Void',
  CASH_OUTFLOW_EDIT: 'Billing.CashOutflow.Edit',
  CASH_OUTFLOW_DELETE: 'Billing.CashOutflow.Delete',

  CASH_INFLOW_VIEW: 'Billing.CashInflow.View',
  CASH_INFLOW_CREATE: 'Billing.CashInflow.Create',
  CASH_INFLOW_VOID: 'Billing.CashInflow.Void',
  CASH_INFLOW_EDIT: 'Billing.CashInflow.Edit',
  CASH_INFLOW_DELETE: 'Billing.CashInflow.Delete',

  CASH_LEDGER_VIEW: 'Billing.CashLedger.View',

  COLLECTION_VIEW: 'Billing.Collection.View',
  COLLECTION_CREATE: 'Billing.Collection.Create',
  COLLECTION_VOID: 'Billing.Collection.Void',

  BANK_TRANSFER_VIEW: 'Billing.BankTransfer.View',
  BANK_TRANSFER_CREATE: 'Billing.BankTransfer.Create',
  BANK_TRANSFER_EDIT: 'Billing.BankTransfer.Edit',
  BANK_TRANSFER_APPLY: 'Billing.BankTransfer.Apply',
  BANK_TRANSFER_VOID_APPLICATION: 'Billing.BankTransfer.VoidApplication',

  EXCHANGE_RATE_VIEW: 'Billing.ExchangeRate.View',
  EXCHANGE_RATE_CREATE: 'Billing.ExchangeRate.Create',
  EXCHANGE_RATE_EDIT: 'Billing.ExchangeRate.Edit',
  EXCHANGE_RATE_DELETE: 'Billing.ExchangeRate.Delete',

  CREDIT_NOTE_VIEW: 'Billing.CreditNote.View',
  CREDIT_NOTE_CREATE: 'Billing.CreditNote.Create',
  CREDIT_NOTE_EDIT: 'Billing.CreditNote.Edit',
  CREDIT_NOTE_ISSUE: 'Billing.CreditNote.Issue',
  CREDIT_NOTE_VOID: 'Billing.CreditNote.Void',

  CASH_MANAGEMENT_VIEW: 'Billing.CashManagement.View',
  CASH_MANAGEMENT_OPEN: 'Billing.CashManagement.Open',
  CASH_MANAGEMENT_CLOSE: 'Billing.CashManagement.Close',

  CURRENCY_CONVERSION_VIEW: 'Billing.CurrencyConversion.View',
  CURRENCY_CONVERSION_CREATE: 'Billing.CurrencyConversion.Create',
  CURRENCY_CONVERSION_VOID: 'Billing.CurrencyConversion.Void',

  // Módulo: Report (permiso único que cubre todos los reportes operativos)
  REPORT_VIEW: 'Report.Report.View',
} as const;
