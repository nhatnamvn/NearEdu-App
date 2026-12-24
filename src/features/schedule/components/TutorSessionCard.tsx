import { useColors } from "@/shared/theme/ThemeProvider";
import { Text, View } from "react-native";
import { Avatar, Badge, Button, Card } from "@/shared/components";
import type { SessionSummary } from "@/types/domain";
import { participantRecord, personalCompletion } from "@/features/session/utils/attendance";
import { stamp } from "@/features/session/utils/display";
import { reasonLabels } from "@/features/appeal/reasons";
import { tutorBadge } from "../utils/tutorSchedule";
import { LessonFacts, useScheduleStyles } from "./ScheduleCard";

interface Props {
  session: SessionSummary;
  now: number;
  history: boolean;
  detail: (sessionId: string) => void;
  message: (learnerId: string) => void;
  viewReview: (sessionId: string, reviewId: string) => void;
}

const decisions = { pending:"Đang chờ xử lý", approved:"Đã duyệt", rejected:"Đã từ chối" };

export function TutorSessionCard({session, now, history, detail, message, viewReview}: Props) {
  const s = useScheduleStyles();
  const colors = useColors();
  const student = session.participants.find(p => p.mode === "learner" && p.userId === session.booking.learnerId);
  const name = student?.displayName || "Học viên";
  const { review, cancellation } = session;
  const done = personalCompletion(session,"tutor");
  const record = participantRecord(session, "tutor");
  return <Card style={s.card}>
    <View style={s.titleRow}>
      <Text style={s.title}>{session.subjectName || "Buổi dạy"}</Text>
      <Badge {...tutorBadge(session)} />
    </View>
    <View style={s.teacher}>
      <Avatar size={34} name={name} uri={student?.avatarUrl} />
      <Text style={s.name}>Học viên: {name}</Text>
    </View>
    <View style={s.details}>
      <LessonFacts row={session.booking} now={now} />
      {!!cancellation?.reason && <Text style={s.caption}>Lý do: {cancellation.reason}</Text>}
      {cancellation?.response && <Text style={s.caption}>{cancellation.response === "forgiven" ?
        "Đã đồng ý thông cảm" : "Không đồng ý thông cảm"}</Text>}
      {session.state === "ended_for_absence" && <Text style={s.hint}>Đã báo vắng. Chờ quản trị viên xét duyệt.</Text>}
      {!!record?.checkedInAt && <Text style={{color:colors.successDark}}>
        ✓ Đã check-in lúc {stamp(record.checkedInAt, session.booking.startAt)}
        {done && record.checkedOutAt ? " · Check-out " + stamp(record.checkedOutAt, session.booking.startAt) : ""}
      </Text>}
      {done && session.state !== "completed" && <Text style={s.caption}>Chờ học viên hoàn tất.</Text>}
      {cancellation?.canRespond && <Text style={s.hint}>Chờ bạn phản hồi trong chi tiết buổi dạy.</Text>}
      {session.myAppeals?.map(a => <Text key={a.id} style={s.caption}>{reasonLabels[a.reason]} · {decisions[a.status]}</Text>)}
      {session.state === "completed" && (review ? <>
        <Text style={s.price}>Đánh giá: {review.stars}/5 ★</Text>
        {!!review.comment && <Text style={s.caption}>{review.comment}</Text>}
        <Button variant="ghost" title="Xem đánh giá" onPress={() => viewReview(session.id, review.id)} />
      </> : <Text style={s.caption}>Chưa có đánh giá</Text>)}
    </View>
    <View style={s.actions}>
      {!history && <Button variant="outline" style={s.action} labelStyle={s.buttonText} title="Nhắn tin"
        onPress={() => message(session.booking.learnerId)} />}
      <Button variant={history ? "ghost" : "primary"} style={s.action} labelStyle={s.buttonText}
        title="Xem chi tiết" onPress={() => detail(session.id)} />
    </View>
  </Card>;
}
