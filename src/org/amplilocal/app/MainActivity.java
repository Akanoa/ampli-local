package org.amplilocal.app;

import android.Manifest;
import android.app.Activity;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothManager;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.location.LocationManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.PrintWriter;
import java.io.StringWriter;
import java.nio.charset.Charset;
import java.util.ArrayList;
import java.util.List;

/** Affiche la page web embarquée et lui prête le Bluetooth et les fichiers du téléphone. */
public final class MainActivity extends Activity {
    private static final Charset UTF8 = Charset.forName("UTF-8");
    private static final int ASK_PERMISSIONS = 1;
    private static final int ASK_BLUETOOTH = 2;
    private static final int PICK_IMPORT = 3;
    private static final int PICK_EXPORT = 4;
    private static final int MAX_IMPORT = 5 * 1024 * 1024;
    private static final int MAX_SHARE = 90000;

    // Ajoutées dans Android 12, donc absentes des anciennes bibliothèques de compilation.
    private static final String SCAN = "android.permission.BLUETOOTH_SCAN";
    private static final String CONNECT = "android.permission.BLUETOOTH_CONNECT";

    private WebView web;
    private Finder finder;
    private Link link;
    private Runnable afterAnswer;
    private String exportText;

    // ------------------------------------------------------------ vie de l'écran

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        rememberCrashes();
        web = new WebView(this);
        web.setBackgroundColor(0xFF161310);
        web.getSettings().setJavaScriptEnabled(true);
        web.setWebViewClient(new WebViewClient() {
            @Override
            @SuppressWarnings("deprecation")
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return true; // la page ne mène nulle part ailleurs
            }
        });
        web.addJavascriptInterface(new Bridge(), "Native");
        setContentView(web);
        web.loadUrl("file:///android_asset/www/index.html");
    }

    @Override
    protected void onDestroy() {
        stopFinder();
        closeLink();
        web.destroy();
        super.onDestroy();
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        web.evaluateJavascript("window.onBack ? onBack() : false", new ValueCallback<String>() {
            @Override
            public void onReceiveValue(String used) {
                // On garde la connexion : l'appli passe seulement en arrière-plan.
                if (!"true".equals(used)) moveTaskToBack(true);
            }
        });
    }

    // ------------------------------------------------------------ vers la page

    private void emit(String type, String json) {
        if (isDestroyed()) return;
        web.evaluateJavascript("window.onNative && onNative(" + JSONObject.quote(type) + "," + json + ")", null);
    }

    private void emitText(String type, String text) {
        emit(type, JSONObject.quote(text));
    }

    private void emitMessage(String type, String message) {
        emit(type, message == null ? "{}" : "{\"message\":" + JSONObject.quote(message) + "}");
    }

    // ------------------------------------------------------------ autorisations

    /** Exécute l'action quand le Bluetooth est utilisable ; sinon explique pourquoi à la page. */
    private void withBluetooth(final String failureEvent, final Runnable action) {
        List<String> missing = new ArrayList<String>();
        String[] wanted = Build.VERSION.SDK_INT >= 31
                ? new String[]{SCAN, CONNECT}
                : new String[]{Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION};
        for (String p : wanted) {
            if (checkSelfPermission(p) != PackageManager.PERMISSION_GRANTED) missing.add(p);
        }
        if (!missing.isEmpty()) {
            afterAnswer = new Runnable() {
                @Override
                public void run() {
                    boolean refused = checkSelfPermission(Build.VERSION.SDK_INT >= 31 ? CONNECT
                            : Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED;
                    if (refused) {
                        emitMessage(failureEvent, "Android bloque l’accès aux appareils à proximité. Autorisez-le dans "
                                + "Réglages > Applications > Ampli Local > Autorisations.");
                    } else {
                        withBluetooth(failureEvent, action);
                    }
                }
            };
            requestPermissions(missing.toArray(new String[0]), ASK_PERMISSIONS);
            return;
        }

        BluetoothAdapter adapter = adapter();
        if (adapter == null) {
            emitMessage(failureEvent, "Ce téléphone n’a pas de Bluetooth.");
            return;
        }
        if (!adapter.isEnabled()) {
            afterAnswer = new Runnable() {
                @Override
                public void run() {
                    if (adapter().isEnabled()) withBluetooth(failureEvent, action);
                    else emitMessage(failureEvent, "Activez le Bluetooth pour joindre l’ampli.");
                }
            };
            startActivityForResult(new Intent(BluetoothAdapter.ACTION_REQUEST_ENABLE), ASK_BLUETOOTH);
            return;
        }
        try {
            action.run();
        } catch (RuntimeException e) {
            emitText("log", "! " + e);
            emitMessage(failureEvent, "Le Bluetooth du téléphone a renvoyé une erreur. Le détail est dans le journal, dans Options.");
        }
    }

    private BluetoothAdapter adapter() {
        BluetoothManager manager = (BluetoothManager) getSystemService(Context.BLUETOOTH_SERVICE);
        return manager == null ? null : manager.getAdapter();
    }

    @Override
    public void onRequestPermissionsResult(int request, String[] permissions, int[] results) {
        if (request == ASK_PERMISSIONS) answer();
    }

    private void answer() {
        Runnable r = afterAnswer;
        afterAnswer = null;
        if (r != null) r.run();
    }

    // ------------------------------------------------------------ recherche et liaison

    private void startFinder() {
        if (Build.VERSION.SDK_INT < 31 && !locationOn()) {
            emitMessage("scan-end", "Activez la localisation du téléphone : cette version d’Android l’exige pour "
                    + "chercher des appareils Bluetooth.");
            return;
        }
        stopFinder();
        finder = new Finder(adapter(), new Finder.Listener() {
            @Override
            public void onDevice(String address, String name, String kind) {
                try {
                    emit("device", new JSONObject().put("address", address).put("name", name).put("kind", kind).toString());
                } catch (JSONException e) {
                    emitText("log", "! " + e);
                }
            }

            @Override
            public void onEnd(String problem) {
                emitMessage("scan-end", problem);
            }

            @Override
            public void onLog(String text) {
                emitText("log", text);
            }
        });
        finder.start();
    }

    private boolean locationOn() {
        LocationManager m = (LocationManager) getSystemService(Context.LOCATION_SERVICE);
        return m != null && (m.isProviderEnabled(LocationManager.GPS_PROVIDER)
                || m.isProviderEnabled(LocationManager.NETWORK_PROVIDER));
    }

    private void stopFinder() {
        if (finder != null) finder.stop();
        finder = null;
    }

    private void openLink(String address, String kind) {
        stopFinder();
        closeLink();
        BluetoothDevice device = adapter().getRemoteDevice(address);
        Link.Listener listener = new Link.Listener() {
            @Override
            public void onReady() {
                emit("connected", "{}");
            }

            @Override
            public void onData(byte[] bytes) {
                emitText("data", hex(bytes));
            }

            @Override
            public void onLost(String message) {
                link = null;
                emitMessage("disconnected", message);
            }

            @Override
            public void onLog(String text) {
                emitText("log", text);
            }
        };
        link = "classic".equals(kind) ? new ClassicLink(device, listener) : new BleLink(this, device, listener);
        link.open();
    }

    private void closeLink() {
        Link l = link;
        link = null;
        if (l != null) l.close();
    }

    // ------------------------------------------------------------ fichiers

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        if (request == ASK_BLUETOOTH) {
            answer();
            return;
        }
        Uri uri = result == RESULT_OK && data != null ? data.getData() : null;
        if (request == PICK_IMPORT && uri != null) {
            try {
                emitText("import", new String(readAll(getContentResolver().openInputStream(uri), MAX_IMPORT), UTF8));
            } catch (Exception e) {
                emitText("log", "! import: " + e);
                emitText("toast", "Ce fichier n’a pas pu être lu.");
            }
        } else if (request == PICK_EXPORT) {
            String text = exportText;
            exportText = null;
            if (uri == null || text == null) return;
            try {
                OutputStream out = getContentResolver().openOutputStream(uri);
                try {
                    out.write(text.getBytes(UTF8));
                } finally {
                    out.close();
                }
                emitText("toast", "Presets exportés.");
            } catch (Exception e) {
                emitText("log", "! export: " + e);
                emitText("toast", "Le fichier n’a pas pu être écrit.");
            }
        }
    }

    private void open(Intent intent, int request) {
        try {
            startActivityForResult(intent, request);
        } catch (ActivityNotFoundException e) {
            emitText("toast", "Aucune appli de fichiers n’est disponible.");
        }
    }

    private static byte[] readAll(InputStream in, int max) throws IOException {
        try {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buffer = new byte[8192];
            int n;
            while ((n = in.read(buffer)) > 0) {
                out.write(buffer, 0, n);
                if (out.size() > max) throw new IOException("file too large");
            }
            return out.toByteArray();
        } finally {
            in.close();
        }
    }

    private String readPrivate(String name) {
        File f = new File(getFilesDir(), name);
        if (!f.exists()) return "";
        try {
            return new String(readAll(new FileInputStream(f), 50 * 1024 * 1024), UTF8);
        } catch (IOException e) {
            return "";
        }
    }

    /** Écrit à côté puis renomme : une coupure ne peut pas abîmer le fichier existant. */
    private boolean writePrivate(String name, String text) {
        File target = new File(getFilesDir(), name);
        File temp = new File(getFilesDir(), name + ".tmp");
        try {
            FileOutputStream out = new FileOutputStream(temp);
            try {
                out.write(text.getBytes(UTF8));
                out.getFD().sync();
            } finally {
                out.close();
            }
            return temp.renameTo(target);
        } catch (IOException e) {
            return false;
        }
    }

    private void rememberCrashes() {
        final Thread.UncaughtExceptionHandler previous = Thread.getDefaultUncaughtExceptionHandler();
        Thread.setDefaultUncaughtExceptionHandler(new Thread.UncaughtExceptionHandler() {
            @Override
            public void uncaughtException(Thread thread, Throwable error) {
                StringWriter text = new StringWriter();
                error.printStackTrace(new PrintWriter(text));
                writePrivate("crash.txt", text.toString());
                if (previous != null) previous.uncaughtException(thread, error);
            }
        });
    }

    // ------------------------------------------------------------ octets

    static String hex(byte[] bytes) {
        StringBuilder s = new StringBuilder(bytes.length * 2);
        for (byte b : bytes) {
            s.append(Character.forDigit((b >> 4) & 15, 16)).append(Character.forDigit(b & 15, 16));
        }
        return s.toString();
    }

    static byte[] unhex(String s) {
        byte[] out = new byte[s.length() / 2];
        for (int i = 0; i < out.length; i++) {
            out[i] = (byte) Integer.parseInt(s.substring(2 * i, 2 * i + 2), 16);
        }
        return out;
    }

    // ------------------------------------------------------------ appelé par la page

    /** Ces méthodes arrivent sur un fil du navigateur ; le Bluetooth se fait sur le fil principal. */
    private final class Bridge {
        @JavascriptInterface
        public String version() {
            return "0.22-test";
        }

        @JavascriptInterface
        public String deviceInfo() {
            return Build.MANUFACTURER + " " + Build.MODEL + ", Android " + Build.VERSION.RELEASE;
        }

        @JavascriptInterface
        public String load(String name) {
            return readPrivate(new File(name).getName());
        }

        @JavascriptInterface
        public boolean save(String name, String text) {
            return writePrivate(new File(name).getName(), text);
        }

        @JavascriptInterface
        public String takeCrash() {
            String text = readPrivate("crash.txt");
            new File(getFilesDir(), "crash.txt").delete();
            return text;
        }

        @JavascriptInterface
        public void scan() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    withBluetooth("scan-end", new Runnable() {
                        @Override
                        public void run() {
                            startFinder();
                        }
                    });
                }
            });
        }

        @JavascriptInterface
        public void stopScan() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    stopFinder();
                }
            });
        }

        @JavascriptInterface
        public void connect(final String address, final String kind) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    withBluetooth("disconnected", new Runnable() {
                        @Override
                        public void run() {
                            openLink(address, kind);
                        }
                    });
                }
            });
        }

        @JavascriptInterface
        public void disconnect() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    closeLink();
                }
            });
        }

        @JavascriptInterface
        public void write(final String hex) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    if (link != null) link.write(unhex(hex));
                }
            });
        }

        @JavascriptInterface
        public void importFile() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                    i.addCategory(Intent.CATEGORY_OPENABLE);
                    i.setType("*/*");
                    open(i, PICK_IMPORT);
                }
            });
        }

        @JavascriptInterface
        public void exportFile(final String name, final String text) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    exportText = text;
                    Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                    i.addCategory(Intent.CATEGORY_OPENABLE);
                    i.setType("application/json");
                    i.putExtra(Intent.EXTRA_TITLE, name);
                    open(i, PICK_EXPORT);
                }
            });
        }

        @JavascriptInterface
        public void shareText(final String text, final String title) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    Intent i = new Intent(Intent.ACTION_SEND);
                    i.setType("text/plain");
                    i.putExtra(Intent.EXTRA_SUBJECT, "Ampli Local log");
                    // Android refuse les partages trop longs : on garde le début et la fin.
                    i.putExtra(Intent.EXTRA_TEXT, text.length() <= MAX_SHARE ? text
                            : text.substring(0, 2000) + "\n[...]\n" + text.substring(text.length() - MAX_SHARE + 2000));
                    startActivity(Intent.createChooser(i, title));
                }
            });
        }
    }
}
