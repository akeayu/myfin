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

@CapacitorPlugin(name = "MyfinReportExport")
public class MyfinReportExportPlugin extends Plugin {
    private static final String KEY_CALL = "myfin_report_export_call";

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
        call.setData(call.getData());
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType(mimeType);
        intent.putExtra(Intent.EXTRA_TITLE, fileName);
        getBridge().startActivityForResult(call, intent, "handleSaveFileResult");
        call.getData().put(KEY_CALL, Base64.encodeToString(bytes, Base64.NO_WRAP));
        call.getData().put("myfin_report_mime", mimeType);
        call.getData().put("myfin_report_name", fileName);
    }

    @ActivityCallback
    private void handleSaveFileResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null || result.getData().getData() == null) {
            call.reject("Save cancelled. No report file was written.");
            return;
        }
        Uri uri = result.getData().getData();
        try {
            String encoded = call.getData().getString(KEY_CALL);
            byte[] bytes = Base64.decode(encoded, Base64.DEFAULT);
            try (OutputStream output = getContext().getContentResolver().openOutputStream(uri, "w")) {
                if (output == null) throw new IllegalStateException("Android could not open the selected destination.");
                output.write(bytes);
                output.flush();
            }
            call.resolve(new com.getcapacitor.JSObject()
                .put("uri", uri.toString())
                .put("fileName", call.getData().getString("myfin_report_name"))
                .put("bytes", bytes.length));
        } catch (Exception error) {
            call.reject("Android could not save the report file.", error);
        }
    }
}
