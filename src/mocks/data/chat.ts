import type { Account, BookingRequest, Conversation, LearningSession, Message, Subject, TutorProfile } from "@/types/domain";
import { byId, id } from "../utils/mockIds";
import { local, shift } from "../utils/mockClock";

// Each dialogue starts with the learner. References are filled from the linked booking.
const dialogues: [number, string][] = [
  [1, "Mình cần ôn {subject}, bạn có nhận kèm phần cơ bản không?|Được nhé, bạn đang vướng phần nào?|Mình hay bí khi bắt đầu giải bài.|Bạn gửi tên chương trong giáo trình được không?|Mình sẽ mang giáo trình đến luôn.|Vậy mình gặp lúc {time} ở {place} nhé.|Mình cần chuẩn bị thêm gì không?|Bạn đánh dấu trước vài bài chưa làm được là đủ."],
  [2, "Buổi {subject} mình học ở đâu vậy bạn?|Ở {place} theo điểm đã ghim nhé.|Mình đi xe buýt, từ cổng đi bộ vào có xa không?|Mình đón bạn ngay lối vào nhé.|Cảm ơn bạn, mình sẽ tới sớm một chút.|Mình cũng sẽ đến trước giờ học.|Bạn có thể dành ít phút xem lại bài cũ không?|Được, mình dành mười phút đầu để ôn."],
  [3, "Buổi {subject} mình muốn luyện kỹ năng nghe.|Bạn hay bỏ lỡ từ khóa hay chưa quen tốc độ?|Mình thường nghe được đầu câu rồi mất đoạn sau.|Mình sẽ chia bài thành các đoạn ngắn.|Mình mang tai nghe nhé?|Có nhé, ưu tiên loại bạn vẫn dùng.|Giờ hẹn là {time} đúng không?|Đúng rồi, gặp bạn ở {place}."],
  [4, "Mình mới bắt đầu học {subject}.|Máy bạn chạy được chương trình đầu tiên chưa?|Mình cài xong nhưng chưa biết mở bài tập.|Bạn mang máy theo, mình xem cùng nhé.|Mình dùng máy Windows có được không?|Được, nhớ mang sạc nữa.|Mình muốn tự làm lại bài ngay tại lớp.|Mình sẽ để thời gian cuối buổi cho bạn thực hành."],
  [5, "Cho mình xác nhận buổi {subject} lúc {time} nhé.|Đúng giờ đó, mình đã nhận lịch.|Có cần in đề bài ra giấy không?|Không cần đâu, bạn mở trên máy được rồi.|Mình có vài câu hỏi từ buổi trên trường.|Bạn ghi lại theo thứ tự ưu tiên nhé.|Vậy hẹn tại {place}.|Ừ, mình sẽ chờ ở bảng hướng dẫn."],
  [6, "Mình còn yếu phần nền tảng của {subject}.|Mình sẽ chuẩn bị bài ngắn để xem bạn đang ở đâu.|Có mất nhiều thời gian không bạn?|Khoảng năm phút thôi.|Mình sợ không theo kịp nếu đi quá nhanh.|Bạn cứ ngắt lời khi cần mình giải thích lại.|Mình yên tâm hơn rồi.|Hẹn bạn lúc {time} nhé."],
  [7, "Bạn ơi, điểm hẹn mình chọn có dễ tìm không?|Mình thấy ghim ở {place}.|Đúng rồi, mình chưa tới đó lần nào.|Bạn đứng cạnh bảng chỉ dẫn, mình ra đón.|Mình sẽ báo khi gần tới.|Bạn đi đường cẩn thận nhé.|Buổi {subject} có bài về nhà không?|Có, mình sẽ chọn vài bài vừa sức sau khi học."],
  [8, "Mình muốn luyện nói trong buổi {subject}.|Bạn thích chủ đề gì?|Mình thích kể chuyện đi du lịch.|Vậy mình chuẩn bị câu hỏi về một chuyến đi.|Có cần viết bài nói trước không?|Chỉ cần vài từ khóa, mình ưu tiên phản xạ.|Mình sẽ chuẩn bị trước.|Hẹn bạn tại {place} nhé."],
  [9, "Buổi {subject} mình dùng đề cương của trường được chứ?|Được, bạn mang cả phần bài tập nhé.|Mình còn hai bài chưa ra kết quả.|Bạn thử ghi lại từng bước đã làm.|Có một bài mình làm hai cách ra hai đáp án.|Hay đấy, mình sẽ cùng bạn đối chiếu.|Mình sẽ để riêng bài đó.|Nhớ giờ hẹn {time} nhé."],
  [10, "Ngoài buổi {subject} đã hẹn, bạn còn rảnh hôm nào?|Bạn muốn học buổi tối hay cuối tuần?|Tối thứ Năm được không?|Mình thường rảnh từ 18 giờ, bạn xem lịch còn trống nhé.|Mình sẽ xem sau buổi đầu.|Ừ, mình sẽ gợi ý nhịp học phù hợp.|Vậy mình giữ lịch hiện tại nhé.|Hẹn gặp ở {place}."],
  [13, "Cảm ơn bạn về buổi {subject} vừa rồi.|Bạn thử vẽ lại đồ thị chưa?|Mình vẽ lại được rồi, dễ hiểu hơn hẳn.|Tốt quá, thử đổi một hệ số xem sao.|Mình thấy đường cong thay đổi rồi.|Bạn nhớ ghi lại nhận xét nhé.|Mình sẽ làm tiếp phần bài tập.|Nếu bí thì đánh dấu lại để cùng xem."],
  [17, "Mình đã tới {place} rồi nhé.|Mình cũng vừa đến cổng.|Bạn đang đứng bên nào?|Mình ở gần bảng chỉ dẫn.|Mình mặc áo khoác màu xanh.|Mình thấy bạn rồi.|Mình qua chỗ bạn ngay đây.|Ừ, mình chờ ở đây nhé."],
  [19, "Mình đã luyện lại đoạn hội thoại hôm trước.|Phần nối âm đỡ khó chưa?|Mình vẫn hay ngắt giữa cụm từ.|Bạn thử đọc chậm theo cả cụm nhé.|Mỗi ngày nên tập bao lâu?|Bạn thử mười phút đều đặn trước.|Mình sẽ ghi âm để nghe lại.|Nhớ so với lần đầu để thấy tiến bộ nhé."],
  [36, "Bạn có cần đổi buổi {subject} không?|Mình vừa có việc phải đi khám, xin phép hủy buổi này.|Bạn cứ lo sức khỏe trước nhé.|Mình đã gửi yêu cầu thông cảm rồi.|Mình nhận được, mình sẽ phản hồi ngay.|Cảm ơn bạn đã thông cảm.|Để hôm khác mình đặt lịch lại.|Khi nào ổn mình sẽ cập nhật giờ rảnh."],
  [37, "Xe mình hỏng, mình không tới học được.|Bạn không thể đến trễ một chút sao?|Mình chưa biết lúc nào sửa xong, mình xin hủy nhé.|Mình đã sắp xếp đi rồi nên hơi khó cho mình.|Mình xin lỗi vì báo gấp.|Mình đã nhận thông báo hủy.|Mình hiểu nếu bạn không thể thông cảm.|Lần tới bạn báo mình sớm hơn nhé."],
];

export function makeChat(accounts: Account[], tutors: TutorProfile[], subjects: Subject[], bookings: BookingRequest[], sessions: LearningSession[]) {
  const messages: Message[] = [];
  const threads = dialogues.map(([n, dialogue], i) => {
    const session = byId(sessions, id("session", n));
    const b = byId(bookings, session.bookingId);
    const learner = byId(accounts, b.learnerId);
    const tutor = byId(accounts, byId(tutors, b.tutorId).userId);
    const viewer = tutor.id === accounts[0].id ? tutor : learner;
    const mode: "learner" | "tutor" = viewer === tutor ? "tutor" : "learner";
    const conversationId = id("conversation", i + 1);
    const minute = local(b.startAt).minute;
    const time = Math.floor(minute / 60) + " giờ" + (minute % 60 ? " 30" : "");
    const start = session.state === "confirmed" ? shift(b.createdAt, 30) :
      n === 17 ? shift(b.startAt, -9) : session.state === "cancelled" ? shift(b.startAt, -92) : shift(b.endAt, 25);
    const lines = dialogue.split("|").map((text, j): Message => {
      const sender = j % 2 ? tutor : learner;
      return { id: id("message", i * 8 + j + 1), conversationId, senderId: sender.id, version: "1",
        text: text.replace("{subject}", byId(subjects, b.subjectId).name).replace("{time}", time).replace("{place}", b.meetingPlace.label),
        sentAt: shift(start, j * (n === 17 ? 1 : n === 36 ? 4 : 2)),
        status: i % 2 === 0 && sender !== viewer && j === 7 ? "sent" : "read" };
    });
    messages.push(...lines);
    const last = lines[lines.length - 1];
    const conversation: Conversation = {
      id: conversationId, version: "1",
      participants: [{ userId: learner.id, displayName: learner.fullName }, { userId: tutor.id, displayName: tutor.fullName }],
      lastMessageAt: last.sentAt, lastMessageText: last.text,
      unreadCount: lines.filter(m => m.status === "sent" && m.senderId !== viewer.id).length,
      upcomingSession: session.state === "confirmed" ? {
        mode, sessionId: session.id, state: "confirmed", learnerId: b.learnerId, tutorId: b.tutorId,
        subjectId: b.subjectId, startAt: b.startAt, endAt: b.endAt,
      } : null,
    };
    return { viewerId: viewer.id, mode, conversation };
  });
  return { threads, messages };
}
