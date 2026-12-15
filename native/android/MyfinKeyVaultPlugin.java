package com.myfin.app;

import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.ActivityCallback;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.security.SecureRandom;
import javax.crypto.Cipher;
import javax.crypto.SecretKey;
import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.PBEKeySpec;
import javax.crypto.spec.SecretKeySpec;
import android.content.SharedPreferences;
import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import androidx.activity.result.ActivityResult;
import net.zetetic.database.sqlcipher.SQLiteDatabase;

@CapacitorPlugin(name = "MyfinKeyVault")
public class MyfinKeyVaultPlugin extends Plugin {
    private static final String ALIAS = "myfin.database.key.wrap.v1";

    @Override
    public void load() {
        super.load();
        // The fresh-install emulator handoff is deliberately outside app data:
        // Android does not create files/ until Context.getFilesDir() is first
        // requested. Import only this fixed, adb-staged test file in debuggable
        // builds, before the WebView can ask the smoke flow to read it.
        if ((getContext().getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) == 0) return;
        // External app storage is optional for this debug-only recovery handoff.
        // Emulators can report boot-complete while emulated storage is still unavailable;
        // absence of this optional staged file must never prevent native plugin startup.
        java.io.File external;
        try {
            external = getContext().getExternalFilesDir(null);
        } catch (RuntimeException unavailable) {
            trace("RECOVERY_BACKUP_IMPORT_SKIPPED externalDirUnavailable=" + unavailable.getClass().getSimpleName());
            return;
        }
        if (external == null) {
            trace("RECOVERY_BACKUP_IMPORT_SKIPPED externalDirUnavailable=true");
            return;
        }
        java.io.File staged = new java.io.File(external, "myfin-smoke-backup.json");
        trace("RECOVERY_BACKUP_IMPORT_CHECK externalDir=" + external.getAbsolutePath() +
            " stagedPath=" + staged.getAbsolutePath() + " stagedExists=" + staged.isFile() +
            " stagedBytes=" + (staged.isFile() ? staged.length() : 0));
        if (!staged.isFile()) return;
        java.io.File directory = getContext().getFilesDir();
        if (!directory.isDirectory() && !directory.mkdirs() && !directory.isDirectory()) {
            throw new IllegalStateException("Unable to create app-private files directory for staged recovery.");
        }
        java.io.File destination = new java.io.File(directory, "myfin-smoke-backup.json");
        try (java.io.FileInputStream input = new java.io.FileInputStream(staged);
             java.io.FileOutputStream output = new java.io.FileOutputStream(destination, false)) {
            byte[] buffer = new byte[8192];
            int count;
            while ((count = input.read(buffer)) != -1) output.write(buffer, 0, count);
            output.getFD().sync();
            if (destination.length() < 64) throw new IllegalStateException("Staged recovery backup is incomplete.");
            if (!staged.delete()) throw new IllegalStateException("Unable to remove external recovery staging file.");
            trace("RECOVERY_BACKUP_IMPORTED_FROM_DEVICE bytes=" + destination.length());
        } catch (Exception e) {
            trace("RECOVERY_BACKUP_IMPORT_ERROR " + e.getClass().getSimpleName());
            throw new IllegalStateException("Unable to import staged encrypted recovery backup.", e);
        }
    }
    private static final String PREFS = "myfin_key_vault_v1";
    private static final String ACTIVE = "wrapped_database_key";
    private static final String PENDING = "pending_wrapped_database_key";
    private static final String PENDING_ID = "pending_rotation_id";
    private static final int GCM_TAG_BITS = 128;
    private static final int KEY_BYTES = 32;
    private static final int PBKDF2_ITERATIONS = 600000;

    private SharedPreferences prefs() {
        return getContext().getSharedPreferences(PREFS, android.content.Context.MODE_PRIVATE);
    }

    private void trace(String step) { android.util.Log.i("MYFIN_KEYVAULT_TRACE", step); }

    private SecretKey wrappingKey(boolean createIfMissing) throws Exception {
        trace("WRAPPING_KEY_KEYSTORE_INSTANCE_BEGIN");
        KeyStore ks = KeyStore.getInstance("AndroidKeyStore");
        trace("WRAPPING_KEY_KEYSTORE_LOAD_BEGIN");
        ks.load(null);
        trace("WRAPPING_KEY_KEYSTORE_LOAD_COMPLETE");
        if (ks.containsAlias(ALIAS)) {
            trace("WRAPPING_KEY_ALIAS_PRESENT_GET_BEGIN");
            SecretKey existing = (SecretKey) ks.getKey(ALIAS, null);
            trace("WRAPPING_KEY_ALIAS_PRESENT_GET_COMPLETE");
            return existing;
        }
        if (!createIfMissing) throw new IllegalStateException("MYFIN Android Keystore wrapping key is missing; refusing to generate a replacement.");
        trace("WRAPPING_KEY_GENERATOR_BEGIN");
        javax.crypto.KeyGenerator generator = javax.crypto.KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        generator.init(new KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setRandomizedEncryptionRequired(true)
            .setUserAuthenticationRequired(false)
            .build());
        trace("WRAPPING_KEY_GENERATE_BEGIN");
        SecretKey generated = generator.generateKey();
        trace("WRAPPING_KEY_GENERATE_COMPLETE");
        return generated;
    }

    private byte[] wrap(byte[] plaintext) throws Exception {
        trace("WRAP_CIPHER_BEGIN");
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        trace("WRAP_KEY_FETCH_BEGIN");
        SecretKey key = wrappingKey(true);
        trace("WRAP_KEY_FETCH_COMPLETE");
        cipher.init(Cipher.ENCRYPT_MODE, key);
        trace("WRAP_CIPHER_INIT_COMPLETE");
        byte[] iv = cipher.getIV();
        byte[] ciphertext = cipher.doFinal(plaintext);
        trace("WRAP_CIPHER_FINAL_COMPLETE");
        byte[] result = new byte[1 + iv.length + ciphertext.length];
        result[0] = (byte) iv.length;
        System.arraycopy(iv, 0, result, 1, iv.length);
        System.arraycopy(ciphertext, 0, result, 1 + iv.length, ciphertext.length);
        return result;
    }

    private byte[] unwrap(byte[] wrapped) throws Exception {
        trace("UNWRAP_BEGIN");
        int ivLength = wrapped[0] & 0xff;
        byte[] iv = java.util.Arrays.copyOfRange(wrapped, 1, 1 + ivLength);
        byte[] ciphertext = java.util.Arrays.copyOfRange(wrapped, 1 + ivLength, wrapped.length);
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        trace("UNWRAP_KEY_FETCH_BEGIN");
        SecretKey key = wrappingKey(false);
        trace("UNWRAP_KEY_FETCH_COMPLETE");
        cipher.init(Cipher.DECRYPT_MODE, key, new GCMParameterSpec(GCM_TAG_BITS, iv));
        trace("UNWRAP_CIPHER_INIT_COMPLETE");
        byte[] plaintext = cipher.doFinal(ciphertext);
        trace("UNWRAP_CIPHER_FINAL_COMPLETE");
        return plaintext;
    }

    private java.io.File databaseFile(String database) {
        if (database == null || !database.matches("[a-zA-Z0-9_-]{1,64}"))
            throw new IllegalArgumentException("Invalid MYFIN database name.");
        return getContext().getDatabasePath(database + "SQLite.db");
    }

    private void refuseProvisioningIfDatabaseArtifactsExist(String database) {
        java.io.File file = databaseFile(database);
        String path = file.getAbsolutePath();
        String[] artifacts = { path, path + "-wal", path + "-shm", path + "-journal" };
        for (String artifact : artifacts) {
            if (new java.io.File(artifact).isFile()) {
                throw new IllegalStateException("MYFIN encrypted database artifacts exist but the active Keystore key is missing. Refusing to generate a replacement key; restore the original key and database together.");
            }
        }
    }

    private void requireOwnerUnlocked() {
        if (BuildConfig.MYFIN_LOCAL_FIRST && !MyfinOwnerVaultPlugin.isUnlocked()) {
            throw new SecurityException("Unlock MYFIN before accessing the encrypted finance database.");
        }
    }

    private byte[] activeKey(String database) throws Exception {
        requireOwnerUnlocked();
        trace("ACTIVE_KEY_PREF_READ_BEGIN");
        String stored = prefs().getString(ACTIVE, null);
        trace("ACTIVE_KEY_PREF_READ_COMPLETE stored=" + (stored != null));
        if (stored == null) {
            refuseProvisioningIfDatabaseArtifactsExist(database);
            byte[] key = new byte[KEY_BYTES];
            new SecureRandom().nextBytes(key);
            trace("ACTIVE_KEY_NEW_WRAP_BEGIN");
            String wrapped = Base64.encodeToString(wrap(key), Base64.NO_WRAP);
            trace("ACTIVE_KEY_NEW_WRAP_COMPLETE");
            if (!prefs().edit().putString(ACTIVE, wrapped).commit())
                throw new IllegalStateException("Unable to persist wrapped MYFIN database key.");
            trace("ACTIVE_KEY_NEW_PREF_COMMIT_COMPLETE");
            return key;
        }
        trace("ACTIVE_KEY_UNWRAP_BEGIN");
        byte[] unwrapped = unwrap(Base64.decode(stored, Base64.NO_WRAP));
        trace("ACTIVE_KEY_UNWRAP_COMPLETE");
        return unwrapped;
    }

    @PluginMethod
    public void getOrCreateDatabaseKey(PluginCall call) {
        trace("GET_OR_CREATE_CALL_BEGIN");
        try {
            String database = call.getString("database", "");
            JSObject ret = new JSObject();
            ret.put("secret", Base64.encodeToString(activeKey(database), Base64.NO_WRAP));
            trace("GET_OR_CREATE_ACTIVE_KEY_COMPLETE");
            call.resolve(ret);
            trace("GET_OR_CREATE_CALL_RESOLVED");
        } catch (Exception e) { call.reject("MYFIN Keystore key unavailable.", e); }
    }

    @PluginMethod
    public void verifyMissingKeyFailsClosed(PluginCall call) {
        String original = null;
        try {
            if ((getContext().getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) == 0)
                throw new SecurityException("The missing-key destructive probe is debug-build only.");
            String database = call.getString("database", "");
            java.io.File file = databaseFile(database);
            if (!file.isFile()) throw new IllegalStateException("The fail-closed probe requires an existing database file.");
            original = prefs().getString(ACTIVE, null);
            if (original == null) throw new IllegalStateException("The fail-closed probe requires an active wrapped key.");
            if (!prefs().edit().remove(ACTIVE).commit()) throw new IllegalStateException("Unable to stage missing-key probe.");
            boolean refused = false;
            try {
                activeKey(database);
            } catch (IllegalStateException expected) {
                refused = expected.getMessage() != null && expected.getMessage().contains("artifacts exist");
            }
            if (!refused) throw new IllegalStateException("MYFIN silently provisioned a replacement key when an existing database had no active key.");
            if (prefs().contains(ACTIVE)) throw new IllegalStateException("MYFIN persisted a replacement key during the missing-key probe.");
            JSObject ret = new JSObject();
            ret.put("protected", true);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("MYFIN missing-key fail-closed probe failed.", e);
        } finally {
            if (original != null && !prefs().edit().putString(ACTIVE, original).commit()) {
                android.util.Log.e("MyfinKeyVault", "CRITICAL: unable to restore original wrapped key after debug probe.");
            }
        }
    }

    @PluginMethod
    public void verifyKeystoreAliasLossFailsClosed(PluginCall call) {
        try {
            if ((getContext().getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) == 0)
                throw new SecurityException("The Keystore-alias-loss destructive probe is debug-build only.");
            String database = call.getString("database", "");
            java.io.File file = databaseFile(database);
            if (!file.isFile()) throw new IllegalStateException("The alias-loss probe requires an existing encrypted database file.");
            String wrapped = prefs().getString(ACTIVE, null);
            if (wrapped == null) throw new IllegalStateException("The alias-loss probe requires an active wrapped database key.");
            KeyStore ks = KeyStore.getInstance("AndroidKeyStore");
            ks.load(null);
            if (!ks.containsAlias(ALIAS)) throw new IllegalStateException("The alias-loss probe requires the original Android Keystore alias.");
            ks.deleteEntry(ALIAS);
            if (ks.containsAlias(ALIAS)) throw new IllegalStateException("Android Keystore alias deletion did not take effect.");
            boolean refused = false;
            try {
                unwrap(Base64.decode(wrapped, Base64.NO_WRAP));
            } catch (Exception expected) {
                refused = expected.getMessage() != null &&
                    expected.getMessage().contains("wrapping key is missing");
            }
            if (!refused) throw new IllegalStateException("MYFIN did not fail closed after actual Android Keystore alias loss.");
            if (!wrapped.equals(prefs().getString(ACTIVE, null)))
                throw new IllegalStateException("MYFIN modified the existing wrapped database key after alias loss.");
            ks.load(null);
            if (ks.containsAlias(ALIAS))
                throw new IllegalStateException("MYFIN silently provisioned a replacement Android Keystore alias after alias loss.");
            JSObject ret = new JSObject();
            ret.put("protected", true);
            ret.put("aliasAbsent", true);
            ret.put("wrappedKeyPreserved", true);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("MYFIN actual Keystore-alias-loss fail-closed probe failed.", e);
        }
    }

    @PluginMethod
    public void getKeystoreDiagnostics(PluginCall call) {
        trace("KEYSTORE_DIAGNOSTICS_CALL_BEGIN");
        try {
            SecretKey key = wrappingKey(false);
            trace("KEYSTORE_DIAGNOSTICS_KEY_FETCH_COMPLETE algorithm=" + key.getAlgorithm());
            // AndroidKeyStore is the provider; the secret-key algorithm is AES.
            javax.crypto.SecretKeyFactory factory =
                javax.crypto.SecretKeyFactory.getInstance(key.getAlgorithm(), "AndroidKeyStore");
            trace("KEYSTORE_DIAGNOSTICS_FACTORY_READY");
            android.security.keystore.KeyInfo info =
                (android.security.keystore.KeyInfo) factory.getKeySpec(key, android.security.keystore.KeyInfo.class);
            trace("KEYSTORE_DIAGNOSTICS_KEY_INFO_COMPLETE");
            boolean insideSecureHardware = info.isInsideSecureHardware();
            trace("KEYSTORE_DIAGNOSTICS_HARDWARE_RESULT insideSecureHardware=" + insideSecureHardware);
            JSObject ret = new JSObject();
            ret.put("insideSecureHardware", insideSecureHardware);
            String level = "UNKNOWN";
            boolean strongBox = false;
            if (android.os.Build.VERSION.SDK_INT >= 31) {
                int securityLevel = info.getSecurityLevel();
                trace("KEYSTORE_DIAGNOSTICS_SECURITY_LEVEL_RESULT value=" + securityLevel);
                if (securityLevel == android.security.keystore.KeyProperties.SECURITY_LEVEL_SOFTWARE) level = "SOFTWARE";
                else if (securityLevel == android.security.keystore.KeyProperties.SECURITY_LEVEL_TRUSTED_ENVIRONMENT) level = "TRUSTED_ENVIRONMENT";
                else if (securityLevel == android.security.keystore.KeyProperties.SECURITY_LEVEL_STRONGBOX) { level = "STRONGBOX"; strongBox = true; }
            } else if (insideSecureHardware) {
                level = "HARDWARE_UNSPECIFIED";
            } else {
                level = "SOFTWARE";
            }
            ret.put("securityLevel", level);
            ret.put("strongBoxBacked", strongBox);
            ret.put("androidApi", android.os.Build.VERSION.SDK_INT);
            ret.put("deviceModel", android.os.Build.MANUFACTURER + " " + android.os.Build.MODEL);
            call.resolve(ret);
            trace("KEYSTORE_DIAGNOSTICS_CALL_RESOLVED level=" + level);
        } catch (Exception e) {
            trace("KEYSTORE_DIAGNOSTICS_ERROR " + e.getClass().getSimpleName() + " message=" + String.valueOf(e.getMessage()));
            call.reject("Unable to inspect MYFIN Android Keystore security level: " +
                e.getClass().getSimpleName() + ": " + String.valueOf(e.getMessage()), e);
        }
    }

    @PluginMethod
    public void verifyDatabaseKey(PluginCall call) {
        SQLiteDatabase database = null;
        trace("VERIFY_DATABASE_KEY_CALL_BEGIN");
        try {
            requireOwnerUnlocked();
            String name = call.getString("database", "");
            String secret = call.getString("secret", "");
            if (!name.matches("[a-zA-Z0-9_-]{1,64}") || secret.isEmpty())
                throw new IllegalArgumentException("Invalid MYFIN database verification request.");
            java.io.File file = getContext().getDatabasePath(name + "SQLite.db");
            trace("VERIFY_DATABASE_KEY_FILE_CHECK exists=" + file.isFile());
            if (!file.isFile()) throw new java.io.FileNotFoundException("MYFIN database file does not exist.");
            System.loadLibrary("sqlcipher");
            trace("VERIFY_DATABASE_KEY_OPEN_BEGIN");
            database = SQLiteDatabase.openDatabase(
                file.getAbsolutePath(), secret, null, SQLiteDatabase.OPEN_READONLY, null
            );
            if (!database.isOpen()) throw new IllegalStateException("SQLCipher did not open the database.");
            trace("VERIFY_DATABASE_KEY_OPEN_COMPLETE");
            database.getVersion();
            trace("VERIFY_DATABASE_KEY_INTEGRITY_BEGIN");
            // SQLCipher's cipher_integrity_check is an error-reporting PRAGMA:
            // zero rows means every page HMAC verified; each returned row is an error.
            try (android.database.Cursor cursor = database.rawQuery("PRAGMA cipher_integrity_check", null)) {
                int rowCount = cursor.getCount();
                trace("VERIFY_DATABASE_KEY_CIPHER_INTEGRITY_RESULT errorRows=" + rowCount);
                if (rowCount > 0) {
                    StringBuilder errors = new StringBuilder();
                    int columnCount = cursor.getColumnCount();
                    while (cursor.moveToNext()) {
                        if (errors.length() > 0) errors.append("; ");
                        errors.append(columnCount > 0 ? cursor.getString(0) : "unspecified SQLCipher page-integrity error");
                    }
                    throw new IllegalStateException("SQLCipher cipher_integrity_check reported page errors: " + errors);
                }
            }
            trace("VERIFY_DATABASE_KEY_CIPHER_INTEGRITY_COMPLETE");

            // Also run SQLite's logical b-tree check; unlike cipher_integrity_check,
            // integrity_check(1) returns the literal value "ok" for a healthy database.
            try (android.database.Cursor cursor = database.rawQuery("PRAGMA integrity_check(1)", null)) {
                if (!cursor.moveToFirst()) {
                    throw new IllegalStateException("SQLite integrity_check returned no result.");
                }
                String integrityResult = cursor.getString(0);
                trace("VERIFY_DATABASE_KEY_SQLITE_INTEGRITY_RESULT " + integrityResult);
                if (!"ok".equalsIgnoreCase(integrityResult)) {
                    throw new IllegalStateException("SQLite integrity_check reported: " + integrityResult);
                }
                if (cursor.moveToNext()) {
                    throw new IllegalStateException("SQLite integrity_check returned additional error rows.");
                }
            }
            trace("VERIFY_DATABASE_KEY_INTEGRITY_COMPLETE");
            JSObject ret = new JSObject();
            ret.put("valid", true);
            ret.put("cipherIntegrityErrorRows", 0);
            ret.put("sqliteIntegrityResult", "ok");
            call.resolve(ret);
            trace("VERIFY_DATABASE_KEY_RESOLVED");
        } catch (Exception e) {
            trace("VERIFY_DATABASE_KEY_ERROR " + e.getClass().getSimpleName() + " message=" + String.valueOf(e.getMessage()));
            call.reject("SQLCipher database-key verification failed.", e);
        } finally {
            if (database != null) database.close();
        }
    }

    @PluginMethod
    public void prepareDatabaseKeyRotation(PluginCall call) {
        try {
            if (prefs().getString(PENDING, null) != null) throw new IllegalStateException("A database-key rotation is already pending.");
            String database = call.getString("database", "");
            byte[] oldKey = activeKey(database);
            byte[] newKey = new byte[KEY_BYTES];
            new SecureRandom().nextBytes(newKey);
            String rotationId = java.util.UUID.randomUUID().toString();
            boolean saved = prefs().edit()
                .putString(PENDING, Base64.encodeToString(wrap(newKey), Base64.NO_WRAP))
                .putString(PENDING_ID, rotationId).commit();
            if (!saved) throw new IllegalStateException("Unable to persist staged database-key rotation.");
            JSObject ret = new JSObject();
            ret.put("rotationId", rotationId);
            ret.put("oldSecret", Base64.encodeToString(oldKey, Base64.NO_WRAP));
            ret.put("newSecret", Base64.encodeToString(newKey, Base64.NO_WRAP));
            call.resolve(ret);
        } catch (Exception e) { call.reject("Unable to stage MYFIN database-key rotation.", e); }
    }

    @PluginMethod
    public void getPendingDatabaseKeyRotation(PluginCall call) {
        try {
            String database = call.getString("database", "");
            String pending = prefs().getString(PENDING, null);
            JSObject ret = new JSObject();
            ret.put("pending", pending != null);
            if (pending != null) {
                ret.put("rotationId", prefs().getString(PENDING_ID, ""));
                ret.put("oldSecret", Base64.encodeToString(activeKey(database), Base64.NO_WRAP));
                ret.put("newSecret", Base64.encodeToString(unwrap(Base64.decode(pending, Base64.NO_WRAP)), Base64.NO_WRAP));
            }
            call.resolve(ret);
        } catch (Exception e) { call.reject("Unable to inspect pending MYFIN key rotation.", e); }
    }

    @PluginMethod
    public void commitDatabaseKeyRotation(PluginCall call) {
        try {
            requireOwnerUnlocked();
            String rotationId = call.getString("rotationId", "");
            String pendingId = prefs().getString(PENDING_ID, null);
            String pending = prefs().getString(PENDING, null);
            if (pending == null || pendingId == null || !pendingId.equals(rotationId))
                throw new IllegalStateException("MYFIN key-rotation receipt does not match the pending operation.");
            if (!prefs().edit().putString(ACTIVE, pending).remove(PENDING).remove(PENDING_ID).commit())
                throw new IllegalStateException("Unable to commit MYFIN database-key rotation.");
            call.resolve();
        } catch (Exception e) { call.reject("Unable to commit MYFIN database-key rotation.", e); }
    }

    @PluginMethod
    public void abortDatabaseKeyRotation(PluginCall call) {
        try {
            requireOwnerUnlocked();
            String rotationId = call.getString("rotationId", "");
            String pendingId = prefs().getString(PENDING_ID, null);
            if (pendingId == null || !pendingId.equals(rotationId))
                throw new IllegalStateException("MYFIN key-rotation receipt does not match the pending operation.");
            if (!prefs().edit().remove(PENDING).remove(PENDING_ID).commit())
                throw new IllegalStateException("Unable to clear staged MYFIN key rotation.");
            call.resolve();
        } catch (Exception e) { call.reject("Unable to abort MYFIN database-key rotation.", e); }
    }

    @PluginMethod
    public void writeSmokeBackupFile(PluginCall call) {
        try {
            String content = call.getString("content", "");
            if (content.length() < 64 || content.length() > 100000000)
                throw new IllegalArgumentException("Invalid MYFIN smoke backup size.");
            java.io.File file = new java.io.File(getContext().getFilesDir(), "myfin-smoke-backup.json");
            try (java.io.FileOutputStream output = new java.io.FileOutputStream(file, false)) {
                output.write(content.getBytes(StandardCharsets.UTF_8));
                output.getFD().sync();
            }
            JSObject ret = new JSObject();
            ret.put("saved", true);
            call.resolve(ret);
        } catch (Exception e) { call.reject("Unable to stage encrypted MYFIN smoke backup.", e); }
    }

    @PluginMethod
    public void readSmokeBackupFile(PluginCall call) {
        trace("READ_SMOKE_BACKUP_CALL_BEGIN");
        try {
            java.io.File file = new java.io.File(getContext().getFilesDir(), "myfin-smoke-backup.json");
            trace("READ_SMOKE_BACKUP_FILE_CHECK exists=" + file.isFile());
            JSObject ret = new JSObject();
            if (!file.isFile()) {
                ret.put("content", (String) null);
                trace("READ_SMOKE_BACKUP_NO_FILE");
            } else {
                long length = file.length();
                trace("READ_SMOKE_BACKUP_FILE_SIZE bytes=" + length);
                if (length < 64 || length > 100000000) throw new IllegalStateException("Staged MYFIN smoke backup has an invalid size.");
                byte[] bytes = new byte[(int) length];
                try (java.io.FileInputStream input = new java.io.FileInputStream(file)) {
                    int offset = 0;
                    trace("READ_SMOKE_BACKUP_STREAM_BEGIN");
                    while (offset < bytes.length) {
                        int read = input.read(bytes, offset, bytes.length - offset);
                        if (read < 0) throw new java.io.EOFException("Unexpected end of staged backup file.");
                        offset += read;
                    }
                    trace("READ_SMOKE_BACKUP_STREAM_COMPLETE bytes=" + offset);
                }
                ret.put("content", new String(bytes, StandardCharsets.UTF_8));
            }
            trace("READ_SMOKE_BACKUP_RESOLVE_BEGIN");
            call.resolve(ret);
            trace("READ_SMOKE_BACKUP_RESOLVED");
        } catch (Exception e) {
            trace("READ_SMOKE_BACKUP_ERROR " + e.getClass().getSimpleName());
            call.reject("Unable to read staged encrypted MYFIN smoke backup.", e);
        }
    }

    @PluginMethod
    public void exportRecoveryEnvelope(PluginCall call) {
        trace("RECOVERY_EXPORT_CALL_BEGIN");
        char[] passphrase = call.getString("passphrase", "").toCharArray();
        if (passphrase.length < 12) { call.reject("Recovery passphrase must contain at least 12 characters."); return; }
        PBEKeySpec spec = null;
        try {
            byte[] salt = new byte[16]; new SecureRandom().nextBytes(salt);
            SecretKeyFactory factory = SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256");
            spec = new PBEKeySpec(passphrase, salt, PBKDF2_ITERATIONS, 256);
            trace("RECOVERY_PBKDF2_BEGIN iterations=" + PBKDF2_ITERATIONS);
            byte[] derived = factory.generateSecret(spec).getEncoded();
            trace("RECOVERY_PBKDF2_COMPLETE");
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, new SecretKeySpec(derived, "AES"));
            String database = call.getString("database", "");
            trace("RECOVERY_ACTIVE_KEY_BEGIN");
            byte[] databaseKey = activeKey(database);
            trace("RECOVERY_ACTIVE_KEY_COMPLETE");
            byte[] ciphertext = cipher.doFinal(databaseKey);
            trace("RECOVERY_ENCRYPTION_COMPLETE");
            JSObject ret = new JSObject();
            ret.put("version", 1); ret.put("kdf", "PBKDF2-HMAC-SHA256");
            ret.put("iterations", PBKDF2_ITERATIONS);
            ret.put("salt", Base64.encodeToString(salt, Base64.NO_WRAP));
            ret.put("iv", Base64.encodeToString(cipher.getIV(), Base64.NO_WRAP));
            ret.put("ciphertext", Base64.encodeToString(ciphertext, Base64.NO_WRAP));
            call.resolve(ret);
            trace("RECOVERY_EXPORT_CALL_RESOLVED");
        } catch (Exception e) { trace("RECOVERY_EXPORT_ERROR " + e.getClass().getSimpleName()); call.reject("Unable to create encrypted recovery envelope.", e); }
        finally { if (spec != null) spec.clearPassword(); java.util.Arrays.fill(passphrase, '\0'); }
    }

    @PluginMethod
    public void restoreRecoveryEnvelope(PluginCall call) {
        char[] passphrase = call.getString("passphrase", "").toCharArray();
        PBEKeySpec spec = null;
        try {
            String database = call.getString("database", "");
            if (call.getInt("version", 0) != 1 || !"PBKDF2-HMAC-SHA256".equals(call.getString("kdf")) ||
                call.getInt("iterations", 0) != PBKDF2_ITERATIONS) throw new IllegalArgumentException("Unsupported recovery envelope.");
            if (passphrase.length < 12) throw new IllegalArgumentException("Recovery passphrase must contain at least 12 characters.");
            byte[] salt = Base64.decode(call.getString("salt"), Base64.NO_WRAP);
            byte[] iv = Base64.decode(call.getString("iv"), Base64.NO_WRAP);
            byte[] ciphertext = Base64.decode(call.getString("ciphertext"), Base64.NO_WRAP);
            if (salt.length != 16 || iv.length != 12 || ciphertext.length != KEY_BYTES + 16)
                throw new IllegalArgumentException("Invalid recovery envelope cryptographic field lengths.");
            spec = new PBEKeySpec(passphrase, salt, PBKDF2_ITERATIONS, 256);
            byte[] derived = SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).getEncoded();
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, new SecretKeySpec(derived, "AES"), new GCMParameterSpec(GCM_TAG_BITS, iv));
            byte[] key = cipher.doFinal(ciphertext);
            if (key.length != KEY_BYTES) throw new IllegalArgumentException("Invalid recovered database key.");
            String current = prefs().getString(ACTIVE, null);
            if (current == null) refuseProvisioningIfDatabaseArtifactsExist(database);
            if (current != null) {
                byte[] currentKey = unwrap(Base64.decode(current, Base64.NO_WRAP));
                if (!java.security.MessageDigest.isEqual(currentKey, key))
                    throw new IllegalStateException("A different local database key already exists. Restore the encrypted database and key together through the staged restore workflow.");
                call.resolve();
                return;
            }
            String wrapped = Base64.encodeToString(wrap(key), Base64.NO_WRAP);
            if (!prefs().edit().putString(ACTIVE, wrapped).commit()) throw new IllegalStateException("Unable to persist recovered key.");
            call.resolve();
        } catch (Exception e) { call.reject("Recovery failed; existing local key was not intentionally changed.", e); }
        finally { if (spec != null) spec.clearPassword(); java.util.Arrays.fill(passphrase, '\0'); }
    }

    @PluginMethod
    public void exportSmokeBackupFile(PluginCall call) {
        try {
            java.io.File file = new java.io.File(getContext().getFilesDir(), "myfin-smoke-backup.json");
            if (!file.isFile() || file.length() < 64 || file.length() > 100000000) {
                throw new IllegalStateException("No complete encrypted MYFIN backup is staged for export.");
            }
            Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
            intent.addCategory(Intent.CATEGORY_OPENABLE);
            intent.setType("application/json");
            intent.putExtra(Intent.EXTRA_TITLE, "MYFIN-encrypted-backup.json");
            startActivityForResult(call, intent, "handleEncryptedBackupExport");
        } catch (Exception e) {
            call.reject("Unable to open Android backup destination picker.", e);
        }
    }

    @ActivityCallback
    private void handleEncryptedBackupExport(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result == null || result.getResultCode() != Activity.RESULT_OK ||
            result.getData() == null || result.getData().getData() == null) {
            call.reject("Encrypted backup export was cancelled; the staged backup remains in app storage.");
            return;
        }
        Uri destination = result.getData().getData();
        java.io.File source = new java.io.File(getContext().getFilesDir(), "myfin-smoke-backup.json");
        long copied = 0;
        try {
            if (!source.isFile() || source.length() < 64 || source.length() > 100000000) {
                throw new IllegalStateException("The staged encrypted backup is missing or invalid.");
            }
            try (java.io.FileInputStream input = new java.io.FileInputStream(source);
                 java.io.OutputStream output = getContext().getContentResolver().openOutputStream(destination, "w")) {
                if (output == null) throw new IllegalStateException("Android did not provide a writable backup destination.");
                byte[] buffer = new byte[16384];
                int count;
                while ((count = input.read(buffer)) != -1) {
                    output.write(buffer, 0, count);
                    copied += count;
                }
                output.flush();
            }
            if (copied != source.length() || copied < 64) {
                throw new IllegalStateException("Encrypted backup export size verification failed.");
            }
            JSObject ret = new JSObject();
            ret.put("saved", true);
            ret.put("bytes", copied);
            ret.put("uri", destination.toString());
            call.resolve(ret);
            trace("BACKUP_EXPORT_COMPLETE bytes=" + copied);
        } catch (Exception e) {
            call.reject("Encrypted MYFIN backup export failed; the staged copy was preserved.", e);
        }
    }

}
