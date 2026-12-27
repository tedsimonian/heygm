package dev.heygm.catchdrops;

import android.app.Activity;
import android.opengl.GLES20;
import android.opengl.GLSurfaceView;
import android.os.Bundle;
import android.util.Log;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.View;
import java.nio.ByteBuffer;
import java.util.ArrayList;
import java.util.List;
import java.util.Random;
import javax.microedition.khronos.egl.EGLConfig;
import javax.microedition.khronos.opengles.GL10;

/** A tiny game for the playtester's own tests: a green square to move, and a red drop that falls. */
public class Game extends Activity {
  private volatile int way = 0;
  private String fault = "";

  @Override
  protected void onCreate(Bundle saved) {
    super.onCreate(saved);
    try (java.io.InputStream in = getAssets().open("fault.txt")) {
      byte[] text = new byte[100];
      fault = new String(text, 0, Math.max(0, in.read(text))).trim();
    } catch (java.io.IOException none) {
      fault = "";
    }
    String seed = getIntent().getStringExtra("HEYGM_SEED");
    Log.i("Game", "seed " + seed);
    if (fault.equals("log")) Log.e("Game", "Error: the score table is missing");
    GLSurfaceView view = new GLSurfaceView(this);
    view.setEGLContextClientVersion(2);
    view.setRenderer(new Drawing(new Random(seed == null ? 1 : Long.parseLong(seed))));
    setContentView(view);
    getWindow().getDecorView().setSystemUiVisibility(
        View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN
            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION);
  }

  @Override
  public boolean onKeyDown(int code, KeyEvent event) {
    if (fault.equals("deaf")) return true;
    if (code == KeyEvent.KEYCODE_DPAD_LEFT || code == KeyEvent.KEYCODE_A) way = -1;
    else if (code == KeyEvent.KEYCODE_DPAD_RIGHT || code == KeyEvent.KEYCODE_D) way = 1;
    else return super.onKeyDown(code, event);
    return true;
  }

  @Override
  public boolean onKeyUp(int code, KeyEvent event) {
    way = 0;
    return true;
  }

  @Override
  public boolean onTouchEvent(MotionEvent event) {
    int wide = getWindow().getDecorView().getWidth();
    if (event.getAction() == MotionEvent.ACTION_UP) way = 0;
    else if (!fault.equals("deaf")) way = event.getX() < wide / 2f ? -1 : 1;
    return true;
  }

  private class Drawing implements GLSurfaceView.Renderer {
    private final Random random;
    private final List<ByteBuffer> kept = new ArrayList<>();
    private final long began = System.nanoTime();
    private long last = began;
    private int wide;
    private int high;
    private double x = 0.5;
    private double dropX = 0.3;
    private double dropY = 0;

    Drawing(Random random) {
      this.random = random;
    }

    @Override
    public void onSurfaceCreated(GL10 gl, EGLConfig config) {}

    @Override
    public void onSurfaceChanged(GL10 gl, int width, int height) {
      wide = width;
      high = height;
    }

    private void box(double left, double top, double size, float r, float g, float b) {
      int side = (int) (size * wide);
      GLES20.glScissor((int) (left * wide) - side / 2, high - (int) (top * high) - side, side, side);
      GLES20.glClearColor(r, g, b, 1);
      GLES20.glClear(GLES20.GL_COLOR_BUFFER_BIT);
    }

    @Override
    public void onDrawFrame(GL10 gl) {
      long at = System.nanoTime();
      double passed = (at - last) / 1e9;
      last = at;
      double age = (at - began) / 1e9;
      if (fault.equals("crash") && age > 3) throw new IllegalStateException("the level is gone");
      while (fault.equals("freeze") && age > 3) Thread.yield();
      if (fault.equals("slow")) try { Thread.sleep(120); } catch (InterruptedException stop) {}
      if (fault.equals("leak")) {
        ByteBuffer more = ByteBuffer.allocateDirect((int) (passed * 40e6) + 1);
        while (more.hasRemaining()) more.put((byte) 7);
        kept.add(more);
      }
      GLES20.glDisable(GLES20.GL_SCISSOR_TEST);
      GLES20.glClearColor(0.1f, 0.1f, 0.3f, 1);
      GLES20.glClear(GLES20.GL_COLOR_BUFFER_BIT);
      if (fault.equals("blank")) return;
      x = Math.min(0.9, Math.max(0.1, x + way * passed * 0.4));
      dropY += passed * 0.5;
      if (dropY > 1) {
        dropY = 0;
        dropX = 0.1 + random.nextDouble() * 0.8;
      }
      GLES20.glEnable(GLES20.GL_SCISSOR_TEST);
      box(dropX, dropY, 0.06, 1, 0, 0);
      box(x, 0.8, 0.12, 0, 1, 0);
    }
  }
}
