package org.amplilocal.app;

import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothGatt;
import android.bluetooth.BluetoothGattCallback;
import android.bluetooth.BluetoothGattCharacteristic;
import android.bluetooth.BluetoothGattDescriptor;
import android.bluetooth.BluetoothGattService;
import android.bluetooth.BluetoothProfile;
import android.content.Context;
import android.os.Handler;
import android.os.Looper;

import java.util.ArrayDeque;
import java.util.Arrays;
import java.util.UUID;

/** Liaison Bluetooth basse consommation : service FFC0, écriture FFC1, notifications FFC2. */
@SuppressWarnings("deprecation")
final class BleLink implements Link {
    static final UUID SERVICE = shortUuid("ffc0");
    private static final UUID WRITE = shortUuid("ffc1");
    private static final UUID NOTIFY = shortUuid("ffc2");
    private static final UUID CCCD = shortUuid("2902");

    private static final int WANTED_MTU = 247; // les blocs font 173 octets au plus
    private static final int MAX_ATTEMPTS = 3;

    private final Context context;
    private final BluetoothDevice device;
    private final Listener listener;
    private final Handler main = new Handler(Looper.getMainLooper());
    private final ArrayDeque<byte[]> outgoing = new ArrayDeque<byte[]>();

    private BluetoothGatt gatt;
    private BluetoothGattCharacteristic writer;
    private int mtu = 23;
    private int attempts;
    private int refusals;
    private boolean discovering;
    private boolean ready;
    private boolean closed;
    private boolean writing;

    BleLink(Context context, BluetoothDevice device, Listener listener) {
        this.context = context;
        this.device = device;
        this.listener = listener;
    }

    static UUID shortUuid(String s) {
        return UUID.fromString("0000" + s + "-0000-1000-8000-00805f9b34fb");
    }

    // ------------------------------------------------------------ ouverture

    @Override
    public void open() {
        if (closed) return;
        attempts++;
        discovering = false;
        mtu = 23;
        listener.onLog("BLE : tentative " + attempts);
        gatt = device.connectGatt(context, false, callback, BluetoothDevice.TRANSPORT_LE);
        main.removeCallbacks(giveUp);
        main.postDelayed(giveUp, 15000);
        if (gatt == null) retryOrFail("connexion refusée par Android");
    }

    private final Runnable giveUp = new Runnable() {
        @Override
        public void run() {
            if (!ready && !closed) retryOrFail("délai dépassé");
        }
    };

    private final Runnable reopen = new Runnable() {
        @Override
        public void run() {
            open();
        }
    };

    private final Runnable discover = new Runnable() {
        @Override
        public void run() {
            if (closed || discovering || gatt == null) return;
            discovering = true;
            if (!gatt.discoverServices()) retryOrFail("services illisibles");
        }
    };

    private void retryOrFail(String reason) {
        listener.onLog("BLE : " + reason);
        releaseGatt();
        if (closed) return;
        if (attempts < MAX_ATTEMPTS) {
            main.removeCallbacks(reopen);
            main.postDelayed(reopen, 700);
        } else {
            fail("Connexion impossible. Éteignez et rallumez l’ampli, puis réessayez.");
        }
    }

    private void fail(String message) {
        if (closed) return;
        close();
        listener.onLost(message);
    }

    private void releaseGatt() {
        main.removeCallbacks(giveUp);
        main.removeCallbacks(discover);
        BluetoothGatt g = gatt;
        gatt = null;
        writer = null;
        if (g != null) {
            try {
                g.disconnect();
                g.close();
            } catch (RuntimeException e) {
                listener.onLog("BLE : fermeture, " + e);
            }
        }
    }

    @Override
    public void close() {
        closed = true;
        ready = false;
        outgoing.clear();
        main.removeCallbacks(reopen);
        main.removeCallbacks(pump);
        main.removeCallbacks(writeStuck);
        releaseGatt();
    }

    // ------------------------------------------------------------ écriture

    @Override
    public void write(byte[] block) {
        if (!ready) return;
        int room = Math.max(20, mtu - 3);
        for (int i = 0; i < block.length; i += room) {
            outgoing.add(Arrays.copyOfRange(block, i, Math.min(block.length, i + room)));
        }
        pump.run();
    }

    private final Runnable pump = new Runnable() {
        @Override
        public void run() {
            if (!ready || writing || outgoing.isEmpty() || gatt == null) return;
            writer.setValue(outgoing.peek());
            if (gatt.writeCharacteristic(writer)) {
                outgoing.poll();
                refusals = 0;
                writing = true;
                main.postDelayed(writeStuck, 3000);
            } else if (++refusals < 60) {
                main.removeCallbacks(pump);
                main.postDelayed(pump, 25);
            } else {
                fail("L’envoi vers l’ampli est bloqué. Reconnectez-vous.");
            }
        }
    };

    private final Runnable writeStuck = new Runnable() {
        @Override
        public void run() {
            if (!writing) return;
            listener.onLog("BLE : envoi sans confirmation");
            writing = false;
            pump.run();
        }
    };

    // ------------------------------------------------------------ réponses d'Android

    // Android appelle ces méthodes sur ses propres fils : tout est renvoyé sur le fil principal.
    private final BluetoothGattCallback callback = new BluetoothGattCallback() {
        @Override
        public void onConnectionStateChange(final BluetoothGatt g, final int status, final int state) {
            main.post(new Runnable() {
                @Override
                public void run() {
                    connectionChanged(g, status, state);
                }
            });
        }

        @Override
        public void onMtuChanged(final BluetoothGatt g, final int newMtu, final int status) {
            main.post(new Runnable() {
                @Override
                public void run() {
                    if (g != gatt) return;
                    if (status == BluetoothGatt.GATT_SUCCESS) mtu = newMtu;
                    listener.onLog("BLE : taille de paquet " + mtu);
                    main.removeCallbacks(discover);
                    discover.run();
                }
            });
        }

        @Override
        public void onServicesDiscovered(final BluetoothGatt g, final int status) {
            main.post(new Runnable() {
                @Override
                public void run() {
                    if (g == gatt) servicesFound(status);
                }
            });
        }

        @Override
        public void onDescriptorWrite(final BluetoothGatt g, BluetoothGattDescriptor d, final int status) {
            main.post(new Runnable() {
                @Override
                public void run() {
                    if (g != gatt || ready) return;
                    if (status == BluetoothGatt.GATT_SUCCESS) becomeReady();
                    else retryOrFail("abonnement refusé (" + status + ")");
                }
            });
        }

        @Override
        public void onCharacteristicWrite(final BluetoothGatt g, BluetoothGattCharacteristic c, final int status) {
            main.post(new Runnable() {
                @Override
                public void run() {
                    if (g != gatt) return;
                    main.removeCallbacks(writeStuck);
                    writing = false;
                    if (status != BluetoothGatt.GATT_SUCCESS) listener.onLog("BLE : erreur d’envoi " + status);
                    pump.run();
                }
            });
        }

        @Override
        public void onCharacteristicChanged(final BluetoothGatt g, BluetoothGattCharacteristic c) {
            byte[] value = c.getValue();
            if (value == null) return;
            final byte[] copy = value.clone();
            main.post(new Runnable() {
                @Override
                public void run() {
                    if (g == gatt && !closed) listener.onData(copy);
                }
            });
        }
    };

    private void connectionChanged(BluetoothGatt g, int status, int state) {
        if (closed || g != gatt) return;
        if (state == BluetoothProfile.STATE_CONNECTED) {
            listener.onLog("BLE : connecté");
            // Sans réponse sur la taille de paquet, on continue avec la taille minimale.
            if (gatt.requestMtu(WANTED_MTU)) main.postDelayed(discover, 2500);
            else discover.run();
        } else if (state == BluetoothProfile.STATE_DISCONNECTED) {
            if (ready) {
                listener.onLog("BLE : déconnecté (" + status + ")");
                fail("La connexion avec l’ampli a été perdue.");
            } else {
                retryOrFail("échec (" + status + ")");
            }
        }
    }

    private void servicesFound(int status) {
        BluetoothGattService service = status == BluetoothGatt.GATT_SUCCESS ? gatt.getService(SERVICE) : null;
        if (service == null) {
            StringBuilder found = new StringBuilder();
            for (BluetoothGattService s : gatt.getServices()) found.append(' ').append(s.getUuid());
            listener.onLog("BLE : services trouvés" + found);
            fail("Cet appareil ne répond pas comme un Spark 40.");
            return;
        }
        writer = service.getCharacteristic(WRITE);
        BluetoothGattCharacteristic notify = service.getCharacteristic(NOTIFY);
        if (writer == null || notify == null) {
            fail("Cet appareil ne répond pas comme un Spark 40.");
            return;
        }
        int props = writer.getProperties();
        // Les implémentations connues écrivent sans demander de confirmation : on fait pareil si possible.
        boolean confirmed = (props & BluetoothGattCharacteristic.PROPERTY_WRITE_NO_RESPONSE) == 0;
        writer.setWriteType(confirmed
                ? BluetoothGattCharacteristic.WRITE_TYPE_DEFAULT
                : BluetoothGattCharacteristic.WRITE_TYPE_NO_RESPONSE);
        listener.onLog("BLE : service trouvé, écriture " + (confirmed ? "confirmée" : "directe") + " (" + props + ")");

        gatt.setCharacteristicNotification(notify, true);
        BluetoothGattDescriptor cccd = notify.getDescriptor(CCCD);
        if (cccd == null) {
            becomeReady();
            return;
        }
        cccd.setValue(BluetoothGattDescriptor.ENABLE_NOTIFICATION_VALUE);
        if (!gatt.writeDescriptor(cccd)) retryOrFail("abonnement impossible");
    }

    private void becomeReady() {
        ready = true;
        main.removeCallbacks(giveUp);
        listener.onReady();
    }
}
