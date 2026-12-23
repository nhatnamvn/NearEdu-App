import type { Ref } from "react";
import { Linking, StyleSheet } from "react-native";
import { WebView } from "react-native-webview";
import { discoverySource, leafletSource } from "../utils/leafletTemplate";

const copyright = "https://www.openstreetmap.org/copyright";

export function LeafletView({ web, receive, onFailure, discovery = false }: {
  discovery?: boolean;
  web: Ref<WebView<unknown>>; receive: (raw: string) => void; onFailure: () => void;
}) {
  return <WebView<unknown> ref={web} style={s.fill} source={discovery ? discoverySource : leafletSource}
      // Static HTML must enter the navigation callback even for non-HTTP schemes.
      // Reject every document navigation except the inline about:blank page below.
      originWhitelist={["*"]} applicationNameForUserAgent="NearEdu/1.0 (com.nearedu.app)"
      allowFileAccess={false} allowUniversalAccessFromFileURLs={false} mixedContentMode="never"
      javaScriptCanOpenWindowsAutomatically={false} setSupportMultipleWindows={true}
      onOpenWindow={() => {}} geolocationEnabled={false} cacheEnabled scrollEnabled={false}
      onShouldStartLoadWithRequest={request => {
        if (request.url === copyright) void Linking.openURL(copyright).catch(() => {});
        return request.url === "about:blank";
      }}
      onMessage={event => receive(event.nativeEvent.data)}
      onError={onFailure} onRenderProcessGone={onFailure}
      onContentProcessDidTerminate={onFailure} />;
}

const s = StyleSheet.create({ fill: { flex: 1 } });
