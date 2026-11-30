package com.mythfel.game;

import android.content.res.AssetManager;
import android.os.Bundle;
import android.util.Log;
import android.view.View;
import android.view.WindowManager;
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
import java.util.concurrent.atomic.AtomicReference;

/**
 * Starts in-APK mythfel-apkhost (loopback) before the WebView loads.
 * Local stub: PvE via battle sim, PvP bots only — no Amvera / human MM.
 */
public class MainActivity extends BridgeActivity {
  private static final String TAG = "MythfelHost";
  private static final int PORT = 18765;
  private final AtomicReference<Process> hostProc = new AtomicReference<>();

  @Override
  protected void onCreate(Bundle savedInstanceState) {
    SplashScreen.installSplashScreen(this);
    ensureHostRunning();
    super.onCreate(savedInstanceState);
    applyImmersive();
    WebView.setWebContentsDebuggingEnabled(true);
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

  private void ensureHostRunning() {
    try {
      if (pingHealth()) {
        Log.i(TAG, "apkhost already up");
        return;
      }
      File data = new File(getFilesDir(), "mythfel");
      File www = new File(data, "www");
      File content = new File(data, "content");
      File fixtures = new File(data, "fixtures");
      File marker = new File(data, ".assets_v3");
      if (!marker.exists() || !www.isDirectory() || !content.isDirectory()) {
        Log.i(TAG, "extracting assets…");
        if (data.exists()) {
          deleteRecursive(data);
        }
        data.mkdirs();
        copyAssetDir("mythfel", data);
        marker.createNewFile();
      }

      File bin = new File(getApplicationInfo().nativeLibraryDir, "libmythfelhost.so");
      if (!bin.exists()) {
        throw new IllegalStateException("missing libmythfelhost.so in " + bin.getParent());
      }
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
      // Drain logs so the process does not block on a full pipe.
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

      long deadline = System.currentTimeMillis() + 20000;
      while (System.currentTimeMillis() < deadline) {
        if (!proc.isAlive()) {
          throw new IllegalStateException("apkhost exited early");
        }
        if (pingHealth()) {
          Log.i(TAG, "apkhost ready");
          return;
        }
        Thread.sleep(200);
      }
      throw new IllegalStateException("apkhost healthz timeout");
    } catch (Exception e) {
      Log.e(TAG, "ensureHostRunning failed", e);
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
      // file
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
