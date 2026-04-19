/**
 * useAtmCore — Pure TypeScript singly linked list ATM backend
 * with localStorage persistence. Replaces the WASM-dependent version.
 *
 * Persistence: every mutation is serialised to localStorage['nexus_atm_db']
 * so accounts, balances, and full transaction history survive page reloads.
 */
import { useState, useCallback } from 'react';

/* ─── Types ──────────────────────────────────────────────────────── */

export interface AtmResponse {
  ok: boolean;
  err?: string;
  balance?: number;
}

export interface AccountInfo {
  accountNumber: number;
  ownerName: string;
  balance: number;
}

interface Transaction {
  description: string;
  amount: number;       // positive = credit, negative = debit
  balance: number;      // balance after this tx
  timestamp: number;
}

interface AccountNode {
  accountNumber: number;
  ownerName: string;
  pin: number;          // stored as plain number (not hashed – mirrors original C impl)
  balance: number;
  transactions: Transaction[];
  next: number | null;  // accountNumber of next node (null = tail)
}

interface AtmDB {
  head: number | null;                      // accountNumber of head node
  accounts: Record<number, AccountNode>;    // map for O(1) lookup
}

/* ─── Persistence helpers ────────────────────────────────────────── */

const STORAGE_KEY = 'nexus_atm_db';

function loadDB(): AtmDB {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as AtmDB;
  } catch { /* ignore */ }
  return { head: null, accounts: {} };
}

function saveDB(db: AtmDB): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch { /* quota exceeded — fail silently */ }
}

/* ─── Linked-list operations (pure, no mutation of passed db) ─────── */

function dbInsert(db: AtmDB, node: Omit<AccountNode, 'next'>): { db: AtmDB; ok: boolean; err?: string } {
  if (db.accounts[node.accountNumber]) {
    return { db, ok: false, err: 'ACCOUNT NUMBER ALREADY EXISTS' };
  }
  const newNode: AccountNode = { ...node, next: null };

  // Append at tail (preserves insertion order like original C linked list)
  if (db.head === null) {
    return {
      db: { head: node.accountNumber, accounts: { [node.accountNumber]: newNode } },
      ok: true,
    };
  }

  // Find tail
  const accounts = { ...db.accounts };
  let cur = db.head;
  while (accounts[cur].next !== null) cur = accounts[cur].next!;
  accounts[cur] = { ...accounts[cur], next: node.accountNumber };
  accounts[node.accountNumber] = newNode;

  return { db: { ...db, accounts }, ok: true };
}

function dbFind(db: AtmDB, accNum: number): AccountNode | null {
  return db.accounts[accNum] ?? null;
}

function dbUpdate(db: AtmDB, updated: AccountNode): AtmDB {
  return { ...db, accounts: { ...db.accounts, [updated.accountNumber]: updated } };
}

/* ─── Hook ───────────────────────────────────────────────────────── */

export function useAtmCore() {
  // Load DB once (it is re-read from localStorage on each mutation but
  // we keep a React state copy so components re-render on change).
  const [db, setDb] = useState<AtmDB>(() => loadDB());
  const [sessionAccNum, setSessionAccNum] = useState<number | null>(null);

  const persist = useCallback((newDb: AtmDB) => {
    saveDB(newDb);
    setDb(newDb);
  }, []);

  /* ── createAccount ─────────────────────────────────────────────── */
  const createAccount = useCallback(
    (accountNumber: string, pin: string, ownerName: string): AtmResponse => {
      const acc = Number(accountNumber);
      const p   = Number(pin);

      if (
        !Number.isInteger(acc) ||
        acc < 100000000000 ||   // 12 digits
        acc > 999999999999
      ) return { ok: false, err: 'ACCOUNT NUMBER MUST BE 12 DIGITS' };

      if (
        !Number.isInteger(p) ||
        p < 100000 ||           // 6 digits
        p > 999999
      ) return { ok: false, err: 'PIN MUST BE 6 DIGITS' };

      if (!ownerName || ownerName.trim().length < 2)
        return { ok: false, err: 'PLEASE ENTER A VALID NAME' };

      const freshDb  = loadDB(); // re-read in case another tab wrote
      const { db: newDb, ok, err } = dbInsert(freshDb, {
        accountNumber: acc,
        ownerName: ownerName.trim(),
        pin: p,
        balance: 0,
        transactions: [],
      });

      if (!ok) return { ok: false, err };
      persist(newDb);
      return { ok: true };
    },
    [persist]
  );

  /* ── login ─────────────────────────────────────────────────────── */
  const login = useCallback(
    (accountNumber: string, pin: string): AtmResponse => {
      const acc = Number(accountNumber);
      const p   = Number(pin);
      const freshDb = loadDB();
      const node = dbFind(freshDb, acc);
      if (!node) return { ok: false, err: 'ACCOUNT NOT FOUND' };
      if (node.pin !== p) return { ok: false, err: 'INCORRECT PIN' };
      setDb(freshDb);   // sync state
      setSessionAccNum(acc);
      return { ok: true };
    },
    []
  );

  /* ── logout ────────────────────────────────────────────────────── */
  const logout = useCallback(() => {
    setSessionAccNum(null);
  }, []);

  /* ── deposit ───────────────────────────────────────────────────── */
  const deposit = useCallback(
    (amount: number): AtmResponse => {
      if (!sessionAccNum) return { ok: false, err: 'NOT LOGGED IN' };
      if (amount <= 0)    return { ok: false, err: 'INVALID AMOUNT' };

      const freshDb = loadDB();
      const node = dbFind(freshDb, sessionAccNum);
      if (!node) return { ok: false, err: 'ACCOUNT NOT FOUND' };

      const newBalance = node.balance + amount;
      const tx: Transaction = {
        description: 'Deposit',
        amount,
        balance: newBalance,
        timestamp: Date.now(),
      };
      const updated: AccountNode = {
        ...node,
        balance: newBalance,
        transactions: [tx, ...node.transactions],
      };
      const newDb = dbUpdate(freshDb, updated);
      persist(newDb);
      return { ok: true, balance: newBalance };
    },
    [sessionAccNum, persist]
  );

  /* ── withdraw ──────────────────────────────────────────────────── */
  const withdraw = useCallback(
    (amount: number): AtmResponse => {
      if (!sessionAccNum) return { ok: false, err: 'NOT LOGGED IN' };
      if (amount <= 0)    return { ok: false, err: 'INVALID AMOUNT' };

      const freshDb = loadDB();
      const node = dbFind(freshDb, sessionAccNum);
      if (!node) return { ok: false, err: 'ACCOUNT NOT FOUND' };
      if (node.balance < amount) return { ok: false, err: 'INSUFFICIENT FUNDS' };

      const newBalance = node.balance - amount;
      const tx: Transaction = {
        description: 'Withdrawal',
        amount: -amount,
        balance: newBalance,
        timestamp: Date.now(),
      };
      const updated: AccountNode = {
        ...node,
        balance: newBalance,
        transactions: [tx, ...node.transactions],
      };
      const newDb = dbUpdate(freshDb, updated);
      persist(newDb);
      return { ok: true, balance: newBalance };
    },
    [sessionAccNum, persist]
  );

  /* ── transfer ──────────────────────────────────────────────────── */
  const transfer = useCallback(
    (toAccNum: string, amount: number): AtmResponse => {
      if (!sessionAccNum) return { ok: false, err: 'NOT LOGGED IN' };
      if (amount <= 0)    return { ok: false, err: 'INVALID AMOUNT' };

      const dest = Number(toAccNum);
      if (dest === sessionAccNum)
        return { ok: false, err: 'CANNOT TRANSFER TO OWN ACCOUNT' };

      const freshDb = loadDB();
      const from = dbFind(freshDb, sessionAccNum);
      const to   = dbFind(freshDb, dest);

      if (!from) return { ok: false, err: 'ACCOUNT NOT FOUND' };
      if (!to)   return { ok: false, err: 'DESTINATION ACCOUNT NOT FOUND' };
      if (from.balance < amount) return { ok: false, err: 'INSUFFICIENT FUNDS' };

      const newFromBalance = from.balance - amount;
      const newToBalance   = to.balance   + amount;

      const txFrom: Transaction = {
        description: `Transfer to ${dest}`,
        amount: -amount,
        balance: newFromBalance,
        timestamp: Date.now(),
      };
      const txTo: Transaction = {
        description: `Transfer from ${sessionAccNum}`,
        amount,
        balance: newToBalance,
        timestamp: Date.now(),
      };

      let newDb = dbUpdate(freshDb, {
        ...from,
        balance: newFromBalance,
        transactions: [txFrom, ...from.transactions],
      });
      newDb = dbUpdate(newDb, {
        ...to,
        balance: newToBalance,
        transactions: [txTo, ...to.transactions],
      });

      persist(newDb);
      return { ok: true, balance: newFromBalance };
    },
    [sessionAccNum, persist]
  );

  /* ── getTransactions ───────────────────────────────────────────── */
  const getTransactions = useCallback((): Transaction[] => {
    if (!sessionAccNum) return [];
    const freshDb = loadDB();
    return freshDb.accounts[sessionAccNum]?.transactions ?? [];
  }, [sessionAccNum, db]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ── currentAccount (derived) ─────────────────────────────────── */
  const currentAccount: AccountInfo | null = (() => {
    if (!sessionAccNum) return null;
    const node = db.accounts[sessionAccNum];
    if (!node) return null;
    return {
      accountNumber: node.accountNumber,
      ownerName: node.ownerName,
      balance: node.balance,
    };
  })();

  return {
    isWasmReady: true,   // always true — no WASM dependency
    currentAccount,
    login,
    logout,
    deposit,
    withdraw,
    transfer,
    changePin: () => ({ ok: false, err: 'NOT IMPLEMENTED' }),
    getTransactions,
    createAccount,
  };
}
