use sha2::{Digest, Sha256};
use subtle::ConstantTimeEq;

use crate::domain::session::Role;

#[derive(Clone)]
pub struct Account {
    pub email: String,
    pub pin: String,
    pub role: Role,
}

/// Configured accounts (conductor and chorister). `Debug` hides the secrets.
#[derive(Clone, Default)]
pub struct CredentialStore {
    accounts: Vec<Account>,
}

impl std::fmt::Debug for CredentialStore {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "CredentialStore({} accounts)", self.accounts.len())
    }
}

fn digest(value: &str) -> [u8; 32] {
    Sha256::digest(value.as_bytes()).into()
}

fn equal_ct(expected: &str, actual: &str) -> bool {
    digest(expected).ct_eq(&digest(actual)).into()
}

pub fn normalize_email(email: &str) -> String {
    email.trim().to_lowercase()
}

pub enum Verification {
    Valid { role: Role, email: String },
    Invalid,
    /// No account is configured at all.
    Misconfigured,
}

impl CredentialStore {
    pub fn new(accounts: Vec<Account>) -> Self {
        let accounts = accounts
            .into_iter()
            .map(|a| Account { email: normalize_email(&a.email), ..a })
            .collect();
        Self { accounts }
    }

    /// Compares every configured account in constant time. It never exits
    /// early, so timing does not reveal which account matched.
    pub fn verify(&self, email: &str, pin: &str) -> Verification {
        if self.accounts.is_empty() {
            return Verification::Misconfigured;
        }
        let email = normalize_email(email);
        let mut found: Option<(Role, String)> = None;
        for account in &self.accounts {
            let email_ok = equal_ct(&account.email, &email);
            let pin_ok = equal_ct(&account.pin, pin);
            if email_ok & pin_ok && found.is_none() {
                found = Some((account.role, account.email.clone()));
            }
        }
        match found {
            Some((role, email)) => Verification::Valid { role, email },
            None => Verification::Invalid,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn store() -> CredentialStore {
        CredentialStore::new(vec![
            Account { email: "Regente@Teste.local".into(), pin: "123456".into(), role: Role::Conductor },
            Account { email: "coral@teste.local".into(), pin: "654321".into(), role: Role::Chorister },
        ])
    }

    #[test]
    fn conductor_credentials_give_conductor_role() {
        match store().verify(" regente@teste.local ", "123456") {
            Verification::Valid { role, .. } => assert_eq!(role, Role::Conductor),
            _ => panic!("expected valid"),
        }
    }

    #[test]
    fn chorister_credentials_give_chorister_role() {
        match store().verify("coral@teste.local", "654321") {
            Verification::Valid { role, .. } => assert_eq!(role, Role::Chorister),
            _ => panic!("expected valid"),
        }
    }

    #[test]
    fn wrong_pin_or_mixed_accounts_are_invalid() {
        assert!(matches!(store().verify("regente@teste.local", "654321"), Verification::Invalid));
        assert!(matches!(store().verify("coral@teste.local", "x"), Verification::Invalid));
    }

    #[test]
    fn empty_store_is_misconfigured() {
        assert!(matches!(CredentialStore::default().verify("a", "b"), Verification::Misconfigured));
    }

    #[test]
    fn debug_does_not_print_secrets() {
        assert!(!format!("{:?}", store()).contains("123456"));
    }
}
