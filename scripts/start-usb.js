const { execFileSync, spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

function resolveAdb() {
  const candidates = [
    process.env.ANDROID_HOME && path.join(process.env.ANDROID_HOME, 'platform-tools', os.platform() === 'win32' ? 'adb.exe' : 'adb'),
    process.env.ANDROID_SDK_ROOT && path.join(process.env.ANDROID_SDK_ROOT, 'platform-tools', os.platform() === 'win32' ? 'adb.exe' : 'adb'),
    os.platform() === 'win32' && 'D:\\Android\\Sdk\\platform-tools\\adb.exe',
    os.platform() === 'win32' && process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Android', 'Sdk', 'platform-tools', 'adb.exe'),
  ].filter(Boolean);

  try {
    execFileSync('adb', ['version'], { stdio: 'ignore' });
    return 'adb';
  } catch {
    for (const candidate of candidates) {
      if (fs.existsSync(candidate)) return candidate;
    }
    return null;
  }
}

function main() {
  const adb = resolveAdb();
  if (!adb) {
    console.error('❌ Không tìm thấy adb. Hãy kiểm tra cài đặt Android SDK platform-tools (hoặc thêm vào PATH).');
    process.exit(1);
  }

  const out = execFileSync(adb, ['devices'], { encoding: 'utf8' });
  const lines = out
    .split(/\r?\n/)
    .slice(1)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    console.error('❌ Chưa thấy điện thoại kết nối USB!');
    console.error('👉 Hãy bật Gỡ lỗi USB (USB Debugging), cắm cáp chọn chế độ Truyền tệp (File Transfer), rồi chạy lại: npm run usb');
    process.exit(1);
  }

  if (lines.some((l) => l.endsWith('unauthorized'))) {
    console.error('❌ Điện thoại đang hiện "unauthorized" (chưa bấm Cho phép trên điện thoại).');
    console.error('👉 Mở khóa màn hình điện thoại -> Tích "Luôn cho phép từ máy tính này" -> Bấm "Cho phép (Allow)".');
    console.error('   (Nếu không thấy bảng hỏi: Tùy chọn nhà phát triển -> Thu hồi ủy quyền gỡ lỗi USB -> cắm lại cáp.)');
    process.exit(1);
  }

  if (lines.every((l) => l.endsWith('offline'))) {
    console.error('❌ Điện thoại đang ở trạng thái "offline". Hãy rút cáp cắm lại rồi chạy lại: npm run usb');
    process.exit(1);
  }

  for (const port of [8081, 8000, 3001]) {
    execFileSync(adb, ['reverse', `tcp:${port}`, `tcp:${port}`], { stdio: 'inherit' });
  }

  console.log('✅ Đã thông cổng USB: 8081 (Metro), 8000 (FastAPI), 3001 (API)! Đang khởi động NearEdu Dev Client...');
  console.log('👉 Khi Metro hiện lên, bấm phím "a" để tự mở NearEdu trên điện thoại (hoặc mở app NearEdu -> http://localhost:8081).');

  const child = spawn('npx', ['expo', 'start', '--dev-client', '--localhost', '--clear'], {
    stdio: 'inherit',
    shell: true,
    env: {
      ...process.env,
      NODE_OPTIONS: process.env.NODE_OPTIONS || '--dns-result-order=ipv4first',
    },
  });
  child.on('exit', (code) => process.exit(code ?? 0));
}

main();
