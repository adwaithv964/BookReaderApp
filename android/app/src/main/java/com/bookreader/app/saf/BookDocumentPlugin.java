package com.bookreader.app.saf;

import android.app.Activity;
import android.content.ContentResolver;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import android.util.Base64;
import androidx.activity.result.ActivityResult;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.IOException;
import java.io.InputStream;

/**
 * Audited, least-privilege Storage Access Framework (SAF) bridge for PDFs.
 *
 * Uses Intent.ACTION_OPEN_DOCUMENT with FLAG_GRANT_PERSISTABLE_URI_PERMISSION
 * so user-selected PDFs remain readable across app restarts and device reboots
 * without copying full files into app-private storage and without requesting
 * broad storage permissions. Never mutates or deletes original documents.
 */
@CapacitorPlugin(name = "BookDocument")
public class BookDocumentPlugin extends Plugin {
    private static final int MAX_HEADER_BYTES = 4096;

    @PluginMethod
    public void pickPdfDocument(PluginCall call) {
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("application/pdf");
        intent.addFlags(
            Intent.FLAG_GRANT_READ_URI_PERMISSION |
            Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION
        );
        startActivityForResult(call, intent, "handlePickPdfResult");
    }

    @ActivityCallback
    private void handlePickPdfResult(PluginCall call, ActivityResult result) {
        if (call == null) {
            return;
        }
        if (result.getResultCode() == Activity.RESULT_CANCELED) {
            JSObject res = new JSObject();
            res.put("cancelled", true);
            call.resolve(res);
            return;
        }
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null) {
            call.reject("Could not open the selected document.", "PICK_FAILED");
            return;
        }

        Uri uri = result.getData().getData();
        if (uri == null) {
            call.reject("No document URI was returned.", "MISSING_URI");
            return;
        }

        ContentResolver resolver = getContext().getContentResolver();
        boolean persisted = false;
        try {
            resolver.takePersistableUriPermission(
                uri,
                Intent.FLAG_GRANT_READ_URI_PERMISSION
            );
            persisted = true;
        } catch (SecurityException ignored) {
            // Provider did not grant a persistable URI; UI reports relink-required honestly.
            persisted = false;
        }

        String name = "Untitled.pdf";
        long sizeBytes = -1;
        String mimeType = resolver.getType(uri);
        if (mimeType == null) {
            mimeType = "application/pdf";
        }

        try (Cursor cursor = resolver.query(uri, null, null, null, null)) {
            if (cursor != null && cursor.moveToFirst()) {
                int nameIdx = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                if (nameIdx >= 0 && !cursor.isNull(nameIdx)) {
                    name = cursor.getString(nameIdx);
                }
                int sizeIdx = cursor.getColumnIndex(OpenableColumns.SIZE);
                if (sizeIdx >= 0 && !cursor.isNull(sizeIdx)) {
                    sizeBytes = cursor.getLong(sizeIdx);
                }
            }
        } catch (Exception ignored) {
            // Keep safe defaults if provider metadata query fails.
        }

        JSObject res = new JSObject();
        res.put("cancelled", false);
        res.put("uri", uri.toString());
        res.put("name", name);
        res.put("mimeType", mimeType);
        res.put("sizeBytes", sizeBytes >= 0 ? sizeBytes : 0);
        res.put("persisted", persisted);
        call.resolve(res);
    }

    @PluginMethod
    public void verifyAccess(PluginCall call) {
        String uriString = call.getString("uri");
        if (uriString == null || !uriString.startsWith("content://")) {
            JSObject res = new JSObject();
            res.put("accessible", false);
            call.resolve(res);
            return;
        }
        try (ParcelFileDescriptor pfd = getContext()
                .getContentResolver()
                .openFileDescriptor(Uri.parse(uriString), "r")) {
            JSObject res = new JSObject();
            res.put("accessible", pfd != null);
            call.resolve(res);
        } catch (Exception e) {
            JSObject res = new JSObject();
            res.put("accessible", false);
            call.resolve(res);
        }
    }

    @PluginMethod
    public void readHeaderBytes(PluginCall call) {
        String uriString = call.getString("uri");
        int requested = call.getInt("maxBytes", 1024);
        int maxBytes = Math.max(1, Math.min(requested, MAX_HEADER_BYTES));

        if (uriString == null || !uriString.startsWith("content://")) {
            call.reject("Invalid document URI.", "INVALID_URI");
            return;
        }

        try (InputStream in = getContext()
                .getContentResolver()
                .openInputStream(Uri.parse(uriString))) {
            if (in == null) {
                call.reject("Could not open input stream.", "STREAM_NULL");
                return;
            }
            byte[] buffer = new byte[maxBytes];
            int totalRead = 0;
            while (totalRead < maxBytes) {
                int read = in.read(buffer, totalRead, maxBytes - totalRead);
                if (read <= 0) {
                    break;
                }
                totalRead += read;
            }
            byte[] exact = totalRead == maxBytes
                ? buffer
                : java.util.Arrays.copyOf(buffer, totalRead);
            JSObject res = new JSObject();
            res.put("base64", Base64.encodeToString(exact, Base64.NO_WRAP));
            call.resolve(res);
        } catch (SecurityException e) {
            call.reject("Permission to read this document was denied.", "PERMISSION_DENIED");
        } catch (IOException e) {
            call.reject("Could not read document header.", "IO_ERROR");
        }
    }

    @PluginMethod
    public void releasePermission(PluginCall call) {
        String uriString = call.getString("uri");
        if (uriString != null && uriString.startsWith("content://")) {
            try {
                getContext().getContentResolver().releasePersistableUriPermission(
                    Uri.parse(uriString),
                    Intent.FLAG_GRANT_READ_URI_PERMISSION
                );
            } catch (Exception ignored) {
                // Non-fatal if permission was already revoked or non-persistable.
            }
        }
        call.resolve();
    }

    /**
     * Toggles immersive fullscreen mode (hides/shows Android status & nav bars)
     * with transient swipe-to-reveal behavior.
     */
    @PluginMethod
    public void setFullscreen(PluginCall call) {
        boolean enabled = call.getBoolean("enabled", false);
        Activity activity = getActivity();
        if (activity == null) {
            call.resolve();
            return;
        }
        activity.runOnUiThread(() -> {
            WindowCompat.setDecorFitsSystemWindows(activity.getWindow(), !enabled);
            WindowInsetsControllerCompat controller = WindowCompat.getInsetsController(
                activity.getWindow(),
                activity.getWindow().getDecorView()
            );
            if (enabled) {
                controller.setSystemBarsBehavior(
                    WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
                );
                controller.hide(WindowInsetsCompat.Type.systemBars());
            } else {
                controller.show(WindowInsetsCompat.Type.systemBars());
            }
            call.resolve();
        });
    }
}
