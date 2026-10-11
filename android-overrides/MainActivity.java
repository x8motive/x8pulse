package app.lovable.x8pulse;

import android.Manifest;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;
import com.google.firebase.messaging.FirebaseMessaging;

/**
 * Native shell for Pulse. Asks for notification permission on launch,
 * creates the "messages" channel, fetches the Firebase push token and
 * hands it to the website via window.PulseNative / window.__pulseFcmToken.
 */
public class MainActivity extends BridgeActivity {
  private volatile String fcmToken = null;

  @Override
  public void onCreate(Bundle savedInstanceState) {
    super.onCreate(savedInstanceState);

    if (Build.VERSION.SDK_INT >= 26) {
      NotificationChannel ch = new NotificationChannel("messages", "Messages", NotificationManager.IMPORTANCE_HIGH);
      ch.setDescription("New message notifications");
      NotificationManager nm = getSystemService(NotificationManager.class);
      if (nm != null) nm.createNotificationChannel(ch);
    }

    if (Build.VERSION.SDK_INT >= 33
        && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
      requestPermissions(new String[] { Manifest.permission.POST_NOTIFICATIONS }, 1001);
    }

    try {
      WebView wv = getBridge().getWebView();
      wv.addJavascriptInterface(new Object() {
        @JavascriptInterface
        public String getFcmToken() { return fcmToken == null ? "" : fcmToken; }
      }, "PulseNative");
    } catch (Exception ignored) {}

    fetchToken();
  }

  @Override
  public void onResume() {
    super.onResume();
    if (fcmToken == null) fetchToken(); else pushTokenToPage();
  }

  private void fetchToken() {
    try {
      FirebaseMessaging.getInstance().getToken().addOnCompleteListener(task -> {
        if (task.isSuccessful() && task.getResult() != null) {
          fcmToken = task.getResult();
          pushTokenToPage();
        }
      });
    } catch (Exception ignored) {}
  }

  private void pushTokenToPage() {
    final String t = fcmToken;
    if (t == null) return;
    runOnUiThread(() -> {
      try {
        getBridge().getWebView().evaluateJavascript(
          "window.__pulseFcmToken='" + t.replace("'", "") + "';window.dispatchEvent(new Event('pulse-fcm'));",
          null);
      } catch (Exception ignored) {}
    });
  }
}
