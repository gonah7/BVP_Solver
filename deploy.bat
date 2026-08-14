@echo off
cd /d "%~dp0"
echo ========================================
echo   BVPSolver - Build and Deploy
echo ========================================

echo.
echo [1/4] Building web app...
call npx expo export -p web
if %errorlevel% neq 0 (echo Build failed! && pause && exit /b 1)

echo.
echo [2/4] Generating PWA icons...
call node scripts/generate-icons.js
if %errorlevel% neq 0 (echo Icon generation failed! && pause && exit /b 1)

echo.
echo [3/4] Applying PWA patch...
call node scripts/patch-web.js
if %errorlevel% neq 0 (echo Patch failed! && pause && exit /b 1)

echo.
echo [4/4] Deploying to Vercel...
if exist ".vercel\output" rmdir /s /q ".vercel\output"
mkdir ".vercel\output\static"
xcopy /e /i /q "dist\*" ".vercel\output\static\"
node -e "require('fs').writeFileSync('.vercel/output/config.json', JSON.stringify({version:3,routes:[{handle:'filesystem'},{src:'^(?:/(.*))$',dest:'/index.html',check:true}]},null,2))"
if %errorlevel% neq 0 (echo Config creation failed! && pause && exit /b 1)
call vercel deploy --prebuilt --prod
if %errorlevel% neq 0 (echo Deploy failed! && pause && exit /b 1)

echo.
echo ========================================
echo   Deploy complete!
echo   https://dist-tau-eight-81.vercel.app
echo ========================================
pause
