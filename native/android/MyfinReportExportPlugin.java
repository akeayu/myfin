package com.myfin.app;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.util.Base64;
import com.getcapacitor.ActivityResult;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.OutputStream;
import java.io.InputStream;
import java.io.ByteArrayOutputStream;
import java.security.MessageDigest;

@CapacitorPlugin(name = "MyfinReportExport")
public class MyfinReportExportPlugin extends Plugin {
    private byte[] pendingBytes;
    private String pendingFileName;

    @PluginMethod
    public void saveFile(PluginCall call) {
        String fileName = call.getString("fileName", "").trim();
        String mimeType = call.getString("mimeType", "application/octet-stream").trim();
        String base64 = call.getString("base64", "");
        if (fileName.isEmpty() || base64.isEmpty() || fileName.contains("/") || fileName.contains("\\\\")) {
            call.reject("Invalid report file request.");
            return;
        }
        byte[] bytes;
        try {
            bytes = Base64.decode(base64, Base64.DEFAULT);
        } catch (IllegalArgumentException error) {
            call.reject("Report data could not be decoded.");
            return;
        }
        if (bytes.length == 0 || bytes.length > 25 * 1024 * 1024) {
            call.reject("Report file is empty or exceeds the 25 MB export limit.");
            return;
        }
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType(mimeType);
        intent.putExtra(Intent.EXTRA_TITLE, fileName);
        pendingBytes = bytes;
        pendingFileName = fileName;
        getBridge().startActivityForResult(call, intent, "handleSaveFileResult");
    }

    @ActivityCallback
    private void handleSaveFileResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null || result.getData().getData() == null) {
            pendingBytes = null;
            pendingFileName = null;
            call.reject("Save cancelled. No report file was written.");
            return;
        }
        Uri uri = result.getData().getData();
        try {
            byte[] bytes = pendingBytes;
            if (bytes == null || bytes.length == 0) throw new IllegalStateException("Report data expired before save.");
            try (OutputStream output = getContext().getContentResolver().openOutputStream(uri, "w")) {
                if (output == null) throw new IllegalStateException("Android could not open the selected destination.");
                output.write(bytes);
                output.flush();
            }
            ByteArrayOutputStream verification = new ByteArrayOutputStream(bytes.length);
            try (InputStream input = getContext().getContentResolver().openInputStream(uri)) {
                if (input == null) throw new IllegalStateException("Android could not verify the saved report.");
                byte[] buffer = new byte[8192];
                int count;
                while ((count = input.read(buffer)) != -1) verification.write(buffer, 0, count);
            }
            byte[] savedBytes = verification.toByteArray();
            if (!MessageDigest.isEqual(MessageDigest.getInstance("SHA-256").digest(bytes),
                    MessageDigest.getInstance("SHA-256").digest(savedBytes))) {
                throw new IllegalStateException("Saved report verification did not match the generated file.");
            }
            call.resolve(new com.getcapacitor.JSObject()
                .put("uri", uri.toString())
                .put("fileName", pendingFileName)
                .put("bytes", bytes.length));
            pendingBytes = null;
            pendingFileName = null;
        } catch (Exception error) {
            pendingBytes = null;
            pendingFileName = null;
            call.reject("Android could not save the report file.", error);
        }
    }
}
