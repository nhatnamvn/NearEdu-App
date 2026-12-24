import { Redirect } from "expo-router";

const Preview = __DEV__
  ? (require("@/dev/PreviewScreen") as typeof import("@/dev/PreviewScreen")).PreviewScreen
  : null;

export default function PreviewRoute() {
  return Preview ? <Preview /> : <Redirect href="/" />;
}
