#include <stdio.h>
#include <stdlib.h>
#include <string.h>

/* ─────────────────────────────────────────────────────────
   NEXUS ATM — Singly Linked List Implementation
   Compile with:
   emcc atm.c -o atm_wasm.js -s WASM=1 \
     -s EXPORTED_FUNCTIONS='["_insert","_deleteAccount","_search","_login",
        "_deposit","_withdraw","_transfer","_changePin",
        "_getBalance","_getTransactions","_initDummyAccounts"]' \
     -s EXPORTED_RUNTIME_METHODS='["ccall","cwrap"]'
   ───────────────────────────────────────────────────────── */

#define MAX_TRANSACTIONS 50
#define MAX_NAME_LEN     64
#define MAX_DESC_LEN     128
#define BUFFER_SIZE      8192

/* ── Transaction record ───────────────────────────────── */
typedef struct {
    char   description[MAX_DESC_LEN];
    double amount;
    double balanceAfter;
} Transaction;

/* ── Linked‑list node (one bank account) ─────────────── */
typedef struct Account {
    int             accountNumber;
    int             pin;
    double          balance;
    char            ownerName[MAX_NAME_LEN];
    Transaction     transactions[MAX_TRANSACTIONS];
    int             transactionCount;
    struct Account *next;
} Account;

/* ── List head ───────────────────────────────────────── */
static Account *head = NULL;

/* ─────────────────────────────────────────────────────
   Internal helpers
   ───────────────────────────────────────────────────── */
static Account *createNode(int accountNumber, int pin,
                           double balance, const char *ownerName)
{
    Account *node = (Account *)malloc(sizeof(Account));
    if (!node) return NULL;
    node->accountNumber   = accountNumber;
    node->pin             = pin;
    node->balance         = balance;
    node->transactionCount = 0;
    node->next            = NULL;
    strncpy(node->ownerName, ownerName, MAX_NAME_LEN - 1);
    node->ownerName[MAX_NAME_LEN - 1] = '\0';
    return node;
}

static void addTransaction(Account *acc, const char *desc,
                           double amount, double balanceAfter)
{
    if (acc->transactionCount < MAX_TRANSACTIONS) {
        int i = acc->transactionCount++;
        strncpy(acc->transactions[i].description, desc, MAX_DESC_LEN - 1);
        acc->transactions[i].description[MAX_DESC_LEN - 1] = '\0';
        acc->transactions[i].amount      = amount;
        acc->transactions[i].balanceAfter = balanceAfter;
    } else {
        /* Circular shift — drop oldest */
        memmove(&acc->transactions[0], &acc->transactions[1],
                sizeof(Transaction) * (MAX_TRANSACTIONS - 1));
        int i = MAX_TRANSACTIONS - 1;
        strncpy(acc->transactions[i].description, desc, MAX_DESC_LEN - 1);
        acc->transactions[i].description[MAX_DESC_LEN - 1] = '\0';
        acc->transactions[i].amount      = amount;
        acc->transactions[i].balanceAfter = balanceAfter;
    }
}

/* ─────────────────────────────────────────────────────
   Exported: insert
   Returns 1 on success, 0 if duplicate or malloc fails
   ───────────────────────────────────────────────────── */
int insert(int accountNumber, int pin,
           double balance, const char *ownerName)
{
    Account *curr = head;
    while (curr) {
        if (curr->accountNumber == accountNumber) return 0;
        curr = curr->next;
    }
    Account *node = createNode(accountNumber, pin, balance, ownerName);
    if (!node) return 0;
    node->next = head;
    head = node;
    return 1;
}

/* ─────────────────────────────────────────────────────
   Exported: search
   Returns pointer to account, NULL if not found
   ───────────────────────────────────────────────────── */
Account *search(int accountNumber)
{
    Account *curr = head;
    while (curr) {
        if (curr->accountNumber == accountNumber) return curr;
        curr = curr->next;
    }
    return NULL;
}

/* ─────────────────────────────────────────────────────
   Exported: deleteAccount  (named to avoid C++ keyword)
   Returns 1 on success, 0 if not found
   ───────────────────────────────────────────────────── */
int deleteAccount(int accountNumber)
{
    Account *curr = head, *prev = NULL;
    while (curr) {
        if (curr->accountNumber == accountNumber) {
            if (prev) prev->next = curr->next;
            else      head       = curr->next;
            free(curr);
            return 1;
        }
        prev = curr;
        curr = curr->next;
    }
    return 0;
}

/* Traverse — prints all accounts to stdout */
void traverse(void)
{
    Account *curr = head;
    while (curr) {
        printf("ACC: %d  NAME: %s  BAL: %.2f\n",
               curr->accountNumber, curr->ownerName, curr->balance);
        curr = curr->next;
    }
}

/* ─────────────────────────────────────────────────────
   Exported: login
   Returns 1 on success, 0 if wrong account/PIN
   ───────────────────────────────────────────────────── */
int login(int accountNumber, int pin)
{
    Account *acc = search(accountNumber);
    if (!acc)           return 0;
    if (acc->pin != pin) return 0;
    return 1;
}

/* ─────────────────────────────────────────────────────
   Exported: getBalance
   Returns balance, or -1.0 if account not found
   ───────────────────────────────────────────────────── */
double getBalance(int accountNumber)
{
    Account *acc = search(accountNumber);
    return acc ? acc->balance : -1.0;
}

/* ─────────────────────────────────────────────────────
   Exported: deposit
   Returns 1 on success, 0 on failure
   ───────────────────────────────────────────────────── */
int deposit(int accountNumber, double amount)
{
    if (amount <= 0) return 0;
    Account *acc = search(accountNumber);
    if (!acc) return 0;
    acc->balance += amount;
    addTransaction(acc, "Deposit", amount, acc->balance);
    return 1;
}

/* ─────────────────────────────────────────────────────
   Exported: withdraw
   Returns  1 on success
            0 on bad input / account not found
           -1 on insufficient funds
   ───────────────────────────────────────────────────── */
int withdraw(int accountNumber, double amount)
{
    if (amount <= 0) return 0;
    Account *acc = search(accountNumber);
    if (!acc) return 0;
    if (acc->balance < amount) return -1;
    acc->balance -= amount;
    addTransaction(acc, "Withdrawal", -amount, acc->balance);
    return 1;
}

/* ─────────────────────────────────────────────────────
   Exported: transfer
   Returns  1 on success
            0 on bad input / account not found
           -1 on insufficient funds
   ───────────────────────────────────────────────────── */
int transfer(int fromAccount, int toAccount, double amount)
{
    if (amount <= 0) return 0;
    Account *from = search(fromAccount);
    Account *to   = search(toAccount);
    if (!from || !to)      return 0;
    if (from->balance < amount) return -1;

    from->balance -= amount;
    to->balance   += amount;

    char desc[MAX_DESC_LEN];
    snprintf(desc, MAX_DESC_LEN, "Transfer to %d", toAccount);
    addTransaction(from, desc, -amount, from->balance);

    snprintf(desc, MAX_DESC_LEN, "Transfer from %d", fromAccount);
    addTransaction(to, desc, amount, to->balance);

    return 1;
}

/* ─────────────────────────────────────────────────────
   Exported: changePin
   Returns 1 on success, 0 on wrong old PIN / not found
   ───────────────────────────────────────────────────── */
int changePin(int accountNumber, int oldPin, int newPin)
{
    Account *acc = search(accountNumber);
    if (!acc || acc->pin != oldPin) return 0;
    acc->pin = newPin;
    return 1;
}

/* ─────────────────────────────────────────────────────
   Exported: getTransactions
   Returns a JSON array string (static buffer)
   ───────────────────────────────────────────────────── */
const char *getTransactions(int accountNumber)
{
    static char buf[BUFFER_SIZE];
    Account *acc = search(accountNumber);
    if (!acc) { strcpy(buf, "[]"); return buf; }

    int pos = 0, last = acc->transactionCount - 1;
    pos += snprintf(buf + pos, BUFFER_SIZE - pos, "[");
    for (int i = last; i >= 0; i--) {
        if (i < last)
            pos += snprintf(buf + pos, BUFFER_SIZE - pos, ",");
        pos += snprintf(buf + pos, BUFFER_SIZE - pos,
            "{\"description\":\"%s\",\"amount\":%.2f,\"balance\":%.2f}",
            acc->transactions[i].description,
            acc->transactions[i].amount,
            acc->transactions[i].balanceAfter);
    }
    pos += snprintf(buf + pos, BUFFER_SIZE - pos, "]");
    return buf;
}

/* ─────────────────────────────────────────────────────
   Exported: initDummyAccounts
   Preloads 3 test accounts
   ───────────────────────────────────────────────────── */
void initDummyAccounts(void)
{
    insert(100001, 1234, 50000.00, "Alice Johnson");
    insert(100002, 5678, 25000.00, "Bob Smith");
    insert(100003, 9012, 75000.00, "Carol Davis");

    /* Seed some initial transactions */
    deposit(100001, 50000.00);
    deposit(100002, 25000.00);
    deposit(100003, 75000.00);
}

int main(void)
{
    initDummyAccounts();
    traverse();
    return 0;
}
