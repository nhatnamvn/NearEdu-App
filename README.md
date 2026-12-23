<p align="center">
  <img src="assets/auth/nearedu.png" width="112" height="112" alt="Logo NearEdu">
</p>

# NearEdu

**NearEdu Mobile** kết nối học viên và gia sư dựa trên vị trí địa lý, nhu cầu học tập và lịch trình phù hợp. Ứng dụng được phát triển trong khuôn khổ đồ án môn **Phát triển ứng dụng trên thiết bị di động — IE307**.

![Expo SDK 58](<https://img.shields.io/badge/Expo-SDK%2058-000020?logo=expo&logoColor=white>)
![React Native 0.88.2](https://img.shields.io/badge/React_Native-0.88.2-20232A?logo=react)
![TypeScript 6](https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white)
![Expo Router](https://img.shields.io/badge/Expo_Router-58-2563EB)

> [!IMPORTANT]
> Bản hiện tại dùng dịch vụ mô phỏng trong bộ nhớ. Để chạy thử, hãy bật `EXPO_PUBLIC_USE_MOCK=true` trước khi khởi động Metro.
> **Development Build** là môi trường khuyến nghị để trình diễn trên thiết bị.

## Mục lục

- [Tổng quan dự án](#tổng-quan-dự-án)
- [Chức năng chính](#chức-năng-chính)
- [Công nghệ sử dụng](#công-nghệ-sử-dụng)
- [Kiến trúc ứng dụng](#kiến-trúc-ứng-dụng)
- [Cấu trúc thư mục](#cấu-trúc-thư-mục)
- [Yêu cầu môi trường](#yêu-cầu-môi-trường)
- [Cài đặt và chạy](#cài-đặt-và-chạy)
- [Cấu hình môi trường](#cấu-hình-môi-trường)
- [Tài khoản và dữ liệu thử nghiệm](#tài-khoản-và-dữ-liệu-thử-nghiệm)
- [Kiểm thử](#kiểm-thử)
- [Trạng thái phát triển](#trạng-thái-phát-triển)
- [Tài liệu kỹ thuật](#tài-liệu-kỹ-thuật)
- [Thông tin đồ án](#thông-tin-đồ-án)
- [License](#license)

## Tổng quan dự án

NearEdu hỗ trợ tổ chức buổi học trực tiếp, từ lúc tìm gia sư đến khi hai bên hoàn tất điểm danh và học viên gửi đánh giá.

- **Học viên** tìm người dạy theo khu vực, môn học, học phí và thời gian rảnh.
- **Gia sư** công bố thông tin giảng dạy, xử lý yêu cầu và theo dõi lịch dạy.
- **Một tài khoản, hai vai trò.** Người dùng chuyển chế độ trong Hồ sơ. Lần đầu vào chế độ Gia sư, người chưa có hồ sơ giảng dạy sẽ được hướng dẫn thiết lập. Hai vai trò dùng chung thông tin tài khoản và có điểm uy tín riêng.

Thư mục này chứa ứng dụng Mobile dành cho học viên và gia sư. Giao diện quản trị thuộc dự án Admin Web riêng.

## Chức năng chính

### Xác thực

| Nhóm                     | Chức năng                                                                                                                 |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Tài khoản               | Đăng nhập bằng email, đăng ký, ghi nhớ email và đăng xuất                                                       |
| Xác minh và khôi phục | Xác minh mã dùng một lần, gửi lại mã, quên và đặt lại mật khẩu trong môi trường mock                      |
| Google                    | Chọn danh tính mô phỏng, đăng nhập, bổ sung số điện thoại hoặc xác nhận liên kết với tài khoản có sẵn |
| Phiên                    | Kiểm tra tài khoản khi khởi tạo, giới hạn màn hình theo phiên và vai trò đang hoạt động                     |

### Học viên

| Nhóm         | Chức năng                                                                                                                            |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Khám phá    | Xem bản đồ hoặc danh sách, chọn vị trí, tìm theo tên và lọc theo môn, khoảng cách, học phí, lịch rảnh và xác minh |
| Chọn gia sư | Xem gợi ý theo kịch bản mẫu, hồ sơ công khai, môn dạy, học phí và đánh giá                                             |
| Đặt lịch   | Chọn môn, giờ, thời lượng, điểm hẹn và gửi yêu cầu. Có thể rút yêu cầu đang chờ                                    |
| Lịch học    | Theo dõi yêu cầu, buổi sắp tới và lịch sử. Xem chi tiết, điểm danh vào và ra bằng GPS                                   |
| Phản hồi    | Hủy buổi theo điều kiện, báo vắng, gửi kháng cáo kèm minh chứng và đánh giá sau buổi học đủ điều kiện           |

### Gia sư

| Nhóm               | Chức năng                                                                                        |
| ------------------- | -------------------------------------------------------------------------------------------------- |
| Hồ sơ giảng dạy | Thiết lập hồ sơ, gửi thông tin xác minh và theo dõi trạng thái xét duyệt mô phỏng   |
| Lịch rảnh         | Cập nhật môn dạy, học phí, khu vực giảng dạy và khung giờ theo tuần                    |
| Nhận lớp          | Bật hoặc tắt nhận lớp, xem yêu cầu, chấp nhận hoặc từ chối kèm lý do                 |
| Lịch dạy          | Xem lịch, điểm danh GPS, hủy buổi, phản hồi yêu cầu thông cảm và báo học viên vắng |
| Đánh giá         | Xem đánh giá của học viên, gửi và theo dõi kháng cáo                                    |

### Dùng chung

| Nhóm                 | Chức năng                                                                                                            |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Trao đổi            | Chat 1–1, tìm hội thoại, xem lịch sử tin nhắn và số tin chưa đọc                                           |
| Thông báo           | Trung tâm thông báo, đánh dấu đã đọc và mở nội dung liên quan                                            |
| Lịch thiết bị      | Bật hoặc tắt lời nhắc điểm danh cục bộ, lưu buổi học một chiều vào lịch thiết bị                     |
| Hồ sơ và bảo mật | Cập nhật tên, ảnh đại diện, đổi mật khẩu khi có phương thức đăng nhập phù hợp và chuyển vai trò |
| Cài đặt            | Chọn giao diện Sáng, Tối hoặc Theo hệ thống. Xem phiên bản, giới thiệu, quyền riêng tư và điều khoản |

## Công nghệ sử dụng

Phiên bản dưới đây theo [package.json](package.json). Ký hiệu `~` và `^` thể hiện phạm vi phiên bản khai báo.

| Công nghệ                   | Phiên bản                | Vai trò                                                                        |
| ----------------------------- | -------------------------- | ------------------------------------------------------------------------------- |
| React / React Native          | `19.3.0` / `0.88.2`    | Xây dựng giao diện và quản lý trạng thái trên di động                |
| Expo / Expo Dev Client        | `~58.1.4` / `~58.0.23` | Công cụ phát triển và ứng dụng khách có cấu hình native của NearEdu |
| TypeScript                    | `~6.0.3`                 | Kiểm tra kiểu với `strict: true`                                           |
| Expo Router                   | `~58.1.1`                | Điều hướng theo tệp, stack, tab và bảo vệ route                         |
| OpenStreetMap                 | Dữ liệu bản đồ        | Cung cấp lớp bản đồ nền và thông tin ghi công                          |
| Leaflet                       | `1.9.4` qua CDN          | Hiển thị bản đồ, điểm đánh dấu và vùng tìm kiếm                   |
| React Native WebView          | `14.0.1`                 | Chạy trang Leaflet và trao đổi sự kiện với React Native                  |
| Expo Location                 | `~58.0.24`               | Lấy vị trí phục vụ tìm kiếm và điểm danh                              |
| Expo Notifications / Calendar | `~58.1.12` / `~58.0.8` | Nhắc lịch cục bộ và ghi sự kiện vào lịch thiết bị                    |
| Expo Image Picker             | `~58.0.10`               | Chọn hoặc chụp ảnh cho hồ sơ và minh chứng                              |
| Expo Secure Store             | `~58.0.4`                | Lưu tùy chọn giao diện và liên kết sự kiện lịch trên thiết bị      |
| Expo System UI                | `~58.0.7`                | Hỗ trợ cấu hình giao diện hệ thống                                       |
| Node.js Test Runner           | Tích hợp trong Node.js   | Chạy các tệp kiểm thử `.test.cjs`                                        |

## Kiến trúc ứng dụng

Mã nguồn được tổ chức **theo tính năng**. Mỗi mô-đun tập hợp màn hình, thành phần giao diện, hook và quy tắc trình bày cho một nghiệp vụ.

```mermaid
flowchart TD
    R["Expo Router"] --> UI["Màn hình và component"]
    UI --> H["Hook của tính năng"]
    H --> S["Service contracts"]
    S --> M["Mock services"]
    M --> D["Store trong RAM"]
    S -.-> A["API adapter · chờ tích hợp"]
    A -.-> B["Backend"]
```

- **Điều hướng** — [Root layout](src/app/_layout.tsx) chọn nhóm route theo phiên, vai trò và trạng thái thiết lập gia sư.
- **Giao diện** — Màn hình kết hợp component dùng chung với dữ liệu và thao tác do hook cung cấp. Theme dùng token ngữ nghĩa cho màu, khoảng cách, kiểu chữ và trạng thái.
- **Dịch vụ** — [createServices](src/services/createServices.ts) là điểm chọn nguồn dữ liệu. Các hook gọi interface trong [contracts](src/services/contracts) để tách giao diện khỏi cách lưu dữ liệu.
- **Dữ liệu** — Mock xử lý yêu cầu và cập nhật store trong RAM. Nhánh API thật trên sơ đồ vẫn chờ triển khai.

Một yêu cầu đặt lịch đang chờ chưa tạo buổi học. Khi gia sư chấp nhận, hệ thống tạo một buổi và hai bản ghi điểm danh. Mỗi người tự check-out. Trạng thái hoàn tất chung chỉ được ghi nhận khi cả hai đã check-out.

## Cấu trúc thư mục

```text
NearEdu-App/
├── assets/
│   ├── auth/                 Logo và hình ảnh xác thực
│   └── images/               Biểu tượng ứng dụng và tài nguyên hình ảnh
├── docs/
│   ├── backend-handoff/      Hợp đồng, phân quyền và quy tắc nghiệp vụ
│   └── frontend/             Tài liệu kỹ thuật và kết quả nghiệm thu
├── scripts/                  Công cụ kết nối USB và kiểm tra theme
├── src/
│   ├── app/                  Route, layout và điểm vào của màn hình
│   ├── config/               Điều kiện chọn môi trường
│   ├── features/             Các mô-đun nghiệp vụ
│   ├── mocks/                Dữ liệu mẫu, handler, store và validator
│   ├── services/             Khởi tạo dịch vụ, contracts và triển khai mock
│   ├── shared/               Component, hook, điều hướng, provider và theme
│   └── types/                Kiểu dữ liệu miền nghiệp vụ và kết quả dịch vụ
├── tests/                    Kiểm thử tự động bằng Node.js
├── app.json                  Cấu hình Expo và plugin native
├── eas.json                  Cấu hình các profile build
├── package.json              Dependency và script npm
└── tsconfig.json             Cấu hình TypeScript
```

[tsconfig.json](tsconfig.json) ánh xạ `@/*` tới `src/*` và `@/assets/*` tới `assets/*`.

## Yêu cầu môi trường

| Thành phần | Chuẩn bị                                                                                                             |
| ------------ | ---------------------------------------------------------------------------------------------------------------------- |
| Node.js      | Khuyến nghị Node.js 24 từ 24.3.0 trở lên trong nhánh 24. [Workflow CI](.github/workflows/ci.yml) dùng Node.js 24 |
| npm          | Dùng npm đi kèm Node.js và [package-lock.json](package-lock.json) để cài đúng bộ dependency                   |
| Expo         | Dùng CLI cục bộ qua `npx expo` sau khi cài dependency                                                            |
| Android      | Android Emulator hoặc điện thoại Android. Cần Android SDK Platform-Tools nếu kết nối bằng ADB                 |
| iOS          | iPhone có Expo Go tương thích hoặc Development Build NearEdu đã cài cho thiết bị                             |
| Kết nối    | Máy tính và điện thoại cùng mạng khi dùng LAN. Cần Internet để tải Leaflet và bản đồ nền             |

**Chọn ứng dụng khách**

- **Expo Go** phù hợp để thử nhanh các màn hình và luồng mock nếu bản Expo Go trên máy hỗ trợ SDK 58 và các mô-đun cần dùng. Cấu hình native của Expo Go có thể khác NearEdu.
- **Development Build** dùng cấu hình và plugin native của dự án. Chọn môi trường này để xác minh quyền, GPS, lịch, thông báo cục bộ, liên kết mở ứng dụng và giao diện hệ thống.

## Cài đặt và chạy

Các lệnh sau dùng **PowerShell** tại thư mục `NearEdu-App` chứa `package.json`. Nếu đang ở thư mục cha, chạy `cd NearEdu-App` trước.

### 1. Cài dependency và bật mock

```powershell
node --version
npm --version
npm ci
$env:EXPO_PUBLIC_USE_MOCK = "true"
```

Chọn một cách khởi động bên dưới. Nếu mở terminal mới, đặt lại biến môi trường trước khi chạy Metro.

### 2. Chạy nhanh với Expo Go qua LAN

```powershell
npx expo start --go --lan
```

Quét mã QR bằng Expo Go trên Android hoặc Camera trên iPhone. Nếu ứng dụng khách báo không tương thích SDK hoặc thiếu mô-đun native, chuyển sang Development Build.

### 3. Chạy với Development Build

Cần cài sẵn bản NearEdu tương thích trên máy ảo hoặc điện thoại.
[Profile development](eas.json) bật Dev Client và cấu hình Android dạng APK.
Các lệnh sau khởi động Metro để phục vụ mã JavaScript cho ứng dụng đã cài.

**Android Emulator** — Mở máy ảo trước, rồi chạy lệnh sau.

```powershell
npm run start -- --android
```

**Điện thoại Android hoặc iPhone qua LAN** — Kết nối cùng mạng, chạy Metro rồi mở mã QR bằng thiết bị đã cài Development Build.

```powershell
npm run start -- --lan
```

**Android qua USB** — Bật USB debugging, chấp nhận kết nối trên điện thoại và chỉ kết nối một thiết bị ADB.

```powershell
adb devices
npm run usb
```

Kiểm tra thiết bị có trạng thái `device`. [Script USB](scripts/start-usb.js) thiết lập `adb reverse` và chạy Metro qua localhost. Khi Metro sẵn sàng, nhấn `a` hoặc mở NearEdu trên điện thoại.

### 4. Khởi động lại Metro

Dừng tiến trình hiện tại bằng `Ctrl+C`. Nếu vừa thay đổi biến môi trường hoặc gặp lỗi cache, chọn lệnh tương ứng với ứng dụng khách.

```powershell
# Development Build
npm run start:clear

# Expo Go
npx expo start --go --lan --clear
```

## Cấu hình môi trường

| Biến                    | Giá trị và hành vi                                                                                                              |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| `EXPO_PUBLIC_USE_MOCK` | Phải là chuỗi `true` để bật mock trong môi trường phát triển hoặc kiểm thử                                          |
| `NODE_ENV`             | Do công cụ chạy thiết lập. [Điều kiện chọn mock](src/config/environment.ts) chỉ chấp nhận `development` hoặc `test` |

Nếu thiếu cờ mock hoặc chạy ở chế độ production, ứng dụng báo chưa cấu hình API adapter. Không đặt thông tin bí mật trong biến có tiền tố `EXPO_PUBLIC_`.

**Vòng đời dữ liệu**

- Store mock nằm trong RAM của từng phiên chạy ứng dụng. Đăng xuất rồi đăng nhập tài khoản khác trong cùng phiên để thử luồng hai bên.
- Tải lại toàn bộ JavaScript hoặc khởi động lại ứng dụng có thể tạo lại dữ liệu ban đầu. Hai thiết bị chạy riêng có hai store độc lập.
- Tùy chọn giao diện được lưu theo thiết bị. Tùy chọn nhắc lịch thuộc tài khoản. Sự kiện đã ghi vào lịch thiết bị có vòng đời riêng.

## Tài khoản và dữ liệu thử nghiệm

### Đăng nhập bằng email

Với các tài khoản seed dưới đây ở trạng thái ban đầu, nhập email và một chuỗi thử nghiệm không trống vào ô mật khẩu. Mock có một giá trị dành riêng để mô phỏng đăng nhập thất bại. Nếu đã đổi mật khẩu trong phiên, hãy dùng giá trị vừa đặt. Chỉ dùng dữ liệu giả khi thử nghiệm.

| Email mẫu               | Tình huống                                                                 | Cách kiểm tra                                                                        |
| ------------------------ | ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `nhatnam@example.com`  | Một tài khoản có hai vai trò và có yêu cầu dạy                     | Đăng nhập, mở Hồ sơ, chuyển sang Gia sư và xem danh sách yêu cầu chờ      |
| `user-002@example.com` | Gia sư đã có hồ sơ                                                     | Chuyển sang Gia sư, xem lịch dạy và thông tin giảng dạy                        |
| `user-025@example.com` | Học viên chưa có hồ sơ gia sư                                         | Khám phá, xem lịch học hoặc chuyển sang Gia sư để thử thiết lập lần đầu |
| `user-035@example.com` | Học viên có yêu cầu gửi tới gia sư của tài khoản mẫu đầu tiên | Mở Lịch học và xem yêu cầu đang chờ xác nhận                                 |

**Thử luồng đặt lịch hai chiều**

1. Đăng nhập bằng `user-035@example.com`, xem yêu cầu trong mục **Chờ xác nhận** và ghi lại môn, giờ học.
2. Đăng xuất, giữ nguyên phiên chạy và đăng nhập bằng `nhatnam@example.com`.
3. Chuyển sang Gia sư, đối chiếu yêu cầu rồi chấp nhận nếu còn đủ điều kiện.
4. Quay lại tài khoản học viên để kiểm tra buổi vừa được xác nhận trong **Sắp tới**.

### Trình chọn tài khoản Google mô phỏng

Trong Development Build đã bật mock, chọn **Tiếp tục với Google** ở màn hình đăng nhập hoặc đăng ký.
Chọn theo nhãn tình huống hiển thị trong danh sách.

| Tình huống               | Mục đích                                                                  |
| -------------------------- | ---------------------------------------------------------------------------- |
| Học viên đã liên kết | Vào thẳng chế độ Học viên                                             |
| Gia sư đã liên kết    | Vào thẳng chế độ Gia sư ở lần đăng nhập đầu với dữ liệu mẫu |
| Tài khoản mới           | Thử bổ sung số điện thoại, xác minh mô phỏng và chọn vai trò     |
| Email đã đăng ký      | Kiểm tra bước xác nhận quyền sở hữu trước khi liên kết           |

Trình chọn sử dụng [danh tính mẫu](src/mocks/fixtures/google.ts). Không nhập thông tin đăng nhập Google thật. Khi liên kết email đã đăng ký, mock kiểm tra mật khẩu đã đặt hoặc giá trị mẫu riêng của luồng liên kết.

## Kiểm thử

Chạy từ thư mục gốc của ứng dụng sau khi cài dependency. Dự án dùng Node.js Test Runner trực tiếp.

```powershell
# TypeScript strict theo tsconfig.json
npm run typecheck
# Toàn bộ kiểm thử tự động
node --test tests/*.test.cjs
# Kiểm tra dữ liệu seed và tính toàn vẹn của store sau nhiều lần ghi
node --test --test-name-pattern="T30" tests/mock-services.test.cjs
# Kiểm tra snapshot qua các luồng tích hợp
node --test tests/mock-integration.test.cjs
```

[validateMockData](src/mocks/validation/validateMockData.ts) kiểm tra dữ liệu khởi tạo.
[validateMockStore](src/mocks/validation/validateMockStore.ts) kiểm tra quan hệ và tính nhất quán sau thay đổi.
Hai lệnh chọn lọc trên phục vụ kiểm tra nhanh, không tái tạo toàn bộ ma trận 111 bộ dữ liệu.

### Kết quả nghiệm thu gần nhất

| Hạng mục            | Kết quả đã ghi nhận                | Nguồn                                             |
| --------------------- | --------------------------------------- | -------------------------------------------------- |
| TypeScript strict     | Đạt                                   | [Kiểm thử hồi quy](docs/frontend/PHASE_11B.md)   |
| Kiểm thử tự động | 315/315 đạt                           | [Kiểm thử hồi quy](docs/frontend/PHASE_11B.md)   |
| Dữ liệu mẫu        | 111/111 cặp seed và snapshot hợp lệ | [Nghiệm thu frontend](docs/frontend/PHASE_10E.md)  |
| Hợp đồng dịch vụ | 56 phương thức thuộc 15 interface   | [Bàn giao Backend](docs/backend-handoff/README.md) |

Các số liệu phản ánh thời điểm nghiệm thu, không cập nhật theo thời gian thực từ CI. Số phương thức dịch vụ mô tả phạm vi hợp đồng phía ứng dụng, chưa phải số endpoint Backend.

## Trạng thái phát triển

| Phạm vi                 | Đã triển khai                                                             | Chờ tích hợp hoặc xác minh                                                                   |
| ------------------------ | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Ứng dụng               | Frontend Học viên và Gia sư, điều hướng theo vai trò, mock services | Backend API thật và lưu dữ liệu lâu dài                                                    |
| Xác thực               | Giao diện đăng nhập, đăng ký, khôi phục, liên kết và Google mock | Google OAuth và SMS xác minh thật                                                              |
| Bản đồ và buổi học | OpenStreetMap, GPS, đặt lịch, điểm danh và minh chứng                 | Upload, lưu trữ và phân quyền tệp trên server                                              |
| Liên lạc               | Chat trong mock, trung tâm thông báo và lời nhắc cục bộ              | Chat realtime qua Backend và thông báo đẩy từ xa                                            |
| Giao diện               | Cài đặt, chế độ Sáng/Tối thủ công và lưu tùy chọn              | Kiểm tra Theo hệ thống sau khi rebuild với `userInterfaceStyle: automatic`                  |
| Thiết bị               | Tích hợp vị trí, ảnh, lịch và thông báo                             | Kiểm thử native đầy đủ trên máy thật, đặc biệt khi ứng dụng ở nền hoặc đã tắt |

Bản hiện tại phù hợp để trình diễn đồ án với dữ liệu mô phỏng. Việc phát hành cho người dùng thật còn phụ thuộc vào Backend và kiểm thử trên thiết bị.

## Tài liệu kỹ thuật

| Tài liệu                                                                         | Nội dung                                                               |
| ---------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| [Data Foundation](docs/frontend/DATA_FOUNDATION.md)                                 | Cấu trúc dữ liệu, seed, store và quy ước kiểm tra               |
| [Backend Handoff](docs/backend-handoff/README.md)                                   | Điểm bắt đầu cho nhóm tích hợp Backend                          |
| [API Inventory](docs/backend-handoff/01_API_INVENTORY.md)                           | Danh sách phương thức dịch vụ và nơi sử dụng                  |
| [Business Rules](docs/backend-handoff/03_BUSINESS_RULES.md)                         | Điều kiện đặt lịch, chuyển trạng thái, điểm danh và uy tín |
| [Authentication &amp; Permissions](docs/backend-handoff/05_AUTH_AND_PERMISSIONS.md) | Phiên, vai trò và quyền truy cập dữ liệu                         |
| [Checklist kiểm thử iPhone](docs/frontend/PHASE_11A_AUDIT.md)                     | Tình huống cần xác minh trên thiết bị                            |
| [Nghiệm thu gần nhất](docs/frontend/PHASE_11B.md)                                | Kết quả hồi quy và các hạng mục cần kiểm tra lại sau rebuild  |

## Thông tin đồ án

**NearEdu** · IE307 — Phát triển ứng dụng trên thiết bị di động · Frontend Mobile cho Học viên và Gia sư trên Android và iOS.

## License

Tệp [LICENSE](LICENSE) trong dự án chứa giấy phép MIT với thông báo bản quyền của 650 Industries, Inc. (Expo). Xem nội dung tệp để biết các điều kiện sử dụng và phân phối.
