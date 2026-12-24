import type { Account, GoogleIdentity, GoogleResult } from "../../types/domain";
import type { ActiveMode } from "../../shared/navigation/types";
import type { DevelopmentGoogleProvider } from "../../services/createServices";

type Choice = GoogleIdentity & { id: string; scenario: string; linked?: string; mode?: ActiveMode; locked?: boolean };
type Pending = {
  flowId: string;
  identity: Choice;
  step?: Exclude<GoogleResult, { stage: "signedIn" }>;
  phone?: string;
  accountId?: string;
};

export const linkFixturePassword = "123456";
export const identityKey = (g: GoogleIdentity) => g.provider + ":" + g.subject;

// This adapter and its identity registry only live inside a development store.
export function googleFixtures(accounts: Account[]) {
  const seed = (id: string, index: number, scenario: string, mode?: ActiveMode): Choice => {
    const a = accounts[index - 1];
    return { id, scenario, provider: "google", subject: "simulation-" + id,
      fullName: a.fullName, email: a.email, linked: mode && a.id, mode };
  };
  const fresh = (id: string, fullName: string, scenario: string): Choice => ({
    id, fullName, scenario, provider: "google", subject: "simulation-" + id,
    email: "nearedu-google-" + id.toLowerCase() + "@example.invalid",
  });
  const fixtures: Choice[] = [
    seed("G01",25,"Học viên đã liên kết","learner"),
    seed("G02",2,"Gia sư đã liên kết","tutor"),
    fresh("G03","Nguyễn An Nhiên","Tài khoản mới"),
    seed("G04",1,"Email đã đăng ký"),
    seed("G05",23,"Học viên hạn chế đặt lịch","learner"),
    fresh("G06","Trần Gia Minh","Tài khoản mới · Không có ảnh"),
    fresh("G07","Lỗi xác thực","Thử tình huống lỗi"),
    { ...seed("G08",26,"Thử tài khoản bị khóa","learner"), locked: true },
  ];
  const links = new Map<string,string>();
  const modes = new Map<string,ActiveMode>();
  const only = new Set<string>();
  let active: Pending | undefined;
  let sequence = 0;
  const provider: DevelopmentGoogleProvider = {
    choices: fixtures.map(({ id, fullName, email, avatarUrl, scenario }) => ({ id, fullName, email, avatarUrl, scenario })),
    select(id) {
      const identity = fixtures.find(f => f.id === id);
      if (!identity) throw Error("Không tìm thấy lựa chọn.");
      const flowId = "google-flow-" + ++sequence;
      active = { flowId, identity };
      return flowId;
    },
    cancel(id) { if (active?.flowId === id) active = undefined; },
  };
  function reset() {
    active = undefined;
    only.clear();
    links.clear();
    modes.clear();
    for (const g of fixtures) if (g.linked) links.set(identityKey(g),g.linked);
  }
  reset();
  return {
    provider, links, modes, only, reset,
    get active() { return active; },
    advance(next: Pending) { active = next; },
    clear() { active = undefined; },
    access(id: string) {
      if (only.has(id)) return "only" as const;
      if (Array.from(links.values()).includes(id)) return "linked" as const;
    },
  };
}
