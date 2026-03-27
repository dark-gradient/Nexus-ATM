@echo off
emcc "%~dp0..\src\atm.c" -o "%~dp0..\atm.js" -s WASM=1 -s EXPORTED_FUNCTIONS="[\"_insert\",\"_deleteAccount\",\"_search\",\"_login\",\"_deposit\",\"_withdraw\",\"_transfer\",\"_changePin\",\"_getBalance\",\"_getTransactions\",\"_initDummyAccounts\"]" -s EXPORTED_RUNTIME_METHODS="[\"ccall\",\"cwrap\",\"UTF8ToString\"]"
