import type { AccountsRuntime } from '../../runtime/accounts';

/** No account data service: the only features that read `runtime.accounts` are not in this edition. */
export const startAccounts = (..._: unknown[]) => undefined as unknown as AccountsRuntime;
