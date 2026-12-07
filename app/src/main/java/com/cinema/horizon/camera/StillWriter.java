package com.cinema.horizon.camera;

import android.content.ContentValues;
import android.content.Context;
import android.hardware.camera2.CameraCharacteristics;
import android.hardware.camera2.CaptureResult;
import android.hardware.camera2.DngCreator;
import android.media.Image;
import android.net.Uri;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Log;
import android.util.Size;

import java.io.IOException;
import java.io.OutputStream;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/** Persists JPEG stills and Open Gate DNG raws into the media store. */
public final class StillWriter {

    public interface Callback {
        void onSaved(Uri uri, boolean raw);

        void onFailed(String message);
    }

    private static final String TAG = "StillWriter";
    private static final String ALBUM = "HorizonLock";

    public static void saveJpeg(Context context, Image image, Callback cb) {
        String name = "HL_" + stamp() + ".jpg";
        ContentValues cv = new ContentValues();
        cv.put(MediaStore.Images.Media.DISPLAY_NAME, name);
        cv.put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg");
        cv.put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/" + ALBUM);
        cv.put(MediaStore.Images.Media.IS_PENDING, 1);
        Uri uri = null;
        try {
            uri = context.getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, cv);
            if (uri == null) throw new IOException("MediaStore rejected the image entry.");
            try (OutputStream os = context.getContentResolver().openOutputStream(uri)) {
                if (os == null) throw new IOException("No output stream for the image.");
                java.nio.ByteBuffer buffer = image.getPlanes()[0].getBuffer();
                byte[] bytes = new byte[buffer.remaining()];
                buffer.get(bytes);
                os.write(bytes);
                os.flush();
            }
            cv.clear();
            cv.put(MediaStore.Images.Media.IS_PENDING, 0);
            context.getContentResolver().update(uri, cv, null, null);
            if (cb != null) cb.onSaved(uri, false);
        } catch (Exception e) {
            Log.e(TAG, "JPEG write failed", e);
            if (uri != null) {
                try {
                    context.getContentResolver().delete(uri, null, null);
                } catch (Exception ignored) {
                }
            }
            if (cb != null) cb.onFailed("JPEG save failed: " + e.getMessage());
        } finally {
            image.close();
        }
    }

    public static void saveDng(Context context, Image image, CameraCharacteristics chars,
                               CaptureResult result, Size size, int orientation, Callback cb) {
        String name = "HL_" + stamp() + ".dng";
        ContentValues cv = new ContentValues();
        cv.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
        cv.put(MediaStore.MediaColumns.MIME_TYPE, "image/x-adobe-dng");
        cv.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/" + ALBUM);
        cv.put(MediaStore.MediaColumns.IS_PENDING, 1);
        Uri uri = null;
        try {
            uri = context.getContentResolver().insert(MediaStore.Files.getContentUri("external"), cv);
            if (uri == null) throw new IOException("MediaStore rejected the raw entry.");
            try (OutputStream os = context.getContentResolver().openOutputStream(uri)) {
                if (os == null) throw new IOException("No output stream for the raw file.");
                DngCreator creator = new DngCreator(chars, result);
                creator.setOrientation(orientation);
                creator.setDescription("Horizon Lock Open Gate RAW");
                creator.writeImage(os, image);
                creator.close();
                os.flush();
            }
            cv.clear();
            cv.put(MediaStore.MediaColumns.IS_PENDING, 0);
            context.getContentResolver().update(uri, cv, null, null);
            if (cb != null) cb.onSaved(uri, true);
        } catch (Exception e) {
            Log.e(TAG, "DNG write failed", e);
            if (uri != null) {
                try {
                    context.getContentResolver().delete(uri, null, null);
                } catch (Exception ignored) {
                }
            }
            if (cb != null) cb.onFailed("DNG save failed: " + e.getMessage());
        } finally {
            image.close();
        }
    }

    private static String stamp() {
        return new SimpleDateFormat("yyyyMMdd_HHmmss_SSS", Locale.US).format(new Date());
    }
}
