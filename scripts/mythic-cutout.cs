using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;
using System.Runtime.InteropServices;

// Remove the studio plate. Dark armor stays; blue/black plates still count as background.
static class MythicCutout {
  static int Max3(int a, int b, int c) { return Math.Max(a, Math.Max(b, c)); }
  static int Min3(int a, int b, int c) { return Math.Min(a, Math.Min(b, c)); }

  static int Dist(int r, int g, int b, int br, int bg, int bb) {
    int dr = r - br, dg = g - bg, db = b - bb;
    return (int)Math.Sqrt(dr * dr + dg * dg + db * db);
  }

  static void LoadBytes(Bitmap bmp, out byte[] px, out int stride) {
    var rect = new Rectangle(0, 0, bmp.Width, bmp.Height);
    var data = bmp.LockBits(rect, ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
    stride = data.Stride;
    px = new byte[stride * bmp.Height];
    Marshal.Copy(data.Scan0, px, 0, px.Length);
    bmp.UnlockBits(data);
  }

  static void SaveBytes(Bitmap bmp, byte[] px) {
    var rect = new Rectangle(0, 0, bmp.Width, bmp.Height);
    var data = bmp.LockBits(rect, ImageLockMode.WriteOnly, PixelFormat.Format32bppArgb);
    Marshal.Copy(px, 0, data.Scan0, px.Length);
    bmp.UnlockBits(data);
  }

  static Bitmap LoadArgb(string path) {
    using (var src = new Bitmap(path)) {
      var bmp = new Bitmap(src.Width, src.Height, PixelFormat.Format32bppArgb);
      using (var g = Graphics.FromImage(bmp)) g.DrawImage(src, 0, 0, src.Width, src.Height);
      return bmp;
    }
  }

  static void PlateColor(byte[] px, int w, int h, int stride, out int br, out int bg, out int bb) {
    var rs = new List<int>();
    var gs = new List<int>();
    var bs = new List<int>();
    Action<int, int> take = (x, y) => {
      int i = y * stride + x * 4;
      int b = px[i], g = px[i + 1], r = px[i + 2];
      if (Max3(r, g, b) > 56) return;
      rs.Add(r); gs.Add(g); bs.Add(b);
    };
    for (int x = 0; x < w; x += 2) { take(x, 0); take(x, h - 1); }
    for (int y = 0; y < h; y += 2) { take(0, y); take(w - 1, y); }
    if (rs.Count < 8) { br = 8; bg = 8; bb = 16; return; }
    rs.Sort(); gs.Sort(); bs.Sort();
    int m = rs.Count / 2;
    br = rs[m]; bg = gs[m]; bb = bs[m];
  }

  static int LocalMax(byte[] px, int stride, int w, int h, int x, int y) {
    int i0 = y * stride + x * 4;
    int r0 = px[i0 + 2], g0 = px[i0 + 1], b0 = px[i0];
    int maxd = 0;
    for (int dy = -2; dy <= 2; dy++) {
      int yy = y + dy;
      if (yy < 0 || yy >= h) continue;
      for (int dx = -2; dx <= 2; dx++) {
        int xx = x + dx;
        if (xx < 0 || xx >= w) continue;
        int i = yy * stride + xx * 4;
        int d = Math.Abs(px[i + 2] - r0) + Math.Abs(px[i + 1] - g0) + Math.Abs(px[i] - b0);
        if (d > maxd) maxd = d;
      }
    }
    return maxd;
  }

  static bool IsPlate(byte[] px, int stride, int w, int h, int x, int y, int br, int bg, int bb, int plateMax, int plateChroma, int distLimit, int texLimit) {
    int i = y * stride + x * 4;
    int r = px[i + 2], g = px[i + 1], b = px[i];
    int max = Max3(r, g, b);
    int chroma = max - Min3(r, g, b);
    if (max > Math.Max(68, plateMax + 28)) return false;
    if (Dist(r, g, b, br, bg, bb) > distLimit) return false;
    // Glow and painted highlights sit above the plate even when the plate itself is tinted.
    if (max >= plateMax + 36 && chroma >= plateChroma + 10) return false;
    if (chroma >= plateChroma + 22 && max >= plateMax + 16) return false;
    return LocalMax(px, stride, w, h, x, y) <= texLimit;
  }

  static void FloodPlate(byte[] px, int stride, int w, int h, bool[] bgMask, int br, int bg, int bb, int plateMax, int plateChroma) {
    var q = new Queue<int>();
    Action<int, int, int, int> seed = (x, y, distLimit, texLimit) => {
      int idx = y * w + x;
      if (bgMask[idx]) return;
      if (!IsPlate(px, stride, w, h, x, y, br, bg, bb, plateMax, plateChroma, distLimit, texLimit)) return;
      bgMask[idx] = true;
      q.Enqueue(idx);
    };
    for (int x = 0; x < w; x++) { seed(x, 0, 30, 14); seed(x, h - 1, 30, 14); }
    for (int y = 0; y < h; y++) { seed(0, y, 30, 14); seed(w - 1, y, 30, 14); }
    int[] dx = { 1, -1, 0, 0, 1, 1, -1, -1 };
    int[] dy = { 0, 0, 1, -1, 1, -1, 1, -1 };
    while (q.Count > 0) {
      int idx = q.Dequeue();
      int x = idx % w, y = idx / w;
      for (int k = 0; k < 8; k++) {
        int nx = x + dx[k], ny = y + dy[k];
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        seed(nx, ny, 32, 15);
      }
    }
    // One looser ring so the plate edge does not leave a dark halo.
    var add = new List<int>();
    for (int y = 1; y < h - 1; y++) {
      for (int x = 1; x < w - 1; x++) {
        int idx = y * w + x;
        if (bgMask[idx]) continue;
        bool near = false;
        for (int k = 0; k < 8; k++) {
          if (bgMask[(y + dy[k]) * w + (x + dx[k])]) { near = true; break; }
        }
        if (!near) continue;
        if (!IsPlate(px, stride, w, h, x, y, br, bg, bb, plateMax, plateChroma, 38, 18)) continue;
        add.Add(idx);
      }
    }
    foreach (int idx in add) bgMask[idx] = true;
  }

  static void DilateMask(bool[] src, bool[] dst, int w, int h, int radius) {
    Array.Clear(dst, 0, dst.Length);
    for (int y = 0; y < h; y++) {
      for (int x = 0; x < w; x++) {
        if (!src[y * w + x]) continue;
        int y0 = Math.Max(0, y - radius), y1 = Math.Min(h - 1, y + radius);
        int x0 = Math.Max(0, x - radius), x1 = Math.Min(w - 1, x + radius);
        for (int yy = y0; yy <= y1; yy++) {
          int row = yy * w;
          for (int xx = x0; xx <= x1; xx++) dst[row + xx] = true;
        }
      }
    }
  }

  static void ErodeMask(bool[] src, bool[] dst, int w, int h, int radius) {
    for (int y = 0; y < h; y++) {
      for (int x = 0; x < w; x++) {
        bool keep = true;
        int y0 = Math.Max(0, y - radius), y1 = Math.Min(h - 1, y + radius);
        int x0 = Math.Max(0, x - radius), x1 = Math.Min(w - 1, x + radius);
        for (int yy = y0; yy <= y1 && keep; yy++) {
          int row = yy * w;
          for (int xx = x0; xx <= x1; xx++) {
            if (!src[row + xx]) { keep = false; break; }
          }
        }
        dst[y * w + x] = keep;
      }
    }
  }

  static void ProtectSilhouette(bool[] bgMask, byte[] px, int stride, int w, int h, int br, int bg, int bb, int plateMax, int plateChroma, int radius) {
    var sure = new bool[w * h];
    for (int i = 0; i < sure.Length; i++) sure[i] = !bgMask[i];
    var dil = new bool[w * h];
    var closed = new bool[w * h];
    DilateMask(sure, dil, w, h, radius);
    ErodeMask(dil, closed, w, h, radius);

    // Keep the filled silhouette, then cut the plate halo the close grew back.
    var next = new bool[w * h];
    var q = new Queue<int>();
    Action<int, int> seed = (x, y) => {
      int idx = y * w + x;
      if (next[idx] || closed[idx]) return;
      if (!IsPlate(px, stride, w, h, x, y, br, bg, bb, plateMax, plateChroma, 34, 16)) return;
      next[idx] = true;
      q.Enqueue(idx);
    };
    for (int x = 0; x < w; x++) { seed(x, 0); seed(x, h - 1); }
    for (int y = 0; y < h; y++) { seed(0, y); seed(w - 1, y); }
    int[] dx = { 1, -1, 0, 0, 1, 1, -1, -1 };
    int[] dy = { 0, 0, 1, -1, 1, -1, 1, -1 };
    while (q.Count > 0) {
      int idx = q.Dequeue();
      int x = idx % w, y = idx / w;
      for (int k = 0; k < 8; k++) {
        int nx = x + dx[k], ny = y + dy[k];
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        seed(nx, ny);
      }
    }
    Array.Copy(next, bgMask, next.Length);
  }

  static void CloseCharacter(bool[] bgMask, byte[] px, int stride, int w, int h, int br, int bg, int bb, int plateMax, int plateChroma) {
    // Seal pinholes and thin leaks. Wide gaps between legs stay open.
    for (int pass = 0; pass < 3; pass++) {
      var fill = new List<int>();
      for (int y = 2; y < h - 2; y++) {
        for (int x = 2; x < w - 2; x++) {
          int idx = y * w + x;
          if (!bgMask[idx]) continue;
          int opaque = 0;
          for (int dy = -2; dy <= 2; dy++) {
            for (int dx = -2; dx <= 2; dx++) {
              if (!bgMask[(y + dy) * w + (x + dx)]) opaque++;
            }
          }
          if (opaque < 16) continue;
          // Do not grow back into a smooth plate pocket.
          if (opaque < 22 && IsPlate(px, stride, w, h, x, y, br, bg, bb, plateMax, plateChroma, 24, 10)) continue;
          fill.Add(idx);
        }
      }
      foreach (int idx in fill) bgMask[idx] = false;
    }
  }

  static bool IsVfxPixel(byte[] px, int stride, int x, int y, int plateMax, int plateChroma) {
    int i = y * stride + x * 4;
    int r = px[i + 2], g = px[i + 1], b = px[i];
    int max = Max3(r, g, b);
    int chroma = max - Min3(r, g, b);
    if (max >= plateMax + 42) return true;
    if (chroma >= plateChroma + 18 && max >= plateMax + 18) return true;
    return false;
  }

  static void FillClosed(bool[] bgMask, byte[] px, int stride, int w, int h, int br, int bg, int bb, int plateMax, int plateChroma) {
    var seen = new bool[w * h];
    var q = new Queue<int>();
    int[] dx = { 1, -1, 0, 0 };
    int[] dy = { 0, 0, 1, -1 };
    for (int y = 0; y < h; y++) {
      for (int x = 0; x < w; x++) {
        int start = y * w + x;
        if (seen[start] || !bgMask[start]) continue;
        var comp = new List<int>();
        bool border = false;
        q.Enqueue(start);
        seen[start] = true;
        while (q.Count > 0) {
          int idx = q.Dequeue();
          comp.Add(idx);
          int cx = idx % w, cy = idx / w;
          if (cx == 0 || cy == 0 || cx == w - 1 || cy == h - 1) border = true;
          for (int k = 0; k < 4; k++) {
            int nx = cx + dx[k], ny = cy + dy[k];
            if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
            int nidx = ny * w + nx;
            if (seen[nidx] || !bgMask[nidx]) continue;
            seen[nidx] = true;
            q.Enqueue(nidx);
          }
        }
        if (border) continue;

        // Plate pockets trapped between fire/lightning stay transparent.
        // True holes inside armor stay filled so dark metal does not punch through.
        int plateN = 0, vfxRing = 0, armorRing = 0;
        foreach (int idx in comp) {
          int cx = idx % w, cy = idx / w;
          if (IsPlate(px, stride, w, h, cx, cy, br, bg, bb, plateMax, plateChroma, 34, 16)) plateN++;
          for (int k = 0; k < 4; k++) {
            int nx = cx + dx[k], ny = cy + dy[k];
            if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
            int nidx = ny * w + nx;
            if (bgMask[nidx]) continue;
            if (IsVfxPixel(px, stride, nx, ny, plateMax, plateChroma)) vfxRing++;
            else armorRing++;
          }
        }
        bool platePocket = plateN >= (comp.Count * 3) / 4;
        if (platePocket && (comp.Count >= 90 || (vfxRing > armorRing && vfxRing >= 6))) continue;
        foreach (int idx in comp) bgMask[idx] = false;
      }
    }
  }

  static void PunchPlateFringe(bool[] bgMask, byte[] px, int stride, int w, int h, int br, int bg, int bb, int plateMax, int plateChroma) {
    int[] dx = { 1, -1, 0, 0, 1, 1, -1, -1 };
    int[] dy = { 0, 0, 1, -1, 1, -1, 1, -1 };
    for (int pass = 0; pass < 6; pass++) {
      var add = new List<int>();
      for (int y = 1; y < h - 1; y++) {
        for (int x = 1; x < w - 1; x++) {
          int idx = y * w + x;
          if (bgMask[idx]) continue;
          if (IsVfxPixel(px, stride, x, y, plateMax, plateChroma)) continue;
          if (!IsPlate(px, stride, w, h, x, y, br, bg, bb, plateMax, plateChroma, 36, 16)) continue;
          bool nearBg = false;
          for (int k = 0; k < 8; k++) {
            if (bgMask[(y + dy[k]) * w + (x + dx[k])]) { nearBg = true; break; }
          }
          if (nearBg) add.Add(idx);
        }
      }
      if (add.Count == 0) break;
      foreach (int idx in add) bgMask[idx] = true;
    }
  }

  static void DropSpeckles(bool[] bgMask, byte[] px, int stride, int w, int h, int br, int bg, int bb, int plateMax, int plateChroma) {
    var seen = new bool[w * h];
    var q = new Queue<int>();
    int[] dx = { 1, -1, 0, 0, 1, 1, -1, -1 };
    int[] dy = { 0, 0, 1, -1, 1, -1, 1, -1 };
    for (int y = 0; y < h; y++) {
      for (int x = 0; x < w; x++) {
        int start = y * w + x;
        if (seen[start] || bgMask[start]) continue;
        var comp = new List<int>();
        int plateN = 0, vfxN = 0;
        q.Enqueue(start);
        seen[start] = true;
        while (q.Count > 0) {
          int idx = q.Dequeue();
          comp.Add(idx);
          int cx = idx % w, cy = idx / w;
          if (IsPlate(px, stride, w, h, cx, cy, br, bg, bb, plateMax, plateChroma, 34, 16)) plateN++;
          if (IsVfxPixel(px, stride, cx, cy, plateMax, plateChroma)) vfxN++;
          for (int k = 0; k < 8; k++) {
            int nx = cx + dx[k], ny = cy + dy[k];
            if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
            int nidx = ny * w + nx;
            if (seen[nidx] || bgMask[nidx]) continue;
            seen[nidx] = true;
            q.Enqueue(nidx);
          }
        }
        if (comp.Count >= 90) continue;
        if (vfxN >= Math.Max(3, comp.Count / 5)) continue;
        if (plateN >= (comp.Count * 2) / 3 || comp.Count <= 18) {
          foreach (int idx in comp) bgMask[idx] = true;
        }
      }
    }
  }

  static void ClearFloor(bool[] bgMask, byte[] px, int stride, int w, int h, int br, int bg, int bb, int plateMax, int plateChroma) {
    int y0 = (int)(h * 0.88);
    for (int y = y0; y < h; y++) {
      for (int x = 0; x < w; x++) {
        int idx = y * w + x;
        if (bgMask[idx]) continue;
        int i = y * stride + x * 4;
        int r = px[i + 2], g = px[i + 1], b = px[i];
        int max = Max3(r, g, b);
        if (r > g + 10 && r > 42 && max > 48) continue;
        if (!IsPlate(px, stride, w, h, x, y, br, bg, bb, plateMax, plateChroma, 30, 12)) continue;
        bgMask[idx] = true;
      }
    }
  }

  public static void Cut(string srcPath, string dstPath) {
    using (var bmp = LoadArgb(srcPath)) {
      int w = bmp.Width, h = bmp.Height;
      byte[] px;
      int stride;
      LoadBytes(bmp, out px, out stride);
      byte[] orig = (byte[])px.Clone();

      int br, bg, bb;
      PlateColor(px, w, h, stride, out br, out bg, out bb);
      int plateMax = Max3(br, bg, bb);
      int plateChroma = plateMax - Min3(br, bg, bb);

      var bgMask = new bool[w * h];
      FloodPlate(px, stride, w, h, bgMask, br, bg, bb, plateMax, plateChroma);
      ProtectSilhouette(bgMask, px, stride, w, h, br, bg, bb, plateMax, plateChroma, 8);
      CloseCharacter(bgMask, px, stride, w, h, br, bg, bb, plateMax, plateChroma);
      FillClosed(bgMask, px, stride, w, h, br, bg, bb, plateMax, plateChroma);
      ClearFloor(bgMask, px, stride, w, h, br, bg, bb, plateMax, plateChroma);
      PunchPlateFringe(bgMask, px, stride, w, h, br, bg, bb, plateMax, plateChroma);
      DropSpeckles(bgMask, px, stride, w, h, br, bg, bb, plateMax, plateChroma);
      FillClosed(bgMask, px, stride, w, h, br, bg, bb, plateMax, plateChroma);
      PunchPlateFringe(bgMask, px, stride, w, h, br, bg, bb, plateMax, plateChroma);

      for (int y = 0; y < h; y++) {
        for (int x = 0; x < w; x++) {
          int i = y * stride + x * 4;
          if (!bgMask[y * w + x]) {
            px[i] = orig[i]; px[i + 1] = orig[i + 1]; px[i + 2] = orig[i + 2]; px[i + 3] = 255;
            continue;
          }
          px[i] = 0; px[i + 1] = 0; px[i + 2] = 0; px[i + 3] = 0;
        }
      }

      // Soft edge only on plate-colored fringe.
      for (int y = 1; y < h - 1; y++) {
        for (int x = 1; x < w - 1; x++) {
          int idx = y * w + x;
          if (bgMask[idx]) continue;
          bool near = false;
          for (int dy = -1; dy <= 1 && !near; dy++) {
            for (int dx = -1; dx <= 1; dx++) {
              if (bgMask[(y + dy) * w + (x + dx)]) { near = true; break; }
            }
          }
          if (!near) continue;
          int i = y * stride + x * 4;
          int r = orig[i + 2], g = orig[i + 1], b = orig[i];
          int max = Max3(r, g, b);
          int chroma = max - Min3(r, g, b);
          if (max >= plateMax + 48 || chroma >= plateChroma + 24) continue;
          int d = Dist(r, g, b, br, bg, bb);
          if (d > 36) continue;
          int alpha = (d - 6) * 255 / 24;
          if (alpha < 40) alpha = 40;
          if (alpha > 235) alpha = 235;
          px[i + 3] = (byte)alpha;
        }
      }

      SaveBytes(bmp, px);
      string dir = Path.GetDirectoryName(dstPath);
      if (!string.IsNullOrEmpty(dir)) Directory.CreateDirectory(dir);
      bmp.Save(dstPath, ImageFormat.Png);
    }
  }

  static void SaveThumb(string srcPng, string dstPng, int tw, int th) {
    using (var src = new Bitmap(srcPng))
    using (var dst = new Bitmap(tw, th, PixelFormat.Format32bppArgb)) {
      using (var g = Graphics.FromImage(dst)) {
        g.Clear(Color.Transparent);
        g.InterpolationMode = InterpolationMode.HighQualityBicubic;
        g.PixelOffsetMode = PixelOffsetMode.HighQuality;
        g.SmoothingMode = SmoothingMode.HighQuality;
        g.DrawImage(src, 0, 0, tw, th);
      }
      string dir = Path.GetDirectoryName(dstPng);
      if (!string.IsNullOrEmpty(dir)) Directory.CreateDirectory(dir);
      dst.Save(dstPng, ImageFormat.Png);
    }
  }

  static void SavePreview(string srcPng, string dstJpg) {
    using (var src = new Bitmap(srcPng))
    using (var dst = new Bitmap(src.Width, src.Height, PixelFormat.Format24bppRgb)) {
      using (var g = Graphics.FromImage(dst)) {
        g.Clear(Color.FromArgb(220, 40, 160));
        g.DrawImage(src, 0, 0, src.Width, src.Height);
      }
      string dir = Path.GetDirectoryName(dstJpg);
      if (!string.IsNullOrEmpty(dir)) Directory.CreateDirectory(dir);
      dst.Save(dstJpg, ImageFormat.Jpeg);
    }
  }

  static int Main(string[] args) {
    if (args.Length < 1) {
      Console.Error.WriteLine("usage: mythic-cutout <mythic-dir> [preview-dir]");
      return 2;
    }
    string dir = args[0];
    string previewDir = args.Length > 1 ? args[1] : null;
    string thumbDir = Path.Combine(dir, "thumbs");
    Directory.CreateDirectory(thumbDir);
    int n = 0;
    foreach (var jpg in Directory.GetFiles(dir, "*.jpg")) {
      string stem = Path.GetFileNameWithoutExtension(jpg);
      string png = Path.Combine(dir, stem + ".png");
      Cut(jpg, png);
      SaveThumb(png, Path.Combine(thumbDir, stem + ".png"), 360, 480);
      if (!string.IsNullOrEmpty(previewDir)) SavePreview(png, Path.Combine(previewDir, stem + ".jpg"));
      n++;
      Console.WriteLine(stem);
    }
    Console.WriteLine("done " + n);
    return 0;
  }
}
