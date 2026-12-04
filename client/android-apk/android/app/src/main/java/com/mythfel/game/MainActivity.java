package com.mythfel.game;

import android.content.res.AssetManager;
import android.os.Bundle;
import android.util.Log;
import android.os.Build;
import android.view.View;
import android.view.WindowManager;
import android.webkit.WebSettings;
import android.webkit.WebView;
import androidx.core.splashscreen.SplashScreen;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;
import java.io.BufferedReader;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicReference;

/**
 * Local stub: Capacitor serves HUD from assets (www). Go apkhost on loopback
 * only for /api (battle/liveops/dev). Avoids WebView «Не удалось открыть
 * веб-страницу» when the host is slow or down — first paint does not need it.
 */
public class MainActivity extends BridgeActivity {
  private static final String TAG = "MythfelHost";
  private static final int PORT = 18765;
  private final AtomicReference<Process> hostProc = new AtomicReference<>();
  private final AtomicBoolean hostOk = new AtomicBoolean(false);

  @Override
  protected void onCreate(Bundle savedInstanceState) {
    SplashScreen.installSplashScreen(this);
    ensureHostRunning();
    super.onCreate(savedInstanceState);
    applyImmersive();
    WebView.setWebContentsDebuggingEnabled(true);
    applyWebViewCleartext();
    // Host may still be warming; retry after bridge is up (API only).
    new Thread(
            () -> {
              for (int i = 0; i < 40 && !hostOk.get(); i++) {
                try {
                  Thread.sleep(250);
                } catch (InterruptedException ignored) {
                  return;
                }
                if (pingHealth()) {
                  hostOk.set(true);
                  Log.i(TAG, "apkhost ready (deferred)");
                  return;
                }
                Process p = hostProc.get();
                if (p == null || !p.isAlive()) {
                  ensureHostRunning();
                }
              }
              if (!hostOk.get()) {
                Log.e(TAG, "apkhost never became healthy");
              }
            },
            "mythfel-host-retry")
        .start();
  }

  private void applyWebViewCleartext() {
    try {
      WebView wv = getBridge() != null ? getBridge().getWebView() : null;
      if (wv == null) return;
      WebSettings s = wv.getSettings();
      s.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
      s.setDomStorageEnabled(true);
      s.setJavaScriptEnabled(true);
      if (Build.VERSION.SDK_INT >= 21) {
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
      }
    } catch (Exception e) {
      Log.w(TAG, "applyWebViewCleartext", e);
    }
  }

  @Override
  public void onDestroy() {
    Process p = hostProc.getAndSet(null);
    if (p != null) {
      p.destroy();
    }
    super.onDestroy();
  }

  @Override
  public void onWindowFocusChanged(boolean hasFocus) {
    super.onWindowFocusChanged(hasFocus);
    if (hasFocus) {
      applyImmersive();
    }
  }

  private void applyImmersive() {
    WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
    getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    View decor = getWindow().getDecorView();
    WindowInsetsControllerCompat c = WindowCompat.getInsetsController(getWindow(), decor);
    if (c != null) {
      c.hide(WindowInsetsCompat.Type.systemBars());
      c.setSystemBarsBehavior(
          WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
    }
  }

  private synchronized void ensureHostRunning() {
    try {
      if (pingHealth()) {
        hostOk.set(true);
        Log.i(TAG, "apkhost already up");
        return;
      }
      // content + fixtures only (~2MB). HUD is Capacitor www — no 69MB extract.
      File data = new File(getFilesDir(), "mythfel");
      File www = new File(data, "www");
      File content = new File(data, "content");
      File fixtures = new File(data, "fixtures");
      File marker = new File(data, ".assets_v6");
      if (!marker.exists() || !content.isDirectory() || !fixtures.isDirectory()) {
        Log.i(TAG, "extracting content/fixtures…");
        if (data.exists()) {
          deleteRecursive(data);
        }
        data.mkdirs();
        copyAssetDir("mythfel", data);
        if (!marker.createNewFile()) {
          Log.w(TAG, "marker create failed");
        }
      }
      if (!www.isDirectory()) {
        www.mkdirs();
      }

      File bin = resolveHostBinary();
      ProcessBuilder pb =
          new ProcessBuilder(
              bin.getAbsolutePath(),
              "-addr",
              "127.0.0.1:" + PORT,
              "-www",
              www.getAbsolutePath(),
              "-content",
              content.getAbsolutePath(),
              "-fixtures",
              fixtures.getAbsolutePath());
      pb.redirectErrorStream(true);
      pb.directory(data);
      Process proc = pb.start();
      hostProc.set(proc);
      Thread t =
          new Thread(
              () -> {
                try (BufferedReader br =
                    new BufferedReader(new InputStreamReader(proc.getInputStream()))) {
                  String line;
                  while ((line = br.readLine()) != null) {
                    Log.i(TAG, line);
                  }
                } catch (Exception ignored) {
                }
              },
              "mythfel-host-log");
      t.setDaemon(true);
      t.start();

      long deadline = System.currentTimeMillis() + 12000;
      while (System.currentTimeMillis() < deadline) {
        if (!proc.isAlive()) {
          throw new IllegalStateException("apkhost exited early");
        }
        if (pingHealth()) {
          hostOk.set(true);
          Log.i(TAG, "apkhost ready");
          return;
        }
        Thread.sleep(150);
      }
      throw new IllegalStateException("apkhost healthz timeout");
    } catch (Exception e) {
      hostOk.set(false);
      Log.e(TAG, "ensureHostRunning failed", e);
    }
  }

  /** nativeLibraryDir (extracted .so). Fallback: copy next to it is not writable — use codeCache. */
  private File resolveHostBinary() throws Exception {
    File packaged = new File(getApplicationInfo().nativeLibraryDir, "libmythfelhost.so");
    Log.i(TAG, "host binary path=" + packaged.getAbsolutePath()
        + " exists=" + packaged.exists()
        + " canExec=" + packaged.canExecute()
        + " len=" + (packaged.exists() ? packaged.length() : -1));
    if (!packaged.exists()) {
      throw new IllegalStateException("missing libmythfelhost.so in " + packaged.getParent());
    }
    // Always prefer extracted jni lib (only reliably executable location on API 29+).
    packaged.setExecutable(true, false);
    return packaged;
  }

  private static void copyFile(File from, File to) throws Exception {
    File parent = to.getParentFile();
    if (parent != null && !parent.exists() && !parent.mkdirs()) {
      throw new IllegalStateException("mkdir " + parent);
    }
    try (InputStream in = new java.io.FileInputStream(from);
        FileOutputStream out = new FileOutputStream(to)) {
      byte[] buf = new byte[64 * 1024];
      int n;
      while ((n = in.read(buf)) >= 0) {
        out.write(buf, 0, n);
      }
    }
  }

  private boolean pingHealth() {
    HttpURLConnection conn = null;
    try {
      URL url = new URL("http://127.0.0.1:" + PORT + "/healthz");
      conn = (HttpURLConnection) url.openConnection();
      conn.setConnectTimeout(400);
      conn.setReadTimeout(400);
      conn.setRequestMethod("GET");
      int code = conn.getResponseCode();
      return code >= 200 && code < 300;
    } catch (Exception e) {
      return false;
    } finally {
      if (conn != null) conn.disconnect();
    }
  }

  private void copyAssetDir(String assetPath, File destDir) throws Exception {
    AssetManager am = getAssets();
    String[] kids = am.list(assetPath);
    if (kids == null || kids.length == 0) {
      copyAssetFile(assetPath, destDir);
      return;
    }
    if (!destDir.exists() && !destDir.mkdirs()) {
      throw new IllegalStateException("mkdir " + destDir);
    }
    for (String kid : kids) {
      String childAsset = assetPath.isEmpty() ? kid : assetPath + "/" + kid;
      String[] grand = am.list(childAsset);
      if (grand != null && grand.length > 0) {
        copyAssetDir(childAsset, new File(destDir, kid));
      } else {
        copyAssetFile(childAsset, new File(destDir, kid));
      }
    }
  }

  private void copyAssetFile(String assetPath, File destFile) throws Exception {
    File parent = destFile.getParentFile();
    if (parent != null && !parent.exists()) parent.mkdirs();
    try (InputStream in = getAssets().open(assetPath);
        FileOutputStream out = new FileOutputStream(destFile)) {
      byte[] buf = new byte[64 * 1024];
      int n;
      while ((n = in.read(buf)) >= 0) {
        out.write(buf, 0, n);
      }
    }
  }

  private static void deleteRecursive(File f) {
    File[] kids = f.listFiles();
    if (kids != null) {
      for (File k : kids) deleteRecursive(k);
    }
    //noinspection ResultOfMethodCallIgnored
    f.delete();
  }
}
