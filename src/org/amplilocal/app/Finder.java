package org.amplilocal.app;

import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.le.BluetoothLeScanner;
import android.bluetooth.le.ScanCallback;
import android.bluetooth.le.ScanRecord;
import android.bluetooth.le.ScanResult;
import android.bluetooth.le.ScanSettings;
import android.os.Handler;
import android.os.Looper;
import android.os.ParcelUuid;

import java.util.List;
import java.util.Locale;

/** Cherche les amplis : ceux qui s'annoncent, et ceux déjà appairés au téléphone. */
final class Finder {
    private static final long DURATION = 12000;

    interface Listener {
        void onDevice(String address, String name, String kind);

        void onEnd(String problem);

        void onLog(String text);
    }

    private final BluetoothAdapter adapter;
    private final Listener listener;
    private final Handler main = new Handler(Looper.getMainLooper());
    private BluetoothLeScanner scanner;

    Finder(BluetoothAdapter adapter, Listener listener) {
        this.adapter = adapter;
        this.listener = listener;
    }

    void start() {
        stop();
        for (BluetoothDevice d : adapter.getBondedDevices()) {
            // « Spark 40 Audio » est l'accès classique ; « Spark 40 BLE » apparaît par la recherche.
            if (isAmp(d.getName()) && d.getType() != BluetoothDevice.DEVICE_TYPE_LE) {
                listener.onDevice(d.getAddress(), d.getName(), "classic");
            }
        }
        scanner = adapter.getBluetoothLeScanner();
        if (scanner == null) {
            listener.onEnd("Le Bluetooth est éteint.");
            return;
        }
        ScanSettings settings = new ScanSettings.Builder().setScanMode(ScanSettings.SCAN_MODE_LOW_LATENCY).build();
        scanner.startScan(null, settings, callback);
        main.postDelayed(timeout, DURATION);
    }

    void stop() {
        main.removeCallbacks(timeout);
        BluetoothLeScanner s = scanner;
        scanner = null;
        if (s != null && adapter.isEnabled()) s.stopScan(callback);
    }

    private final Runnable timeout = new Runnable() {
        @Override
        public void run() {
            stop();
            listener.onEnd(null);
        }
    };

    private final ScanCallback callback = new ScanCallback() {
        @Override
        public void onScanResult(int type, ScanResult result) {
            if (scanner == null) return;
            ScanRecord record = result.getScanRecord();
            String name = record == null ? null : record.getDeviceName();
            if (name == null) name = result.getDevice().getName();
            if (isAmp(name) || hasService(record)) {
                listener.onDevice(result.getDevice().getAddress(), name == null ? "Ampli sans nom" : name, "ble");
            }
        }

        @Override
        public void onScanFailed(int code) {
            stop();
            listener.onLog("! Bluetooth scan failed, code " + code);
            listener.onEnd("La recherche Bluetooth a échoué. Éteignez puis rallumez le Bluetooth du téléphone.");
        }
    };

    private static boolean isAmp(String name) {
        return name != null && name.toLowerCase(Locale.ROOT).startsWith("spark");
    }

    private static boolean hasService(ScanRecord record) {
        List<ParcelUuid> uuids = record == null ? null : record.getServiceUuids();
        return uuids != null && uuids.contains(new ParcelUuid(BleLink.SERVICE));
    }
}
