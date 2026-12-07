package com.cinema.horizon.gl;

import android.graphics.Bitmap;
import android.graphics.SurfaceTexture;
import android.opengl.EGL14;
import android.opengl.EGLConfig;
import android.opengl.EGLContext;
import android.opengl.EGLDisplay;
import android.opengl.EGLSurface;
import android.opengl.GLES11Ext;
import android.opengl.GLES20;
import android.os.Handler;
import android.os.Process;
import android.util.Log;
import android.view.Surface;

import com.cinema.horizon.stabil.FrameSolve;
import com.cinema.horizon.stabil.Stabilizer;

import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.FloatBuffer;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * Dedicated DSP render thread.
 *
 * One EGL context, two window surfaces (preview + encoder). Every frame the camera
 * delivers is rotated in a single full-screen fragment pass: rotation, boundary
 * fit, deflicker gain and peripheral vignette compensation all happen in one
 * texture fetch chain, so there is no intermediate copy and no added blur.
 * Nothing touches the CPU except a tiny 192 px backdrop read-back for the glass.
 */
public final class GlEngine {

    private static final String TAG = "HorizonGL";

    public interface Callback {
        void onCameraSurfaceReady(Surface surface);

        void onBackdrop(Bitmap frame);

        void onFrameStats(long ns, float rollDeg, float driftDeg, float gain, float luma, float thermal);

        void onGlError(String message);
    }

    private static final String VERTEX_SHADER =
            "attribute vec2 aPos;\n" +
                    "varying vec2 vUV;\n" +
                    "void main(){\n" +
                    "  vUV = aPos * 0.5 + 0.5;\n" +
                    "  gl_Position = vec4(aPos, 0.0, 1.0);\n" +
                    "}\n";

    private static final String FRAGMENT_SHADER =
            "#extension GL_OES_EGL_image_external : require\n" +
                    "precision highp float;\n" +
                    "varying vec2 vUV;\n" +
                    "uniform samplerExternalOES uTex;\n" +
                    "uniform mat4 uTexMatrix;\n" +
                    "uniform float uOutAspect;\n" +
                    "uniform float uCamAspect;\n" +
                    "uniform float uScale;\n" +
                    "uniform vec2 uShift;\n" +
                    "uniform float uAngle;\n" +
                    "uniform float uGain;\n" +
                    "uniform float uVignette;\n" +
                    "uniform float uEdgeMode;\n" +
                    "uniform float uMirrorX;\n" +
                    "vec2 rot(vec2 p, float a){ float c = cos(a); float s = sin(a);" +
                    "  return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }\n" +
                    "vec2 mirrored(vec2 t){ t = abs(t); t = mod(t, 2.0); return 1.0 - abs(t - 1.0); }\n" +
                    "void main(){\n" +
                    "  vec2 p = (vUV - 0.5) * vec2(uOutAspect, 1.0);\n" +
                    "  p = rot(p, uAngle);\n" +
                    "  p *= uScale;\n" +
                    "  vec2 cuv = p / vec2(uCamAspect, 1.0) + 0.5 + uShift;\n" +
                    "  if (uMirrorX > 0.5) cuv.x = 1.0 - cuv.x;\n" +
                    "  if (uEdgeMode > 0.5) { cuv = mirrored(cuv); } else { cuv = clamp(cuv, 0.0, 1.0); }\n" +
                    "  vec4 t = uTexMatrix * vec4(cuv, 0.0, 1.0);\n" +
                    "  vec3 rgb = texture2D(uTex, t.xy).rgb;\n" +
                    "  rgb *= uGain;\n" +
                    "  vec2 d = (cuv - 0.5) * vec2(uCamAspect, 1.0);\n" +
                    "  float r2 = clamp(dot(d, d) * 3.2, 0.0, 1.0);\n" +
                    "  rgb *= 1.0 + uVignette * r2;\n" +
                    "  gl_FragColor = vec4(clamp(rgb, 0.0, 1.0), 1.0);\n" +
                    "}\n";

    private final Callback callback;
    private final Handler callbackHandler;

    private final Object frameLock = new Object();
    private final AtomicBoolean running = new AtomicBoolean(false);
    private volatile boolean frameAvailable = false;

    private Thread thread;

    // GL objects
    private EGLDisplay eglDisplay = EGL14.EGL_NO_DISPLAY;
    private EGLContext eglContext = EGL14.EGL_NO_CONTEXT;
    private EGLConfig eglConfig;
    private EGLSurface pbufferSurface = EGL14.EGL_NO_SURFACE;
    private EGLSurface windowSurface = EGL14.EGL_NO_SURFACE;
    private EGLSurface encoderSurface = EGL14.EGL_NO_SURFACE;

    private int program;
    private int oesTexture;
    private int quadBuffer;
    private int aPosLoc;
    private int uTexLoc, uTexMatrixLoc, uOutAspectLoc, uCamAspectLoc, uScaleLoc,
            uShiftLoc, uAngleLoc, uGainLoc, uVignetteLoc, uEdgeModeLoc, uMirrorXLoc;

    private SurfaceTexture cameraTexture;
    private Surface cameraSurface;
    private final float[] texMatrix = new float[16];

    // FBO for the tiny backdrop read-back
    private int fbo;
    private int fboTexture;
    private int fboWidth;
    private int fboHeight;
    private ByteBuffer readBuffer;

    // surface state (written from UI thread, read on DSP thread)
    private volatile Surface pendingPreview;
    private volatile int previewW;
    private volatile int previewH;
    private volatile Surface pendingEncoder;
    private volatile int encoderW;
    private volatile int encoderH;
    private volatile int camW = 1920;
    private volatile int camH = 1440;
    private volatile int rotationDeg = 0;
    private volatile int encoderRotationDeg = -1;

    private volatile FrameSolve solve = FrameSolve.neutral();
    private volatile float margin = 0.02f;
    private volatile boolean edgeExtend = false;
    private volatile boolean deflickerEnabled = true;
    private volatile boolean backdropEnabled = true;
    private volatile boolean mirrorX = false;

    private float deflickerGain = 1f;
    private float fastLuma = 0.35f;
    private float slowLuma = 0.35f;
    private long frameCounter = 0;
    private float lastThermal = 0f;

    public GlEngine(Callback callback, Handler callbackHandler) {
        this.callback = callback;
        this.callbackHandler = callbackHandler;
    }

    // --- public API --------------------------------------------------------

    public void start() {
        if (running.get()) return;
        running.set(true);
        thread = new Thread(this::loop, "HorizonDSP");
        thread.start();
    }

    public void stop() {
        running.set(false);
        synchronized (frameLock) {
            frameLock.notifyAll();
        }
        Thread t = thread;
        if (t != null) {
            try {
                t.join(1500);
            } catch (InterruptedException ignored) {
                Thread.currentThread().interrupt();
            }
        }
        thread = null;
    }

    public boolean isRunning() {
        return running.get();
    }

    public void setPreviewSurface(Surface surface, int width, int height) {
        pendingPreview = surface;
        previewW = width;
        previewH = height;
        synchronized (frameLock) {
            frameLock.notifyAll();
        }
    }

    public void setEncoderSurface(Surface surface, int width, int height) {
        pendingEncoder = surface;
        encoderW = width;
        encoderH = height;
        synchronized (frameLock) {
            frameLock.notifyAll();
        }
    }

    public void setInputSize(int width, int height) {
        camW = width;
        camH = height;
        if (cameraTexture != null) {
            cameraTexture.setDefaultBufferSize(width, height);
        }
    }

    public void setSolve(FrameSolve s) {
        if (s != null) solve = s;
    }

    public void setDisplayRotation(int degrees) {
        rotationDeg = ((degrees % 360) + 360) % 360;
    }

    /** Base rotation for the recording surface; -1 keeps the preview rotation. */
    public void setEncoderRotation(int degrees) {
        encoderRotationDeg = degrees < 0 ? -1 : ((degrees % 360) + 360) % 360;
    }

    public void setMargin(float m) {
        margin = m;
    }

    public void setEdgeExtend(boolean extend) {
        edgeExtend = extend;
    }

    public void setDeflickerEnabled(boolean enabled) {
        deflickerEnabled = enabled;
    }

    public void setBackdropEnabled(boolean enabled) {
        backdropEnabled = enabled;
    }

    public void setMirrorX(boolean mirror) {
        mirrorX = mirror;
    }

    public void setThermal(float level) {
        lastThermal = level;
    }

    public float currentGain() {
        return deflickerGain;
    }

    public Surface getCameraSurface() {
        return cameraSurface;
    }

    // --- thread ------------------------------------------------------------

    private void loop() {
        Process.setThreadPriority(Process.THREAD_PRIORITY_URGENT_DISPLAY);
        // A fresh EGL lifetime must rebuild both window surfaces, even if the
        // Surface objects themselves survived a pause/resume cycle.
        windowSurfaceTarget = null;
        encoderSurfaceTarget = null;
        try {
            initEgl();
            initGl();
            createCameraTexture();
            while (running.get()) {
                syncSurfaces();

                if (cameraTexture == null) {
                    waitSignal(120);
                    continue;
                }
                boolean hasPreview = windowSurface != EGL14.EGL_NO_SURFACE;
                if (!hasPreview && encoderSurface == EGL14.EGL_NO_SURFACE) {
                    waitSignal(120);
                    continue;
                }
                if (!frameAvailable) {
                    waitSignal(80);
                    continue;
                }
                frameAvailable = false;

                cameraTexture.updateTexImage();
                cameraTexture.getTransformMatrix(texMatrix);

                FrameSolve s = solve;
                float angleDeg = s.compDeg;
                float angleRad = (float) Math.toRadians(angleDeg);
                float totalRad = (float) Math.toRadians(rotationDeg) + angleRad;

                updateDeflicker();

                if (hasPreview) {
                    if (EGL14.eglMakeCurrent(eglDisplay, windowSurface, windowSurface, eglContext)) {
                        int w = Math.max(1, previewW);
                        int h = Math.max(1, previewH);
                        GLES20.glViewport(0, 0, w, h);
                        drawFrame(w, h, totalRad, s, lastThermal);
                        EGL14.eglSwapBuffers(eglDisplay, windowSurface);
                    }
                }

                if (encoderSurface != EGL14.EGL_NO_SURFACE) {
                    if (EGL14.eglMakeCurrent(eglDisplay, encoderSurface, encoderSurface, eglContext)) {
                        int w = Math.max(1, encoderW);
                        int h = Math.max(1, encoderH);
                        float encBase = encoderRotationDeg < 0 ? rotationDeg : encoderRotationDeg;
                        float encRad = (float) Math.toRadians(encBase) + angleRad;
                        GLES20.glViewport(0, 0, w, h);
                        drawFrame(w, h, encRad, s, lastThermal);
                        try {
                            android.opengl.EGLExt.eglPresentationTimeANDROID(
                                    eglDisplay, encoderSurface, cameraTexture.getTimestamp());
                        } catch (Throwable ignored) {
                        }
                        EGL14.eglSwapBuffers(eglDisplay, encoderSurface);
                    }
                }

                frameCounter++;
                maybeCaptureBackdrop(totalRad, s);
                emitStats(s);
            }
        } catch (Throwable t) {
            Log.e(TAG, "DSP thread failed", t);
            post(() -> callback.onGlError(String.valueOf(t.getMessage())));
        } finally {
            releaseGl();
            releaseEgl();
        }
    }

    private void waitSignal(long ms) {
        synchronized (frameLock) {
            try {
                frameLock.wait(ms);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
        }
    }

    private void syncSurfaces() {
        Surface targetPreview = pendingPreview;
        if (targetPreview != windowSurfaceTarget) {
            windowSurfaceTarget = targetPreview;
            if (windowSurface != EGL14.EGL_NO_SURFACE) {
                EGL14.eglMakeCurrent(eglDisplay, pbufferSurface, pbufferSurface, eglContext);
                EGL14.eglDestroySurface(eglDisplay, windowSurface);
                windowSurface = EGL14.EGL_NO_SURFACE;
            }
            if (targetPreview != null && targetPreview.isValid()) {
                int[] attribs = {EGL14.EGL_NONE};
                windowSurface = EGL14.eglCreateWindowSurface(eglDisplay, eglConfig, targetPreview, attribs, 0);
                if (windowSurface == EGL14.EGL_NO_SURFACE) {
                    Log.w(TAG, "Preview EGL surface rejected: " + EGL14.eglGetError());
                }
            }
        }

        Surface targetEncoder = pendingEncoder;
        if (targetEncoder != encoderSurfaceTarget) {
            encoderSurfaceTarget = targetEncoder;
            if (encoderSurface != EGL14.EGL_NO_SURFACE) {
                EGL14.eglMakeCurrent(eglDisplay, pbufferSurface, pbufferSurface, eglContext);
                EGL14.eglDestroySurface(eglDisplay, encoderSurface);
                encoderSurface = EGL14.EGL_NO_SURFACE;
            }
            if (targetEncoder != null && targetEncoder.isValid()) {
                int[] attribs = {EGL14.EGL_NONE};
                encoderSurface = EGL14.eglCreateWindowSurface(eglDisplay, eglConfig, targetEncoder, attribs, 0);
                if (encoderSurface == EGL14.EGL_NO_SURFACE) {
                    Log.w(TAG, "Encoder EGL surface rejected: " + EGL14.eglGetError());
                }
            }
        }
    }

    private Surface windowSurfaceTarget;
    private Surface encoderSurfaceTarget;

    // --- GL setup ----------------------------------------------------------

    private void initEgl() {
        eglDisplay = EGL14.eglGetDisplay(EGL14.EGL_DEFAULT_DISPLAY);
        if (eglDisplay == EGL14.EGL_NO_DISPLAY) throw new IllegalStateException("No EGL display");
        int[] version = new int[2];
        if (!EGL14.eglInitialize(eglDisplay, version, 0, version, 1)) {
            throw new IllegalStateException("eglInitialize failed");
        }
        int[] attribs = {
                EGL14.EGL_RENDERABLE_TYPE, EGL14.EGL_OPENGL_ES2_BIT,
                EGL14.EGL_SURFACE_TYPE, EGL14.EGL_WINDOW_BIT | EGL14.EGL_PBUFFER_BIT,
                EGL14.EGL_RED_SIZE, 8,
                EGL14.EGL_GREEN_SIZE, 8,
                EGL14.EGL_BLUE_SIZE, 8,
                EGL14.EGL_ALPHA_SIZE, 8,
                EGL14.EGL_NONE
        };
        EGLConfig[] configs = new EGLConfig[1];
        int[] num = new int[1];
        if (!EGL14.eglChooseConfig(eglDisplay, attribs, 0, configs, 0, 1, num, 0) || num[0] == 0) {
            throw new IllegalStateException("No EGL config");
        }
        eglConfig = configs[0];
        int[] ctxAttribs = {EGL14.EGL_CONTEXT_CLIENT_VERSION, 2, EGL14.EGL_NONE};
        eglContext = EGL14.eglCreateContext(eglDisplay, eglConfig, EGL14.EGL_NO_CONTEXT, ctxAttribs, 0);
        if (eglContext == EGL14.EGL_NO_CONTEXT) throw new IllegalStateException("No EGL context");

        int[] pbAttribs = {EGL14.EGL_WIDTH, 4, EGL14.EGL_HEIGHT, 4, EGL14.EGL_NONE};
        pbufferSurface = EGL14.eglCreatePbufferSurface(eglDisplay, eglConfig, pbAttribs, 0);
        if (pbufferSurface == EGL14.EGL_NO_SURFACE) throw new IllegalStateException("No pbuffer");
        if (!EGL14.eglMakeCurrent(eglDisplay, pbufferSurface, pbufferSurface, eglContext)) {
            throw new IllegalStateException("eglMakeCurrent failed");
        }
    }

    private void initGl() {
        program = buildProgram(VERTEX_SHADER, FRAGMENT_SHADER);
        aPosLoc = GLES20.glGetAttribLocation(program, "aPos");
        uTexLoc = GLES20.glGetUniformLocation(program, "uTex");
        uTexMatrixLoc = GLES20.glGetUniformLocation(program, "uTexMatrix");
        uOutAspectLoc = GLES20.glGetUniformLocation(program, "uOutAspect");
        uCamAspectLoc = GLES20.glGetUniformLocation(program, "uCamAspect");
        uScaleLoc = GLES20.glGetUniformLocation(program, "uScale");
        uShiftLoc = GLES20.glGetUniformLocation(program, "uShift");
        uAngleLoc = GLES20.glGetUniformLocation(program, "uAngle");
        uGainLoc = GLES20.glGetUniformLocation(program, "uGain");
        uVignetteLoc = GLES20.glGetUniformLocation(program, "uVignette");
        uEdgeModeLoc = GLES20.glGetUniformLocation(program, "uEdgeMode");
        uMirrorXLoc = GLES20.glGetUniformLocation(program, "uMirrorX");

        FloatBuffer quad = ByteBuffer.allocateDirect(8 * 4).order(ByteOrder.nativeOrder()).asFloatBuffer();
        quad.put(new float[]{-1f, -1f, 1f, -1f, -1f, 1f, 1f, 1f}).position(0);
        int[] buf = new int[1];
        GLES20.glGenBuffers(1, buf, 0);
        quadBuffer = buf[0];
        GLES20.glBindBuffer(GLES20.GL_ARRAY_BUFFER, quadBuffer);
        GLES20.glBufferData(GLES20.GL_ARRAY_BUFFER, 32, quad, GLES20.GL_STATIC_DRAW);
        GLES20.glBindBuffer(GLES20.GL_ARRAY_BUFFER, 0);

        fboWidth = 192;
        fboHeight = 108;
        int[] tex = new int[1];
        GLES20.glGenTextures(1, tex, 0);
        fboTexture = tex[0];
        GLES20.glBindTexture(GLES20.GL_TEXTURE_2D, fboTexture);
        GLES20.glTexImage2D(GLES20.GL_TEXTURE_2D, 0, GLES20.GL_RGBA, fboWidth, fboHeight, 0,
                GLES20.GL_RGBA, GLES20.GL_UNSIGNED_BYTE, null);
        GLES20.glTexParameteri(GLES20.GL_TEXTURE_2D, GLES20.GL_TEXTURE_MIN_FILTER, GLES20.GL_LINEAR);
        GLES20.glTexParameteri(GLES20.GL_TEXTURE_2D, GLES20.GL_TEXTURE_MAG_FILTER, GLES20.GL_LINEAR);
        GLES20.glTexParameteri(GLES20.GL_TEXTURE_2D, GLES20.GL_TEXTURE_WRAP_S, GLES20.GL_CLAMP_TO_EDGE);
        GLES20.glTexParameteri(GLES20.GL_TEXTURE_2D, GLES20.GL_TEXTURE_WRAP_T, GLES20.GL_CLAMP_TO_EDGE);
        int[] fb = new int[1];
        GLES20.glGenFramebuffers(1, fb, 0);
        fbo = fb[0];
        GLES20.glBindFramebuffer(GLES20.GL_FRAMEBUFFER, fbo);
        GLES20.glFramebufferTexture2D(GLES20.GL_FRAMEBUFFER, GLES20.GL_COLOR_ATTACHMENT0,
                GLES20.GL_TEXTURE_2D, fboTexture, 0);
        int status = GLES20.glCheckFramebufferStatus(GLES20.GL_FRAMEBUFFER);
        if (status != GLES20.GL_FRAMEBUFFER_COMPLETE) {
            Log.w(TAG, "Backdrop FBO incomplete: " + status);
        }
        GLES20.glBindFramebuffer(GLES20.GL_FRAMEBUFFER, 0);

        float[] identity = new float[16];
        android.opengl.Matrix.setIdentityM(identity, 0);
        System.arraycopy(identity, 0, texMatrix, 0, 16);
    }

    private void createCameraTexture() {
        int[] tex = new int[1];
        GLES20.glGenTextures(1, tex, 0);
        oesTexture = tex[0];
        GLES20.glBindTexture(GLES11Ext.GL_TEXTURE_EXTERNAL_OES, oesTexture);
        GLES20.glTexParameteri(GLES11Ext.GL_TEXTURE_EXTERNAL_OES, GLES20.GL_TEXTURE_MIN_FILTER, GLES20.GL_LINEAR);
        GLES20.glTexParameteri(GLES11Ext.GL_TEXTURE_EXTERNAL_OES, GLES20.GL_TEXTURE_MAG_FILTER, GLES20.GL_LINEAR);
        GLES20.glTexParameteri(GLES11Ext.GL_TEXTURE_EXTERNAL_OES, GLES20.GL_TEXTURE_WRAP_S, GLES20.GL_CLAMP_TO_EDGE);
        GLES20.glTexParameteri(GLES11Ext.GL_TEXTURE_EXTERNAL_OES, GLES20.GL_TEXTURE_WRAP_T, GLES20.GL_CLAMP_TO_EDGE);

        cameraTexture = new SurfaceTexture(oesTexture);
        cameraTexture.setDefaultBufferSize(camW, camH);
        SurfaceTexture.OnFrameAvailableListener listener = st -> {
            frameAvailable = true;
            synchronized (frameLock) {
                frameLock.notifyAll();
            }
        };
        if (callbackHandler != null) {
            cameraTexture.setOnFrameAvailableListener(listener, callbackHandler);
        } else {
            cameraTexture.setOnFrameAvailableListener(listener);
        }
        cameraSurface = new Surface(cameraTexture);
        post(() -> callback.onCameraSurfaceReady(cameraSurface));
    }

    // --- drawing -----------------------------------------------------------

    private void updateDeflicker() {
        if (!deflickerEnabled) {
            deflickerGain += (1f - deflickerGain) * 0.12f;
            return;
        }
        if (fastLuma > 0.02f && slowLuma > 0.02f) {
            float ratio = slowLuma / fastLuma;
            ratio = Math.max(0.90f, Math.min(1.10f, ratio));
            deflickerGain += (ratio - deflickerGain) * 0.18f;
            deflickerGain = Math.max(0.92f, Math.min(1.08f, deflickerGain));
        } else {
            deflickerGain += (1f - deflickerGain) * 0.12f;
        }
    }

    private void drawFrame(int outW, int outH, float totalAngleRad, FrameSolve s, float thermal) {
        float outAspect = outW / (float) Math.max(1, outH);
        float camAspect = camW / (float) Math.max(1, camH);

        // Fit factor: how much of the camera frame is sampled. Cover by default,
        // re-derived for the current rotation so no black corners can appear.
        double c = Math.abs(Math.cos(totalAngleRad));
        double sn = Math.abs(Math.sin(totalAngleRad));
        double ex = (outAspect * 0.5) * c + 0.5 * sn;   // half-extent after rotation
        double ey = (outAspect * 0.5) * sn + 0.5 * c;
        float fitRot = (float) Math.min(camAspect / (2.0 * ex), 1.0 / (2.0 * ey));
        float fitFlat = Math.min(camAspect / outAspect, 1f);
        boolean extend = edgeExtend;
        float scale;
        if (extend) {
            scale = fitFlat; // keep the full field of view, mirror the fold
        } else {
            scale = Math.min(fitRot, fitFlat);
            scale *= (1f - margin);
        }
        if (scale <= 0f || !Float.isFinite(scale)) scale = fitFlat;

        // Peripheral vignette compensation grows with the applied tilt.
        float tilt = Math.abs(s.compDeg) / 90f;
        float vignette = 0.02f + 0.16f * Math.min(1f, tilt);

        GLES20.glUseProgram(program);
        GLES20.glBindBuffer(GLES20.GL_ARRAY_BUFFER, quadBuffer);
        GLES20.glEnableVertexAttribArray(aPosLoc);
        GLES20.glVertexAttribPointer(aPosLoc, 2, GLES20.GL_FLOAT, false, 8, 0);

        GLES20.glActiveTexture(GLES20.GL_TEXTURE0);
        GLES20.glBindTexture(GLES11Ext.GL_TEXTURE_EXTERNAL_OES, oesTexture);
        GLES20.glUniform1i(uTexLoc, 0);
        GLES20.glUniformMatrix4fv(uTexMatrixLoc, 1, false, texMatrix, 0);
        GLES20.glUniform1f(uOutAspectLoc, outAspect);
        GLES20.glUniform1f(uCamAspectLoc, camAspect);
        GLES20.glUniform1f(uScaleLoc, scale);
        GLES20.glUniform2f(uShiftLoc, 0f, s.shiftY);
        GLES20.glUniform1f(uAngleLoc, totalAngleRad);
        GLES20.glUniform1f(uGainLoc, deflickerGain);
        GLES20.glUniform1f(uVignetteLoc, vignette);
        GLES20.glUniform1f(uEdgeModeLoc, extend ? 1f : 0f);
        GLES20.glUniform1f(uMirrorXLoc, mirrorX ? 1f : 0f);

        GLES20.glDrawArrays(GLES20.GL_TRIANGLE_STRIP, 0, 4);

        GLES20.glDisableVertexAttribArray(aPosLoc);
        GLES20.glBindBuffer(GLES20.GL_ARRAY_BUFFER, 0);
    }

    private void maybeCaptureBackdrop(float totalAngleRad, FrameSolve s) {
        if (!backdropEnabled) return;
        if (frameCounter % 6 != 0) return;
        if (fbo == 0) return;

        // Keep the read-back aspect identical to the preview so the glass bar's
        // normalized crop maps 1:1 onto what is on screen.
        int wantW = 144;
        int pw = Math.max(1, previewW);
        int ph = Math.max(1, previewH);
        int wantH = Math.max(48, Math.round(wantW * ph / (float) pw));
        if (Math.abs(wantH - fboHeight) > 2) {
            fboWidth = wantW;
            fboHeight = wantH;
            readBuffer = null;
            GLES20.glBindTexture(GLES20.GL_TEXTURE_2D, fboTexture);
            GLES20.glTexImage2D(GLES20.GL_TEXTURE_2D, 0, GLES20.GL_RGBA, fboWidth, fboHeight, 0,
                    GLES20.GL_RGBA, GLES20.GL_UNSIGNED_BYTE, null);
            GLES20.glBindTexture(GLES20.GL_TEXTURE_2D, 0);
        }

        GLES20.glBindFramebuffer(GLES20.GL_FRAMEBUFFER, fbo);
        GLES20.glViewport(0, 0, fboWidth, fboHeight);
        drawFrame(fboWidth, fboHeight, totalAngleRad, s, lastThermal);

        int needed = fboWidth * fboHeight * 4;
        if (readBuffer == null || readBuffer.capacity() < needed) {
            readBuffer = ByteBuffer.allocateDirect(needed);
            readBuffer.order(ByteOrder.nativeOrder());
        }
        ByteBuffer buffer = readBuffer;
        buffer.clear();
        GLES20.glReadPixels(0, 0, fboWidth, fboHeight, GLES20.GL_RGBA, GLES20.GL_UNSIGNED_BYTE, buffer);
        GLES20.glBindFramebuffer(GLES20.GL_FRAMEBUFFER, 0);

        // Average luminance for the deflicker loop (sampled sparsely).
        long sum = 0;
        int n = 0;
        for (int i = 0; i < buffer.capacity() - 4; i += 4 * 17) {
            int r = buffer.get(i) & 0xFF;
            int g = buffer.get(i + 1) & 0xFF;
            int b = buffer.get(i + 2) & 0xFF;
            sum += (r * 54 + g * 183 + b * 19) >> 8;
            n++;
        }
        float luma = n > 0 ? sum / (float) n / 255f : 0.3f;
        fastLuma += (luma - fastLuma) * 0.55f;
        slowLuma += (luma - slowLuma) * 0.05f;

        Bitmap bmp = Bitmap.createBitmap(fboWidth, fboHeight, Bitmap.Config.ARGB_8888);
        buffer.position(0);
        bmp.copyPixelsFromBuffer(buffer);
        final Bitmap out = bmp;
        post(() -> callback.onBackdrop(out));
    }

    private void emitStats(FrameSolve s) {
        long ns = System.nanoTime();
        float gain = deflickerGain;
        float luma = fastLuma;
        float thermal = lastThermal;
        post(() -> callback.onFrameStats(ns, s.rollDeg, s.driftDeg, gain, luma, thermal));
    }

    private void post(Runnable r) {
        if (callbackHandler != null) {
            callbackHandler.post(r);
        } else {
            r.run();
        }
    }

    // --- shader helpers ----------------------------------------------------

    private static int buildProgram(String vs, String fs) {
        int v = compile(GLES20.GL_VERTEX_SHADER, vs);
        int f = compile(GLES20.GL_FRAGMENT_SHADER, fs);
        int p = GLES20.glCreateProgram();
        GLES20.glAttachShader(p, v);
        GLES20.glAttachShader(p, f);
        GLES20.glLinkProgram(p);
        int[] ok = new int[1];
        GLES20.glGetProgramiv(p, GLES20.GL_LINK_STATUS, ok, 0);
        if (ok[0] == 0) {
            String log = GLES20.glGetProgramInfoLog(p);
            GLES20.glDeleteProgram(p);
            throw new IllegalStateException("Program link failed: " + log);
        }
        GLES20.glDeleteShader(v);
        GLES20.glDeleteShader(f);
        return p;
    }

    private static int compile(int type, String source) {
        int shader = GLES20.glCreateShader(type);
        GLES20.glShaderSource(shader, source);
        GLES20.glCompileShader(shader);
        int[] ok = new int[1];
        GLES20.glGetShaderiv(shader, GLES20.GL_COMPILE_STATUS, ok, 0);
        if (ok[0] == 0) {
            String log = GLES20.glGetShaderInfoLog(shader);
            GLES20.glDeleteShader(shader);
            throw new IllegalStateException("Shader compile failed: " + log);
        }
        return shader;
    }

    private void releaseGl() {
        try {
            if (cameraSurface != null) cameraSurface.release();
            if (cameraTexture != null) cameraTexture.release();
            if (program != 0) GLES20.glDeleteProgram(program);
            if (oesTexture != 0) GLES20.glDeleteTextures(1, new int[]{oesTexture}, 0);
            if (fboTexture != 0) GLES20.glDeleteTextures(1, new int[]{fboTexture}, 0);
            if (fbo != 0) GLES20.glDeleteFramebuffers(1, new int[]{fbo}, 0);
            if (quadBuffer != 0) GLES20.glDeleteBuffers(1, new int[]{quadBuffer}, 0);
        } catch (Throwable ignored) {
        }
        program = 0;
        oesTexture = 0;
        fbo = 0;
        fboTexture = 0;
        quadBuffer = 0;
        cameraTexture = null;
        cameraSurface = null;
    }

    private void releaseEgl() {
        if (eglDisplay != EGL14.EGL_NO_DISPLAY) {
            EGL14.eglMakeCurrent(eglDisplay, EGL14.EGL_NO_SURFACE, EGL14.EGL_NO_SURFACE, EGL14.EGL_NO_CONTEXT);
            if (windowSurface != EGL14.EGL_NO_SURFACE) EGL14.eglDestroySurface(eglDisplay, windowSurface);
            if (encoderSurface != EGL14.EGL_NO_SURFACE) EGL14.eglDestroySurface(eglDisplay, encoderSurface);
            if (pbufferSurface != EGL14.EGL_NO_SURFACE) EGL14.eglDestroySurface(eglDisplay, pbufferSurface);
            if (eglContext != EGL14.EGL_NO_CONTEXT) EGL14.eglDestroyContext(eglDisplay, eglContext);
            EGL14.eglTerminate(eglDisplay);
        }
        windowSurface = EGL14.EGL_NO_SURFACE;
        encoderSurface = EGL14.EGL_NO_SURFACE;
        pbufferSurface = EGL14.EGL_NO_SURFACE;
        eglContext = EGL14.EGL_NO_CONTEXT;
        eglDisplay = EGL14.EGL_NO_DISPLAY;
    }
}
