package com.cinema.horizon.camera;

import android.content.ContentValues;
import android.content.Context;
import android.media.MediaCodecInfo;
import android.media.MediaCodecList;
import android.media.MediaRecorder;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.os.ParcelFileDescriptor;
import android.provider.MediaStore;
import android.util.Log;
import android.util.Size;
import android.view.Surface;

import java.io.IOException;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/**
 * HEVC recorder fed by the DSP render surface. Open Gate uses the full 4:3 sensor
 * ratio (3840x2880 where the encoder supports it), 16:9 otherwise.
 */
public final class VideoRecorder {

    private static final String TAG = "HorizonRecorder";
    private static final String ALBUM = "HorizonLock";

    public interface Callback {
        void onError(String message);
    }

    private final Context context;
    private MediaRecorder recorder;
    private ParcelFileDescriptor descriptor;
    private Uri uri;
    private Size size;
    private boolean recording;

    public VideoRecorder(Context context) {
        this.context = context.getApplicationContext();
    }

    public Size chooseSize(boolean openGate) {
        Size[] candidates = openGate
                ? new Size[]{new Size(3840, 2880), new Size(2880, 2160), new Size(1920, 1440), new Size(1920, 1080)}
                : new Size[]{new Size(3840, 2160), new Size(2560, 1440), new Size(1920, 1080)};
        for (Size s : candidates) {
            if (supportsHevc(s)) return s;
        }
        return openGate ? new Size(1920, 1440) : new Size(1920, 1080);
    }

    public Surface prepare(boolean openGate, boolean withAudio, int fps, int orientationHint,
                           Callback cb) throws IOException {
        size = chooseSize(openGate);
        String name = "HL_" + new SimpleDateFormat("yyyyMMdd_HHmmss", Locale.US).format(new Date()) + ".mp4";
        ContentValues cv = new ContentValues();
        cv.put(MediaStore.Video.Media.DISPLAY_NAME, name);
        cv.put(MediaStore.Video.Media.MIME_TYPE, "video/mp4");
        cv.put(MediaStore.Video.Media.RELATIVE_PATH, Environment.DIRECTORY_MOVIES + "/" + ALBUM);
        cv.put(MediaStore.Video.Media.IS_PENDING, 1);
        uri = context.getContentResolver().insert(MediaStore.Video.Media.EXTERNAL_CONTENT_URI, cv);
        if (uri == null) throw new IOException("MediaStore rejected the video entry.");
        descriptor = context.getContentResolver().openFileDescriptor(uri, "w");
        if (descriptor == null) throw new IOException("No file descriptor for the video.");

        try {
            recorder = Build.VERSION.SDK_INT >= Build.VERSION_CODES.S
                    ? new MediaRecorder(context) : new MediaRecorder();
            recorder.setVideoSource(MediaRecorder.VideoSource.SURFACE);
            if (withAudio) {
                recorder.setAudioSource(MediaRecorder.AudioSource.CAMCORDER);
            }
            recorder.setOutputFormat(MediaRecorder.OutputFormat.MPEG_4);
            recorder.setVideoEncoder(MediaRecorder.VideoEncoder.HEVC);
            recorder.setVideoSize(size.getWidth(), size.getHeight());
            recorder.setVideoFrameRate(fps);
            recorder.setOrientationHint(((orientationHint % 360) + 360) % 360);
            recorder.setVideoEncodingBitRate(bitrateFor(size));
            if (withAudio) {
                recorder.setAudioEncoder(MediaRecorder.AudioEncoder.AAC);
                recorder.setAudioSamplingRate(48000);
                recorder.setAudioEncodingBitRate(192000);
            }
            recorder.setOutputFile(descriptor.getFileDescriptor());
            recorder.prepare();
            recording = true;
            return recorder.getSurface();
        } catch (Exception e) {
            Log.e(TAG, "prepare failed", e);
            cleanup();
            if (uri != null) {
                try {
                    context.getContentResolver().delete(uri, null, null);
                } catch (Exception ignored) {
                }
                uri = null;
            }
            if (cb != null) cb.onError("Recorder prepare failed: " + e.getMessage());
            throw new IOException(e.getMessage() == null ? "prepare failed" : e.getMessage(), e);
        }
    }

    public void start() throws IOException {
        if (recorder == null || !recording) throw new IOException("Recorder not prepared.");
        try {
            recorder.start();
        } catch (Exception e) {
            cleanup();
            throw new IOException("Recorder start failed: " + e.getMessage(), e);
        }
    }

    public Uri stop() {
        Uri out = uri;
        try {
            if (recorder != null && recording) {
                recorder.stop();
            }
        } catch (Exception e) {
            Log.w(TAG, "stop failed", e);
            out = null;
        } finally {
            cleanup();
        }
        if (out != null) {
            try {
                ContentValues cv = new ContentValues();
                cv.put(MediaStore.Video.Media.IS_PENDING, 0);
                context.getContentResolver().update(out, cv, null, null);
            } catch (Exception ignored) {
            }
        } else if (uri != null) {
            try {
                context.getContentResolver().delete(uri, null, null);
            } catch (Exception ignored) {
            }
        }
        return out;
    }

    public Surface surface() {
        return recorder == null ? null : recorder.getSurface();
    }

    public Size size() {
        return size;
    }

    private void cleanup() {
        recording = false;
        if (recorder != null) {
            try {
                recorder.reset();
            } catch (Exception ignored) {
            }
            try {
                recorder.release();
            } catch (Exception ignored) {
            }
            recorder = null;
        }
        if (descriptor != null) {
            try {
                descriptor.close();
            } catch (Exception ignored) {
            }
            descriptor = null;
        }
    }

    private static int bitrateFor(Size s) {
        long pixels = (long) s.getWidth() * s.getHeight();
        long bitrate = pixels * 12; // ~12 bit per pixel per second, HEVC
        return (int) Math.max(20_000_000L, Math.min(150_000_000L, bitrate));
    }

    private static boolean supportsHevc(Size size) {
        try {
            MediaCodecList list = new MediaCodecList(MediaCodecList.REGULAR_CODECS);
            for (MediaCodecInfo info : list.getCodecInfos()) {
                if (!info.isEncoder()) continue;
                try {
                    for (String type : info.getSupportedTypes()) {
                        if (!"video/hevc".equalsIgnoreCase(type)) continue;
                        MediaCodecInfo.VideoCapabilities vc =
                                info.getCapabilitiesForType(type).getVideoCapabilities();
                        if (vc != null && vc.isSizeSupported(size.getWidth(), size.getHeight())) {
                            return true;
                        }
                    }
                } catch (Exception ignored) {
                }
            }
        } catch (Exception e) {
            Log.w(TAG, "codec query failed", e);
        }
        return false;
    }
}
