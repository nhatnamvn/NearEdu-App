export type Article = {
  title: string;
  note: string;
  sections: { heading: string; paragraphs: string[]; items?: string[] }[];
};

export const about: Article = {
  title: "Giới thiệu NearEdu",
  note: "NearEdu kết nối học viên và gia sư theo nhu cầu học tập, khoảng cách và thời gian phù hợp.",
  sections: [
    { heading: "Học và dạy gần nhau", paragraphs: [
      "Người học có thể tìm gia sư quanh mình, xem môn dạy và chọn giờ học thuận tiện. Gia sư có thể trao đổi với học viên, tiếp nhận yêu cầu và theo dõi lịch dạy ở cùng một nơi.",
    ] },
    { heading: "Tính năng nổi bật", paragraphs: [], items: [
      "Tìm gia sư gần bạn trên bản đồ hoặc trong danh sách.",
      "Khám phá hồ sơ và môn giảng dạy.",
      "Đặt lịch và quản lý buổi học.",
      "Điểm danh dựa trên vị trí tại điểm hẹn.",
      "Nhắn tin và nhận thông báo.",
      "Đánh giá và phản hồi sau buổi học.",
      "Chuyển giữa chế độ Học viên và Gia sư.",
    ] },
    { heading: "Thông tin đồ án", paragraphs: ["Đồ án môn Phát triển ứng dụng trên thiết bị di động — IE307."] },
  ],
};

export const privacy: Article = {
  title: "Chính sách quyền riêng tư",
  note: "Nội dung minh họa phục vụ đồ án học tập, chưa phải chính sách pháp lý chính thức của một dịch vụ thương mại.",
  sections: [
    { heading: "Phạm vi áp dụng", paragraphs: [
      "Tài liệu này giải thích vì sao NearEdu cần thông tin khi bạn tìm người dạy, nhận lớp và tham gia buổi học. Bản đồ án mô phỏng nghiệp vụ tài khoản và buổi học. Một số thao tác vẫn có thể dùng vị trí hoặc ảnh thật trên máy.",
    ] },
    { heading: "Thông tin tài khoản", paragraphs: [
      "Họ tên và ảnh đại diện giúp hai bên nhận ra nhau trong hồ sơ và hội thoại. Email và số điện thoại dùng để nhận diện tài khoản và hỗ trợ xác thực.",
      "Khi làm gia sư, bạn cung cấp thêm thông tin như trường, ngành, môn dạy và lịch rảnh để học viên cân nhắc trước khi đặt lịch.",
    ] },
    { heading: "Dữ liệu vị trí", paragraphs: [
      "Khi được cấp quyền, NearEdu có thể dùng GPS để tìm gia sư gần bạn, hỗ trợ chọn địa điểm và kiểm tra khoảng cách khi điểm danh.",
      "Điểm đại diện công khai của gia sư giúp tìm kiếm theo khu vực. Điểm hẹn riêng thuộc yêu cầu đặt lịch và buổi học, được hiển thị cho gia sư nhận yêu cầu và học viên liên quan.",
    ] },
    { heading: "Camera và thư viện ảnh", paragraphs: [
      "Tùy màn hình, bạn có thể chọn ảnh đại diện, chụp hoặc chọn ảnh để làm minh chứng, gửi kháng cáo hay xác minh hồ sơ. Hãy kiểm tra ảnh trước khi gửi để tránh lộ thông tin của người khác.",
    ] },
    { heading: "Thông tin xác minh gia sư", paragraphs: [
      "Ảnh thẻ hoặc giấy tờ sinh viên dùng để đối chiếu hồ sơ. Theo thiết kế, chỉ người phụ trách xét duyệt có thẩm quyền mới cần xem giấy tờ này. Hồ sơ công khai thể hiện dấu xác minh khi được duyệt.",
    ] },
    { heading: "Dữ liệu hoạt động", paragraphs: [
      "Yêu cầu đặt lịch, lịch học, lịch dạy và lần điểm danh giúp hai bên theo dõi từng buổi. Tin nhắn phục vụ trao đổi trực tiếp. Đánh giá có thể xuất hiện trên hồ sơ gia sư, còn nội dung kháng cáo và minh chứng phục vụ việc xem xét phản hồi.",
    ] },
    { heading: "Quyền kiểm soát của bạn", paragraphs: [
      "Bạn có thể sửa tên và ảnh trong hồ sơ, điều chỉnh thông báo nhắc lịch trong Cài đặt. Email và số điện thoại hiện không cho sửa trực tiếp trong hồ sơ.",
      "Trong cài đặt thiết bị, chọn NearEdu để quản lý quyền vị trí, camera, ảnh và thông báo. Khi tắt quyền, một số thao tác như điểm danh hoặc nhận lời nhắc có thể bị gián đoạn.",
    ] },
    { heading: "Bảo vệ thông tin và cập nhật chính sách", paragraphs: [
      "Chỉ chia sẻ thông tin cần cho buổi học. Tránh gửi mật khẩu, mã xác thực hay giấy tờ qua trò chuyện. Khi thử bản đồ án, hãy dùng dữ liệu mẫu và đăng xuất trên thiết bị dùng chung.",
      "Phạm vi sử dụng dữ liệu có thể thay đổi khi tính năng được cập nhật. Bạn có thể xem lại tài liệu trong Cài đặt của phiên bản đang dùng.",
    ] },
  ],
};

export const terms: Article = {
  title: "Điều khoản sử dụng",
  note: "Đây là điều khoản minh họa phục vụ đồ án học tập, chưa phải văn bản pháp lý chính thức.",
  sections: [
    { heading: "Giới thiệu và phạm vi sử dụng", paragraphs: [
      "NearEdu hỗ trợ tìm gia sư, sắp xếp buổi học trực tiếp và trao đổi giữa hai bên. Trong bản đồ án, yêu cầu, buổi học và kết quả xử lý được mô phỏng.",
    ] },
    { heading: "Tài khoản và bảo mật", paragraphs: [
      "Bạn có thể dùng cùng một tài khoản để học và dạy. Hãy cung cấp thông tin chính xác, tự quản lý quyền truy cập, giữ kín mật khẩu và mã xác thực, đồng thời đăng xuất khi dùng chung thiết bị.",
    ] },
    { heading: "Trách nhiệm của Học viên", paragraphs: [
      "Kiểm tra môn học, gia sư, thời lượng và giờ bắt đầu trước khi gửi yêu cầu. Chọn điểm hẹn rõ ràng, đến đúng giờ và chủ động báo cho gia sư khi kế hoạch thay đổi.",
    ] },
    { heading: "Trách nhiệm của Gia sư", paragraphs: [
      "Cập nhật trung thực hồ sơ, môn dạy, khu vực và lịch rảnh. Kiểm tra điểm hẹn và khả năng tham gia trước khi nhận lớp. Nếu từ chối yêu cầu, hãy nêu lý do.",
    ] },
    { heading: "Đặt lịch và hủy buổi học", paragraphs: [
      "Học viên có thể rút yêu cầu đang chờ. Buổi học được tạo khi gia sư chấp nhận. Chỉ có thể hủy buổi đã xác nhận trước giờ bắt đầu khi chưa ai check-in.",
      "Hủy trước ít nhất 5 giờ không bị trừ điểm. Nếu hủy muộn hơn, bạn cần nêu lý do. Khi bên kia phản hồi, người hủy bị trừ 0,5 điểm nếu được thông cảm hoặc 1 điểm nếu không được thông cảm.",
    ] },
    { heading: "Điểm danh, hoàn thành và báo vắng", paragraphs: [
      "Mỗi người tự check-in từ 10 phút trước giờ bắt đầu và check-out từ 10 phút trước giờ kết thúc sau khi đã check-in. Cả hai lần đều cần GPS mới, cách điểm hẹn dưới 200 m. Buổi học hoàn thành chung khi cả hai đã check-out.",
      "Nếu đã check-in mà bên kia chưa đến, bạn có thể báo vắng sau khi chờ hơn 15 phút tính từ mốc muộn hơn giữa giờ bắt đầu và lúc bạn check-in. Cần gửi ảnh minh chứng. Báo vắng còn phải được xem xét.",
    ] },
    { heading: "Đánh giá, kháng cáo và điểm uy tín", paragraphs: [
      "Sau buổi học hoàn thành đủ điều kiện, học viên có thể đánh giá gia sư một lần từ 1 đến 5 sao. Khi cần kháng cáo, chọn đúng buổi và lý do, mô tả sự việc và cung cấp minh chứng phù hợp. Phiếu đã gửi vẫn chờ xét duyệt.",
      "Uy tín tính riêng theo vai trò và trở về 5 điểm đầu tháng. Khi còn 0 điểm, học viên tạm dừng đặt lịch hoặc gia sư tạm dừng nhận lớp theo vai trò bị ảnh hưởng.",
    ] },
    { heading: "Hành vi bị cấm và xử lý vi phạm", paragraphs: [
      "Phản ánh về buổi học cần được xem xét cùng thông tin và minh chứng liên quan. Không thực hiện các hành vi sau.",
    ], items: [
      "Giả mạo danh tính hoặc cung cấp thông tin sai lệch.",
      "Gian lận điểm danh hoặc gửi minh chứng giả.",
      "Quấy rối người khác hoặc chia sẻ trái phép thông tin cá nhân.",
      "Lạm dụng đánh giá hoặc kháng cáo.",
    ] },
  ],
};
