<#
  White-studio plate → RGBA PNG cutout (same algorithm as rebake-cat-battle-cutouts.mjs,
  for machines without Node/sharp): edge flood-fill of studio white, flat interior hole
  punch, soft fringe decontamination.

  Usage: powershell -File scripts/cutout-white-png.ps1 -Src in.jpg -Dst out.png [-MaxHeight 900]
#>
param(
  [Parameter(Mandatory = $true)][string]$Src,
  [Parameter(Mandatory = $true)][string]$Dst,
  [int]$MaxHeight = 900
)

Add-Type -AssemblyName System.Drawing
if (-not ("MfCutout" -as [type])) {
  Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @"
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;

public static class MfCutout {
  const int WHITE_MIN = 232, WHITE_SOFT = 210;
  const int HOLE_MEAN_MIN = 242, HOLE_VAR_MAX = 45, HOLE_MIN_PX = 60;

  public static string Run(string src, string dst, int maxH) {
    int W, H; byte[] d;
    using (var raw = new Bitmap(src)) {
      H = maxH > 0 && raw.Height > maxH ? maxH : raw.Height;
      W = (int)Math.Round(raw.Width * (H / (double)raw.Height));
    }
    using (var raw = new Bitmap(src))
    using (var bmp = new Bitmap(W, H, PixelFormat.Format32bppArgb)) {
      using (var g = Graphics.FromImage(bmp)) {
        g.Clear(Color.White);
        g.InterpolationMode = System.Drawing.Drawing2D.InterpolationMode.HighQualityBicubic;
        g.PixelOffsetMode = System.Drawing.Drawing2D.PixelOffsetMode.HighQuality;
        using (var ia = new ImageAttributes()) {
          ia.SetWrapMode(System.Drawing.Drawing2D.WrapMode.TileFlipXY);
          g.DrawImage(raw, new Rectangle(0, 0, W, H), 0, 0, raw.Width, raw.Height, GraphicsUnit.Pixel, ia);
        }
      }
      var bd = bmp.LockBits(new Rectangle(0, 0, W, H), ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
      d = new byte[W * H * 4];
      Marshal.Copy(bd.Scan0, d, 0, d.Length);
      bmp.UnlockBits(bd);
    }
    // BGRA layout
    var bg = new bool[W * H];
    var st = new Stack<int>();
    Func<int, bool> white = o => d[o] >= WHITE_MIN && d[o + 1] >= WHITE_MIN && d[o + 2] >= WHITE_MIN;
    Action<int, int> visit = (x, y) => {
      int i = y * W + x;
      if (bg[i] || !white(i * 4)) return;
      bg[i] = true; st.Push(i);
    };
    for (int x = 0; x < W; x++) { visit(x, 0); visit(x, H - 1); }
    for (int y = 0; y < H; y++) { visit(0, y); visit(W - 1, y); }
    while (st.Count > 0) {
      int i = st.Pop(), x = i % W, y = i / W;
      if (x > 0) visit(x - 1, y);
      if (x < W - 1) visit(x + 1, y);
      if (y > 0) visit(x, y - 1);
      if (y < H - 1) visit(x, y + 1);
    }

    var seen = new bool[W * H];
    int blobs = 0;
    Func<int, bool> nearWhite = o => d[o] >= 228 && d[o + 1] >= 228 && d[o + 2] >= 228;
    for (int s = 0; s < W * H; s++) {
      if (seen[s] || bg[s] || !nearWhite(s * 4)) continue;
      var q = new Stack<int>(); var mem = new List<int>();
      q.Push(s); seen[s] = true;
      bool edge = false; double sum = 0, sum2 = 0;
      while (q.Count > 0) {
        int p = q.Pop(); mem.Add(p);
        int x = p % W, y = p / W;
        if (x == 0 || y == 0 || x == W - 1 || y == H - 1) edge = true;
        double v = d[p * 4 + 2]; sum += v; sum2 += v * v;
        int[] nb = { x > 0 ? p - 1 : -1, x < W - 1 ? p + 1 : -1, y > 0 ? p - W : -1, y < H - 1 ? p + W : -1 };
        foreach (int n in nb) {
          if (n < 0 || seen[n] || bg[n] || !nearWhite(n * 4)) continue;
          seen[n] = true; q.Push(n);
        }
      }
      int cnt = mem.Count;
      double mean = sum / cnt, vr = sum2 / cnt - mean * mean;
      if (edge || cnt < HOLE_MIN_PX || mean < HOLE_MEAN_MIN || vr > HOLE_VAR_MAX) continue;
      blobs++;
      foreach (int p in mem) bg[p] = true;
    }

    var o2 = new byte[W * H * 4];
    int cleared = 0;
    for (int i = 0; i < W * H; i++) {
      int o = i * 4;
      if (bg[i]) { cleared++; continue; }
      int b = d[o], g = d[o + 1], r = d[o + 2];
      int x = i % W, y = i / W;
      int touch = 0, near = 0;
      if (x > 0 && bg[i - 1]) touch++;
      if (x < W - 1 && bg[i + 1]) touch++;
      if (y > 0 && bg[i - W]) touch++;
      if (y < H - 1 && bg[i + W]) touch++;
      near = touch;
      if (x > 0 && y > 0 && bg[i - W - 1]) near++;
      if (x < W - 1 && y > 0 && bg[i - W + 1]) near++;
      if (x > 0 && y < H - 1 && bg[i + W - 1]) near++;
      if (x < W - 1 && y < H - 1 && bg[i + W + 1]) near++;
      int a = 255;
      int m = Math.Min(r, Math.Min(g, b));
      if (near > 0 && m > WHITE_SOFT) {
        double t = Math.Min(1.0, (m - WHITE_SOFT) / (double)(WHITE_MIN - WHITE_SOFT));
        double strength = touch > 0 ? 0.95 : 0.7;
        a = (int)Math.Round(255 * (1 - t * strength));
        double lift = t * (touch > 0 ? 0.65 : 0.45), boost = 1 + t * 0.4;
        r = Clamp((r - 255 * lift) * boost); g = Clamp((g - 255 * lift) * boost); b = Clamp((b - 255 * lift) * boost);
      }
      o2[o] = (byte)b; o2[o + 1] = (byte)g; o2[o + 2] = (byte)r; o2[o + 3] = (byte)a;
    }

    using (var outBmp = new Bitmap(W, H, PixelFormat.Format32bppArgb)) {
      var bd = outBmp.LockBits(new Rectangle(0, 0, W, H), ImageLockMode.WriteOnly, PixelFormat.Format32bppArgb);
      Marshal.Copy(o2, 0, bd.Scan0, o2.Length);
      outBmp.UnlockBits(bd);
      outBmp.Save(dst, ImageFormat.Png);
    }
    int[] corners = { 0, W - 1, (H - 1) * W, H * W - 1 };
    int cornerA = 0;
    foreach (int c in corners) cornerA += o2[c * 4 + 3];
    return String.Format("{0}x{1} cleared={2:F1}% holes={3} cornerA={4}", W, H, 100.0 * cleared / (W * H), blobs, cornerA);
  }

  static int Clamp(double v) { return (int)Math.Max(0, Math.Min(255, Math.Round(v))); }
}
"@
}

$srcPath = (Resolve-Path $Src).Path
$dstPath = [System.IO.Path]::GetFullPath($Dst)
$report = [MfCutout]::Run($srcPath, $dstPath, $MaxHeight)
Write-Output "$(Split-Path $dstPath -Leaf): $report"
