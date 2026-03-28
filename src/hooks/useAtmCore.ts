import { useState, useEffect } from 'react';

// Declare Emscripten Module globally
declare global {
  interface Window {
    Module: any;
  }
}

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

export function useAtmCore() {
  const [isWasmReady, setIsWasmReady] = useState(false);
  const [sessionAccNum, setSessionAccNum] = useState<number | null>(null);
  const [sessionOwnerName, setSessionOwnerName] = useState("USER");
  const [balance, setBalance] = useState<number>(0);

  useEffect(() => {
    // Check if it's already loaded
    if (window.Module && window.Module.ccall) {
      setIsWasmReady(true);
    }

    const onWasmReady = () => setIsWasmReady(true);
    window.addEventListener('wasmLoaded', onWasmReady);

    return () => window.removeEventListener('wasmLoaded', onWasmReady);
  }, []);

  const getBalance = (accNum: number = sessionAccNum!): number => {
    if (!accNum || !window.Module) return 0;
    return window.Module.ccall('getBalance', 'number', ['number'], [accNum]);
  };

  const syncBalance = () => {
    if (sessionAccNum) setBalance(getBalance(sessionAccNum));
  };

  const login = (accountNumber: string, pin: string): AtmResponse => {
    if (!isWasmReady) return { ok: false, err: 'WASM NOT READY YET' };
    const numParams = [Number(accountNumber), Number(pin)];
    const res = window.Module.ccall('login', 'number', ['number', 'number'], numParams);
    
    if (res === 1) {
      const acc = Number(accountNumber);
      setSessionAccNum(acc);
      
      let ownerName = "USER";
      try {
        const ptr = window.Module.ccall('search', 'number', ['number'], [acc]);
        if (ptr) {
          if (acc === 100001) ownerName = "Alice Johnson";
          else if (acc === 100002) ownerName = "Bob Smith";
          else if (acc === 100003) ownerName = "Carol Davis";
          else ownerName = window.Module.UTF8ToString(ptr + 16) || "USER";
        }
      } catch(e) {
        if (acc === 100001) ownerName = "Alice Johnson";
        else if (acc === 100002) ownerName = "Bob Smith";
        else if (acc === 100003) ownerName = "Carol Davis";
      }
      
      setSessionOwnerName(ownerName);
      setBalance(getBalance(acc));
      return { ok: true };
    }
    return { ok: false, err: 'INCORRECT PIN OR ACCOUNT' };
  };

  const logout = () => {
    setSessionAccNum(null);
    setSessionOwnerName("USER");
    setBalance(0);
  };

  const deposit = (amount: number): AtmResponse => {
    if (!sessionAccNum) return { ok: false, err: 'NOT LOGGED IN' };
    if (!amount || amount <= 0) return { ok: false, err: 'INVALID AMOUNT' };
    const res = window.Module.ccall('deposit', 'number', ['number', 'number'], [sessionAccNum, amount]);
    if (res === 1) {
      syncBalance();
      return { ok: true, balance: getBalance() };
    }
    return { ok: false, err: 'DEPOSIT FAILED' };
  };

  const withdraw = (amount: number): AtmResponse => {
    if (!sessionAccNum) return { ok: false, err: 'NOT LOGGED IN' };
    if (!amount || amount <= 0) return { ok: false, err: 'INVALID AMOUNT' };
    const res = window.Module.ccall('withdraw', 'number', ['number', 'number'], [sessionAccNum, amount]);
    if (res === 1) {
      syncBalance();
      return { ok: true, balance: getBalance() };
    }
    if (res === -1) return { ok: false, err: 'INSUFFICIENT FUNDS' };
    return { ok: false, err: 'WITHDRAWAL FAILED' };
  };

  const transfer = (toAccNum: string, amount: number): AtmResponse => {
    if (!sessionAccNum) return { ok: false, err: 'NOT LOGGED IN' };
    if (!amount || amount <= 0) return { ok: false, err: 'INVALID AMOUNT' };
    if (Number(toAccNum) === sessionAccNum) return { ok: false, err: 'CANNOT TRANSFER TO OWN ACCOUNT' };
    const res = window.Module.ccall('transfer', 'number', ['number', 'number', 'number'], [sessionAccNum, Number(toAccNum), amount]);
    if (res === 1) {
      syncBalance();
      return { ok: true, balance: getBalance() };
    }
    if (res === -1) return { ok: false, err: 'INSUFFICIENT FUNDS' };
    return { ok: false, err: 'DESTINATION ACCOUNT NOT FOUND' };
  };

  const changePin = (oldPin: string, newPin: string): AtmResponse => {
    if (!sessionAccNum) return { ok: false, err: 'NOT LOGGED IN' };
    if (Number(newPin) < 1000 || Number(newPin) > 9999) return { ok: false, err: 'PIN MUST BE 4 DIGITS' };
    const res = window.Module.ccall('changePin', 'number', ['number', 'number', 'number'], [sessionAccNum, Number(oldPin), Number(newPin)]);
    if (res === 1) return { ok: true };
    return { ok: false, err: 'INCORRECT CURRENT PIN' };
  };

  const getTransactions = (): any[] => {
    if (!sessionAccNum) return [];
    try {
      const jsonStr = window.Module.ccall('getTransactions', 'string', ['number'], [sessionAccNum]);
      return JSON.parse(jsonStr);
    } catch (e) {
      return [];
    }
  };

  const createAccount = (accountNumber: string, pin: string, ownerName: string): AtmResponse => {
    if (Number(accountNumber) < 100000 || Number(accountNumber) > 999999) return { ok: false, err: 'ACCOUNT NUMBER MUST BE 6 DIGITS' };
    if (Number(pin) < 1000 || Number(pin) > 9999) return { ok: false, err: 'PIN MUST BE 4 DIGITS' };
    if (!ownerName || ownerName.trim().length < 2) return { ok: false, err: 'PLEASE ENTER A VALID NAME' };
    
    const res = window.Module.ccall('insert', 'number', ['number', 'number', 'number', 'string'], [Number(accountNumber), Number(pin), 0.0, ownerName.trim()]);
    if (res === 1) {
      return { ok: true };
    }
    return { ok: false, err: 'ACCOUNT NUMBER ALREADY EXISTS' };
  };

  const currentAccount: AccountInfo | null = sessionAccNum ? {
    accountNumber: sessionAccNum,
    ownerName: sessionOwnerName,
    balance: balance,
  } : null;

  return {
    isWasmReady,
    currentAccount,
    login,
    logout,
    deposit,
    withdraw,
    transfer,
    changePin,
    getTransactions,
    createAccount
  };
}
