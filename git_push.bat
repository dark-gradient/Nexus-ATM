git init
git add .
git commit -m "Initialize Nexus ATM with WASM Integration"
git branch -M main
git remote remove origin 2>nul
git remote add origin https://github.com/dark-gradient/Nexus-ATM.git
git push -u origin main
