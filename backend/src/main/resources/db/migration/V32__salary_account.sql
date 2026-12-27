-- a salary account: one that only receives the pay, then the money moves on from it
ALTER TABLE finance_accounts DROP CONSTRAINT ck_fin_account_kind;
ALTER TABLE finance_accounts ADD CONSTRAINT ck_fin_account_kind CHECK (kind IN ('CHECKING', 'SALARY', 'WALLET', 'SAVINGS', 'INVESTMENT', 'CRYPTO', 'PREPAID'));
