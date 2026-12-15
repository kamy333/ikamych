-- One effective observation per expense day, shared by the two loan reports.
CREATE TABLE IF NOT EXISTS loan_report_rates (
    expense_date DATE NOT NULL PRIMARY KEY,
    rate_date DATE NOT NULL,
    chf_per_eur DECIMAL(14,8) NOT NULL,
    usd_per_eur DECIMAL(14,8) NOT NULL,
    fetched_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;
