import { accountHandlers } from "../../mocks/handlers/accounts";
import { bookingHandlers } from "../../mocks/handlers/booking";
import { chatHandlers } from "../../mocks/handlers/chat";
import { discoveryHandlers } from "../../mocks/handlers/discovery";
import { feedbackHandlers } from "../../mocks/handlers/feedback";
import { notificationHandlers } from "../../mocks/handlers/notifications";
import { sessionHandlers } from "../../mocks/handlers/session";
import { createMockStore } from "../../mocks/store/createMockStore";
import type { Services } from "../createServices";

export { createMockStore, type MockStore, type MockOptions } from "../../mocks/store/createMockStore";

export function createMockServices(store = createMockStore()) {
  return {
    ...accountHandlers(store),
    ...discoveryHandlers(store),
    booking: bookingHandlers(store),
    ...sessionHandlers(store),
    ...feedbackHandlers(store),
    chat: chatHandlers(store),
    notification: notificationHandlers(store),
  } satisfies Services;
}
