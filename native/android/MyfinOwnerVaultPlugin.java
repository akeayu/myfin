package com.myfin.app;

import android.content.Context;
import android.content.SharedPreferences;
import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Arrays;
import java.util.Date;
import java.util.Locale;
import java.util.TimeZone;
import java.text.SimpleDateFormat;
import java.util.UUID;
import javax.crypto.SecretKeyFactory;
import javax.crypto.Mac;
import javax.crypto.KeyGenerator;
import javax.crypto.spec.PBEKeySpec;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;

/** Native, process-scoped owner authorization. No credential or verifier is returned to JavaScript. */
@CapacitorPlugin(name = "MyfinOwnerVault")
public final class MyfinOwnerVaultPlugin extends Plugin {
    private static final String PREFS = "myfin_local_owner_v1";
    private static final String OWNER_ID = "owner_id";
    private static final String DISPLAY_NAME = "display_name";
    private static final String LOCALE = "locale";
    private static final String CREATED_AT = "created_at";
    private static final String SALT = "credential_salt";
    private static final String VERIFIER = "credential_verifier";
    private static final String PIN_SALT = "pin_salt";
    private static final String PIN_VERIFIER = "pin_verifier";
    private static final String PIN_PEPPER_ALIAS = "myfin.owner.pin.pepper.v1";
    private static final String FAILURES = "failed_attempts";
    private static final String LOCKED_UNTIL = "locked_until";
    private static final int ITERATIONS = 600000;
    private static final int SALT_BYTES = 16;
    private static final int VERIFIER_BYTES = 32;
    private static final int MAX_FAILURES = 5;
    private static final long BASE_LOCK_MS = 30000L;
    private static volatile boolean unlocked = false;
    private static volatile JSObject activeSession = null;
    private static volatile long sessionExpiresAt = 0L;

    private SharedPreferences prefs() {
        return getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    public static boolean isUnlocked() {
        if (unlocked && activeSession != null && System.currentTimeMillis() < sessionExpiresAt) return true;
        lockForLifecycle();
        return false;
    }

    /** Called from MainActivity.onStop/onDestroy. Process death also clears these static fields. */
    public static synchronized void lockForLifecycle() {
        unlocked = false;
        activeSession = null;
        sessionExpiresAt = 0L;
    }

    private static void requireCompleteOwner(SharedPreferences p) {
        String id=p.getString(OWNER_ID,null), name=p.getString(DISPLAY_NAME,null);
        String locale=p.getString(LOCALE,null), created=p.getString(CREATED_AT,null);
        String salt=p.getString(SALT,null), verifier=p.getString(VERIFIER,null);
        if (id==null || name==null || locale==null || created==null || salt==null || verifier==null ||
            !(locale.equals("am") || locale.equals("en")) || name.trim().length()<2 ||
            Base64.decode(salt,Base64.NO_WRAP).length!=SALT_BYTES ||
            Base64.decode(verifier,Base64.NO_WRAP).length!=VERIFIER_BYTES) {
            throw new IllegalStateException("MYFIN local owner record is incomplete or corrupt. Data was not changed.");
        }
    }

    private static void validateProfile(String name, String locale) {
        if (name==null || name.trim().length()<2 || name.trim().length()>100)
            throw new IllegalArgumentException("Enter a display name between 2 and 100 characters.");
        if (!"am".equals(locale) && !"en".equals(locale))
            throw new IllegalArgumentException("Choose Amharic or English.");
    }

    private static char[] credential(PluginCall call) {
        String value=call.getString("credential","");
        if (value.length()<8 || value.length()>128)
            throw new IllegalArgumentException("Use an unlock passphrase between 8 and 128 characters.");
        return value.toCharArray();
    }

    private static byte[] derivePin(char[] pin, byte[] salt) throws Exception {
        PBEKeySpec spec=new PBEKeySpec(pin,salt,ITERATIONS,VERIFIER_BYTES*8);
        try { return SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).getEncoded(); }
        finally { spec.clearPassword(); }
    }

    private byte[] protectPinVerifier(byte[] derived) throws Exception {
        java.security.KeyStore store=java.security.KeyStore.getInstance("AndroidKeyStore");
        store.load(null);
        java.security.Key key=store.getKey(PIN_PEPPER_ALIAS,null);
        if(key==null){
            KeyGenerator generator=KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_HMAC_SHA256,"AndroidKeyStore");
            generator.init(new KeyGenParameterSpec.Builder(PIN_PEPPER_ALIAS,KeyProperties.PURPOSE_SIGN)
                .setDigests(KeyProperties.DIGEST_SHA256).build());
            key=generator.generateKey();
        }
        Mac mac=Mac.getInstance("HmacSHA256");mac.init(key);return mac.doFinal(derived);
    }

    private static byte[] derive(char[] credential, byte[] salt) throws Exception {
        long started=android.os.SystemClock.elapsedRealtime();
        PBEKeySpec spec=new PBEKeySpec(credential,salt,ITERATIONS,VERIFIER_BYTES*8);
        try { return SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).getEncoded(); }
        finally {
            spec.clearPassword();
            android.util.Log.i("MYFIN_OWNER_KDF_TIMING","PBKDF2WithHmacSHA256 iterations="+ITERATIONS+
                " elapsed_ms="+(android.os.SystemClock.elapsedRealtime()-started));
        }
    }

    private static String isoTimestamp(long timeMillis) {
        SimpleDateFormat format=new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US);
        format.setTimeZone(TimeZone.getTimeZone("UTC"));
        return format.format(new Date(timeMillis));
    }

    private static JSObject session(SharedPreferences p) {
        JSObject owner=new JSObject();
        owner.put("ownerId",p.getString(OWNER_ID,""));
        owner.put("displayName",p.getString(DISPLAY_NAME,""));
        owner.put("locale",p.getString(LOCALE,"am"));
        owner.put("createdAt",p.getString(CREATED_AT,""));
        long now=System.currentTimeMillis();
        JSObject result=new JSObject();
        result.put("owner",owner);
        result.put("issuedAt",isoTimestamp(now));
        result.put("expiresAt",isoTimestamp(now+12L*60L*60L*1000L));
        return result;
    }

    private static void beginSession(SharedPreferences p) {
        activeSession=session(p);
        sessionExpiresAt=System.currentTimeMillis()+12L*60L*60L*1000L;
        unlocked=true;
        if (!p.edit().putInt(FAILURES,0).putLong(LOCKED_UNTIL,0L).commit()) {
            lockForLifecycle();
            throw new IllegalStateException("Unable to persist MYFIN owner unlock state.");
        }
    }

    @PluginMethod
    public synchronized void hasOwner(PluginCall call) {
        try {
            SharedPreferences p=prefs();
            boolean exists=p.contains(OWNER_ID) || p.contains(SALT) || p.contains(VERIFIER);
            if (exists) requireCompleteOwner(p);
            JSObject result=new JSObject();
            result.put("hasOwner",exists);
            call.resolve(result);
        } catch(Exception e) { call.reject("MYFIN local owner record is unavailable; refusing to reset it.",e); }
    }

    @PluginMethod
    public synchronized void enroll(PluginCall call) {
        char[] secret=null;
        try {
            SharedPreferences p=prefs();
            if (p.contains(OWNER_ID) || p.contains(SALT) || p.contains(VERIFIER))
                throw new IllegalStateException("A MYFIN local owner already exists. Unlock it instead.");
            String name=call.getString("displayName","");
            String locale=call.getString("locale","am");
            validateProfile(name,locale);
            secret=credential(call);
            byte[] salt=new byte[SALT_BYTES]; new SecureRandom().nextBytes(salt);
            byte[] verifier=derive(secret,salt);
            String id=UUID.randomUUID().toString();
            String created=isoTimestamp(System.currentTimeMillis());
            boolean saved=p.edit().putString(OWNER_ID,id).putString(DISPLAY_NAME,name.trim())
                .putString(LOCALE,locale).putString(CREATED_AT,created)
                .putString(SALT,Base64.encodeToString(salt,Base64.NO_WRAP))
                .putString(VERIFIER,Base64.encodeToString(verifier,Base64.NO_WRAP))
                .putInt(FAILURES,0).putLong(LOCKED_UNTIL,0L).commit();
            Arrays.fill(verifier,(byte)0);
            if(!saved) throw new IllegalStateException("Unable to persist MYFIN local owner securely.");
            beginSession(p);
            call.resolve(session(p));
        } catch(Exception e) { lockForLifecycle(); call.reject(e.getMessage()==null?"MYFIN owner enrollment failed.":e.getMessage(),e); }
        finally { if(secret!=null) Arrays.fill(secret,Character.MIN_VALUE); }
    }

    @PluginMethod
    public synchronized void unlock(PluginCall call) {
        char[] secret=null;
        try {
            SharedPreferences p=prefs();
            requireCompleteOwner(p);
            long now=System.currentTimeMillis(), until=p.getLong(LOCKED_UNTIL,0L);
            if(now<until) throw new IllegalStateException("Unlock is temporarily unavailable. Wait and try again.");
            secret=credential(call);
            byte[] salt=Base64.decode(p.getString(SALT,""),Base64.NO_WRAP);
            byte[] expected=Base64.decode(p.getString(VERIFIER,""),Base64.NO_WRAP);
            byte[] actual=derive(secret,salt);
            boolean matches=MessageDigest.isEqual(expected,actual);
            Arrays.fill(actual,(byte)0);
            if(!matches) {
                int failures=p.getInt(FAILURES,0)+1;
                long delay=failures<MAX_FAILURES?0L:Math.min(15*60*1000L,BASE_LOCK_MS*(1L<<Math.min(8,failures-MAX_FAILURES)));
                if (!p.edit().putInt(FAILURES,failures).putLong(LOCKED_UNTIL,delay==0?0L:now+delay).commit()) {
                    lockForLifecycle();
                    throw new IllegalStateException("Unable to persist the MYFIN unlock throttle state.");
                }
                lockForLifecycle();
                throw new SecurityException("Unable to unlock MYFIN. Check your passphrase and try again.");
            }
            beginSession(p);
            call.resolve(session(p));
        } catch(Exception e) { lockForLifecycle(); call.reject(e.getMessage()==null?"Unable to unlock MYFIN.":e.getMessage(),e); }
        finally { if(secret!=null) Arrays.fill(secret,Character.MIN_VALUE); }
    }

    @PluginMethod
    public synchronized void hasPin(PluginCall call) {
        JSObject result=new JSObject();result.put("hasPin",prefs().contains(PIN_SALT)&&prefs().contains(PIN_VERIFIER));call.resolve(result);
    }

    @PluginMethod
    public synchronized void setPin(PluginCall call) {
        char[] pin=null;byte[] derived=null;
        try{
            if(!isUnlocked())throw new SecurityException("Unlock MYFIN with your passphrase before setting a PIN.");
            String value=call.getString("pin","");
            if(!value.matches("[0-9]{6,12}"))throw new IllegalArgumentException("Use a 6 to 12 digit PIN.");
            pin=value.toCharArray();byte[] salt=new byte[SALT_BYTES];new SecureRandom().nextBytes(salt);
            derived=derivePin(pin,salt);byte[] verifier=protectPinVerifier(derived);
            if(!prefs().edit().putString(PIN_SALT,Base64.encodeToString(salt,Base64.NO_WRAP))
                .putString(PIN_VERIFIER,Base64.encodeToString(verifier,Base64.NO_WRAP)).commit())
                throw new IllegalStateException("Unable to save the local PIN.");
            Arrays.fill(verifier,(byte)0);call.resolve();
        }catch(Exception e){call.reject(e.getMessage()==null?"Unable to set MYFIN PIN.":e.getMessage(),e);}
        finally{if(pin!=null)Arrays.fill(pin,Character.MIN_VALUE);if(derived!=null)Arrays.fill(derived,(byte)0);}
    }

    @PluginMethod
    public synchronized void unlockWithPin(PluginCall call) {
        char[] pin=null;byte[] derived=null;
        try{
            SharedPreferences p=prefs();requireCompleteOwner(p);
            if(!p.contains(PIN_SALT)||!p.contains(PIN_VERIFIER))throw new IllegalStateException("A local PIN has not been configured. Use your passphrase.");
            long now=System.currentTimeMillis(),until=p.getLong(LOCKED_UNTIL,0L);
            if(now<until)throw new IllegalStateException("Unlock is temporarily unavailable. Wait and try again.");
            String value=call.getString("pin","");
            if(!value.matches("[0-9]{6,12}"))throw new IllegalArgumentException("Enter your 6 to 12 digit PIN.");
            pin=value.toCharArray();
            byte[] salt=Base64.decode(p.getString(PIN_SALT,""),Base64.NO_WRAP);
            byte[] expected=Base64.decode(p.getString(PIN_VERIFIER,""),Base64.NO_WRAP);
            derived=derivePin(pin,salt);byte[] actual=protectPinVerifier(derived);
            boolean matches=MessageDigest.isEqual(expected,actual);Arrays.fill(actual,(byte)0);
            if(!matches){
                int failures=p.getInt(FAILURES,0)+1;
                long delay=failures<MAX_FAILURES?0L:Math.min(15*60*1000L,BASE_LOCK_MS*(1L<<Math.min(8,failures-MAX_FAILURES)));
                if(!p.edit().putInt(FAILURES,failures).putLong(LOCKED_UNTIL,delay==0?0L:now+delay).commit())
                    throw new IllegalStateException("Unable to persist the MYFIN unlock throttle state.");
                lockForLifecycle();throw new SecurityException("Unable to unlock MYFIN. Check your PIN and try again.");
            }
            beginSession(p);call.resolve(session(p));
        }catch(Exception e){lockForLifecycle();call.reject(e.getMessage()==null?"Unable to unlock MYFIN.":e.getMessage(),e);}
        finally{if(pin!=null)Arrays.fill(pin,Character.MIN_VALUE);if(derived!=null)Arrays.fill(derived,(byte)0);}
    }

    @PluginMethod
    public synchronized void currentSession(PluginCall call) {
        JSObject result=new JSObject();
        if(isUnlocked() && activeSession!=null) result.put("session",activeSession);
        else result.put("session",(JSObject)null);
        call.resolve(result);
    }

    @PluginMethod
    public synchronized void isUnlocked(PluginCall call) {
        JSObject result=new JSObject(); result.put("unlocked",isUnlocked()); call.resolve(result);
    }

    @PluginMethod
    public synchronized void lock(PluginCall call) {
        lockForLifecycle();
        JSObject result=new JSObject(); result.put("locked",true); call.resolve(result);
    }

    /** Test-build-only log marker for emulator acceptance; never accepts secrets or arbitrary log text. */
    @PluginMethod
    public void recordAcceptanceMarker(PluginCall call) {
        if ((getContext().getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) == 0) {
            call.reject("Owner-vault acceptance markers are debug-build only.");
            return;
        }
        String marker=call.getString("marker","");
        if (!marker.matches("[A-Z0-9_]{1,80}")) {
            call.reject("Invalid owner-vault acceptance marker.");
            return;
        }
        android.util.Log.i("MYFIN_OWNER_ACCEPTANCE", marker);
        call.resolve();
    }
}
