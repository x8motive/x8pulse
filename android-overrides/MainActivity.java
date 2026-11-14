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

        @JavascriptInterface
        public void exitApp() {
          runOnUiThread(() -> finishAndRemoveTask());
        }
      }, "PulseNative");
      // WebView ignores downloads by default — hand them to Android's downloader.
      wv.setDownloadListener((url, userAgent, contentDisposition, mimeType, contentLength) -> {
        try {
          String name = android.webkit.URLUtil.guessFileName(url, contentDisposition, mimeType);
          android.app.DownloadManager.Request req = new android.app.DownloadManager.Request(android.net.Uri.parse(url));
          req.setMimeType(mimeType);
          req.addRequestHeader("User-Agent", userAgent);
          req.setTitle(name);
          req.setNotificationVisibility(android.app.DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
          req.setDestinationInExternalPublicDir(android.os.Environment.DIRECTORY_DOWNLOADS, name);
          android.app.DownloadManager dm = (android.app.DownloadManager) getSystemService(DOWNLOAD_SERVICE);
          if (dm != null) dm.enqueue(req);
          android.widget.Toast.makeText(this, "Downloading " + name, android.widget.Toast.LENGTH_SHORT).show();
        } catch (Exception e) {
          try { startActivity(new android.content.Intent(android.content.Intent.ACTION_VIEW, android.net.Uri.parse(url))); } catch (Exception ignored) {}
        }
      });
    } catch (Exception ignored) {}

    fetchToken();
  }

  @Override
  @SuppressWarnings("deprecation")
  public void onBackPressed() {
    try {
      WebView webView = getBridge().getWebView();
      if (webView != null) {
        webView.evaluateJavascript("window.dispatchEvent(new Event('pulse-native-back'));", null);
        return;
      }
    } catch (Exception ignored) {}
    super.onBackPressed();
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
