package com.cinema.horizon.camera;

import android.content.Context;
import android.graphics.ImageFormat;
import android.graphics.SurfaceTexture;
import android.hardware.camera2.CameraAccessException;
import android.hardware.camera2.CameraCaptureSession;
import android.hardware.camera2.CameraCharacteristics;
import android.hardware.camera2.CameraDevice;
import android.hardware.camera2.CameraManager;
import android.hardware.camera2.CaptureRequest;
import android.hardware.camera2.CaptureResult;
import android.hardware.camera2.TotalCaptureResult;
import android.hardware.camera2.params.StreamConfigurationMap;
import android.media.Image;
import android.media.ImageReader;
import android.os.Build;
import android.os.Handler;
import android.os.HandlerThread;
import android.util.Log;
import android.util.Range;
import android.util.Size;
import android.view.Surface;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.Comparator;
import java.util.List;

/**
 * Camera2 plumbing: logical rear camera, zoom ratio control (physical lens
 * hand-off happens inside the HAL at 2.6x), Open Gate preview stream and the
 * JPEG / DNG still path.
 */
public final class CameraEngine {

    private static final String TAG = "HorizonCamera";

    public interface Listener {
        void onCameraOpened(Size previewSize, int sensorOrientation, boolean rawSupported);

        void onSessionReady(Size previewSize);

        void onError(String message);
    }

    private final Context context;
    private final CameraManager manager;
    private final HandlerThread thread;
    private final Handler handler;
    private final Listener listener;

    private CameraDevice device;
    private CameraCaptureSession session;
    private CameraCharacteristics chars;
    private String cameraId;
    private Surface previewSurface;
    private Size previewSize = new Size(1920, 1440);
    private boolean openGate = true;
    private float zoom = 1f;
    private boolean rawSupported;
    private int sensorOrientation = 90;
    private boolean configuring = false;
    private boolean closed = false;

    public CameraEngine(Context context, Listener listener) {
        this.context = context.getApplicationContext();
        this.listener = listener;
        this.manager = (CameraManager) context.getSystemService(Context.CAMERA_SERVICE);
        this.thread = new HandlerThread("HorizonCamera");
        this.thread.start();
        this.handler = new Handler(thread.getLooper());
    }

    public Handler handler() {
        return handler;
    }

    public Size getPreviewSize() {
        return previewSize;
    }

    public int getSensorOrientation() {
        return sensorOrientation;
    }

    public boolean isRawSupported() {
        return rawSupported;
    }

    public void setOpenGate(boolean enabled) {
        this.openGate = enabled;
    }

    public void open(String id) {
        close();
        closed = false;
        cameraId = id;
        handler.post(() -> {
            try {
                chars = manager.getCameraCharacteristics(cameraId);
                Integer facing = chars.get(CameraCharacteristics.LENS_FACING);
                if (facing != null && facing == CameraCharacteristics.LENS_FACING_FRONT) {
                    // Rear only; ignore.
                }
                Integer orientation = chars.get(CameraCharacteristics.SENSOR_ORIENTATION);
                sensorOrientation = orientation == null ? 90 : orientation;
                int[] caps = chars.get(CameraCharacteristics.REQUEST_AVAILABLE_CAPABILITIES);
                rawSupported = false;
                if (caps != null) {
                    for (int c : caps) {
                        if (c == CameraCharacteristics.REQUEST_AVAILABLE_CAPABILITIES_RAW) rawSupported = true;
                    }
                }
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    manager.openCamera(cameraId, stateCallback, handler);
                }
            } catch (CameraAccessException | SecurityException | IllegalArgumentException e) {
                Log.e(TAG, "open failed", e);
                postError("Camera open failed: " + e.getMessage());
            }
        });
    }

    public void attachPreview(Surface surface, int displayWidth, int displayHeight) {
        this.previewSurface = surface;
        configurePreview(displayWidth, displayHeight);
    }

    private final CameraDevice.StateCallback stateCallback = new CameraDevice.StateCallback() {
        @Override
        public void onOpened(CameraDevice camera) {
            device = camera;
            if (listener != null) {
                listener.onCameraOpened(previewSize, sensorOrientation, rawSupported);
            }
            configurePreview(0, 0);
        }

        @Override
        public void onDisconnected(CameraDevice camera) {
            camera.close();
            device = null;
        }

        @Override
        public void onError(CameraDevice camera, int error) {
            camera.close();
            device = null;
            postError("Camera error " + error);
        }
    };

    private void configurePreview(int displayWidth, int displayHeight) {
        final CameraDevice dev = device;
        final Surface surface = previewSurface;
        if (dev == null || surface == null || configuring) return;
        configuring = true;
        try {
            StreamConfigurationMap map = chars.get(CameraCharacteristics.SCALER_STREAM_CONFIGURATION_MAP);
            if (map == null) throw new IllegalStateException("No stream configuration map");
            Size[] sizes = map.getOutputSizes(SurfaceTexture.class);
            previewSize = choosePreviewSize(sizes, openGate);
            if (listener != null) listener.onCameraOpened(previewSize, sensorOrientation, rawSupported);

            SessionRebuild.reconfigure(dev, Collections.singletonList(surface), handler,
                    new SessionRebuild.Callback() {
                        @Override
                        public void onConfigured(CameraCaptureSession s) {
                            session = s;
                            configuring = false;
                            startRepeating();
                            if (listener != null) listener.onSessionReady(previewSize);
                        }

                        @Override
                        public void onFailed(String message) {
                            configuring = false;
                            postError("Session failed: " + message);
                        }
                    });
        } catch (Exception e) {
            configuring = false;
            Log.e(TAG, "configure failed", e);
            postError("Preview configuration failed: " + e.getMessage());
        }
    }

    private void startRepeating() {
        CameraCaptureSession s = session;
        CameraDevice dev = device;
        if (s == null || dev == null || chars == null) return;
        try {
            CaptureRequest.Builder b = dev.createCaptureRequest(CameraDevice.TEMPLATE_PREVIEW);
            b.addTarget(previewSurface);
            applyCommonSettings(b);
            s.setRepeatingRequest(b.build(), null, handler);
        } catch (CameraAccessException | IllegalStateException e) {
            Log.e(TAG, "repeating failed", e);
            postError("Preview stream failed: " + e.getMessage());
        }
    }

    private void applyCommonSettings(CaptureRequest.Builder b) {
        b.set(CaptureRequest.CONTROL_MODE, CaptureRequest.CONTROL_MODE_AUTO);
        b.set(CaptureRequest.CONTROL_AF_MODE, CaptureRequest.CONTROL_AF_MODE_CONTINUOUS_PICTURE);
        b.set(CaptureRequest.CONTROL_AE_MODE, CaptureRequest.CONTROL_AE_MODE_ON);
        b.set(CaptureRequest.CONTROL_AWB_MODE, CaptureRequest.CONTROL_AWB_MODE_AUTO);
        b.set(CaptureRequest.CONTROL_VIDEO_STABILIZATION_MODE,
                CaptureRequest.CONTROL_VIDEO_STABILIZATION_MODE_OFF); // our pipeline owns this
        try {
            if (b.get(CaptureRequest.LENS_OPTICAL_STABILIZATION_MODE) != null) {
                b.set(CaptureRequest.LENS_OPTICAL_STABILIZATION_MODE,
                        CaptureRequest.LENS_OPTICAL_STABILIZATION_MODE_ON);
            }
        } catch (Exception ignored) {
        }
        try {
            Range<Integer>[] ranges = chars.get(CameraCharacteristics.CONTROL_AE_AVAILABLE_TARGET_FPS_RANGES);
            if (ranges != null) {
                Range<Integer> best = null;
                for (Range<Integer> r : ranges) {
                    if (r.getUpper() == 60 && r.getLower() <= 30) best = r;
                }
                if (best == null) {
                    for (Range<Integer> r : ranges) {
                        if (r.getUpper() == 30) best = r;
                    }
                }
                if (best != null) b.set(CaptureRequest.CONTROL_AE_TARGET_FPS_RANGE, best);
            }
        } catch (Exception ignored) {
        }
        applyZoom(b);
    }

    private void applyZoom(CaptureRequest.Builder b) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            android.util.Range<Float> range = chars.get(CameraCharacteristics.CONTROL_ZOOM_RATIO_RANGE);
            float target = zoom;
            if (range != null) {
                target = Math.max(range.getLower(), Math.min(range.getUpper(), target));
            }
            b.set(CaptureRequest.CONTROL_ZOOM_RATIO, target);
        }
    }

    public void setZoom(float z) {
        this.zoom = Math.max(1f, z);
        CameraCaptureSession s = session;
        CameraDevice dev = device;
        if (s == null || dev == null) return;
        handler.post(() -> {
            try {
                CaptureRequest.Builder b = dev.createCaptureRequest(CameraDevice.TEMPLATE_PREVIEW);
                b.addTarget(previewSurface);
                applyCommonSettings(b);
                s.setRepeatingRequest(b.build(), null, handler);
            } catch (Exception e) {
                Log.w(TAG, "zoom update failed", e);
            }
        });
    }

    // --- stills ------------------------------------------------------------

    public void captureStill(boolean raw, StillWriter.Callback cb) {
        handler.post(() -> {
            CameraDevice dev = device;
            if (dev == null || chars == null || previewSurface == null) {
                if (cb != null) cb.onFailed("Camera not ready.");
                return;
            }
            try {
                StreamConfigurationMap map = chars.get(CameraCharacteristics.SCALER_STREAM_CONFIGURATION_MAP);
                if (map == null) {
                    if (cb != null) cb.onFailed("No still configuration.");
                    return;
                }
                Size jpegSize = chooseStillSize(map.getOutputSizes(ImageFormat.JPEG));
                Size rawSize = null;
                if (raw) {
                    Size[] rawSizes = map.getOutputSizes(ImageFormat.RAW_SENSOR);
                    if (rawSizes != null && rawSizes.length > 0) rawSize = rawSizes[0];
                }
                final ImageReader jpegReader = ImageReader.newInstance(
                        jpegSize.getWidth(), jpegSize.getHeight(), ImageFormat.JPEG, 2);
                final ImageReader rawReader = rawSize != null
                        ? ImageReader.newInstance(rawSize.getWidth(), rawSize.getHeight(),
                        ImageFormat.RAW_SENSOR, 2) : null;

                final boolean wantRaw = rawReader != null;
                final int[] pending = {wantRaw ? 2 : 1};
                final Image[] rawImage = new Image[1];
                final CaptureResult[] rawResult = new CaptureResult[1];
                final boolean[] rawWritten = {false};

                final Runnable flushRaw = new Runnable() {
                    private int attempts = 0;

                    @Override
                    public void run() {
                        if (rawWritten[0]) return;
                        Image img;
                        CaptureResult res;
                        synchronized (rawImage) {
                            img = rawImage[0];
                            res = rawResult[0];
                        }
                        if (img != null && res != null) {
                            rawWritten[0] = true;
                            StillWriter.saveDng(context, img, chars, res,
                                    new Size(img.getWidth(), img.getHeight()), sensorOrientation, cb);
                            pending[0]--;
                            if (pending[0] == 0) restartPreview(jpegReader, rawReader);
                        } else if (attempts++ < 60) {
                            handler.postDelayed(this, 40);
                        } else {
                            if (img != null) img.close();
                            rawWritten[0] = true;
                            pending[0]--;
                            if (pending[0] == 0) restartPreview(jpegReader, rawReader);
                        }
                    }
                };

                jpegReader.setOnImageAvailableListener(reader -> {
                    Image img = null;
                    try {
                        img = reader.acquireNextImage();
                    } catch (Exception ignored) {
                    }
                    if (img != null) {
                        StillWriter.saveJpeg(context, img, cb);
                        pending[0]--;
                        if (pending[0] == 0) restartPreview(jpegReader, rawReader);
                    }
                }, handler);

                if (rawReader != null) {
                    rawReader.setOnImageAvailableListener(reader -> {
                        Image img = null;
                        try {
                            img = reader.acquireNextImage();
                        } catch (Exception ignored) {
                        }
                        if (img != null) {
                            synchronized (rawImage) {
                                rawImage[0] = img;
                            }
                            handler.post(flushRaw);
                        }
                    }, handler);
                }

                List<Surface> outputs = new ArrayList<>();
                outputs.add(previewSurface);
                outputs.add(jpegReader.getSurface());
                if (rawReader != null) outputs.add(rawReader.getSurface());

                SessionRebuild.reconfigure(dev, outputs, handler, new SessionRebuild.Callback() {
                    @Override
                    public void onConfigured(CameraCaptureSession stillSession) {
                        try {
                            CaptureRequest.Builder b = dev.createCaptureRequest(CameraDevice.TEMPLATE_STILL_CAPTURE);
                            b.addTarget(jpegReader.getSurface());
                            if (rawReader != null) b.addTarget(rawReader.getSurface());
                            applyCommonSettings(b);
                            b.set(CaptureRequest.CONTROL_AF_MODE, CaptureRequest.CONTROL_AF_MODE_CONTINUOUS_PICTURE);
                            b.set(CaptureRequest.JPEG_QUALITY, (byte) 97);
                            stillSession.capture(b.build(), new CameraCaptureSession.CaptureCallback() {
                                @Override
                                public void onCaptureCompleted(CameraCaptureSession s2, CaptureRequest r2,
                                                               TotalCaptureResult result) {
                                    synchronized (rawResult) {
                                        rawResult[0] = result;
                                    }
                                    if (rawReader != null) handler.post(flushRaw);
                                }
                            }, handler);
                        } catch (Exception e) {
                            restartPreview(jpegReader, rawReader);
                            if (cb != null) cb.onFailed("Still capture failed: " + e.getMessage());
                        }
                    }

                    @Override
                    public void onFailed(String message) {
                        jpegReader.close();
                        if (rawReader != null) rawReader.close();
                        if (cb != null) cb.onFailed("Still session failed: " + message);
                    }
                });
            } catch (Exception e) {
                Log.e(TAG, "still failed", e);
                if (cb != null) cb.onFailed("Still capture failed: " + e.getMessage());
            }
        });
    }

    private void restartPreview(ImageReader jpegReader, ImageReader rawReader) {
        try {
            if (session != null) {
                session.close();
                session = null;
            }
        } catch (Exception ignored) {
        }
        try {
            jpegReader.close();
        } catch (Exception ignored) {
        }
        if (rawReader != null) {
            try {
                rawReader.close();
            } catch (Exception ignored) {
            }
        }
        configuring = false;
        configurePreview(0, 0);
    }

    // --- sizing ------------------------------------------------------------

    private Size choosePreviewSize(Size[] sizes, boolean fourThree) {
        if (sizes == null || sizes.length == 0) return new Size(1920, 1440);
        float wanted = fourThree ? 4f / 3f : 16f / 9f;
        List<Size> sorted = new ArrayList<>(Arrays.asList(sizes));
        Collections.sort(sorted, new Comparator<Size>() {
            @Override
            public int compare(Size a, Size b) {
                return Long.compare((long) b.getWidth() * b.getHeight(), (long) a.getWidth() * a.getHeight());
            }
        });
        Size best = sorted.get(0);
        float bestScore = Float.MAX_VALUE;
        for (Size s : sorted) {
            float aspect = s.getWidth() / (float) s.getHeight();
            float score = Math.abs(aspect - wanted) * 10f;
            if (s.getWidth() > 1920) score += (s.getWidth() - 1920) / 1920f;
            if (score < bestScore) {
                bestScore = score;
                best = s;
            }
        }
        return best;
    }

    private Size chooseStillSize(Size[] sizes) {
        if (sizes == null || sizes.length == 0) return new Size(4000, 3000);
        Size best = sizes[0];
        float bestScore = Float.MAX_VALUE;
        for (Size s : sizes) {
            float aspect = s.getWidth() / (float) s.getHeight();
            float score = Math.abs(aspect - 4f / 3f) * 12f;
            long mp = (long) s.getWidth() * s.getHeight();
            score -= mp / 4_000_000f;
            if (score < bestScore) {
                bestScore = score;
                best = s;
            }
        }
        return best;
    }

    public void close() {
        closed = true;
        handler.post(() -> {
            try {
                if (session != null) session.close();
            } catch (Exception ignored) {
            }
            session = null;
            try {
                if (device != null) device.close();
            } catch (Exception ignored) {
            }
            device = null;
        });
    }

    public void release() {
        close();
        thread.quitSafely();
    }

    private void postError(String message) {
        if (listener != null) listener.onError(message);
    }

    /** Small helper that keeps session rebuilding in one place, including fallbacks. */
    static final class SessionRebuild {
        interface Callback {
            void onConfigured(CameraCaptureSession session);

            void onFailed(String message);
        }

        static void reconfigure(CameraDevice device, List<Surface> outputs, Handler handler, Callback cb) {
            try {
                device.createCaptureSession(outputs, new CameraCaptureSession.StateCallback() {
                    @Override
                    public void onConfigured(CameraCaptureSession session) {
                        cb.onConfigured(session);
                    }

                    @Override
                    public void onConfigureFailed(CameraCaptureSession session) {
                        cb.onFailed("configuration rejected");
                    }
                }, handler);
            } catch (Exception e) {
                cb.onFailed(e.getMessage() == null ? "unknown" : e.getMessage());
            }
        }
    }
}
